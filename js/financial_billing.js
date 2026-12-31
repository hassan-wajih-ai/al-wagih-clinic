/**
 * محرك فواتير ومطالبات التحصيل (كاش / شركات) + التحصيل والتعديل + التقارير اليومية والشهرية المخصصة
 * مشترك بين: لوحة المحاسب / المدير المالي (Accountant) ولوحة مدير العيادة (Admin)
 * Al Wagih / Physio Expert Financial Billing & Custom Reports Suite v1.0
 */

const FinancialBilling = {
    _dataProvider: null,
    _onDataMutated: null,
    _cachedCases: [],
    _cachedExpenses: [],
    _cachedDaily: [],
    _selectedIds: new Set(),

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    /**
     * ربط مزوّد البيانات (من AccountantApp أو ClinicAdminApp أو SheetsSync)
     */
    registerContext(providerFn, onMutatedFn) {
        this._dataProvider = providerFn;
        this._onDataMutated = onMutatedFn;
    },

    _normalizeCase(raw, idx) {
        const amount = Number(raw.gross_amount !== undefined ? raw.gross_amount : (raw.amount || 0));
        const discount = Number(raw.discount_amount || 0);
        const payMethod = String(raw.payment_method_label || raw.payment_method || (raw.payment_type === 'corporate' ? (raw.contract_name || 'شركات (تعاقد)') : 'كاش')).trim();
        const isCorp = raw.payment_type === 'corporate' || payMethod.includes('تعاقد') || payMethod.includes('شرك') || payMethod.includes('تأمين') || Boolean(raw.contract_name);
        const contractName = raw.contract_name || (isCorp ? payMethod.replace(/^تعاقد\s*[-–]\s*/, '').trim() : '');
        const paid = raw.patient_paid !== undefined
            ? Number(raw.patient_paid)
            : (raw.patient_paid_amount !== undefined ? Number(raw.patient_paid_amount) : (isCorp ? 0 : Math.max(0, amount - discount)));
        const companyClaim = raw.company_claim !== undefined
            ? Number(raw.company_claim)
            : (raw.company_claim_amount !== undefined ? Number(raw.company_claim_amount) : (isCorp ? Math.max(0, amount - discount - paid) : 0));
        const remaining = raw.remaining_balance !== undefined
            ? Number(raw.remaining_balance)
            : Math.max(0, amount - discount - paid - companyClaim);

        return {
            id: String(raw.id || raw.booking_code || ('rec_' + idx)),
            booking_code: String(raw.booking_code || raw.id || ('PE-' + (idx + 1))),
            patient_id: raw.patient_id || '',
            patient_name: String(raw.patient_name || (raw.patient ? raw.patient.full_name : '') || 'مريض').trim(),
            patient_phone: String(raw.patient_phone || (raw.patient ? raw.patient.phone : '') || '—').trim(),
            doctor_name: String(raw.exam_doctor || raw.doctor_name || 'د. مؤمن البحيري').trim(),
            supervising_doctor: String(raw.supervising_doctor || raw.exam_doctor || raw.doctor_name || '').trim(),
            procedure_name: String(raw.procedure_name || raw.procedure_notes || 'جلسة').trim(),
            date: String(raw.date || new Date().toISOString().split('T')[0]).slice(0, 10),
            payment_type: isCorp ? 'corporate' : 'cash',
            payment_method_label: payMethod,
            contract_name: contractName,
            gross_amount: amount,
            discount_amount: discount,
            patient_paid: paid,
            company_claim: companyClaim,
            remaining_balance: remaining,
            status: raw.status || 'confirmed',
            admin_notes: raw.admin_notes || '',
            _raw: raw
        };
    },

    async _ensureFreshData() {
        let cases = [];
        let expenses = [];
        let daily = [];

        if (typeof this._dataProvider === 'function') {
            const ctx = this._dataProvider() || {};
            if (Array.isArray(ctx.cases) && ctx.cases.length > 0) cases = ctx.cases;
            if (Array.isArray(ctx.expenses)) expenses = ctx.expenses;
            if (Array.isArray(ctx.daily)) daily = ctx.daily;
        }

        // دمج مع كاش/شيت جوجل أو localStorage المعزول للفرع الحالي
        if (cases.length === 0) {
            try {
                const rawAppts = localStorage.getItem(this._k('alwagih_appointments'));
                if (rawAppts) cases = JSON.parse(rawAppts) || [];
            } catch (e) {}
        }

        if ((cases.length === 0 || expenses.length === 0) && typeof SheetsSync !== 'undefined') {
            try {
                // قراءة فورية من الكاش أولاً لمنع تعليق فتح النوافذ عند بطء أو انقطاع الإنترنت
                const cachedRaw = localStorage.getItem(this._k(SheetsSync.BUNDLE_CACHE_KEY || 'alwagih_gsheet_full_bundle_v3'));
                if (cachedRaw) {
                    const cachedBundle = JSON.parse(cachedRaw);
                    if (cachedBundle) {
                        if (cases.length === 0 && cachedBundle.cases) cases = cachedBundle.cases;
                        if (expenses.length === 0 && cachedBundle.expenses) expenses = cachedBundle.expenses;
                        if (daily.length === 0 && cachedBundle.dailyBreakdown) daily = cachedBundle.dailyBreakdown;
                    }
                }
                if (cases.length === 0 && expenses.length === 0) {
                    const bundle = await Promise.race([
                        SheetsSync.fetchAllClinicData(),
                        new Promise(resolve => setTimeout(() => resolve(null), 2200))
                    ]);
                    if (bundle) {
                        if (cases.length === 0 && bundle.cases) cases = bundle.cases;
                        if (expenses.length === 0 && bundle.expenses) expenses = bundle.expenses;
                        if (daily.length === 0 && bundle.dailyBreakdown) daily = bundle.dailyBreakdown;
                    }
                }
            } catch (e) {}
        }

        this._cachedCases = cases.map((c, i) => this._normalizeCase(c, i));
        this._cachedExpenses = (expenses || []).map((e, i) => ({
            id: e.id || ('exp_' + i),
            date: String(e.date || '').slice(0, 10),
            description: String(e.description || 'مصروف').trim(),
            amount: Number(e.amount || 0),
            notes: String(e.notes || '').trim()
        }));
        this._cachedDaily = daily || [];
        return { cases: this._cachedCases, expenses: this._cachedExpenses, daily: this._cachedDaily };
    },

    _classifyProcedure(procStr) {
        const s = String(procStr || '').trim();
        if (s.includes('كشف') && s.includes('جلس')) return 'exam_and_session';
        if (s.includes('متابع') && s.includes('جلس')) return 'followup_and_session';
        if (s.includes('استشار')) return 'consultation';
        if (s.includes('متابع')) return 'followup';
        if (s.includes('كشف')) return 'exam';
        if (s.includes('جلس') || s.includes('ليزر') || s.includes('موجات') || s.includes('تأهيل') || s.includes('علاج')) return 'session';
        return 'other';
    },

    _getClinicInfo() {
        if (typeof CenterBranding !== 'undefined' && typeof CenterBranding.getIdentity === 'function') {
            const cb = CenterBranding.getIdentity();
            return {
                name: cb.centerName || 'مجمع الوجيه الطبي التخصصي',
                address: cb.address || 'الإسكندرية، سموحة',
                phone: cb.phone || '01000402463 - 034299727',
                branchName: cb.branchName || ''
            };
        }
        const branch = (typeof BranchManager !== 'undefined' && BranchManager.getActiveBranch) ? BranchManager.getActiveBranch() : null;
        if (branch && !branch.isMain) {
            return {
                name: branch.clinicName || `مجمع الوجيه الطبي — ${branch.name}`,
                address: branch.address || 'الإسكندرية',
                phone: branch.phone || '01000402463',
                branchName: branch.name
            };
        }
        return (typeof SheetsSync !== 'undefined' && SheetsSync.getCachedClinicInfo)
            ? SheetsSync.getCachedClinicInfo()
            : { name: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
    },

    _getActorName() {
        const p = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        return p ? (p.full_name || p.role_label || 'المحاسب المالي') : 'المحاسب المالي';
    },

    // =========================================================================
    // 1. استوديو فواتير ومطالبات التحصيل الكاملة (باسم المريض أو الشركة — كاش / شركات)
    // =========================================================================
    async openCollectionInvoiceModal(opts = {}) {
        await this._ensureFreshData();

        let modal = document.getElementById('fb-collection-invoice-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'fb-collection-invoice-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const patients = Array.from(new Set(this._cachedCases.map(c => c.patient_name).filter(Boolean))).sort();
        const companiesSet = new Set(
            (typeof CatalogManager !== 'undefined' && CatalogManager.getContracts)
                ? CatalogManager.getContracts().map(c => c.name)
                : ['شركة مصر للتأمين', 'نقابة المهندسين', 'بتروتريد للخدمات البترولية', 'أكسا للتأمين الطبي (AXA)']
        );
        this._cachedCases.forEach(c => { if (c.contract_name) companiesSet.add(c.contract_name); });
        const companies = Array.from(companiesSet);

        const defaultMode = opts.mode || 'cash_patient';
        const defaultPatient = opts.patientName || '';
        const defaultCompany = opts.companyName || '';
        const invPrefix = defaultMode === 'corporate_claim' ? 'CLM' : 'INV';
        const invNo = `${invPrefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <!-- Header -->
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center text-xl shadow-md">🧾</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">استوديو فواتير ومطالبات التحصيل الرسمية (باسم المريض أو الشركة — كاش / تعاقدات)</h3>
                            <p class="text-[11px] text-slate-500">فلتر باسم المريض أو الشركة والفترة، حدد الحالات، وحصّل أو اطبع فورمة التحصيل الرسمية A4 أو صدّرها Excel</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('fb-collection-invoice-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 font-bold">✕</button>
                </div>

                <!-- Filters Panel -->
                <div class="py-3 space-y-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                        <div class="lg:col-span-2">
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">نوع فورمة الفاتورة / المطالبة:</label>
                            <select id="fb-inv-mode" onchange="FinancialBilling._onInvoiceFilterChange()" class="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-slate-950 font-black text-xs">
                                <option value="cash_patient" ${defaultMode === 'cash_patient' ? 'selected' : ''}>💵 فاتورة تحصيل نقدي (كاش — باسم المريض)</option>
                                <option value="corporate_claim" ${defaultMode === 'corporate_claim' ? 'selected' : ''}>🏢 مطالبة وفاتورة تحصيل شركات (باسم الشركة)</option>
                                <option value="all_statement" ${defaultMode === 'all_statement' ? 'selected' : ''}>📋 كشف وفاتورة تحصيل شاملة (كاش + شركات)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">فلتر باسم المريض:</label>
                            <input type="text" id="fb-filter-patient" list="fb-patients-dl" value="${defaultPatient}" oninput="FinancialBilling._onInvoiceFilterChange()" placeholder="اكتب أو اختر اسم المريض..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold text-xs">
                            <datalist id="fb-patients-dl">${patients.map(p => `<option value="${p.replace(/"/g, '&quot;')}"></option>`).join('')}</datalist>
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">فلتر باسم الشركة / التعاقد:</label>
                            <input type="text" id="fb-filter-company" list="fb-companies-dl" value="${defaultCompany}" oninput="FinancialBilling._onInvoiceFilterChange()" placeholder="اختر أو اكتب الشركة..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold text-xs">
                            <datalist id="fb-companies-dl">${companies.map(c => `<option value="${c.replace(/"/g, '&quot;')}"></option>`).join('')}</datalist>
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">من تاريخ:</label>
                            <input type="date" id="fb-filter-from" onchange="FinancialBilling._onInvoiceFilterChange()" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">إلى تاريخ:</label>
                            <input type="date" id="fb-filter-to" onchange="FinancialBilling._onInvoiceFilterChange()" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div class="sm:col-span-4">
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">الاسم المطبوع على الفورمة (باسم المريض أو الشركة):</label>
                            <input type="text" id="fb-custom-recipient" placeholder="يُملأ تلقائياً من الفلتر أو اكتب اسماً رسمياً..." class="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block text-[10px] font-bold text-slate-500 mb-1">رقم الفاتورة / المطالبة:</label>
                            <input type="text" id="fb-invoice-no" value="${invNo}" class="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold text-xs">
                        </div>
                        <div class="sm:col-span-6 flex flex-wrap items-center justify-end gap-2">
                            <button type="button" onclick="FinancialBilling._selectAllFilteredInvoiceRows(true)" class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold">☑ تحديد الكل</button>
                            <button type="button" onclick="FinancialBilling._selectAllFilteredInvoiceRows(false)" class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold">☐ إلغاء التحديد</button>
                            <button type="button" onclick="FinancialBilling.exportFilteredInvoiceExcel()" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">📗 تصدير Excel</button>
                            <button type="button" onclick="FinancialBilling.printOfficialCollectionForm()" class="btn-press px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 text-white text-xs font-black shadow-md flex items-center gap-1.5">
                                <span>🖨️</span> <span>طباعة فورمة فاتورة / مطالبة التحصيل</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Live Summary KPIs -->
                <div id="fb-inv-summary-bar" class="grid grid-cols-2 sm:grid-cols-5 gap-2 py-2.5 text-center shrink-0"></div>

                <!-- Filtered Cases Table -->
                <div class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="py-2 px-2.5 w-10 text-center">✓</th>
                                <th class="py-2 px-2.5">التاريخ / الكود</th>
                                <th class="py-2 px-2.5">اسم المريض</th>
                                <th class="py-2 px-2.5">النوع / الشركة</th>
                                <th class="py-2 px-2.5">الإجراء والطبيب</th>
                                <th class="py-2 px-2.5">القيمة</th>
                                <th class="py-2 px-2.5">المدفوع</th>
                                <th class="py-2 px-2.5">متبقي / مطالبة</th>
                                <th class="py-2 px-2.5 text-center">تحصيل / تعديل</th>
                            </tr>
                        </thead>
                        <tbody id="fb-inv-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        this._selectedIds = new Set();
        this._onInvoiceFilterChange(true);
    },

    _getFilteredInvoiceCases() {
        const mode = document.getElementById('fb-inv-mode')?.value || 'all_statement';
        const qPatient = (document.getElementById('fb-filter-patient')?.value || '').toLowerCase().trim();
        const qCompany = (document.getElementById('fb-filter-company')?.value || '').toLowerCase().trim();
        const fromDate = document.getElementById('fb-filter-from')?.value || '';
        const toDate = document.getElementById('fb-filter-to')?.value || '';

        return this._cachedCases.filter(c => {
            if (c.status === 'voided' || c.status === 'cancelled') return false;
            if (mode === 'cash_patient' && c.payment_type === 'corporate') return false;
            if (mode === 'corporate_claim' && c.payment_type !== 'corporate') return false;
            if (qPatient && !c.patient_name.toLowerCase().includes(qPatient) && !c.booking_code.toLowerCase().includes(qPatient)) return false;
            if (qCompany) {
                const compStr = (c.contract_name + ' ' + c.payment_method_label).toLowerCase();
                if (!compStr.includes(qCompany)) return false;
            }
            if (fromDate && c.date && c.date < fromDate) return false;
            if (toDate && c.date && c.date > toDate) return false;
            return true;
        });
    },

    _onInvoiceFilterChange(autoSelectAll = false) {
        const list = this._getFilteredInvoiceCases();
        if (autoSelectAll || this._selectedIds.size === 0) {
            this._selectedIds = new Set(list.slice(0, 150).map(c => c.id));
        }

        // تحديث الاسم المطبوع تلقائياً إذا لم يُعدل يدوياً
        const mode = document.getElementById('fb-inv-mode')?.value || 'cash_patient';
        const qPatient = (document.getElementById('fb-filter-patient')?.value || '').trim();
        const qCompany = (document.getElementById('fb-filter-company')?.value || '').trim();
        const recipEl = document.getElementById('fb-custom-recipient');
        if (recipEl) {
            if (mode === 'corporate_claim' && qCompany) recipEl.value = qCompany;
            else if (qPatient) recipEl.value = qPatient;
            else if (qCompany) recipEl.value = qCompany;
            else if (list.length === 1) recipEl.value = mode === 'corporate_claim' ? (list[0].contract_name || list[0].patient_name) : list[0].patient_name;
        }

        this._renderInvoiceTableAndSummary(list);
    },

    _selectAllFilteredInvoiceRows(selectAll) {
        const list = this._getFilteredInvoiceCases();
        if (selectAll) this._selectedIds = new Set(list.slice(0, 300).map(c => c.id));
        else this._selectedIds = new Set();
        this._renderInvoiceTableAndSummary(list);
    },

    _toggleInvoiceRow(id, checked) {
        if (checked) this._selectedIds.add(id);
        else this._selectedIds.delete(id);
        this._renderInvoiceSummaryOnly(this._getFilteredInvoiceCases());
    },

    _getSelectedInvoiceCases(filteredList) {
        const list = filteredList || this._getFilteredInvoiceCases();
        const picked = list.filter(c => this._selectedIds.has(c.id));
        return picked.length > 0 ? picked : list.slice(0, 150);
    },

    _renderInvoiceSummaryOnly(filteredList) {
        const bar = document.getElementById('fb-inv-summary-bar');
        if (!bar) return;
        const selected = this._getSelectedInvoiceCases(filteredList);
        const totGross = selected.reduce((s, c) => s + c.gross_amount, 0);
        const totDisc = selected.reduce((s, c) => s + c.discount_amount, 0);
        const totPaid = selected.reduce((s, c) => s + c.patient_paid, 0);
        const totDue = selected.reduce((s, c) => s + c.company_claim + c.remaining_balance, 0);

        bar.innerHTML = `
            <div class="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span class="text-[10px] font-bold text-slate-500 block">الحالات المختارة</span>
                <strong class="text-sm font-mono font-black">${selected.length} / ${filteredList.length}</strong>
            </div>
            <div class="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                <span class="text-[10px] font-bold text-sky-700 dark:text-sky-300 block">إجمالي القيمة</span>
                <strong class="text-sm font-mono font-black text-sky-800 dark:text-sky-200">${totGross.toLocaleString()} ج.م</strong>
            </div>
            <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span class="text-[10px] font-bold text-amber-700 dark:text-amber-300 block">إجمالي الخصم</span>
                <strong class="text-sm font-mono font-black text-amber-800 dark:text-amber-200">${totDisc.toLocaleString()} ج.م</strong>
            </div>
            <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <span class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block">المحصل نقداً</span>
                <strong class="text-sm font-mono font-black text-emerald-800 dark:text-emerald-200">${totPaid.toLocaleString()} ج.م</strong>
            </div>
            <div class="p-2.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                <span class="text-[10px] font-bold text-purple-700 dark:text-purple-300 block">المستحق / المطالبة</span>
                <strong class="text-sm font-mono font-black text-purple-800 dark:text-purple-200">${totDue.toLocaleString()} ج.م</strong>
            </div>
        `;
    },

    _renderInvoiceTableAndSummary(list) {
        this._renderInvoiceSummaryOnly(list);
        const tbody = document.getElementById('fb-inv-tbody');
        if (!tbody) return;

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-slate-400">لا توجد حالات مطابقة للفلتر المختار — جرّب تغيير نوع الفاتورة أو اسم المريض/الشركة</td></tr>`;
            return;
        }

        tbody.innerHTML = list.slice(0, 150).map(c => {
            const checked = this._selectedIds.has(c.id);
            const due = c.company_claim + c.remaining_balance;
            const safeId = c.id.replace(/'/g, "\\'");
            return `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2 px-2.5 text-center">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="FinancialBilling._toggleInvoiceRow('${safeId}', this.checked)" class="w-4 h-4 rounded text-emerald-600">
                </td>
                <td class="py-2 px-2.5 font-mono text-[11px]">
                    <div class="font-bold text-sky-700 dark:text-sky-400">${c.booking_code}</div>
                    <div class="text-slate-400">${c.date}</div>
                </td>
                <td class="py-2 px-2.5">
                    <div class="font-bold text-slate-900 dark:text-white">${c.patient_name}</div>
                    <div class="text-[10px] font-mono text-slate-400">${c.patient_phone}</div>
                </td>
                <td class="py-2 px-2.5">
                    ${c.payment_type === 'corporate'
                        ? `<span class="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 text-[10px] font-bold">🏢 ${c.contract_name || 'شركات'}</span>`
                        : `<span class="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">💵 ${c.payment_method_label || 'كاش'}</span>`}
                </td>
                <td class="py-2 px-2.5">
                    <div class="font-bold text-slate-800 dark:text-slate-200">${c.procedure_name}</div>
                    <div class="text-[10px] text-slate-500">${c.doctor_name}</div>
                </td>
                <td class="py-2 px-2.5 font-mono font-bold">${c.gross_amount.toLocaleString()} ج.م</td>
                <td class="py-2 px-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">${c.patient_paid.toLocaleString()} ج.م</td>
                <td class="py-2 px-2.5 font-mono font-bold ${due > 0 ? 'text-rose-600' : 'text-slate-400'}">${due.toLocaleString()} ج.م</td>
                <td class="py-2 px-2.5 text-center">
                    <button type="button" onclick="FinancialBilling.openCollectAndEditModal('${safeId}')" class="btn-press px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold">💰 تحصيل / تعديل</button>
                </td>
            </tr>`;
        }).join('');
    },

    printOfficialCollectionForm() {
        const list = this._getFilteredInvoiceCases();
        const items = this._getSelectedInvoiceCases(list);
        if (items.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ لا توجد حالات محددة لطباعة الفاتورة', 'warning');
            return;
        }

        const mode = document.getElementById('fb-inv-mode')?.value || 'cash_patient';
        const recipient = (document.getElementById('fb-custom-recipient')?.value || '').trim()
            || (mode === 'corporate_claim' ? (items[0].contract_name || 'شركة / جهة تعاقد') : (items.length === 1 ? items[0].patient_name : 'عملاء النقدي — كشف تحصيل'));
        const invNo = (document.getElementById('fb-invoice-no')?.value || '').trim() || ('INV-' + Date.now().toString().slice(-6));
        const fromDate = document.getElementById('fb-filter-from')?.value || items[items.length - 1]?.date || '—';
        const toDate = document.getElementById('fb-filter-to')?.value || items[0]?.date || '—';
        const clinic = this._getClinicInfo();
        const actor = this._getActorName();

        const isCorpForm = mode === 'corporate_claim';
        const formTitleAr = isCorpForm
            ? 'مطالبة وفاتورة تحصيل رسمية للشركات والهيئات المتعاقدة'
            : (mode === 'cash_patient' ? 'فاتورة تحصيل نقدي رسمية (كاش)' : 'كشف وفاتورة تحصيل مالية شاملة');
        const formTitleEn = isCorpForm ? 'OFFICIAL CORPORATE COLLECTION CLAIM & INVOICE' : 'OFFICIAL PATIENT COLLECTION INVOICE';

        const totGross = items.reduce((s, c) => s + c.gross_amount, 0);
        const totDisc = items.reduce((s, c) => s + c.discount_amount, 0);
        const totPaid = items.reduce((s, c) => s + c.patient_paid, 0);
        const totClaim = items.reduce((s, c) => s + c.company_claim, 0);
        const totRem = items.reduce((s, c) => s + c.remaining_balance, 0);
        const netRequired = isCorpForm ? (totClaim > 0 ? totClaim : Math.max(0, totGross - totDisc)) : Math.max(0, totGross - totDisc);

        const win = window.open('', '_blank');
        if (!win) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى السماح بالنوافذ المنبثقة (Popups) للطباعة', 'warning');
            return;
        }

        const accent = isCorpForm ? '#4338ca' : '#0f766e';
        const lightBg = isCorpForm ? '#eef2ff' : '#f0fdfa';

        win.document.write(`<!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>${formTitleAr} — ${recipient}</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; padding: 24px; color: #0f172a; background: #fff; }
                .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid ${accent}; padding-bottom: 14px; margin-bottom: 16px; }
                .title-banner { background: ${accent}; color: #fff; text-align: center; padding: 10px 14px; border-radius: 10px; margin-bottom: 16px; }
                .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: ${lightBg}; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px; font-size: 12px; margin-bottom: 16px; }
                table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 18px; }
                th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: right; }
                th { background: #0f172a; color: #fff; font-weight: 700; }
                tr:nth-child(even) td { background: #f8fafc; }
                .totals-box { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 14px; border: 2px solid ${accent}; background: ${lightBg}; border-radius: 12px; margin-bottom: 24px; }
                .sigs { display: flex; justify-content: space-between; align-items: flex-end; padding-top: 18px; border-top: 2px dashed #cbd5e1; font-size: 12px; margin-top: 24px; }
                .stamp { width: 115px; height: 115px; border: 2px dashed ${accent}; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; color: ${accent}; font-size: 10px; font-weight: 800; text-align: center; }
                @media print { body { padding: 10px; } }
            </style>
        </head>
        <body>
            <div class="header">
                <div style="display:flex;align-items:center;gap:12px;">
                    <img src="../../assets/logo-mark.svg" style="width:58px;height:58px;border-radius:12px;" alt="logo">
                    <div>
                        <h2 style="margin:0;color:${accent};font-size:18px;">${clinic.name}</h2>
                        <div style="font-size:11px;color:#475569;">📍 ${clinic.address} • 📞 ${clinic.phone}</div>
                    </div>
                </div>
                <div style="text-align:left;font-size:11px;font-family:monospace;">
                    <div><strong>رقم المستند:</strong> ${invNo}</div>
                    <div><strong>تاريخ الإصدار:</strong> ${new Date().toLocaleDateString('ar-EG')}</div>
                    <div><strong>عدد البنود:</strong> ${items.length} حالة</div>
                </div>
            </div>

            <div class="title-banner">
                <div style="font-size:16px;font-weight:900;">${formTitleAr}</div>
                <div style="font-size:10px;opacity:0.85;letter-spacing:1px;">${formTitleEn}</div>
            </div>

            <div class="meta-grid">
                <div style="grid-column: span 2;">
                    <span style="color:#64748b;font-size:10px;">${isCorpForm ? 'السادة / جهة التعاقد والشركة:' : 'السيد / المريض:'}</span><br>
                    <strong style="font-size:14px;color:${accent};">${recipient}</strong>
                </div>
                <div>
                    <span style="color:#64748b;font-size:10px;">نوع التحصيل:</span><br>
                    <strong>${isCorpForm ? '🏢 تحصيل شركات / تعاقد' : (mode === 'cash_patient' ? '💵 تحصيل نقدي (كاش)' : '📋 تحصيل شامل')}</strong>
                </div>
                <div>
                    <span style="color:#64748b;font-size:10px;">الفترة المشمولة:</span><br>
                    <strong style="font-family:monospace;">${fromDate} ← ${toDate}</strong>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>م</th>
                        <th>التاريخ</th>
                        <th>الكود</th>
                        <th>اسم المريض</th>
                        <th>الطبيب</th>
                        <th>الإجراء / الجلسة</th>
                        <th>طريقة الدفع / الشركة</th>
                        <th>القيمة</th>
                        <th>الخصم</th>
                        <th>المدفوع</th>
                        <th>المستحق / المطالبة</th>
                    </tr>
                </thead>
                <tbody>
                    ${items.map((c, idx) => `
                        <tr>
                            <td>${idx + 1}</td>
                            <td style="font-family:monospace;">${c.date}</td>
                            <td style="font-family:monospace;font-weight:bold;">${c.booking_code}</td>
                            <td><strong>${c.patient_name}</strong></td>
                            <td>${c.doctor_name}</td>
                            <td>${c.procedure_name}</td>
                            <td>${c.payment_type === 'corporate' ? (c.contract_name || 'تعاقد') : (c.payment_method_label || 'كاش')}</td>
                            <td style="font-family:monospace;">${c.gross_amount.toLocaleString()} ج.م</td>
                            <td style="font-family:monospace;color:#b45309;">${c.discount_amount.toLocaleString()} ج.م</td>
                            <td style="font-family:monospace;color:#047857;font-weight:bold;">${c.patient_paid.toLocaleString()} ج.م</td>
                            <td style="font-family:monospace;color:${(c.company_claim + c.remaining_balance) > 0 ? '#be123c' : '#475569'};font-weight:bold;">${(c.company_claim + c.remaining_balance).toLocaleString()} ج.م</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>

            <div class="totals-box">
                <div><span style="font-size:10px;color:#64748b;">إجمالي القيمة قبل الخصم</span><br><strong style="font-size:15px;font-family:monospace;">${totGross.toLocaleString()} ج.م</strong></div>
                <div><span style="font-size:10px;color:#64748b;">إجمالي الخصومات</span><br><strong style="font-size:15px;font-family:monospace;color:#b45309;">-${totDisc.toLocaleString()} ج.م</strong></div>
                <div><span style="font-size:10px;color:#64748b;">إجمالي المحصل نقداً</span><br><strong style="font-size:15px;font-family:monospace;color:#047857;">${totPaid.toLocaleString()} ج.م</strong></div>
                <div><span style="font-size:10px;color:#64748b;">${isCorpForm ? 'صافي مطالبة الشركة المستحقة' : 'صافي الفاتورة / المتبقي'}</span><br><strong style="font-size:16px;font-family:monospace;color:${accent};">${isCorpForm ? netRequired.toLocaleString() : (totRem > 0 ? totRem.toLocaleString() : netRequired.toLocaleString())} ج.م</strong></div>
            </div>

            <div style="font-size:11px;color:#475569;background:#f8fafc;padding:10px 14px;border-radius:10px;border:1px solid #e2e8f0;">
                <strong>ملاحظات التحصيل:</strong> يُعتمد هذا المستند كفاتورة تحصيل ومطالبة رسمية صادرة من ${clinic.name}. يُرجى سداد القيمة المستحقة نقداً أو عبر التحويل البنكي / شيك باسم المركز.
            </div>

            <div class="sigs">
                <div style="text-align:center;">
                    <div style="font-weight:800;">إعداد: المحاسب المالي</div>
                    <div style="color:${accent};font-weight:700;margin-top:4px;">${actor}</div>
                    <div style="margin-top:18px;color:#94a3b8;">التوقيع: ........................</div>
                </div>
                <div style="text-align:center;">
                    <div style="font-weight:800;">اعتماد: مدير العيادة</div>
                    <div style="margin-top:26px;color:#94a3b8;">التوقيع: ........................</div>
                </div>
                <div style="text-align:center;">
                    <div style="font-weight:800;">توقيع المستلم (${isCorpForm ? 'مندوب الشركة' : 'المريض'})</div>
                    <div style="margin-top:26px;color:#94a3b8;">التوقيع: ........................</div>
                </div>
                <div class="stamp">
                    <span>خاتم الحسابات</span>
                    <span>CERTIFIED ERP</span>
                    <span>AL WAGIH ERP</span>
                </div>
            </div>
            <script>window.onload = function(){ window.print(); };</script>
        </body>
        </html>`);
        win.document.close();
    },

    exportFilteredInvoiceExcel() {
        const items = this._getSelectedInvoiceCases(this._getFilteredInvoiceCases());
        if (items.length === 0) return;
        const recipient = (document.getElementById('fb-custom-recipient')?.value || 'فاتورة_تحصيل').trim();
        const headers = ['التاريخ', 'كود الحجز', 'اسم المريض', 'الهاتف', 'الطبيب', 'الإجراء', 'الدفع / الشركة', 'القيمة', 'الخصم', 'المدفوع كاش', 'مطالبة الشركة', 'المتبقي'];
        const rows = items.map(c => [
            c.date, c.booking_code, c.patient_name, c.patient_phone, c.doctor_name, c.procedure_name,
            c.payment_type === 'corporate' ? (c.contract_name || 'شركات') : c.payment_method_label,
            c.gross_amount, c.discount_amount, c.patient_paid, c.company_claim, c.remaining_balance
        ]);
        this._downloadCSV(`${recipient}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    },

    // =========================================================================
    // 2. نافذة التحصيل والتعديل للمحاسب ومدير العيادة (مع التوثيق والتسميع بالشيت)
    // =========================================================================
    async openCollectAndEditModal(recordId) {
        await this._ensureFreshData();
        const rec = this._cachedCases.find(c => c.id === recordId || c.booking_code === recordId);
        if (!rec) {
            if (typeof Utils !== 'undefined') Utils.showToast('لم يتم العثور على الحركة المطلوبة', 'warning');
            return;
        }

        let modal = document.getElementById('fb-collect-edit-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'fb-collect-edit-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const esc = (v) => String(v ?? '').replace(/"/g, '&quot;');
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                        <h4 class="font-black text-slate-900 dark:text-white text-sm">💰 تحصيل وتعديل الحركة المالية — ${esc(rec.patient_name)}</h4>
                        <p class="text-[11px] text-slate-500 font-mono">كود: ${esc(rec.booking_code)} • تاريخ: ${esc(rec.date)}</p>
                    </div>
                    <button type="button" onclick="document.getElementById('fb-collect-edit-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <form id="fb-ce-form" onsubmit="FinancialBilling.submitCollectAndEdit(event)" class="space-y-3 text-xs">
                    <input type="hidden" id="fb-ce-id" value="${esc(rec.id)}">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold mb-1">اسم المريض</label>
                            <input type="text" id="fb-ce-patient" value="${esc(rec.patient_name)}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">نوع الإجراء / الجلسة</label>
                            <input type="text" id="fb-ce-proc" value="${esc(rec.procedure_name)}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold mb-1">نوع التحصيل / السداد</label>
                            <select id="fb-ce-paytype" onchange="FinancialBilling._recalcCollectForm()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                                <option value="cash" ${rec.payment_type !== 'corporate' ? 'selected' : ''}>💵 نقدي (كاش / فيزا / محفظة)</option>
                                <option value="corporate" ${rec.payment_type === 'corporate' ? 'selected' : ''}>🏢 تعاقد شركات / تأمين</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">اسم الشركة (في حالة التعاقد)</label>
                            <input type="text" id="fb-ce-company" value="${esc(rec.contract_name)}" placeholder="شركة مصر للتأمين / نقابة المهندسين..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                        </div>
                    </div>

                    <div class="grid grid-cols-4 gap-2 p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                        <div>
                            <label class="block text-[10px] font-bold mb-1">القيمة الإجمالية</label>
                            <input type="number" id="fb-ce-gross" min="0" value="${rec.gross_amount}" oninput="FinancialBilling._recalcCollectForm()" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">الخصم</label>
                            <input type="number" id="fb-ce-disc" min="0" value="${rec.discount_amount}" oninput="FinancialBilling._recalcCollectForm()" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-amber-700">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">المحصل (كاش)</label>
                            <input type="number" id="fb-ce-paid" min="0" value="${rec.patient_paid}" oninput="FinancialBilling._recalcCollectForm()" class="w-full px-2 py-1.5 rounded-lg border border-emerald-400 bg-white dark:bg-slate-900 font-mono font-black text-emerald-700">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">مطالبة / متبقي</label>
                            <input type="number" id="fb-ce-due" min="0" value="${rec.company_claim + rec.remaining_balance}" readonly class="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-100 dark:bg-slate-800 font-mono font-black text-rose-600">
                        </div>
                    </div>

                    <div class="flex items-center gap-2">
                        <button type="button" onclick="FinancialBilling._markFullCollectedInModal()" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 text-[11px] font-black">✅ تحصيل المبلغ بالكامل الآن (تصفير المتبقي)</button>
                        <select id="fb-ce-status" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold text-[11px]">
                            <option value="confirmed" ${rec.status === 'confirmed' ? 'selected' : ''}>مؤكد / معتمد</option>
                            <option value="completed" ${rec.status === 'completed' ? 'selected' : ''}>مكتمل وخالص</option>
                            <option value="pending" ${rec.status === 'pending' ? 'selected' : ''}>قيد الانتظار</option>
                        </select>
                    </div>

                    <div>
                        <label class="block font-bold mb-1">ملاحظة التحصيل / سبب التعديل (للسجل الرقابي) *</label>
                        <input type="text" id="fb-ce-reason" required value="تحصيل وتعديل مالي معتمد" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>

                    <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" onclick="document.getElementById('fb-collect-edit-modal').classList.add('hidden')" class="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold">إلغاء</button>
                        <button type="submit" class="btn-press px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">💾 حفظ التحصيل والتعديل وتسميعه بالشيت</button>
                    </div>
                </form>
            </div>
        `;
        modal.classList.remove('hidden');
    },

    _recalcCollectForm() {
        const gross = Number(document.getElementById('fb-ce-gross')?.value || 0);
        const disc = Number(document.getElementById('fb-ce-disc')?.value || 0);
        const paid = Number(document.getElementById('fb-ce-paid')?.value || 0);
        const due = Math.max(0, gross - disc - paid);
        const dueEl = document.getElementById('fb-ce-due');
        if (dueEl) dueEl.value = due;
    },

    _markFullCollectedInModal() {
        const gross = Number(document.getElementById('fb-ce-gross')?.value || 0);
        const disc = Number(document.getElementById('fb-ce-disc')?.value || 0);
        const paidEl = document.getElementById('fb-ce-paid');
        const statusEl = document.getElementById('fb-ce-status');
        if (paidEl) paidEl.value = Math.max(0, gross - disc);
        if (statusEl) statusEl.value = 'completed';
        this._recalcCollectForm();
    },

    async submitCollectAndEdit(e) {
        if (e) e.preventDefault();
        const id = document.getElementById('fb-ce-id')?.value || '';
        const rec = this._cachedCases.find(c => c.id === id || c.booking_code === id);
        if (!rec) return;

        const newPatient = document.getElementById('fb-ce-patient')?.value?.trim() || rec.patient_name;
        const newProc = document.getElementById('fb-ce-proc')?.value?.trim() || rec.procedure_name;
        const newPayType = document.getElementById('fb-ce-paytype')?.value || 'cash';
        const newCompany = document.getElementById('fb-ce-company')?.value?.trim() || '';
        const newGross = Number(document.getElementById('fb-ce-gross')?.value || 0);
        const newDisc = Number(document.getElementById('fb-ce-disc')?.value || 0);
        const newPaid = Number(document.getElementById('fb-ce-paid')?.value || 0);
        const due = Math.max(0, newGross - newDisc - newPaid);
        const newStatus = document.getElementById('fb-ce-status')?.value || 'confirmed';
        const reason = document.getElementById('fb-ce-reason')?.value?.trim() || 'تحصيل وتعديل مالي';

        const updatedFields = {
            patient_name: newPatient,
            procedure_name: newProc,
            payment_type: newPayType,
            contract_name: newPayType === 'corporate' ? (newCompany || 'شركات (تعاقد)') : '',
            payment_method_label: newPayType === 'corporate' ? `تعاقد - ${newCompany || 'شركة'}` : 'كاش',
            gross_amount: newGross,
            amount: newGross,
            discount_amount: newDisc,
            patient_paid: newPaid,
            patient_paid_amount: newPaid,
            company_claim: newPayType === 'corporate' ? due : 0,
            company_claim_amount: newPayType === 'corporate' ? due : 0,
            remaining_balance: newPayType === 'corporate' ? 0 : due,
            status: newStatus,
            admin_notes: `${reason} | بواسطة: ${this._getActorName()}`
        };

        Object.assign(rec, updatedFields);
        if (rec._raw) Object.assign(rec._raw, updatedFields);

        // حفظ في localStorage المعزول للفرع الحالي
        try {
            const apptKey = this._k('alwagih_appointments');
            const raw = localStorage.getItem(apptKey);
            const appts = raw ? JSON.parse(raw) : [];
            const idx = appts.findIndex(a => a.id === rec.id || a.booking_code === rec.booking_code);
            if (idx >= 0) appts[idx] = { ...appts[idx], ...updatedFields };
            else appts.unshift({ id: rec.id, booking_code: rec.booking_code, date: rec.date, doctor_name: rec.doctor_name, ...updatedFields });
            localStorage.setItem(apptKey, JSON.stringify(appts));
        } catch (err) {}

        // تسجيل في سجل التدقيق المالي المعزول للفرع
        const auditEntry = {
            timestamp: new Date().toLocaleString('ar-EG'),
            action_type: 'تحصيل وتعديل مالي (COLLECT/EDIT)',
            authorized_by: this._getActorName(),
            reason,
            notes: `${rec.booking_code} — ${newPatient}: القيمة ${newGross} ج.م | المحصل ${newPaid} ج.م | المتبقي/المطالبة ${due} ج.م`
        };
        try {
            const auditKey = this._k('alwagih_financial_audit_logs');
            const rawLog = localStorage.getItem(auditKey);
            const logs = rawLog ? JSON.parse(rawLog) : [];
            logs.unshift(auditEntry);
            localStorage.setItem(auditKey, JSON.stringify(logs.slice(0, 100)));
        } catch (err) {}

        // تسميع مباشر في شيت جوجل
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.syncCaseToSheet === 'function' && SheetsSync.canCurrentUserWrite()) {
            await SheetsSync.syncCaseToSheet({ ...rec, ...updatedFields }, 'confirm_booking');
        }

        document.getElementById('fb-collect-edit-modal')?.classList.add('hidden');
        if (typeof this._onDataMutated === 'function') this._onDataMutated(rec, auditEntry);
        if (document.getElementById('fb-collection-invoice-modal') && !document.getElementById('fb-collection-invoice-modal').classList.contains('hidden')) {
            this._onInvoiceFilterChange(false);
        }
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم حفظ التحصيل والتعديل (${newPatient}: ${newPaid.toLocaleString()} ج.م) وتوثيقه رقابياً!`, 'success');
        }
    },

    // =========================================================================
    // 3. أيقونة واستوديو طباعة التقرير اليومي أو الشهري المخصص (باختيارات المصروفات والحالات والجلسات والكشوفات والمتابعات)
    // =========================================================================
    async openCustomReportModal(defaultPeriod = 'monthly') {
        await this._ensureFreshData();

        let modal = document.getElementById('fb-custom-report-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'fb-custom-report-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const latestDate = (this._cachedCases[0] && this._cachedCases[0].date) || new Date().toISOString().split('T')[0];
        const latestMonth = latestDate.slice(0, 7);

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <!-- Header -->
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md">📊</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">طباعة تقرير يومي أو شهري مخصص (المصروفات + الحالات + الجلسات + الكشوفات + المتابعات)</h3>
                            <p class="text-[11px] text-slate-500">اختر اليوم أو الشهر ثم حدد العناصر التي تريد ظهورها في التقرير المطبوع</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('fb-custom-report-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <!-- Period Selection -->
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" id="fb-rep-tab-daily" onclick="FinancialBilling._switchReportPeriod('daily')" class="btn-press px-4 py-2 rounded-xl font-black text-xs ${defaultPeriod === 'daily' ? 'bg-sky-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'}">📅 تقرير يومي</button>
                        <button type="button" id="fb-rep-tab-weekly" onclick="FinancialBilling._switchReportPeriod('weekly')" class="btn-press px-4 py-2 rounded-xl font-black text-xs ${defaultPeriod === 'weekly' ? 'bg-sky-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'}">📆 تقرير أسبوعي</button>
                        <button type="button" id="fb-rep-tab-monthly" onclick="FinancialBilling._switchReportPeriod('monthly')" class="btn-press px-4 py-2 rounded-xl font-black text-xs ${defaultPeriod === 'monthly' ? 'bg-sky-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'}">🗓️ تقرير شهري</button>
                        <button type="button" id="fb-rep-tab-range" onclick="FinancialBilling._switchReportPeriod('range')" class="btn-press px-4 py-2 rounded-xl font-black text-xs ${defaultPeriod === 'range' ? 'bg-sky-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'}">📅 فترة مخصصة</button>
                        <button type="button" id="fb-rep-tab-all" onclick="FinancialBilling._switchReportPeriod('all')" class="btn-press px-4 py-2 rounded-xl font-black text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700">📚 إجمالي السجل بالكامل</button>
                    </div>
                    <input type="hidden" id="fb-rep-period-mode" value="${defaultPeriod}">

                    <div id="fb-rep-date-inputs" class="flex flex-wrap items-center gap-3">
                        <div id="fb-rep-daily-wrap" class="${defaultPeriod === 'daily' ? '' : 'hidden'} flex items-center gap-2">
                            <label class="font-bold">اختر اليوم:</label>
                            <input type="date" id="fb-rep-day" value="${latestDate}" onchange="FinancialBilling._refreshCustomReportPreview()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                        <div id="fb-rep-weekly-wrap" class="${defaultPeriod === 'weekly' ? '' : 'hidden'} flex items-center gap-2">
                            <label class="font-bold">اختر أي يوم داخل الأسبوع (سبت ← جمعة):</label>
                            <input type="date" id="fb-rep-week-day" value="${latestDate}" onchange="FinancialBilling._refreshCustomReportPreview()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                        <div id="fb-rep-monthly-wrap" class="${defaultPeriod === 'monthly' ? '' : 'hidden'} flex items-center gap-2">
                            <label class="font-bold">اختر الشهر:</label>
                            <input type="month" id="fb-rep-month" value="${latestMonth}" onchange="FinancialBilling._refreshCustomReportPreview()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                        <div id="fb-rep-range-wrap" class="${defaultPeriod === 'range' ? '' : 'hidden'} flex items-center gap-2 flex-wrap">
                            <label class="font-bold">من:</label>
                            <input type="date" id="fb-rep-from" value="${latestMonth}-01" onchange="FinancialBilling._refreshCustomReportPreview()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                            <label class="font-bold">إلى:</label>
                            <input type="date" id="fb-rep-to" value="${latestDate}" onchange="FinancialBilling._refreshCustomReportPreview()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                    </div>

                    <!-- Scope Selection (حالات التأكيد فقط | حجز جلسات اليوم | الكل) -->
                    <div class="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <div class="text-[11px] font-black text-slate-700 dark:text-slate-200">🎯 نطاق الحالات في التقرير والإحصائية:</div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" id="fb-rep-scope-confirmed_only" onclick="FinancialBilling._switchReportScope('confirmed_only')" class="btn-press px-3.5 py-2 rounded-xl font-black text-xs bg-emerald-600 text-white shadow-sm">✅ التقرير الشامل (حالات التأكيد فقط)</button>
                            <button type="button" id="fb-rep-scope-sessions_only" onclick="FinancialBilling._switchReportScope('sessions_only')" class="btn-press px-3.5 py-2 rounded-xl font-black text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700">⚡ تقرير حجز جلسات اليوم فقط</button>
                            <button type="button" id="fb-rep-scope-all_cases" onclick="FinancialBilling._switchReportScope('all_cases')" class="btn-press px-3.5 py-2 rounded-xl font-black text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700">📋 الكل (حجز + تأكيد)</button>
                        </div>
                        <input type="hidden" id="fb-rep-scope-mode" value="confirmed_only">
                    </div>

                    <!-- Checkboxes (اختيارات محتوى التقرير) -->
                    <div class="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div class="text-[11px] font-black text-slate-700 dark:text-slate-200 mb-2">☑️ اختر العناصر المطلوب طباعتها في التقرير:</div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            <label class="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer font-bold">
                                <input type="checkbox" id="fb-opt-totals" checked onchange="FinancialBilling._refreshCustomReportPreview()" class="w-4 h-4 rounded text-emerald-600">
                                <span>💵 إجمالي الإيرادات والمصروفات وصافي الربح</span>
                            </label>
                            <label class="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer font-bold">
                                <input type="checkbox" id="fb-opt-counts" checked onchange="FinancialBilling._refreshCustomReportPreview()" class="w-4 h-4 rounded text-sky-600">
                                <span>🩺 عدد الجلسات والكشوفات والمتابعات والاستشارات</span>
                            </label>
                            <label class="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer font-bold">
                                <input type="checkbox" id="fb-opt-expenses" checked onchange="FinancialBilling._refreshCustomReportPreview()" class="w-4 h-4 rounded text-rose-600">
                                <span>💸 جدول المصروفات التفصيلية</span>
                            </label>
                            <label class="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer font-bold">
                                <input type="checkbox" id="fb-opt-cases" checked onchange="FinancialBilling._refreshCustomReportPreview()" class="w-4 h-4 rounded text-indigo-600">
                                <span>📋 جدول الحالات والمرضى التفصيلي</span>
                            </label>
                            <label class="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer font-bold">
                                <input type="checkbox" id="fb-opt-doctors" checked onchange="FinancialBilling._refreshCustomReportPreview()" class="w-4 h-4 rounded text-purple-600">
                                <span>👨‍⚕️ ملخص حالات وجلسات الأطباء</span>
                            </label>
                        </div>
                    </div>
                </div>

                <!-- Live Preview Stats -->
                <div id="fb-rep-preview-box" class="space-y-3"></div>

                <!-- Action Buttons -->
                <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onclick="document.getElementById('fb-custom-report-modal').classList.add('hidden')" class="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold">إغلاق</button>
                    <button type="button" onclick="FinancialBilling.exportCustomReportExcel()" class="btn-press px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">📗 تصدير Excel</button>
                    <button type="button" onclick="FinancialBilling.printCustomReport()" class="btn-press px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 text-white text-xs font-black shadow-md flex items-center gap-1.5">
                        <span>🖨️</span> <span>طباعة التقرير الرسمي الآن (A4)</span>
                    </button>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        this._refreshCustomReportPreview();
    },

    _switchReportPeriod(mode) {
        const modeEl = document.getElementById('fb-rep-period-mode');
        if (modeEl) modeEl.value = mode;
        ['daily', 'weekly', 'monthly', 'range', 'all'].forEach(m => {
            const btn = document.getElementById(`fb-rep-tab-${m}`);
            if (btn) {
                btn.className = m === mode
                    ? 'btn-press px-4 py-2 rounded-xl font-black text-xs bg-sky-600 text-white shadow-sm'
                    : 'btn-press px-4 py-2 rounded-xl font-black text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700';
            }
            const wrap = document.getElementById(`fb-rep-${m}-wrap`);
            if (wrap) wrap.classList.toggle('hidden', m !== mode);
        });
        this._refreshCustomReportPreview();
    },

    _switchReportScope(scope) {
        const el = document.getElementById('fb-rep-scope-mode');
        if (el) el.value = scope;
        ['confirmed_only', 'sessions_only', 'all_cases'].forEach(sc => {
            const btn = document.getElementById(`fb-rep-scope-${sc}`);
            if (btn) {
                const activeColor = sc === 'confirmed_only' ? 'bg-emerald-600' : (sc === 'sessions_only' ? 'bg-sky-600' : 'bg-indigo-600');
                btn.className = sc === scope
                    ? `btn-press px-3.5 py-2 rounded-xl font-black text-xs ${activeColor} text-white shadow-sm`
                    : 'btn-press px-3.5 py-2 rounded-xl font-black text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700';
            }
        });
        this._refreshCustomReportPreview();
    },

    _computeCustomReportData() {
        const mode = document.getElementById('fb-rep-period-mode')?.value || 'monthly';
        const scope = document.getElementById('fb-rep-scope-mode')?.value || 'confirmed_only';
        const day = document.getElementById('fb-rep-day')?.value || '';
        const weekDay = document.getElementById('fb-rep-week-day')?.value || day;
        const month = document.getElementById('fb-rep-month')?.value || '';
        const from = document.getElementById('fb-rep-from')?.value || '';
        const to = document.getElementById('fb-rep-to')?.value || '';

        let weekStartStr = '', weekEndStr = '';
        if (mode === 'weekly' && weekDay) {
            const wp = weekDay.split('-').map(Number);
            const dt = new Date(wp[0], wp[1] - 1, wp[2]);
            const diffToSat = (dt.getDay() + 1) % 7;
            const sat = new Date(dt); sat.setDate(dt.getDate() - diffToSat);
            const fri = new Date(sat); fri.setDate(sat.getDate() + 6);
            const fmt = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
            weekStartStr = fmt(sat); weekEndStr = fmt(fri);
        }

        const matchDate = (d) => {
            const s = String(d || '').slice(0, 10);
            if (mode === 'all') return true;
            if (mode === 'daily') return s === day;
            if (mode === 'weekly') return (!weekStartStr || s >= weekStartStr) && (!weekEndStr || s <= weekEndStr);
            if (mode === 'monthly') return s.startsWith(month);
            if (mode === 'range') return (!from || s >= from) && (!to || s <= to);
            return true;
        };

        // دمج حجوزات الاستقبال المعلّقة والمؤكدة مع سجلات الإيرادات بدون تكرار
        const merged = [];
        const seenCodes = new Set();
        const isConfirmedStatus = (c) => {
            const st = String(c.status || '').toLowerCase();
            if (['pending', 'booked', 'scheduled', 'online_pending', 'unconfirmed', 'حجز', 'معلق'].includes(st) && !c.is_confirmed) return false;
            return true;
        };

        this._cachedCases.forEach(c => {
            if (c.status === 'voided' || c.status === 'cancelled') return;
            if (!matchDate(c.date)) return;
            const code = String(c.booking_code || c.id || '').trim().toLowerCase();
            if (code) seenCodes.add(code);
            merged.push({ ...c, _confirmed: isConfirmedStatus(c) });
        });

        try {
            const apptKey = (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey('alwagih_appointments') : 'alwagih_appointments';
            const appts = JSON.parse(localStorage.getItem(apptKey) || '[]') || [];
            appts.forEach(a => {
                const st = String(a.status || 'pending').toLowerCase();
                if (st === 'cancelled' || st === 'voided' || st === 'deleted') return;
                const dStr = String(a.appointment_date || a.date || '').slice(0, 10);
                if (!matchDate(dStr)) return;
                const code = String(a.booking_code || a.id || '').trim().toLowerCase();
                if (code && seenCodes.has(code)) return;
                if (code) seenCodes.add(code);
                const conf = ['confirmed', 'completed', 'in_progress', 'paid', 'checked_in', 'مؤكد', 'مكتمل'].includes(st) || a.is_confirmed === true;
                merged.push({
                    booking_code: a.booking_code || a.id,
                    date: dStr,
                    patient_name: a.patient_name || 'مريض',
                    patient_phone: a.patient_phone || '',
                    doctor_name: a.exam_doctor || a.doctor_name || 'الطبيب',
                    procedure_name: a.procedure_name || a.procedure_notes || (a.list_type === 'sessions' ? 'جلسة' : 'كشف'),
                    gross_amount: Number(a.amount || 0),
                    patient_paid: Number(a.patient_paid_amount ?? (conf ? (a.amount || 0) : 0)),
                    company_claim: Number(a.company_claim_amount || 0),
                    status: a.status || 'pending',
                    list_type: a.list_type || '',
                    _confirmed: conf
                });
            });
        } catch (e) {}

        let cases = merged;
        if (scope === 'confirmed_only') {
            cases = cases.filter(c => c._confirmed);
        } else if (scope === 'sessions_only') {
            cases = cases.filter(c => {
                const k = this._classifyProcedure(c.procedure_name);
                return c.list_type === 'sessions' || k === 'session' || k === 'exam_and_session' || k === 'followup_and_session';
            });
        }
        const expenses = this._cachedExpenses.filter(e => matchDate(e.date));

        // إحصاءات الجلسات والكشوفات والمتابعات والاستشارات
        const counts = { sessions: 0, exams: 0, examAndSession: 0, followups: 0, consultations: 0, other: 0 };
        const procStats = {};
        const docStats = {};

        cases.forEach(c => {
            const kind = this._classifyProcedure(c.procedure_name);
            if (kind === 'session') counts.sessions++;
            else if (kind === 'exam') counts.exams++;
            else if (kind === 'exam_and_session') { counts.examAndSession++; counts.exams++; counts.sessions++; }
            else if (kind === 'followup_and_session') { counts.followups++; counts.sessions++; }
            else if (kind === 'followup') counts.followups++;
            else if (kind === 'consultation') counts.consultations++;
            else counts.other++;

            const pKey = c.procedure_name.split('|')[0].trim() || 'جلسة';
            if (!procStats[pKey]) procStats[pKey] = { label: pKey, count: 0, revenue: 0 };
            procStats[pKey].count++;
            procStats[pKey].revenue += c.gross_amount;

            const dKey = c.doctor_name || 'طبيب';
            if (!docStats[dKey]) docStats[dKey] = { name: dKey, cases: 0, revenue: 0 };
            docStats[dKey].cases++;
            docStats[dKey].revenue += c.gross_amount;
        });

        const totalRevenue = cases.reduce((s, c) => s + c.gross_amount, 0);
        const totalCash = cases.reduce((s, c) => s + c.patient_paid, 0);
        const totalCorp = cases.reduce((s, c) => s + c.company_claim, 0);
        const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
        const netProfit = totalRevenue - totalExpenses;

        const scopeTag = scope === 'confirmed_only'
            ? ' — (حالات التأكيد فقط)'
            : (scope === 'sessions_only' ? ' — (تقرير حجز الجلسات فقط)' : ' — (الكل: حجز + تأكيد)');

        const periodLabel = (mode === 'daily'
            ? `التقرير اليومي ليوم ${day}`
            : (mode === 'weekly' ? `التقرير الأسبوعي (${weekStartStr} ← ${weekEndStr})` : (mode === 'monthly' ? `التقرير الشهري لشهر ${month}` : (mode === 'range' ? `تقرير الفترة من ${from} إلى ${to}` : 'التقرير المالي والتشغيلي الشامل')))) + scopeTag;

        return {
            mode, periodLabel, cases, expenses, counts,
            procList: Object.values(procStats).sort((a, b) => b.count - a.count),
            docList: Object.values(docStats).sort((a, b) => b.cases - a.cases),
            totalRevenue, totalCash, totalCorp, totalExpenses, netProfit
        };
    },

    _refreshCustomReportPreview() {
        const box = document.getElementById('fb-rep-preview-box');
        if (!box) return;
        const d = this._computeCustomReportData();

        box.innerHTML = `
            <div class="text-xs font-black text-sky-800 dark:text-sky-300">📌 معاينة سريعة — ${d.periodLabel}</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                    <span class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block">💵 إجمالي الإيرادات</span>
                    <strong class="text-base font-mono font-black text-emerald-800 dark:text-emerald-200">${d.totalRevenue.toLocaleString()} ج.م</strong>
                </div>
                <div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                    <span class="text-[10px] font-bold text-rose-700 dark:text-rose-300 block">💸 إجمالي المصروفات (${d.expenses.length})</span>
                    <strong class="text-base font-mono font-black text-rose-700 dark:text-rose-300">${d.totalExpenses.toLocaleString()} ج.م</strong>
                </div>
                <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                    <span class="text-[10px] font-bold text-sky-700 dark:text-sky-300 block">📈 صافي الربح</span>
                    <strong class="text-base font-mono font-black text-sky-800 dark:text-sky-200">${d.netProfit.toLocaleString()} ج.م</strong>
                </div>
                <div class="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                    <span class="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 block">📋 إجمالي الحالات</span>
                    <strong class="text-base font-mono font-black text-indigo-800 dark:text-indigo-200">${d.cases.length} حالة</strong>
                </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div class="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                    <span class="text-[10px] font-bold text-teal-700 dark:text-teal-300 block">⚡ عدد الجلسات</span>
                    <strong class="text-sm font-mono font-black">${d.counts.sessions}</strong>
                </div>
                <div class="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                    <span class="text-[10px] font-bold text-blue-700 dark:text-blue-300 block">🩺 عدد الكشوفات</span>
                    <strong class="text-sm font-mono font-black">${d.counts.exams}</strong>
                </div>
                <div class="p-2.5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">
                    <span class="text-[10px] font-bold text-purple-700 dark:text-purple-300 block">🔄 عدد المتابعات</span>
                    <strong class="text-sm font-mono font-black">${d.counts.followups}</strong>
                </div>
                <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                    <span class="text-[10px] font-bold text-amber-700 dark:text-amber-300 block">💬 عدد الاستشارات</span>
                    <strong class="text-sm font-mono font-black">${d.counts.consultations}</strong>
                </div>
            </div>
        `;
    },

    printCustomReport() {
        const d = this._computeCustomReportData();
        const showTotals = document.getElementById('fb-opt-totals')?.checked ?? true;
        const showCounts = document.getElementById('fb-opt-counts')?.checked ?? true;
        const showExpenses = document.getElementById('fb-opt-expenses')?.checked ?? true;
        const showCases = document.getElementById('fb-opt-cases')?.checked ?? true;
        const showDoctors = document.getElementById('fb-opt-doctors')?.checked ?? true;

        const clinic = this._getClinicInfo();
        const actor = this._getActorName();
        const win = window.open('', '_blank');
        if (!win) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى السماح بالنوافذ المنبثقة للطباعة', 'warning');
            return;
        }

        win.document.write(`<!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>${d.periodLabel} — ${clinic.name}</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; padding: 24px; color: #0f172a; }
                .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0369a1; padding-bottom: 12px; margin-bottom: 16px; }
                .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
                .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; background: #f8fafc; text-align: center; }
                h3 { color: #0369a1; font-size: 14px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 18px 0 8px; }
                table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 16px; }
                th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: right; }
                th { background: #0f172a; color: #fff; }
                tr:nth-child(even) td { background: #f8fafc; }
            </style>
        </head>
        <body>
            <div class="header">
                <div style="display:flex;align-items:center;gap:12px;">
                    <img src="../../assets/logo-mark.svg" style="width:52px;height:52px;border-radius:12px;">
                    <div>
                        <h2 style="margin:0;color:#0369a1;font-size:18px;">${clinic.name}</h2>
                        <div style="font-size:12px;font-weight:bold;color:#0f766e;">${d.periodLabel}</div>
                        <div style="font-size:10px;color:#64748b;">📍 ${clinic.address} • 📞 ${clinic.phone}</div>
                    </div>
                </div>
                <div style="text-align:left;font-size:11px;">
                    <div>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</div>
                    <div>أُصدر بواسطة: <strong>${actor}</strong></div>
                </div>
            </div>

            ${showTotals ? `
            <div class="grid4">
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الإيرادات</div><strong style="font-size:16px;color:#047857;font-family:monospace;">${d.totalRevenue.toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي المصروفات</div><strong style="font-size:16px;color:#be123c;font-family:monospace;">${d.totalExpenses.toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">صافي الربح</div><strong style="font-size:16px;color:#0369a1;font-family:monospace;">${d.netProfit.toLocaleString()} ج.م</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الحالات</div><strong style="font-size:16px;color:#4338ca;font-family:monospace;">${d.cases.length} حالة</strong></div>
            </div>` : ''}

            ${showCounts ? `
            <h3>1. إحصاء الجلسات والكشوفات والمتابعات والاستشارات</h3>
            <div class="grid4">
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الجلسات</div><strong style="font-size:16px;color:#0f766e;">${d.counts.sessions}</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الكشوفات</div><strong style="font-size:16px;color:#0369a1;">${d.counts.exams}</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي المتابعات</div><strong style="font-size:16px;color:#6b21a8;">${d.counts.followups}</strong></div>
                <div class="card"><div style="font-size:10px;color:#64748b;">إجمالي الاستشارات</div><strong style="font-size:16px;color:#b45309;">${d.counts.consultations}</strong></div>
            </div>
            <table>
                <thead><tr><th>نوع الإجراء</th><th>العدد</th><th>إجمالي الإيراد</th></tr></thead>
                <tbody>
                    ${d.procList.map(p => `<tr><td><strong>${p.label}</strong></td><td style="font-family:monospace;font-weight:bold;">${p.count}</td><td style="font-family:monospace;color:#047857;">${p.revenue.toLocaleString()} ج.م</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;">لا توجد إجراءات في هذه الفترة</td></tr>'}
                </tbody>
            </table>` : ''}

            ${showExpenses ? `
            <h3>2. تفصيل المصروفات (${d.expenses.length} بند — الإجمالي: ${d.totalExpenses.toLocaleString()} ج.م)</h3>
            <table>
                <thead><tr><th>م</th><th>التاريخ</th><th>بيان المصروف</th><th>المبلغ</th><th>ملاحظات</th></tr></thead>
                <tbody>
                    ${d.expenses.map((e, i) => `<tr><td>${i + 1}</td><td style="font-family:monospace;">${e.date}</td><td><strong>${e.description}</strong></td><td style="font-family:monospace;color:#be123c;font-weight:bold;">${e.amount.toLocaleString()} ج.م</td><td>${e.notes}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;">لا توجد مصروفات مسجلة في هذه الفترة</td></tr>'}
                </tbody>
            </table>` : ''}

            ${showDoctors ? `
            <h3>3. ملخص حالات وإيرادات الأطباء</h3>
            <table>
                <thead><tr><th>الطبيب</th><th>عدد الحالات / الجلسات</th><th>إجمالي الإيراد</th></tr></thead>
                <tbody>
                    ${d.docList.map(doc => `<tr><td><strong>${doc.name}</strong></td><td style="font-family:monospace;font-weight:bold;">${doc.cases}</td><td style="font-family:monospace;color:#0369a1;">${doc.revenue.toLocaleString()} ج.م</td></tr>`).join('') || '<tr><td colspan="3" style="text-align:center;">لا توجد بيانات</td></tr>'}
                </tbody>
            </table>` : ''}

            ${showCases ? `
            <h3>4. سجل الحالات التفصيلي (${d.cases.length} حالة)</h3>
            <table>
                <thead><tr><th>م</th><th>التاريخ</th><th>الكود</th><th>المريض</th><th>الطبيب</th><th>الإجراء</th><th>الدفع</th><th>القيمة</th></tr></thead>
                <tbody>
                    ${d.cases.map((c, i) => `<tr><td>${i + 1}</td><td style="font-family:monospace;">${c.date}</td><td style="font-family:monospace;">${c.booking_code}</td><td><strong>${c.patient_name}</strong></td><td>${c.doctor_name}</td><td>${c.procedure_name}</td><td>${c.payment_type === 'corporate' ? (c.contract_name || 'شركات') : (c.payment_method_label || 'كاش')}</td><td style="font-family:monospace;font-weight:bold;">${c.gross_amount.toLocaleString()} ج.م</td></tr>`).join('') || '<tr><td colspan="8" style="text-align:center;">لا توجد حالات في هذه الفترة</td></tr>'}
                </tbody>
            </table>` : ''}

            <script>window.onload = function(){ window.print(); };</script>
        </body>
        </html>`);
        win.document.close();
    },

    exportCustomReportExcel() {
        const d = this._computeCustomReportData();
        const headers = ['القسم', 'التاريخ', 'البيان / المريض', 'الطبيب / الإجراء', 'الإيراد (ج.م)', 'المصروف (ج.م)'];
        const rows = [
            ['ملخص', d.periodLabel, `الحالات: ${d.cases.length} | الجلسات: ${d.counts.sessions} | الكشوفات: ${d.counts.exams} | المتابعات: ${d.counts.followups} | الاستشارات: ${d.counts.consultations}`, `صافي الربح: ${d.netProfit}`, d.totalRevenue, d.totalExpenses],
            ...d.cases.map(c => ['حالة', c.date, c.patient_name, `${c.doctor_name} - ${c.procedure_name}`, c.gross_amount, 0]),
            ...d.expenses.map(e => ['مصروف', e.date, e.description, e.notes, 0, e.amount])
        ];
        this._downloadCSV(`تقرير_${d.mode}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    },

    // =========================================================================
    // 4. فصل وتقرير أشهر السنة بالكامل (يناير ← ديسمبر: إيرادات، مصروفات، جلسات، كشوفات، متابعات)
    // =========================================================================
    ARABIC_MONTHS: [
        { num: '01', name: 'يناير', name_en: 'January' },
        { num: '02', name: 'فبراير', name_en: 'February' },
        { num: '03', name: 'مارس', name_en: 'March' },
        { num: '04', name: 'أبريل', name_en: 'April' },
        { num: '05', name: 'مايو', name_en: 'May' },
        { num: '06', name: 'يونيو', name_en: 'June' },
        { num: '07', name: 'يوليو', name_en: 'July' },
        { num: '08', name: 'أغسطس', name_en: 'August' },
        { num: '09', name: 'سبتمبر', name_en: 'September' },
        { num: '10', name: 'أكتوبر', name_en: 'October' },
        { num: '11', name: 'نوفمبر', name_en: 'November' },
        { num: '12', name: 'ديسمبر', name_en: 'December' }
    ],

    computeAnnualMonthlyBreakdown(yearStr) {
        const y = String(yearStr || new Date().getFullYear());
        const months = this.ARABIC_MONTHS.map(m => ({
            year: y,
            monthNum: m.num,
            ym: `${y}-${m.num}`,
            name: m.name,
            name_en: m.name_en,
            revenue: 0,
            cashRevenue: 0,
            corpRevenue: 0,
            expenses: 0,
            netProfit: 0,
            marginPct: 0,
            casesCount: 0,
            sessionsCount: 0,
            examsCount: 0,
            followupsCount: 0,
            consultationsCount: 0,
            expensesCount: 0
        }));

        const byYm = {};
        months.forEach(m => { byYm[m.ym] = m; });

        this._cachedCases.forEach(c => {
            if (c.status === 'voided' || c.status === 'cancelled') return;
            const ym = String(c.date || '').slice(0, 7);
            const bucket = byYm[ym];
            if (!bucket) return;
            bucket.casesCount++;
            bucket.revenue += c.gross_amount;
            bucket.cashRevenue += c.patient_paid;
            bucket.corpRevenue += c.company_claim;

            const kind = this._classifyProcedure(c.procedure_name);
            if (kind === 'session') bucket.sessionsCount++;
            else if (kind === 'exam') bucket.examsCount++;
            else if (kind === 'exam_and_session') { bucket.examsCount++; bucket.sessionsCount++; }
            else if (kind === 'followup_and_session') { bucket.followupsCount++; bucket.sessionsCount++; }
            else if (kind === 'followup') bucket.followupsCount++;
            else if (kind === 'consultation') bucket.consultationsCount++;
        });

        this._cachedExpenses.forEach(e => {
            const ym = String(e.date || '').slice(0, 7);
            const bucket = byYm[ym];
            if (!bucket) return;
            bucket.expenses += Number(e.amount || 0);
            bucket.expensesCount++;
        });

        const totals = {
            revenue: 0, cashRevenue: 0, corpRevenue: 0, expenses: 0, netProfit: 0,
            casesCount: 0, sessionsCount: 0, examsCount: 0, followupsCount: 0, consultationsCount: 0, expensesCount: 0
        };

        months.forEach(m => {
            m.netProfit = m.revenue - m.expenses;
            m.marginPct = m.revenue > 0 ? Math.round((m.netProfit / m.revenue) * 100) : 0;
            totals.revenue += m.revenue;
            totals.cashRevenue += m.cashRevenue;
            totals.corpRevenue += m.corpRevenue;
            totals.expenses += m.expenses;
            totals.netProfit += m.netProfit;
            totals.casesCount += m.casesCount;
            totals.sessionsCount += m.sessionsCount;
            totals.examsCount += m.examsCount;
            totals.followupsCount += m.followupsCount;
            totals.consultationsCount += m.consultationsCount;
            totals.expensesCount += m.expensesCount;
        });

        return { year: y, months, totals };
    },

    async openAnnualMonthsBreakdownModal(defaultYear) {
        await this._ensureFreshData();

        const yearsSet = new Set([String(new Date().getFullYear()), '2026', '2025']);
        this._cachedCases.forEach(c => { const y = String(c.date || '').slice(0, 4); if (/^\d{4}$/.test(y)) yearsSet.add(y); });
        this._cachedExpenses.forEach(e => { const y = String(e.date || '').slice(0, 4); if (/^\d{4}$/.test(y)) yearsSet.add(y); });
        const years = Array.from(yearsSet).sort().reverse();
        const selectedYear = String(defaultYear || (this._cachedCases[0] && String(this._cachedCases[0].date || '').slice(0, 4)) || years[0]);

        let modal = document.getElementById('fb-annual-months-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'fb-annual-months-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center text-xl shadow-md">📅</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">فصل ومقارنة أشهر السنة بالكامل (يناير ← ديسمبر)</h3>
                            <p class="text-[11px] text-slate-500">إيرادات، مصروفات، صافي ربح، عدد الجلسات، الكشوفات، المتابعات، والاستشارات مفصولة لكل شهر على حدة</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <label class="text-xs font-bold">السنة:</label>
                        <select id="fb-annual-year-select" onchange="FinancialBilling._renderAnnualMonthsTable()" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-black text-xs">
                            ${years.map(y => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`).join('')}
                        </select>
                        <button type="button" onclick="FinancialBilling.exportAnnualMonthsExcel()" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">📗 Excel</button>
                        <button type="button" onclick="FinancialBilling.printAnnualMonthsReport()" class="btn-press px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 text-white text-xs font-black">🖨️ طباعة سنوي (12 شهر)</button>
                        <button type="button" onclick="document.getElementById('fb-annual-months-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                    </div>
                </div>

                <!-- Annual KPIs -->
                <div id="fb-annual-kpis-bar" class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 py-3 text-center shrink-0"></div>

                <!-- 12 Months Table -->
                <div class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="py-2.5 px-3">الشهر</th>
                                <th class="py-2.5 px-2.5">الإيرادات</th>
                                <th class="py-2.5 px-2.5">المصروفات</th>
                                <th class="py-2.5 px-2.5">صافي الربح</th>
                                <th class="py-2.5 px-2 text-center">الحالات</th>
                                <th class="py-2.5 px-2 text-center">⚡ الجلسات</th>
                                <th class="py-2.5 px-2 text-center">🩺 الكشوفات</th>
                                <th class="py-2.5 px-2 text-center">🔄 المتابعات</th>
                                <th class="py-2.5 px-2 text-center">💬 الاستشارات</th>
                                <th class="py-2.5 px-2.5 text-center">طباعة / فواتير الشهر</th>
                            </tr>
                        </thead>
                        <tbody id="fb-annual-months-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        this._renderAnnualMonthsTable();
    },

    _renderAnnualMonthsTable() {
        const year = document.getElementById('fb-annual-year-select')?.value || String(new Date().getFullYear());
        const data = this.computeAnnualMonthlyBreakdown(year);
        const t = data.totals;

        const kpiBar = document.getElementById('fb-annual-kpis-bar');
        if (kpiBar) {
            kpiBar.innerHTML = `
                <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800"><span class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block">إيرادات ${year}</span><strong class="text-sm font-mono font-black text-emerald-800 dark:text-emerald-200">${t.revenue.toLocaleString()} ج.م</strong></div>
                <div class="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800"><span class="text-[10px] font-bold text-rose-700 dark:text-rose-300 block">مصروفات ${year}</span><strong class="text-sm font-mono font-black text-rose-700 dark:text-rose-300">${t.expenses.toLocaleString()} ج.م</strong></div>
                <div class="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800"><span class="text-[10px] font-bold text-sky-700 dark:text-sky-300 block">صافي الربح</span><strong class="text-sm font-mono font-black text-sky-800 dark:text-sky-200">${t.netProfit.toLocaleString()} ج.م</strong></div>
                <div class="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800"><span class="text-[10px] font-bold text-teal-700 dark:text-teal-300 block">⚡ الجلسات</span><strong class="text-sm font-mono font-black">${t.sessionsCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800"><span class="text-[10px] font-bold text-blue-700 dark:text-blue-300 block">🩺 الكشوفات</span><strong class="text-sm font-mono font-black">${t.examsCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800"><span class="text-[10px] font-bold text-purple-700 dark:text-purple-300 block">🔄 المتابعات</span><strong class="text-sm font-mono font-black">${t.followupsCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800"><span class="text-[10px] font-bold text-amber-700 dark:text-amber-300 block">💬 الاستشارات</span><strong class="text-sm font-mono font-black">${t.consultationsCount}</strong></div>
            `;
        }

        const tbody = document.getElementById('fb-annual-months-tbody');
        if (!tbody) return;

        tbody.innerHTML = data.months.map(m => {
            const hasActivity = m.casesCount > 0 || m.expensesCount > 0;
            return `
            <tr class="${hasActivity ? 'bg-white dark:bg-slate-900 font-semibold' : 'opacity-60 bg-slate-50/50 dark:bg-slate-950/30'} hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3">
                    <div class="font-black text-slate-900 dark:text-white">${m.monthNum} — ${m.name} ${m.year}</div>
                </td>
                <td class="py-2.5 px-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">${m.revenue.toLocaleString()} ج.م</td>
                <td class="py-2.5 px-2.5 font-mono font-bold text-rose-600 dark:text-rose-400">${m.expenses.toLocaleString()} ج.م</td>
                <td class="py-2.5 px-2.5 font-mono font-black ${m.netProfit >= 0 ? 'text-sky-700 dark:text-sky-300' : 'text-rose-600'}">${m.netProfit.toLocaleString()} ج.م</td>
                <td class="py-2.5 px-2 text-center font-mono font-bold">${m.casesCount}</td>
                <td class="py-2.5 px-2 text-center font-mono font-black text-teal-700 dark:text-teal-300">${m.sessionsCount}</td>
                <td class="py-2.5 px-2 text-center font-mono font-black text-blue-700 dark:text-blue-300">${m.examsCount}</td>
                <td class="py-2.5 px-2 text-center font-mono font-black text-purple-700 dark:text-purple-300">${m.followupsCount}</td>
                <td class="py-2.5 px-2 text-center font-mono font-black text-amber-700 dark:text-amber-300">${m.consultationsCount}</td>
                <td class="py-2.5 px-2.5 text-center">
                    <div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="FinancialBilling.openSingleMonthDetailedReport('${m.ym}')" class="btn-press px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold">🖨️ تقرير الشهر</button>
                        <button type="button" onclick="FinancialBilling.openSingleMonthInvoices('${m.ym}')" class="btn-press px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[10px] font-bold">🧾 فواتير</button>
                    </div>
                </td>
            </tr>`;
        }).join('') + `
            <tr class="bg-slate-900 text-white font-black">
                <td class="py-3 px-3">الإجمالي السنوي (${year})</td>
                <td class="py-3 px-2.5 font-mono text-emerald-300">${t.revenue.toLocaleString()} ج.م</td>
                <td class="py-3 px-2.5 font-mono text-rose-300">${t.expenses.toLocaleString()} ج.م</td>
                <td class="py-3 px-2.5 font-mono text-sky-300">${t.netProfit.toLocaleString()} ج.م</td>
                <td class="py-3 px-2 text-center font-mono">${t.casesCount}</td>
                <td class="py-3 px-2 text-center font-mono text-teal-300">${t.sessionsCount}</td>
                <td class="py-3 px-2 text-center font-mono text-blue-300">${t.examsCount}</td>
                <td class="py-3 px-2 text-center font-mono text-purple-300">${t.followupsCount}</td>
                <td class="py-3 px-2 text-center font-mono text-amber-300">${t.consultationsCount}</td>
                <td class="py-3 px-2.5 text-center text-[10px] text-slate-300">12 شهراً</td>
            </tr>
        `;
    },

    async openSingleMonthDetailedReport(ym) {
        document.getElementById('fb-annual-months-modal')?.classList.add('hidden');
        await this.openCustomReportModal('monthly');
        const mEl = document.getElementById('fb-rep-month');
        if (mEl) {
            mEl.value = ym;
            this._refreshCustomReportPreview();
        }
    },

    async openSingleMonthInvoices(ym) {
        document.getElementById('fb-annual-months-modal')?.classList.add('hidden');
        await this.openCollectionInvoiceModal({ mode: 'all_statement' });
        const fromEl = document.getElementById('fb-filter-from');
        const toEl = document.getElementById('fb-filter-to');
        if (fromEl) fromEl.value = `${ym}-01`;
        if (toEl) toEl.value = `${ym}-31`;
        this._onInvoiceFilterChange(true);
    },

    printAnnualMonthsReport() {
        const year = document.getElementById('fb-annual-year-select')?.value || String(new Date().getFullYear());
        const d = this.computeAnnualMonthlyBreakdown(year);
        const clinic = this._getClinicInfo();
        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>التقرير السنوي المفصل بأشهر السنة ${year}</title>
            <style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;font-size:11px;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:right}th{background:#0f172a;color:#fff}tr:nth-child(even) td{background:#f8fafc}</style></head><body>
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0369a1;padding-bottom:12px;">
                <div style="display:flex;align-items:center;gap:12px;"><img src="../../assets/logo-mark.svg" style="width:52px;height:52px;border-radius:12px;"><div><h2 style="margin:0;color:#0369a1;">${clinic.name}</h2><div style="font-size:13px;font-weight:bold;color:#0f766e;">تقرير تفصيل أشهر السنة (${year}) — الإيرادات والمصروفات والجلسات والكشوفات والمتابعات</div></div></div>
                <div style="font-size:11px;">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</div>
            </div>
            <table><thead><tr><th>الشهر</th><th>الإيرادات</th><th>المصروفات</th><th>صافي الربح</th><th>الحالات</th><th>الجلسات</th><th>الكشوفات</th><th>المتابعات</th><th>الاستشارات</th></tr></thead><tbody>
                ${d.months.map(m => `<tr><td><strong>${m.monthNum} - ${m.name} ${year}</strong></td><td style="font-family:monospace;color:#047857;">${m.revenue.toLocaleString()} ج.م</td><td style="font-family:monospace;color:#be123c;">${m.expenses.toLocaleString()} ج.م</td><td style="font-family:monospace;font-weight:bold;">${m.netProfit.toLocaleString()} ج.م</td><td style="font-family:monospace;">${m.casesCount}</td><td style="font-family:monospace;">${m.sessionsCount}</td><td style="font-family:monospace;">${m.examsCount}</td><td style="font-family:monospace;">${m.followupsCount}</td><td style="font-family:monospace;">${m.consultationsCount}</td></tr>`).join('')}
                <tr style="background:#0f172a;color:#fff;font-weight:bold;"><td>الإجمالي السنوي</td><td>${d.totals.revenue.toLocaleString()} ج.م</td><td>${d.totals.expenses.toLocaleString()} ج.م</td><td>${d.totals.netProfit.toLocaleString()} ج.م</td><td>${d.totals.casesCount}</td><td>${d.totals.sessionsCount}</td><td>${d.totals.examsCount}</td><td>${d.totals.followupsCount}</td><td>${d.totals.consultationsCount}</td></tr>
            </tbody></table><script>window.onload=function(){window.print();};</script></body></html>`);
        win.document.close();
    },

    exportAnnualMonthsExcel() {
        const year = document.getElementById('fb-annual-year-select')?.value || String(new Date().getFullYear());
        const d = this.computeAnnualMonthlyBreakdown(year);
        const headers = ['الشهر', 'الإيرادات (ج.م)', 'المصروفات (ج.م)', 'صافي الربح (ج.م)', 'إجمالي الحالات', 'عدد الجلسات', 'عدد الكشوفات', 'عدد المتابعات', 'عدد الاستشارات'];
        const rows = d.months.map(m => [`${m.monthNum} - ${m.name} ${year}`, m.revenue, m.expenses, m.netProfit, m.casesCount, m.sessionsCount, m.examsCount, m.followupsCount, m.consultationsCount]);
        rows.push(['الإجمالي السنوي', d.totals.revenue, d.totals.expenses, d.totals.netProfit, d.totals.casesCount, d.totals.sessionsCount, d.totals.examsCount, d.totals.followupsCount, d.totals.consultationsCount]);
        this._downloadCSV(`تفصيل_أشهر_السنة_${year}.csv`, headers, rows);
    },

    _downloadCSV(filename, headers, rows) {
        const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        if (typeof Utils !== 'undefined') Utils.showToast('📗 تم تصدير ملف Excel بنجاح!', 'success');
    }
};

if (typeof window !== 'undefined') {
    window.FinancialBilling = FinancialBilling;
}
