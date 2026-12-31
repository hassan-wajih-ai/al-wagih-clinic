/**
 * منطق لوحة تحكم المحاسب المالي والرقابة المالية (Accountant Controller)
 * صلاحية حصرية للمحاسب والمدير العام لتعديل وإلغاء الحركات وإصدار الفواتير التعاقدية والكاش
 */

const AccountantApp = {
    currentAccountant: null,
    financialRecords: [],
    sheetBundle: null,
    visibleLedgerLimit: 50,
    contracts: [],
    auditLogs: [],

    async init() {
        // حماية الصفحة: مقتصرة على مدير العيادة والمحاسب/المدير المالي
        const authData = await Auth.protectRoute(['accountant', 'admin', 'superadmin']);
        if (!authData) return;

        this.currentAccountant = authData.profile;
        if (this.currentAccountant) {
            document.getElementById('user-display-name').textContent = this.currentAccountant.full_name || 'المدير المالي';
        }

        await this.loadFinancialData(false);
        this.bindEvents();

        // ربط محرك فواتير التحصيل والتقارير اليومية والشهرية ببيانات المحاسب الحية
        if (typeof FinancialBilling !== 'undefined') {
            FinancialBilling.registerContext(
                () => ({
                    cases: this.financialRecords,
                    expenses: (this.sheetBundle && this.sheetBundle.expenses) || [],
                    daily: (this.sheetBundle && this.sheetBundle.dailyBreakdown) || []
                }),
                (updatedRec, auditEntry) => {
                    if (auditEntry) this.auditLogs.unshift(auditEntry);
                    this.renderFinancialTable();
                    this.renderAuditLogsTable();
                    this.updateFinancialKPIs();
                }
            );
        }

        // تحديث فوري لقائمة التعاقدات عند تعديلها من المركز الموحد
        window.addEventListener('alwagih_catalog_updated', () => {
            if (typeof CatalogManager !== 'undefined') {
                this.contracts = CatalogManager.getContracts();
                this.renderContractsSelect();
            }
        });
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    async loadFinancialData(showToast = false) {
        const statusEl = document.getElementById('acc-sheet-sync-status');
        if (statusEl) statusEl.textContent = '🔄 جاري قراءة كافة الإيرادات والمصروفات الحية للفرع النشط...';

        const isMain = (typeof BranchManager === 'undefined' || BranchManager.isMainBranch());
        this.contracts = (typeof CatalogManager !== 'undefined') ? CatalogManager.getContracts() : [];
        this.financialRecords = [];

        // سجل التدقيق المالي المعزول لكل فرع (بداية نظيفة بدون سجلات تجريبية)
        try {
            const rawAudit = localStorage.getItem(this._k('alwagih_financial_audit_logs'));
            this.auditLogs = rawAudit ? (JSON.parse(rawAudit) || []) : [];
        } catch (e) {
            this.auditLogs = [];
        }

        // 1. سحب كل البيانات الحية من شيت جوجل (أو من التخزين المعزول للفرع الجديد)
        if (typeof SheetsSync !== 'undefined') {
            try {
                const bundle = await SheetsSync.fetchAllClinicData();
                this.sheetBundle = bundle;

                if (bundle && (bundle.isolatedLocalBranch || (bundle.cases && bundle.cases.length > 0))) {
                    this.financialRecords = (bundle.cases || []).map(a => ({
                        id: a.booking_code || a.id || ('rec_' + Date.now()),
                        patient_name: a.patient_name || 'مريض كشف',
                        doctor_name: a.exam_doctor || a.doctor_name || 'د. مؤمن البحيري',
                        procedure_name: a.procedure_name || a.procedure_notes || 'جلسة',
                        date: a.date || new Date().toISOString().split('T')[0],
                        payment_type: a.payment_type || 'cash',
                        contract_name: a.contract_name || '',
                        gross_amount: Number(a.amount || a.gross_amount || 0),
                        discount_amount: Number(a.discount_amount || 0),
                        patient_paid: Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : (a.patient_paid !== undefined ? a.patient_paid : (a.payment_type === 'corporate' ? 0 : a.amount || 0))),
                        company_claim: Number(a.company_claim_amount !== undefined ? a.company_claim_amount : (a.company_claim || 0)),
                        status: a.status || 'confirmed'
                    }));

                    if (statusEl) {
                        statusEl.textContent = bundle.isolatedLocalBranch
                            ? `✅ قاعدة البيانات المالية نشطة (${bundle.branchName}) — ${bundle.cases.length} حالة • ${bundle.expenses.length} مصروف • ${bundle.dailyBreakdown.length} يوم مالي`
                            : `✅ تكامل Google Sheets نشط — ${bundle.cases.length} حالة • ${bundle.expenses.length} مصروف • ${bundle.dailyBreakdown.length} يوم مالي`;
                    }
                    this.renderDailyBreakdownTable();
                    this.renderExpensesTable();
                    if (showToast && typeof Utils !== 'undefined') {
                        Utils.showToast(`✅ تم تحديث إيرادات الفرع (${bundle.kpis.totalRevenue.toLocaleString()} ج.م) والمصروفات (${bundle.kpis.totalExpenses.toLocaleString()} ج.م)!`, 'success');
                    }
                }
            } catch (e) {
                console.warn('Accountant sheet sync error:', e);
            }
        }

        const storedAppts = localStorage.getItem(this._k('alwagih_appointments'));
        if (storedAppts) {
            try {
                const appts = JSON.parse(storedAppts);
                appts.filter(a => !a.from_google_sheet).forEach(a => {
                    const code = a.booking_code || a.id;
                    if (!this.financialRecords.some(r => r.id === code)) {
                        this.financialRecords.unshift({
                            id: code,
                            patient_name: a.patient_name || (a.patient ? a.patient.full_name : 'مريض كشف'),
                            doctor_name: a.exam_doctor || a.doctor_name || 'د. مؤمن البحيري',
                            procedure_name: a.procedure_name || 'جلسة',
                            date: a.date || new Date().toISOString().split('T')[0],
                            payment_type: a.payment_type || 'cash',
                            contract_name: a.contract_name || '',
                            gross_amount: Number(a.amount || a.gross_amount || 0),
                            discount_amount: Number(a.discount_amount || 0),
                            patient_paid: Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : a.amount || 0),
                            company_claim: Number(a.company_claim_amount || 0),
                            status: a.status || 'confirmed'
                        });
                    }
                });
            } catch (e) {}
        }

        // بداية نظيفة 100% — لا نعيد أي حركات مالية تجريبية عند فراغ الدفتر

        // تطبيق أي تعديلات أو حذف معتمد من مدير الريسبشن / المحاسب / مدير العيادة
        try {
            const delSet = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_visits_v1')) || '[]'));
            const ovMap = JSON.parse(localStorage.getItem(this._k('alwagih_visit_overrides_v1')) || '{}') || {};
            this.financialRecords = this.financialRecords
                .filter(r => !delSet.has(String(r.id)))
                .map(r => {
                    const ov = ovMap[String(r.id)];
                    if (!ov) return r;
                    return {
                        ...r,
                        patient_name: ov.patient_name || r.patient_name,
                        doctor_name: ov.exam_doctor || ov.doctor_name || r.doctor_name,
                        procedure_name: ov.procedure_name || r.procedure_name,
                        date: ov.date || r.date,
                        gross_amount: ov.amount !== undefined ? Number(ov.amount) : r.gross_amount,
                        patient_paid: ov.patient_paid_amount !== undefined ? Number(ov.patient_paid_amount) : r.patient_paid,
                        status: ov.status || r.status
                    };
                });
        } catch (e) {}

        this.renderFinancialTable();
        this.renderContractsSelect();
        this.renderAuditLogsTable();
        this.updateFinancialKPIs();
    },

    _periodBreakdownMode: 'daily',

    switchPeriodBreakdown(mode = 'daily') {
        this._periodBreakdownMode = mode;
        ['daily', 'weekly', 'monthly'].forEach(m => {
            const btn = document.getElementById(`acc-pb-btn-${m}`);
            if (!btn) return;
            btn.className = m === mode
                ? 'btn-press px-2.5 py-1 rounded-xl text-[11px] font-black bg-sky-600 text-white shadow-sm'
                : 'btn-press px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
        });
        const colLbl = document.getElementById('acc-pb-col-label');
        if (colLbl) colLbl.textContent = mode === 'weekly' ? 'الأسبوع (سبت ← جمعة)' : (mode === 'monthly' ? 'الشهر' : 'التاريخ');
        this.renderDailyBreakdownTable();
    },

    renderDailyBreakdownTable() {
        const tbody = document.getElementById('acc-daily-breakdown-tbody');
        if (!tbody) return;
        const exact = (typeof SheetsSync !== 'undefined' && typeof SheetsSync.computeExactFinancialSummary === 'function')
            ? SheetsSync.computeExactFinancialSummary()
            : null;
        const mode = this._periodBreakdownMode || 'daily';
        let rows = [];
        if (mode === 'weekly') {
            rows = (exact && exact.weeklyBreakdown) || (this.sheetBundle && this.sheetBundle.weeklyBreakdown) || [];
        } else if (mode === 'monthly') {
            rows = (exact && exact.monthlyBreakdown) || (this.sheetBundle && this.sheetBundle.monthlyBreakdown) || [];
        } else {
            rows = (exact && exact.dailyBreakdown) || (this.sheetBundle && this.sheetBundle.dailyBreakdown) || [];
        }
        const unitLabel = mode === 'weekly' ? 'أسبوع' : (mode === 'monthly' ? 'شهر' : 'يوم');
        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">لا توجد بيانات مؤكدة في هذه الفترة</td></tr>`;
            return;
        }
        const totRev = rows.reduce((s, r) => s + Number(r.revenue || 0), 0);
        const totExp = rows.reduce((s, r) => s + Number(r.expenses || 0), 0);
        tbody.innerHTML = `
            <tr class="bg-slate-100 font-black">
                <td class="py-2 px-3">الإجمالي (${rows.length} ${unitLabel})</td>
                <td class="py-2 px-3 font-mono text-emerald-700">${totRev.toLocaleString()} ج.م</td>
                <td class="py-2 px-3 font-mono text-rose-600">${totExp.toLocaleString()} ج.م</td>
                <td class="py-2 px-3 font-mono text-sky-700">${(totRev - totExp).toLocaleString()} ج.م</td>
            </tr>
        ` + rows.map(d => {
            const label = mode === 'weekly' ? d.weekLabel : (mode === 'monthly' ? d.month : d.date);
            const cnt = d.casesCount ? ` <span class="text-[10px] text-slate-400">(${d.casesCount} حالة)</span>` : '';
            return `
            <tr class="hover:bg-slate-50">
                <td class="py-2 px-3 font-mono font-bold text-slate-800">${label}${cnt}</td>
                <td class="py-2 px-3 font-mono font-bold text-emerald-700">+${Number(d.revenue || 0).toLocaleString()} ج.م</td>
                <td class="py-2 px-3 font-mono text-rose-600">-${Number(d.expenses || 0).toLocaleString()} ج.م</td>
                <td class="py-2 px-3 font-mono font-black ${Number(d.net || 0) >= 0 ? 'text-sky-700' : 'text-rose-600'}">${Number(d.net || 0).toLocaleString()} ج.م</td>
            </tr>`;
        }).join('');
    },

    renderExpensesTable() {
        const tbody = document.getElementById('acc-expenses-tbody');
        if (!tbody) return;
        const list = (typeof SheetsSync !== 'undefined' && SheetsSync.getAllExpenses)
            ? SheetsSync.getAllExpenses()
            : ((this.sheetBundle && this.sheetBundle.expenses) || []);
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">لا توجد مصروفات مسجلة حالياً</td></tr>`;
            return;
        }
        const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);
        tbody.innerHTML = `
            <tr class="bg-rose-50 font-black">
                <td class="py-2 px-3">إجمالي (${list.length})</td>
                <td class="py-2 px-3">مجموع بنود المصروفات</td>
                <td class="py-2 px-3 font-mono text-rose-700">${total.toLocaleString()} ج.م</td>
                <td class="py-2 px-3">—</td>
                <td class="py-2 px-3 text-center">
                    <button type="button" onclick="SheetsSync.clearAllExpenses()" class="btn-press px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black">🗑️ مسح الكل</button>
                </td>
            </tr>
        ` + list.map(e => {
            const eid = String(e.id || '').replace(/'/g, "\\'");
            return `
            <tr class="hover:bg-slate-50">
                <td class="py-2 px-3 font-mono text-[11px] text-slate-500">${e.date || '—'}</td>
                <td class="py-2 px-3 font-bold text-slate-900">${e.description}</td>
                <td class="py-2 px-3 font-mono font-black text-rose-600">${Number(e.amount || 0).toLocaleString()} ج.م</td>
                <td class="py-2 px-3 text-[11px] text-slate-500">${e.notes || (e.from_google_sheet ? 'مزامنة خارجية ✓' : 'معتمد بالنظام ✓')}</td>
                <td class="py-2 px-3 text-center">
                    <div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="SheetsSync.openEditExpenseModal('${eid}')" class="btn-press px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black">✏️ تعديل</button>
                        <button type="button" onclick="SheetsSync.deleteExpense('${eid}')" class="btn-press px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black">🗑️ مسح</button>
                    </div>
                </td>
            </tr>`;
        }).join('');
    },

    openAddExpenseModal() {
        const modal = document.getElementById('acc-add-expense-modal');
        const dateEl = document.getElementById('acc-exp-date');
        if (dateEl && !dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
        if (modal) modal.classList.remove('hidden');
    },

    async submitExpense(e) {
        if (e && e.preventDefault) e.preventDefault();
        const date = document.getElementById('acc-exp-date')?.value || new Date().toISOString().split('T')[0];
        const desc = (document.getElementById('acc-exp-desc')?.value || '').trim();
        const amount = parseFloat(document.getElementById('acc-exp-amount')?.value || '0') || 0;
        const notes = (document.getElementById('acc-exp-notes')?.value || '').trim();
        if (!desc || amount <= 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة بيان المصروف ومبلغ أكبر من صفر', 'warning');
            return;
        }

        if (typeof SheetsSync !== 'undefined') {
            const res = await SheetsSync.syncExpenseToSheet({ date, description: desc, amount, notes });
            Utils.showToast(res.localOnly ? `✅ تم تسجيل المصروف (${desc}) في الدفتر المالي بنجاح!` : (res.synced ? `✅ تم تسجيل المصروف (${desc}) ومزامنته سحابياً!` : `✅ تم حفظ المصروف (${desc}) في الدفتر المالي`), 'success');
        }
        document.getElementById('acc-add-expense-form')?.reset();
        document.getElementById('acc-add-expense-modal')?.classList.add('hidden');
        this.loadFinancialData(false);
    },

    printFullFinancialReport() {
        const kpis = (this.sheetBundle && this.sheetBundle.kpis) || { totalRevenue: 0, totalExpenses: 0, netProfit: 0, treasuryBalance: 0 };
        const daily = (this.sheetBundle && this.sheetBundle.dailyBreakdown) || [];
        const expenses = (this.sheetBundle && this.sheetBundle.expenses) || [];
        const clinic = typeof SheetsSync !== 'undefined' ? SheetsSync.getCachedClinicInfo() : { name: 'مجمع الوجيه الطبي التخصصي' };
        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(`
            <html dir="rtl" lang="ar"><head><title>التقرير المالي الشامل — الإيرادات والمصروفات</title>
            <style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin:12px 0 24px;font-size:11px}th,td{border:1px solid #cbd5e1;padding:6px;text-align:right}th{background:#0f172a;color:white}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}.card{border:1px solid #cbd5e1;border-radius:10px;padding:10px;background:#f8fafc}</style></head><body>
            <div style="display:flex;align-items:center;gap:12px;border-bottom:2px solid #0f766e;padding-bottom:12px;">
                <img src="../../assets/logo-mark.svg" style="width:52px;height:52px;border-radius:12px;">
                <div><h2 style="margin:0;color:#0f766e;">${clinic.name}</h2><div style="font-size:12px;color:#64748b;">التقرير المالي الشامل (الإيرادات + المصروفات + صافي الخزنة) • ${new Date().toLocaleDateString('ar-EG')}</div></div>
            </div>
            <div class="grid">
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الإيرادات</div><strong style="font-size:15px;color:#047857;">${(kpis.totalRevenue||0).toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي المصروفات</div><strong style="font-size:15px;color:#be123c;">${(kpis.totalExpenses||0).toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">صافي الربح</div><strong style="font-size:15px;color:#0369a1;">${(kpis.netProfit||0).toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">رصيد الخزنة الحالي</div><strong style="font-size:15px;color:#b45309;">${(kpis.treasuryBalance||0).toLocaleString()} ج.م</strong></div>
            </div>
            <h3>1. الإيرادات والمصروفات اليومية (${daily.length} يوم)</h3>
            <table><thead><tr><th>التاريخ</th><th>الإيراد اليومي</th><th>المصروف اليومي</th><th>صافي اليوم</th></tr></thead><tbody>
                ${daily.map(d => `<tr><td style="font-family:monospace;">${d.date}</td><td style="font-family:monospace;color:#047857;">${d.revenue.toLocaleString()} ج.م</td><td style="font-family:monospace;color:#be123c;">${d.expenses.toLocaleString()} ج.م</td><td style="font-family:monospace;font-weight:bold;">${d.net.toLocaleString()} ج.م</td></tr>`).join('')}
            </tbody></table>
            <h3>2. سجل المصروفات التفصيلية (${expenses.length} بند)</h3>
            <table><thead><tr><th>التاريخ</th><th>بيان المصروف</th><th>المبلغ</th><th>ملاحظات</th></tr></thead><tbody>
                ${expenses.map(e => `<tr><td style="font-family:monospace;">${e.date}</td><td><strong>${e.description}</strong></td><td style="font-family:monospace;color:#be123c;">${e.amount.toLocaleString()} ج.م</td><td>${e.notes||''}</td></tr>`).join('')}
            </tbody></table><script>window.onload=function(){window.print();}</script></body></html>
        `);
        win.document.close();
    },

    printFilteredLedgerCollectionInvoice() {
        if (typeof FinancialBilling === 'undefined') return;
        const p = (document.getElementById('acc-ledger-search-patient')?.value || '').trim();
        const c = (document.getElementById('acc-ledger-search-company')?.value || '').trim();
        const t = document.getElementById('acc-ledger-filter-type')?.value || 'all';
        const mode = t === 'corporate' || c ? 'corporate_claim' : (t === 'cash' ? 'cash_patient' : 'all_statement');
        FinancialBilling.openCollectionInvoiceModal({ mode, patientName: p, companyName: c });
    },

    renderFinancialTable() {
        const tbody = document.getElementById('financial-table-body');
        if (!tbody) return;

        const qPatient = (document.getElementById('acc-ledger-search-patient')?.value || '').toLowerCase().trim();
        const qCompany = (document.getElementById('acc-ledger-search-company')?.value || '').toLowerCase().trim();
        const fType = document.getElementById('acc-ledger-filter-type')?.value || 'all';

        const filtered = this.financialRecords.filter(rec => {
            if (fType === 'cash' && rec.payment_type === 'corporate') return false;
            if (fType === 'corporate' && rec.payment_type !== 'corporate') return false;
            if (qPatient && !(rec.patient_name || '').toLowerCase().includes(qPatient) && !(rec.id || '').toLowerCase().includes(qPatient)) return false;
            if (qCompany && !((rec.contract_name || '') + ' ' + (rec.payment_type || '')).toLowerCase().includes(qCompany)) return false;
            return true;
        });

        const showing = this.visibleLedgerLimit > 0 ? filtered.slice(0, this.visibleLedgerLimit) : filtered;
        const rowsHtml = showing.map(rec => {
            const isVoided = rec.status === 'voided' || rec.status === 'cancelled';
            const payTypeBadge = rec.payment_type === 'corporate'
                ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">🏢 تعاقد: ${rec.contract_name || 'شركات'}</span>`
                : `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">💵 نقدي</span>`;
            const safeId = String(rec.id).replace(/'/g, "\\'");
            const safePat = String(rec.patient_name || '').replace(/'/g, "\\'");
            const safeComp = String(rec.contract_name || '').replace(/'/g, "\\'");

            return `
                <tr class="hover:bg-slate-50 border-b border-slate-100 text-xs ${isVoided ? 'opacity-50 bg-rose-50/30' : ''}">
                    <td class="py-3 px-4 font-mono font-bold text-slate-800">#${rec.id.slice(-6)}</td>
                    <td class="py-3 px-4 font-bold text-slate-900">${rec.patient_name}</td>
                    <td class="py-3 px-4 text-slate-600">${rec.doctor_name}</td>
                    <td class="py-3 px-4 font-mono text-slate-600">${rec.date}</td>
                    <td class="py-3 px-4">${payTypeBadge}</td>
                    <td class="py-3 px-4 font-bold font-mono">${Utils.formatCurrency(rec.gross_amount)}</td>
                    <td class="py-3 px-4 font-mono text-rose-600">-${Utils.formatCurrency(rec.discount_amount)}</td>
                    <td class="py-3 px-4 font-mono text-emerald-700 font-bold">${Utils.formatCurrency(rec.patient_paid)}</td>
                    <td class="py-3 px-4 font-mono text-purple-700 font-bold">${Utils.formatCurrency(rec.company_claim)}</td>
                    <td class="py-3 px-4">
                        ${isVoided 
                            ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">ملغى بموافقة مالية</span>' 
                            : '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">معتمد</span>'}
                    </td>
                    <td class="py-3 px-4 text-center">
                        ${!isVoided ? `
                            <div class="flex items-center justify-center gap-1 flex-wrap">
                                <button onclick="FinancialBilling.openCollectAndEditModal('${safeId}')" class="btn-press px-2 py-1 text-[10px] font-black rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition">
                                    💰 تحصيل وتعديل
                                </button>
                                <button onclick="FinancialBilling.openCollectionInvoiceModal({mode:'${rec.payment_type === 'corporate' ? 'corporate_claim' : 'cash_patient'}', patientName:'${safePat}', companyName:'${safeComp}'})" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition">
                                    🧾 فاتورة
                                </button>
                                <button onclick="AccountantApp.openVoidModal('${safeId}')" class="px-2 py-1 text-[10px] font-bold rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition">
                                    إغلاق / إلغاء
                                </button>
                                <button onclick="AccountantApp.deleteFinancialRecord('${safeId}')" class="px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition">
                                    🗑️ مسح
                                </button>
                            </div>
                        ` : `
                            <div class="flex items-center justify-center gap-1 flex-wrap">
                                <button onclick="AccountantApp.reopenFinancialRecord('${safeId}')" class="btn-press px-2.5 py-1 text-[10px] font-black rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm transition">
                                    🔓 فتح للتعديل
                                </button>
                                <button onclick="AccountantApp.deleteFinancialRecord('${safeId}')" class="px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition">
                                    🗑️ مسح
                                </button>
                            </div>
                        `}
                    </td>
                </tr>
            `;
        }).join('');

        const moreHtml = showing.length < filtered.length
            ? `<tr><td colspan="11" class="py-3 text-center bg-slate-50"><button type="button" onclick="AccountantApp.visibleLedgerLimit=0;AccountantApp.renderFinancialTable();" class="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">عرض كافة الحركات (${filtered.length} حركة)</button></td></tr>`
            : '';
        tbody.innerHTML = rowsHtml + moreHtml;
    },

    renderContractsSelect() {
        const select = document.getElementById('corporate-invoice-contract-select');
        if (!select) return;

        select.innerHTML = this.contracts.map(c => `
            <option value="${c.id}">${c.name} (خصم ${c.discount_percentage}% | تحمل المريض ${c.patient_copay_percentage}%)</option>
        `).join('');
    },

    renderAuditLogsTable() {
        const tbody = document.getElementById('audit-table-body');
        if (!tbody) return;

        tbody.innerHTML = this.auditLogs.map(log => `
            <tr class="hover:bg-slate-50 border-b border-slate-100 text-xs font-mono">
                <td class="py-2.5 px-4 text-slate-500">${log.timestamp}</td>
                <td class="py-2.5 px-4 font-bold text-slate-800">${log.action_type}</td>
                <td class="py-2.5 px-4 text-slate-700">${log.authorized_by}</td>
                <td class="py-2.5 px-4 text-rose-700 font-sans">${log.reason}</td>
                <td class="py-2.5 px-4 text-slate-500 font-sans">${log.notes || '—'}</td>
            </tr>
        `).join('');
    },

    updateFinancialKPIs() {
        const exact = (typeof SheetsSync !== 'undefined' && typeof SheetsSync.computeExactFinancialSummary === 'function')
            ? SheetsSync.computeExactFinancialSummary()
            : null;
        const k = exact ? exact.kpis : (this.sheetBundle && this.sheetBundle.kpis ? this.sheetBundle.kpis : null);

        const totalRevenue = k ? k.totalRevenue : this.financialRecords.filter(r => r.status !== 'voided' && r.status !== 'cancelled').reduce((sum, r) => sum + Number(r.patient_paid || 0), 0);
        const totalExpenses = k ? k.totalExpenses : 0;
        const netProfit = k ? k.netProfit : (totalRevenue - totalExpenses);
        const treasury = k ? k.treasuryBalance : netProfit;
        const treasuryCash = k ? (k.treasuryCashBalance ?? treasury) : treasury;
        const electronicCol = k ? (k.electronicCollected || 0) : 0;
        const totalCorporateClaims = k ? (k.corporateClaims || 0) : this.financialRecords.filter(r => r.status !== 'voided' && r.status !== 'cancelled').reduce((sum, r) => sum + Number(r.company_claim || 0), 0);
        const totalDiscounts = k ? (k.totalDiscounts || 0) : this.financialRecords.filter(r => r.status !== 'voided' && r.status !== 'cancelled').reduce((sum, r) => sum + Number(r.discount_amount || 0), 0);

        const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setEl('kpi-acc-cash', Utils.formatCurrency(totalRevenue));
        setEl('kpi-acc-expenses', Utils.formatCurrency(totalExpenses));
        setEl('kpi-acc-net', Utils.formatCurrency(netProfit));
        setEl('kpi-acc-treasury', Utils.formatCurrency(treasury));
        setEl('kpi-acc-treasury-sub', `💵 درج كاش: ${treasuryCash.toLocaleString()} • 💳 إلكتروني: ${electronicCol.toLocaleString()}`);
        setEl('kpi-acc-corp', Utils.formatCurrency(totalCorporateClaims));
        setEl('kpi-acc-cases', `${k ? k.totalBookings : this.financialRecords.length} / ${k ? k.avgSessionPrice : 0} ج.م`);
        setEl('kpi-acc-discount', Utils.formatCurrency(totalDiscounts));
        setEl('kpi-acc-overrides', `${this.auditLogs.length} حركات مصرحة`);
    },

    // فتح نافذة الإلغاء المصرح
    openVoidModal(recordId) {
        document.getElementById('void-record-id').value = recordId;
        document.getElementById('void-reason-input').value = '';
        document.getElementById('void-modal').classList.remove('hidden');
    },

    reopenFinancialRecord(recordId) {
        const rec = this.financialRecords.find(r => String(r.id) === String(recordId));
        if (!rec) return;
        rec.status = 'confirmed';
        try {
            const ovKey = this._k('alwagih_visit_overrides_v1');
            const ovMap = JSON.parse(localStorage.getItem(ovKey) || '{}') || {};
            ovMap[String(rec.id)] = { ...(ovMap[String(rec.id)] || {}), status: 'confirmed' };
            localStorage.setItem(ovKey, JSON.stringify(ovMap));
        } catch (e) {}
        this.auditLogs.unshift({
            timestamp: new Date().toLocaleString('ar-EG'),
            action_type: 'فتح زيارة مغلقة للتعديل',
            authorized_by: this.currentAccountant?.full_name || 'المحاسب',
            reason: 'إعادة فتح الزيارة للتعديل المالي / الإداري',
            notes: `الحالة #${rec.id} — ${rec.patient_name}`
        });
        localStorage.setItem(this._k('alwagih_financial_audit_logs'), JSON.stringify(this.auditLogs));
        this.renderFinancialTable();
        this.renderAuditLogsTable();
        this.updateFinancialKPIs();
        Utils.showToast(`🔓 تم فتح زيارة (${rec.patient_name}) للتعديل بنجاح`, 'success');
        if (typeof FinancialBilling !== 'undefined') {
            FinancialBilling.openCollectAndEditModal(rec.id);
        }
    },

    deleteFinancialRecord(recordId) {
        const rec = this.financialRecords.find(r => String(r.id) === String(recordId));
        if (!rec) return;
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.deleteRevenueRecord === 'function') {
            const ok = SheetsSync.deleteRevenueRecord(recordId);
            if (!ok) return;
        } else {
            if (typeof confirm === 'function' && !confirm(`تأكيد مسح وحذف سجل الزيارة (${rec.patient_name}) نهائياً؟`)) return;
            try {
                const delKey = this._k('alwagih_deleted_visits_v1');
                const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
                delSet.add(String(rec.id));
                localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
            } catch (e) {}
        }
        this.financialRecords = this.financialRecords.filter(r => String(r.id) !== String(recordId));
        this.auditLogs.unshift({
            timestamp: new Date().toLocaleString('ar-EG'),
            action_type: 'مسح وحذف سجل إيراد',
            authorized_by: this.currentAccountant?.full_name || 'المحاسب',
            reason: 'مسح معتمد بصلاحية المحاسب / الإدارة',
            notes: `الحالة #${rec.id} — ${rec.patient_name}`
        });
        localStorage.setItem(this._k('alwagih_financial_audit_logs'), JSON.stringify(this.auditLogs));
        this.renderFinancialTable();
        this.renderAuditLogsTable();
        this.updateFinancialKPIs();
    },

    // فتح نافذة التعديل المصرح
    openEditModal(recordId) {
        const rec = this.financialRecords.find(r => r.id === recordId);
        if (!rec) return;

        document.getElementById('edit-record-id').value = recordId;
        document.getElementById('edit-gross-amount').value = rec.gross_amount;
        document.getElementById('edit-patient-paid').value = rec.patient_paid;
        document.getElementById('edit-reason-input').value = '';
        document.getElementById('edit-modal').classList.remove('hidden');
    },

    // تصدير اليومية المالية إلى Excel
    exportFinancialLedgerExcel() {
        if (window.Reports) {
            Reports.exportFinancialLedgerToExcel(this.financialRecords);
        } else {
            Utils.showToast('جاري تهيئة محرك التصدير...', 'info');
        }
    },

    // تصدير التقرير المالي الشامل
    exportComprehensiveFinancialReport() {
        if (window.Reports) {
            const totalCash = this.financialRecords.filter(r => r.status !== 'voided').reduce((s, r) => s + Number(r.patient_paid || 0), 0);
            const totalCorp = this.financialRecords.filter(r => r.status !== 'voided').reduce((s, r) => s + Number(r.company_claim || 0), 0);
            Reports.exportComprehensiveFinancialReport({}, {
                totalCash,
                totalCorporate: totalCorp,
                totalExpenses: 28500,
                doctorCommissions: Math.round(totalCash * 0.4),
                netProfit: Math.max(0, totalCash + totalCorp - 28500),
                transactions: this.financialRecords.map((r, i) => ({
                    ref_no: `TX-${1000 + i}`,
                    date: r.date || new Date().toISOString().split('T')[0],
                    type: r.payment_type === 'corporate' ? 'corporate_claim' : 'income',
                    description: `كشف مريض: ${r.patient_name} (${r.doctor_name})`,
                    account: r.payment_type === 'corporate' ? 'مطالبات الشركات' : 'الخزينة النقدية',
                    credit: Number(r.gross_amount || 0),
                    debit: Number(r.discount_amount || 0),
                    balance: Number(r.gross_amount || 0) - Number(r.discount_amount || 0),
                    authorized_by: 'المحاسب المالي'
                }))
            });
        }
    },

    // تصدير السجل الرقابي المالي إلى Excel
    exportAuditTrailExcel() {
        if (window.Reports) {
            Reports.exportAuditTrailToExcel(this.auditLogs);
        } else {
            Utils.showToast('جاري تهيئة محرك التصدير...', 'info');
        }
    },

    // إصدار فاتورة مطالبة للشركة
    generateCorporateClaim() {
        const select = document.getElementById('corporate-invoice-contract-select');
        const contractId = select ? select.value : (this.contracts[0] ? this.contracts[0].id : null);
        const contract = this.contracts.find(c => c.id === contractId) || this.contracts[0];
        if (!contract) {
            Utils.showToast('يرجى تحديد شركة متعاقدة أولاً', 'warning');
            return;
        }
        if (!window.Reports) {
            Utils.showToast('جاري تحميل محرك التقارير...', 'info');
            return;
        }

        const appts = this.financialRecords.filter(r => r.payment_type === 'corporate' && r.status !== 'voided');
        const matchingAppts = appts.filter(r => r.contract_name === contract.name);
        const finalAppts = matchingAppts.length > 0 ? matchingAppts : appts;

        Reports.exportCorporateClaimToExcel(contract, finalAppts, `INV-CORP-${Date.now().toString().slice(-6)}`);
    },

    printCorporateClaim() {
        const select = document.getElementById('corporate-invoice-contract-select');
        const contractId = select ? select.value : (this.contracts[0] ? this.contracts[0].id : null);
        const contract = this.contracts.find(c => c.id === contractId) || this.contracts[0];
        if (!contract) {
            Utils.showToast('يرجى تحديد شركة متعاقدة أولاً', 'warning');
            return;
        }
        if (!window.Reports) {
            Utils.showToast('جاري تحميل محرك التقارير...', 'info');
            return;
        }

        const appts = this.financialRecords.filter(r => r.payment_type === 'corporate' && r.status !== 'voided');
        const matchingAppts = appts.filter(r => r.contract_name === contract.name);
        const finalAppts = matchingAppts.length > 0 ? matchingAppts : appts;

        Reports.printCorporateClaimPDF(contract, finalAppts, `INV-CORP-${Date.now().toString().slice(-6)}`);
    },

    bindEvents() {
        // تأكيد إلغاء الحركة المالية
        const voidForm = document.getElementById('void-form');
        if (voidForm) {
            voidForm.onsubmit = (e) => {
                e.preventDefault();
                const recordId = document.getElementById('void-record-id').value;
                const reason = document.getElementById('void-reason-input').value.trim();

                const rec = this.financialRecords.find(r => r.id === recordId);
                if (rec) {
                    rec.status = 'voided';
                    this.auditLogs.unshift({
                        timestamp: new Date().toLocaleString('ar-EG'),
                        action_type: 'إلغاء إجراء كشف (VOID)',
                        authorized_by: this.currentAccountant ? this.currentAccountant.full_name : 'المحاسب المالي',
                        reason: reason,
                        notes: `تم إلغاء الكشف #${recordId.slice(-6)} بقيمة ${rec.gross_amount} ج.م`
                    });

                    Utils.showToast(`تم إلغاء الحركة وتوثيق سبب الإلغاء في السجل الرقابي`, 'success');
                    document.getElementById('void-modal').classList.add('hidden');
                    this.renderFinancialTable();
                    this.renderAuditLogsTable();
                    this.updateFinancialKPIs();
                }
            };
        }

        // تأكيد تعديل الحركة المالية
        const editForm = document.getElementById('edit-form');
        if (editForm) {
            editForm.onsubmit = (e) => {
                e.preventDefault();
                const recordId = document.getElementById('edit-record-id').value;
                const newGross = parseFloat(document.getElementById('edit-gross-amount').value || 0);
                const newPaid = parseFloat(document.getElementById('edit-patient-paid').value || 0);
                const reason = document.getElementById('edit-reason-input').value.trim();

                const rec = this.financialRecords.find(r => r.id === recordId);
                if (rec) {
                    const prevAmount = rec.gross_amount;
                    rec.gross_amount = newGross;
                    rec.patient_paid = newPaid;

                    this.auditLogs.unshift({
                        timestamp: new Date().toLocaleString('ar-EG'),
                        action_type: 'تعديل قيمة مالية (EDIT)',
                        authorized_by: this.currentAccountant ? this.currentAccountant.full_name : 'المحاسب المالي',
                        reason: reason,
                        notes: `تعديل من ${prevAmount} ج.م إلى ${newGross} ج.م`
                    });

                    Utils.showToast(`تم تعديل القيمة وتوثيق العملية في سجل التدقيق المالي`, 'success');
                    document.getElementById('edit-modal').classList.add('hidden');
                    this.renderFinancialTable();
                    this.renderAuditLogsTable();
                    this.updateFinancialKPIs();
                }
            };
        }
    },

    getMockFinancialRecords() {
        return [
            { id: 'rec_1001', patient_name: 'أحمد سعيد عبد الله', doctor_name: 'د. أحمد الشناوي', date: '2026-11-14', payment_type: 'cash', gross_amount: 250, discount_amount: 0, patient_paid: 250, company_claim: 0, status: 'confirmed' },
            { id: 'rec_1002', patient_name: 'هالة محمود مرسي', doctor_name: 'د. سارة محمود', date: '2026-11-14', payment_type: 'corporate', contract_name: 'شركة مصر للتأمين', gross_amount: 300, discount_amount: 60, patient_paid: 60, company_claim: 180, status: 'confirmed' },
            { id: 'rec_1003', patient_name: 'محمود عبد العزيز', doctor_name: 'د. كريم عبد العزيز', date: '2026-11-14', payment_type: 'corporate', contract_name: 'نقابة المهندسين', gross_amount: 250, discount_amount: 62.5, patient_paid: 50, company_claim: 137.5, status: 'confirmed' },
            { id: 'rec_1004', patient_name: 'سارة خالد النجار', doctor_name: 'د. أحمد الشناوي', date: '2026-11-14', payment_type: 'cash', gross_amount: 200, discount_amount: 0, patient_paid: 200, company_claim: 0, status: 'confirmed' },
            { id: 'rec_1005', patient_name: 'طارق حسام مصطفى', doctor_name: 'د. سارة محمود', date: '2026-11-14', payment_type: 'corporate', contract_name: 'بتروتريد للخدمات البترولية', gross_amount: 350, discount_amount: 105, patient_paid: 70, company_claim: 175, status: 'confirmed' }
        ];
    },

    getMockContracts() {
        return [
            { id: 'c1', name: 'شركة مصر للتأمين', discount_percentage: 20, patient_copay_percentage: 20 },
            { id: 'c2', name: 'نقابة المهندسين', discount_percentage: 25, patient_copay_percentage: 20 },
            { id: 'c3', name: 'بتروتريد للخدمات البترولية', discount_percentage: 30, patient_copay_percentage: 20 },
            { id: 'c4', name: 'أكسا للتأمين الطبي (AXA)', discount_percentage: 15, patient_copay_percentage: 10 }
        ];
    },

    getMockAuditLogs() {
        return [
            { timestamp: '14/11/2026 11:30 ص', action_type: 'تعديل قيمة مالية (EDIT)', authorized_by: 'المحاسب المالي', reason: 'تصحيح خطأ استعلام كشف استشاري', notes: 'تعديل من 300 إلى 250 ج.م' },
            { timestamp: '14/11/2026 10:15 ص', action_type: 'إلغاء إجراء كشف (VOID)', authorized_by: 'المدير العام', reason: 'إلغاء حجز لمريض غادر قبل الكشف مع استرداد المبلغ', notes: 'الكشف #rec_982' }
        ];
    }
};

window.AccountantApp = AccountantApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => AccountantApp.init());
    } else {
        AccountantApp.init();
    }
}
