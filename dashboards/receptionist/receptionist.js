/**
 * منطق لوحة تحكم الاستقبال والريسبشن (Receptionist Controller)
 * الصلاحيات: الحجز والإجراءات • عمل العيادة • حساب المرضى والإيصالات • الكتابة المباشرة على شيت جوجل (phyiso vist)
 */

const ReceptionistApp = {
    currentStaff: null,
    shiftStartTime: null,
    appointments: [],
    contracts: [],
    searchQuery: '',
    statusFilter: 'all',
    visibleLimit: 60,
    sheetBundle: null,
    _printAfterSave: false,

    async init() {
        const authData = await Auth.protectRoute(['receptionist', 'admin', 'superadmin']);
        if (!authData) return;

        this.currentStaff = authData.profile;
        const nameEl = document.getElementById('user-display-name');
        if (nameEl) nameEl.textContent = this.currentStaff.full_name || 'مسؤول الاستقبال';

        // إظهار زر العودة للوحة المدير فقط لو المستخدم هو مدير العيادة
        const backAdminBtn = document.getElementById('rec-back-admin-btn');
        if (backAdminBtn && (this.currentStaff.role === 'admin' || this.currentStaff.role === 'superadmin')) {
            backAdminBtn.classList.remove('hidden');
        }

        // تعيين تاريخ اليوم افتراضياً في نموذج الحجز
        const dateInput = document.getElementById('modal-date');
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

        this.initShiftTracker();
        this.updateSheetStatusBadge();
        await this.loadContractsList();
        this.loadDoctorsList();
        this.loadProceduresList();
        await this.loadTodayAppointments();
        this.bindEvents();

        window.addEventListener('alwagih_language_changed', () => this.renderAppointmentsTable());
    },

    updateSheetStatusBadge() {
        const badge = document.getElementById('rec-sheet-status-badge');
        if (!badge || typeof SheetsSync === 'undefined') return;
        const isWriteReady = SheetsSync.isWriteEndpointConfigured();
        const pendingCount = SheetsSync.getPendingQueue().length;
        if (isWriteReady) {
            badge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/40';
            badge.textContent = `✅ ربط حي كامل (قراءة + كتابة فورية)${pendingCount > 0 ? ' • معلق: ' + pendingCount : ''}`;
        } else {
            badge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/30 text-amber-200 border border-amber-400/40';
            badge.textContent = `⚡ قراءة حية مفعّلة • اضغط «إعداد الكتابة» لتفعيل التسميع التلقائي${pendingCount > 0 ? ' (' + pendingCount + ' بالطابور)' : ''}`;
        }
    },

    initShiftTracker() {
        const storedShiftStart = localStorage.getItem('shift_start_time') || new Date().toISOString();
        if (!localStorage.getItem('shift_start_time')) {
            localStorage.setItem('shift_start_time', storedShiftStart);
        }
        this.shiftStartTime = new Date(storedShiftStart);

        const updateTimer = () => {
            const now = new Date();
            const elapsedMs = now - this.shiftStartTime;
            const totalShiftMs = 8 * 60 * 60 * 1000;
            const remainingMs = Math.max(0, totalShiftMs - elapsedMs);

            const hours = Math.floor(remainingMs / (1000 * 60 * 60));
            const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);

            const timerEl = document.getElementById('shift-timer-display');
            if (timerEl) {
                const pad = (n) => String(n).padStart(2, '0');
                timerEl.textContent = `متبقي من الوردية: ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
            }
        };

        updateTimer();
        setInterval(updateTimer, 1000);
    },

    async loadContractsList() {
        try {
            if (typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
                const { data } = await window.db.from('corporate_contracts').select('*').eq('status', 'active');
                this.contracts = data || this.getMockContracts();
            } else {
                this.contracts = this.getMockContracts();
            }

            const select = document.getElementById('modal-contract-select');
            if (select) {
                select.innerHTML = '<option value="">اختر الشركة أو جهة التعاقد...</option>' +
                    this.contracts.map(c => `
                        <option value="${c.id}" data-discount="${c.discount_percentage}">
                            ${c.name} (خصم ${c.discount_percentage}%)
                        </option>
                    `).join('');
            }
        } catch (err) {
            this.contracts = this.getMockContracts();
        }
    },

    loadDoctorsList() {
        const examSelect = document.getElementById('modal-doctor-select');
        const supSelect = document.getElementById('modal-supervising-doctor-select');

        const examDocs = (typeof SheetsSync !== 'undefined' && SheetsSync.CLINIC_EXAM_DOCTORS)
            ? SheetsSync.CLINIC_EXAM_DOCTORS
            : ['د. مؤمن البحيري', 'د. محمد جمال', 'د. مي فريد', 'د. بسمة عبد المطلب'];

        const supDocs = (typeof SheetsSync !== 'undefined' && SheetsSync.CLINIC_SUPERVISING_DOCTORS)
            ? SheetsSync.CLINIC_SUPERVISING_DOCTORS
            : ['د. مؤمن البحيري', 'د. معتز علاء', 'د. أحمد محمد', 'د. مريم مصطفى', 'د. مريم علاء', 'د. منصور السعيد', 'د. عمر عصام', 'د. سلمى الشعراوي'];

        if (examSelect) {
            examSelect.innerHTML = examDocs.map(d => `<option value="${d}">${d}</option>`).join('');
        }
        if (supSelect) {
            supSelect.innerHTML = supDocs.map(d => `<option value="${d}">${d}</option>`).join('');
        }
    },

    loadProceduresList() {
        const procSelect = document.getElementById('modal-procedure-select');
        if (!procSelect) return;
        const procs = (typeof CatalogManager !== 'undefined')
            ? CatalogManager.getSheetProcedures()
            : ((typeof SheetsSync !== 'undefined' && SheetsSync.STANDARD_PROCEDURES)
                ? SheetsSync.STANDARD_PROCEDURES
                : [{ label: 'جلسة علاج طبيعي كاملة', defaultPrice: 400 }]);

        procSelect.innerHTML = procs.map(p => `<option value="${p.label}" data-price="${p.defaultPrice}">${p.label} (${p.defaultPrice} ج.م)</option>`).join('');
    },

    onProcedureSelected() {
        const procSelect = document.getElementById('modal-procedure-select');
        const amountInput = document.getElementById('modal-amount');
        const paidInput = document.getElementById('modal-paid-amount');
        if (!procSelect || !procSelect.options || procSelect.selectedIndex < 0) return;
        const opt = procSelect.options[procSelect.selectedIndex];
        const price = Number(opt.getAttribute('data-price') || 400);
        if (amountInput) amountInput.value = price;
        if (paidInput) paidInput.value = price;
        this._recalcPatientBalance();
    },

    _recalcPatientBalance() {
        const payTypeSelect = document.getElementById('modal-payment-type');
        const amountInput = document.getElementById('modal-amount');
        const paidInput = document.getElementById('modal-paid-amount');
        const remInput = document.getElementById('modal-remaining-amount');
        const contractSelect = document.getElementById('modal-contract-select');
        const calcDisplay = document.getElementById('modal-calc-preview');

        const baseAmount = Number(amountInput?.value || 0);
        const isCorp = payTypeSelect?.value === 'corporate';

        if (isCorp && contractSelect && contractSelect.selectedIndex > 0) {
            const opt = contractSelect.options[contractSelect.selectedIndex];
            const discRate = Number(opt.getAttribute('data-discount') || 0);
            const discVal = (baseAmount * discRate) / 100;
            const companyDue = baseAmount - discVal;
            if (paidInput) paidInput.value = 0;
            if (remInput) remInput.value = 0;
            if (calcDisplay) {
                calcDisplay.classList.remove('hidden');
                calcDisplay.innerHTML = `<div class="text-[11px] text-purple-800 dark:text-purple-200 font-bold">خصم التعاقد (${discRate}%): ${discVal} ج.م | المستحق على الشركة: <strong>${companyDue} ج.م</strong></div>`;
            }
        } else {
            if (calcDisplay) calcDisplay.classList.add('hidden');
            const paidVal = Number(paidInput?.value || 0);
            const remaining = Math.max(0, baseAmount - paidVal);
            if (remInput) remInput.value = remaining;
        }
    },

    getStoredAppointments() {
        const stored = localStorage.getItem('alwagih_appointments');
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            } catch (e) { }
        }
        const mock = this.getMockAppointments();
        localStorage.setItem('alwagih_appointments', JSON.stringify(mock));
        return mock;
    },

    saveStoredAppointments() {
        localStorage.setItem('alwagih_appointments', JSON.stringify(this.appointments));
    },

    async loadTodayAppointments() {
        const tbody = document.getElementById('appointments-table-body');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-6 text-center text-slate-400">🔄 جاري قراءة الحالات الحية من شيت جوجل (phyiso vist)...</td></tr>`;
        }

        // عرض المخزون المحلي فوراً ريثما تصل البيانات الحية من الشيت
        this.appointments = this.getStoredAppointments();
        this.renderAppointmentsTable();
        this.updateShiftSummaryKPIs();

        // قراءة حية شاملة مباشرة من شيت جوجل (الحالات + المصروفات + الإيرادات اليومية + الإجراءات + اسم العيادة)
        if (typeof SheetsSync !== 'undefined') {
            try {
                const bundle = await SheetsSync.fetchAllClinicData();
                this.sheetBundle = bundle;
                this.applyLiveBundleToUI(bundle);
                if (bundle && bundle.cases && bundle.cases.length > 0) {
                    const localUnsynced = this.appointments.filter(a => !a.from_google_sheet && !a.sheet_synced && !String(a.id).startsWith('10'));
                    this.appointments = [...localUnsynced, ...bundle.cases];
                    this.saveStoredAppointments();
                    this.renderAppointmentsTable();
                    this.updateShiftSummaryKPIs();
                    this.updateSheetStatusBadge();
                    this.populateQuickReceiptSelect();
                    Utils.showToast(`✅ تم قراءة ${bundle.cases.length} حالة و ${bundle.procedures.length} إجراء من شيت (${bundle.clinicInfo.name})`, 'success');
                }
            } catch (e) {
                console.warn('Live sheet auto-pull error:', e);
            }
        }
        this.populateQuickReceiptSelect();
    },

    applyLiveBundleToUI(bundle) {
        if (!bundle) return;
        // 1. تحديث قوائم الأطباء والإجراءات الحقيقية من الشيت
        const examSelect = document.getElementById('modal-doctor-select');
        const supSelect = document.getElementById('modal-supervising-doctor-select');
        const procSelect = document.getElementById('modal-procedure-select');

        if (examSelect && bundle.examDoctorNames && bundle.examDoctorNames.length > 0) {
            examSelect.innerHTML = bundle.examDoctorNames.map(d => `<option value="${d}">${d}</option>`).join('');
        }
        if (supSelect && bundle.supervisingDoctorNames && bundle.supervisingDoctorNames.length > 0) {
            supSelect.innerHTML = bundle.supervisingDoctorNames.map(d => `<option value="${d}">${d}</option>`).join('');
        }
        if (procSelect) {
            const hasCustomProcs = typeof CatalogManager !== 'undefined' && localStorage.getItem(CatalogManager.KEYS.SHEET_PROCS);
            if (hasCustomProcs) {
                const managed = CatalogManager.getSheetProcedures();
                procSelect.innerHTML = managed.map(p =>
                    `<option value="${p.label}" data-price="${p.defaultPrice}">${p.label} (${p.defaultPrice} ج.م)${p.fromSheet ? ' ★' : ''}</option>`
                ).join('');
            } else if (bundle.procedures && bundle.procedures.length > 0) {
                procSelect.innerHTML = bundle.procedures.map(p =>
                    `<option value="${p.label}" data-price="${p.defaultPrice}">${p.label} (${p.defaultPrice} ج.م)${p.fromSheet ? ' ★' : ''}</option>`
                ).join('');
            }
        }

        // 2. تحديث بطاقة الإيرادات والمصروفات اليومية
        const day = bundle.latestDaySummary || { date: '—', revenue: 0, expenses: 0, net: 0 };
        const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setEl('rec-daily-date-label', day.date || 'اليوم');
        setEl('rec-daily-rev', `${(day.revenue || 0).toLocaleString()} ج.م`);
        setEl('rec-daily-exp', `${(day.expenses || 0).toLocaleString()} ج.م`);
        setEl('rec-daily-net', `${(day.net || 0).toLocaleString()} ج.م`);
        if (bundle.kpis) {
            setEl('rec-sheet-tot-rev', `${(bundle.kpis.totalRevenue || 0).toLocaleString()} ج.م`);
            setEl('rec-sheet-tot-exp', `${(bundle.kpis.totalExpenses || 0).toLocaleString()} ج.م`);
        }
    },

    async pullFromGoogleSheet() {
        if (typeof SheetsSync === 'undefined') return;
        Utils.showToast('🔄 جاري سحب كافة الحالات والإجراءات والإيرادات اليومية من شيت جوجل...', 'info');
        const bundle = await SheetsSync.fetchAllClinicData();
        this.sheetBundle = bundle;
        this.applyLiveBundleToUI(bundle);
        if (bundle && bundle.cases && bundle.cases.length > 0) {
            const localUnsynced = this.appointments.filter(a => !a.from_google_sheet && !a.sheet_synced && !String(a.id).startsWith('10'));
            this.appointments = [...localUnsynced, ...bundle.cases];
            this.saveStoredAppointments();
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
            this.populateQuickReceiptSelect();
            Utils.showToast(`✅ تم سحب ${bundle.cases.length} حالة و ${bundle.expenses.length} مصروف مباشرة من شيت جوجل!`, 'success');
        } else {
            Utils.showToast('تعذر سحب الحالات حالياً — تأكد من الاتصال بالإنترنت', 'warning');
        }
    },

    scrollToReceiptBox() {
        const box = document.getElementById('rec-instant-receipt-box');
        if (box && typeof box.scrollIntoView === 'function') {
            box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    },

    populateQuickReceiptSelect(selectedId) {
        const sel = document.getElementById('rec-quick-receipt-select');
        if (!sel) return;
        const list = (this.appointments || []).slice(0, 60);
        sel.innerHTML = list.map(a => {
            const name = a.patient ? a.patient.full_name : a.patient_name;
            const proc = a.procedure_name || a.procedure_notes || 'جلسة';
            return `<option value="${a.id}">${a.booking_code || ''} — ${name} (${proc} • ${a.amount || 0} ج.م)</option>`;
        }).join('');
        if (selectedId) sel.value = selectedId;
    },

    printSelectedQuickReceipt() {
        const sel = document.getElementById('rec-quick-receipt-select');
        const fmt = document.getElementById('rec-receipt-format')?.value || 'thermal';
        if (!sel || !sel.value) {
            Utils.showToast('اختر حالة المريض أولاً لطباعة الإيصال', 'warning');
            return;
        }
        this.printReceipt(sel.value, fmt);
    },

    openCheckoutModal(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        document.getElementById('checkout-appt-id').value = apt.id;
        setEl('checkout-patient-name', apt.patient ? apt.patient.full_name : apt.patient_name);
        setEl('checkout-proc-name', apt.procedure_name || apt.procedure_notes || 'جلسة');
        setEl('checkout-total-amount', Utils.formatCurrency(apt.amount || 0));
        setEl('checkout-patient-subtitle', `كود الحجز: ${apt.booking_code || apt.id}`);
        const paidInput = document.getElementById('checkout-paid-input');
        if (paidInput) paidInput.value = apt.amount || 0;
        const methodSel = document.getElementById('checkout-pay-method');
        if (methodSel && apt.payment_method_label) {
            const found = Array.from(methodSel.options).find(o => o.value === apt.payment_method_label);
            if (found) methodSel.value = found.value;
        }
        document.getElementById('rec-checkout-modal')?.classList.remove('hidden');
    },

    async confirmCheckoutAndPrint(e) {
        if (e && e.preventDefault) e.preventDefault();
        const apptId = document.getElementById('checkout-appt-id')?.value;
        const paidVal = parseFloat(document.getElementById('checkout-paid-input')?.value || '0') || 0;
        const payMethod = document.getElementById('checkout-pay-method')?.value || 'كاش';

        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;

        apt.patient_paid_amount = paidVal;
        apt.remaining_balance = Math.max(0, Number(apt.amount || 0) - paidVal);
        apt.payment_method_label = payMethod;
        apt.payment_type = payMethod.includes('تعاقد') ? 'corporate' : 'cash';
        apt.status = 'completed';
        apt.paid_at = new Date().toLocaleTimeString('ar-EG');
        apt.admin_notes = `تمت المحاسبة (${paidVal} ج.م - ${payMethod}) بواسطة ${this.currentStaff?.full_name || 'الريسبشن'}`;
        this.saveStoredAppointments();

        if (typeof SheetsSync !== 'undefined') {
            await SheetsSync.syncCaseToSheet(apt, 'upsert_booking');
            this.saveStoredAppointments();
        }

        document.getElementById('rec-checkout-modal')?.classList.add('hidden');
        const badge = document.getElementById('rec-last-paid-badge');
        if (badge) badge.textContent = `✅ آخر محاسبة: ${apt.patient_name} (${paidVal} ج.م)`;

        this.populateQuickReceiptSelect(apt.id);
        this.renderAppointmentsTable();
        this.updateShiftSummaryKPIs();
        this.updateSheetStatusBadge();

        Utils.showToast(`✅ تمت المحاسبة وتسميع الحساب في الشيت — جاري طباعة الإيصال الآن 🧾`, 'success');
        const fmt = document.getElementById('rec-receipt-format')?.value || 'thermal';
        this.printReceipt(apt.id, fmt);
    },

    openGoogleSheetSettings() {
        if (typeof SheetsSync === 'undefined') return;
        SheetsSync.openSyncModal((updatedList) => {
            if (Array.isArray(updatedList)) {
                this.appointments = updatedList;
            }
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
        });
    },

    onSearchChanged() {
        this.searchQuery = (document.getElementById('search-input')?.value || '').trim().toLowerCase();
        this.statusFilter = document.getElementById('rec-filter-select')?.value || 'all';
        this.renderAppointmentsTable();
    },

    getFilteredAppointments() {
        return (this.appointments || []).filter(apt => {
            const q = this.searchQuery;
            if (q) {
                const hay = [
                    apt.booking_code,
                    apt.patient?.full_name || apt.patient_name,
                    apt.patient?.phone || apt.patient_phone,
                    apt.exam_doctor || apt.doctor_name,
                    apt.supervising_doctor,
                    apt.procedure_name,
                    apt.procedure_notes
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            if (this.statusFilter === 'balance_due') {
                return Number(apt.remaining_balance || 0) > 0 && apt.status !== 'cancelled';
            }
            if (this.statusFilter !== 'all') {
                return apt.status === this.statusFilter;
            }
            return true;
        });
    },

    renderAppointmentsTable() {
        const tbody = document.getElementById('appointments-table-body');
        if (!tbody) return;

        const filtered = this.getFilteredAppointments();
        const countBadge = document.getElementById('rec-visible-count-badge');
        const showing = this.visibleLimit > 0 ? filtered.slice(0, this.visibleLimit) : filtered;
        if (countBadge) {
            countBadge.textContent = showing.length < filtered.length
                ? `عرض ${showing.length} من أصل ${filtered.length} حالة`
                : `${filtered.length} حالة`;
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-slate-400">لا توجد حالات مطابقة للبحث حالياً.</td></tr>`;
            return;
        }

        const rowsHtml = showing.map((apt, index) => {
            const patientName = apt.patient ? apt.patient.full_name : (apt.patient_name || 'مريض غير محدد');
            const patientPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '—');
            const examDoctor = apt.exam_doctor || (apt.doctor ? apt.doctor.full_name : (apt.doctor_name || 'د. مؤمن البحيري'));
            const supDoctor = apt.supervising_doctor || examDoctor;
            const code = apt.booking_code || `#${index + 101}`;
            const procedure = apt.procedure_name || apt.procedure_notes || 'جلسة علاج طبيعي';
            const remaining = Number(apt.remaining_balance || 0);
            const paid = apt.patient_paid_amount !== undefined ? Number(apt.patient_paid_amount) : (apt.payment_type === 'corporate' ? 0 : Number(apt.amount || 0));

            const isCorp = apt.payment_type === 'corporate';
            const payBadge = isCorp
                ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">🏢 ${apt.contract_name || 'تعاقد'}</span>`
                : `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">💵 ${apt.payment_method_label || 'كاش'}</span>`;

            const syncBadge = apt.sheet_synced
                ? `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">✅ مسمّع بالشيت</span>`
                : `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">⏳ بانتظار المزامنة</span>`;

            return `
                <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition border-b border-slate-100 dark:border-slate-800 text-xs">
                    <td class="py-3 px-3">
                        <div class="font-mono font-black text-sky-700 dark:text-sky-400">${code}</div>
                        ${syncBadge}
                    </td>
                    <td class="py-3 px-3">
                        <div class="font-bold text-slate-900 dark:text-white">${patientName}</div>
                        <div class="text-[11px] text-slate-400 font-mono">${patientPhone}</div>
                    </td>
                    <td class="py-3 px-3">
                        <div class="font-bold text-slate-800 dark:text-slate-200 text-[11px]">كشف: ${examDoctor}</div>
                        <div class="text-[10px] text-slate-500">مشرف: ${supDoctor}</div>
                    </td>
                    <td class="py-3 px-3 max-w-[180px]">
                        <div class="font-semibold text-slate-800 dark:text-slate-200 truncate" title="${procedure}">${procedure}</div>
                    </td>
                    <td class="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        <div>${apt.date || new Date().toISOString().split('T')[0]}</div>
                        <div class="text-slate-400">${Utils.formatTime(apt.time_slot)}</div>
                    </td>
                    <td class="py-3 px-3">
                        <div class="font-black text-slate-900 dark:text-white font-mono">${Utils.formatCurrency(apt.amount)}</div>
                        <div class="mt-0.5 flex flex-wrap items-center gap-1">${payBadge}</div>
                        ${!isCorp ? `<div class="text-[10px] mt-0.5 font-mono ${remaining > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600'}">مدفوع: ${paid} ${remaining > 0 ? '| متبقي: ' + remaining + ' ج.م' : '✓ خالص'}</div>` : ''}
                    </td>
                    <td class="py-3 px-3">${Utils.renderStatusBadge(apt.status)}</td>
                    <td class="py-3 px-3 text-center">
                        <div class="flex items-center justify-center gap-1 flex-wrap">
                            <button onclick="ReceptionistApp.openCheckoutModal('${apt.id}')" title="محاسبة المريض وطباعة الإيصال الفوري" class="btn-press px-2 py-1 text-[10px] font-black rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition">💰🧾 محاسبة وإيصال</button>
                            <button onclick="ReceptionistApp.sendWhatsAppConfirmation('${apt.id}')" title="إرسال واتساب يدوي" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition">💬 واتساب</button>
                            ${remaining > 0 && apt.status !== 'cancelled' ? `
                                <button onclick="ReceptionistApp.settlePatientBalance('${apt.id}')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 transition">💰 سداد المتبقي</button>
                            ` : ''}
                            ${apt.status === 'pending' ? `
                                <button onclick="ReceptionistApp.updateStatus('${apt.id}', 'confirmed')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 transition">تأكيد</button>
                            ` : ''}
                            ${apt.status === 'confirmed' ? `
                                <button onclick="ReceptionistApp.updateStatus('${apt.id}', 'completed')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition">إتمام</button>
                            ` : ''}
                            <button onclick="ReceptionistApp.syncSingleRow('${apt.id}')" title="تسميع الحالة في شيت جوجل" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition">📤 شيت</button>
                            <button onclick="ReceptionistApp.printReceipt('${apt.id}')" title="طباعة إيصال وحساب المريض" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition">🖨️ إيصال</button>
                            ${apt.status !== 'cancelled' ? `
                                <button onclick="ReceptionistApp.updateStatus('${apt.id}', 'cancelled')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition">إلغاء</button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const moreHtml = showing.length < filtered.length
            ? `<tr><td colspan="8" class="py-3 text-center bg-slate-50 dark:bg-slate-950">
                <button type="button" onclick="ReceptionistApp.visibleLimit = 0; ReceptionistApp.renderAppointmentsTable();" class="btn-press px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm">
                    📋 عرض جميع الحالات (${filtered.length} حالة من الشيت)
                </button>
              </td></tr>`
            : '';

        tbody.innerHTML = rowsHtml + moreHtml;
    },

    async settlePatientBalance(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const rem = Number(apt.remaining_balance || 0);
        if (rem <= 0) return;

        apt.patient_paid_amount = Number(apt.amount || 0);
        apt.remaining_balance = 0;
        apt.admin_notes = `تم تحصيل المتبقي (${rem} ج.م) بواسطة ${this.currentStaff?.full_name || 'الاستقبال'}`;
        this.saveStoredAppointments();

        if (typeof SheetsSync !== 'undefined') {
            await SheetsSync.syncCaseToSheet(apt, 'upsert_booking');
            this.saveStoredAppointments();
            this.updateSheetStatusBadge();
        }

        Utils.showToast(`✅ تم سداد المتبقي (${Utils.formatCurrency(rem)}) وتحديث حساب المريض وشيت جوجل!`, 'success');
        this.renderAppointmentsTable();
        this.updateShiftSummaryKPIs();
    },

    async syncSingleRow(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt || typeof SheetsSync === 'undefined') return;
        const res = await SheetsSync.syncCaseToSheet(apt, 'upsert_booking');
        this.saveStoredAppointments();
        this.renderAppointmentsTable();
        this.updateSheetStatusBadge();
        if (res.synced) {
            Utils.showToast(`✅ تم تسميع الحالة (${apt.booking_code}) في شيت جوجل بنجاح!`, 'success');
        } else if (res.queued) {
            Utils.showToast(`⏳ تم تجهيز الحالة (${apt.booking_code}) — افتح «مزامنة وإعداد الكتابة» لإدخال رابط النشر`, 'warning');
        }
    },

    printReceipt(apptId, format = 'thermal') {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const patientName = apt.patient ? apt.patient.full_name : apt.patient_name;
        const paid = apt.patient_paid_amount !== undefined ? Number(apt.patient_paid_amount) : Number(apt.amount || 0);
        const rem = Number(apt.remaining_balance || 0);
        const dateStr = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        const timeNow = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        const clinic = typeof SheetsSync !== 'undefined' ? SheetsSync.getCachedClinicInfo() : { name: 'مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
        const maxW = format === 'a4' ? '680px' : '380px';

        const html = `
        <div dir="rtl" style="max-width: ${maxW}; margin: 0 auto; padding: ${format === 'a4' ? '28px' : '18px'}; background: white; color: #0f172a; border: 2px solid #0d9488; border-radius: 14px; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; font-size: ${format === 'a4' ? '13px' : '12px'};">
            <div style="text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 12px;">
                <img src="../../assets/logo-mark.svg" style="width: 52px; height: 52px; margin: 0 auto 6px; border-radius: 10px;" alt="شعار المركز">
                <h2 style="margin: 0; font-size: ${format === 'a4' ? '18px' : '15px'}; color: #0f766e;">${clinic.name}</h2>
                <div style="font-size: 10px; color: #475569; margin-top: 2px;">📍 ${clinic.address} • 📞 ${clinic.phone}</div>
                <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-top: 6px; background: #f0fdfa; display: inline-block; padding: 3px 12px; border-radius: 8px; border: 1px solid #99f6e4;">إيصال سداد ومحاسبة مريض رسمي</div>
                <div style="font-family: monospace; font-weight: bold; margin-top: 5px; color: #0369a1;">كود الحجز: ${apt.booking_code || apt.id}</div>
            </div>
            <div style="line-height: 1.95;">
                <div><strong>تاريخ الإيصال:</strong> ${dateStr} — ${timeNow}</div>
                <div><strong>اسم المريض:</strong> ${patientName}</div>
                <div><strong>الهاتف / واتساب:</strong> ${apt.patient_phone || '—'}</div>
                <div><strong>طبيب الكشف:</strong> ${apt.exam_doctor || apt.doctor_name || '—'}</div>
                <div><strong>الطبيب المشرف:</strong> ${apt.supervising_doctor || '—'}</div>
                <div><strong>نوع الإجراء / الجلسة:</strong> ${apt.procedure_name || apt.procedure_notes || 'جلسة'}</div>
                <div><strong>طريقة السداد:</strong> ${apt.payment_type === 'corporate' ? ('تعاقد - ' + (apt.contract_name || '')) : (apt.payment_method_label || 'كاش')}</div>
            </div>
            <div style="margin-top: 14px; padding: 12px; background: #f0fdfa; border: 1.5px solid #14b8a6; border-radius: 10px; font-family: monospace;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;"><span>إجمالي قيمة الإجراء:</span><strong>${Utils.formatCurrency(apt.amount)}</strong></div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #047857; font-size: 13px;"><span>المبلغ المدفوع الآن:</span><strong>${Utils.formatCurrency(paid)}</strong></div>
                <div style="display: flex; justify-content: space-between; color: ${rem > 0 ? '#be123c' : '#475569'};"><span>المتبقي على المريض:</span><strong>${rem > 0 ? Utils.formatCurrency(rem) : '0 ج.م (خالص السداد ✓)'}</strong></div>
            </div>
            <div style="text-align: center; margin-top: 14px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 10px; color: #64748b;">
                أصدر بواسطة: ${this.currentStaff?.full_name || 'الاستقبال'} • نتمنى لكم دوام الصحة والعافية
            </div>
        </div>`;

        const area = document.getElementById('rec-print-area');
        if (area) {
            area.innerHTML = html;
            window.print();
        }
    },

    printDailySchedule() {
        const list = this.getFilteredAppointments();
        const dateStr = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        const totalAmt = list.filter(a => a.status !== 'cancelled').reduce((s, a) => s + Number(a.amount || 0), 0);
        const totalPaid = list.filter(a => a.status !== 'cancelled').reduce((s, a) => s + Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : a.amount || 0), 0);

        const html = `
        <div dir="rtl" style="padding: 20px; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0d9488; padding-bottom: 12px; margin-bottom: 16px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <img src="../../assets/logo-mark.svg" style="width: 48px; height: 48px; border-radius: 10px;">
                    <div>
                        <h2 style="margin: 0; font-size: 18px; color: #0f766e;">كشف الحجوزات والإجراءات وحسابات المرضى</h2>
                        <div style="font-size: 11px; color: #64748b;">مجمع الوجيه الطبي • التاريخ: ${dateStr}</div>
                    </div>
                </div>
                <div style="text-align: left; font-size: 11px;">
                    <div>عدد الحالات: <strong>${list.length}</strong></div>
                    <div>إجمالي القيمة: <strong>${Utils.formatCurrency(totalAmt)}</strong></div>
                    <div>المحصل الفعلي: <strong>${Utils.formatCurrency(totalPaid)}</strong></div>
                </div>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                <thead>
                    <tr style="background: #f1f5f9;">
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">الكود</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">المريض</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">الهاتف</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">طبيب الكشف / المشرف</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">الإجراء</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">القيمة</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">المدفوع</th>
                        <th style="border: 1px solid #cbd5e1; padding: 6px;">المتبقي</th>
                    </tr>
                </thead>
                <tbody>
                    ${list.map(a => `
                        <tr>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-family: monospace;">${a.booking_code || a.id}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-weight: bold;">${a.patient_name || a.patient?.full_name || ''}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-family: monospace;">${a.patient_phone || ''}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px;">${a.exam_doctor || a.doctor_name || ''} / ${a.supervising_doctor || ''}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px;">${a.procedure_name || a.procedure_notes || 'جلسة'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-family: monospace;">${a.amount || 0}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-family: monospace;">${a.patient_paid_amount !== undefined ? a.patient_paid_amount : a.amount || 0}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px; font-family: monospace;">${a.remaining_balance || 0}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>`;
        const area = document.getElementById('rec-print-area');
        if (area) {
            area.innerHTML = html;
            window.print();
        }
    },

    async updateStatus(apptId, newStatus) {
        try {
            if (typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
                await window.db.from('appointments').update({ status: newStatus }).eq('id', apptId);
            }
            const item = this.appointments.find(a => a.id === apptId);
            if (item) {
                item.status = newStatus;
                if (typeof SheetsSync !== 'undefined') {
                    await SheetsSync.syncCaseToSheet(item, 'upsert_booking');
                }
            }
            this.saveStoredAppointments();

            Utils.showToast(`تم تحديث حالة الحجز وتسميعها في الشيت`, 'success');
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
        } catch (err) {
            Utils.showToast('تعذر تحديث الحالة: ' + err.message, 'error');
        }
    },

    updateShiftSummaryKPIs() {
        const totalAppointments = this.appointments.length;
        const activeNonCancelled = this.appointments.filter(a => a.status !== 'cancelled');
        const confirmedOrCompleted = this.appointments.filter(a => a.status === 'confirmed' || a.status === 'completed');

        const cashRevenue = activeNonCancelled
            .filter(a => a.payment_type !== 'corporate')
            .reduce((sum, a) => sum + Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : a.amount || 0), 0);

        const totalRemaining = activeNonCancelled
            .reduce((sum, a) => sum + Number(a.remaining_balance || 0), 0);

        const corporateClaims = activeNonCancelled
            .filter(a => a.payment_type === 'corporate')
            .reduce((sum, a) => sum + Number(a.company_claim_amount || a.amount || 0), 0);

        const revEl = document.getElementById('shift-revenue-display');
        const remEl = document.getElementById('shift-remaining-display');
        const corpEl = document.getElementById('shift-corporate-display');
        const countEl = document.getElementById('shift-count-display');

        if (revEl) revEl.textContent = Utils.formatCurrency(cashRevenue);
        if (remEl) remEl.textContent = Utils.formatCurrency(totalRemaining);
        if (corpEl) corpEl.textContent = Utils.formatCurrency(corporateClaims);
        if (countEl) countEl.textContent = `${confirmedOrCompleted.length} / ${totalAppointments}`;
    },

    openShiftCloseoutModal() {
        const modal = document.getElementById('shift-closeout-modal');
        if (!modal) return;

        const totalCases = this.appointments.length;
        const activeNonCancelled = this.appointments.filter(a => a.status !== 'cancelled');
        const confirmedOrCompleted = this.appointments.filter(a => a.status === 'confirmed' || a.status === 'completed');
        const cashRevenue = activeNonCancelled
            .filter(a => a.payment_type !== 'corporate')
            .reduce((sum, a) => sum + Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : a.amount || 0), 0);
        const corpClaims = activeNonCancelled
            .filter(a => a.payment_type === 'corporate')
            .reduce((sum, a) => sum + Number(a.company_claim_amount || a.amount || 0), 0);
        const cancelledCount = this.appointments.filter(a => a.status === 'cancelled').length;

        document.getElementById('modal-closeout-cases').textContent = totalCases;
        document.getElementById('modal-closeout-completed').textContent = confirmedOrCompleted.length;
        document.getElementById('modal-closeout-cancelled').textContent = cancelledCount;
        document.getElementById('modal-closeout-revenue').textContent = Utils.formatCurrency(cashRevenue);
        document.getElementById('modal-closeout-corp').textContent = Utils.formatCurrency(corpClaims);

        modal.classList.remove('hidden');
    },

    exportShiftExcel() {
        if (!window.Reports) return;
        const shiftInfo = {
            clinicName: 'مركز الوجيه / فيزيو إكسبيرت التخصصي',
            staffName: this.currentStaff ? this.currentStaff.full_name : 'مسؤول الاستقبال'
        };
        Reports.exportShiftToExcel(shiftInfo, this.appointments);
    },

    bindEvents() {
        const openBtn = document.getElementById('btn-open-booking-modal');
        const closeBtn = document.getElementById('btn-close-booking-modal');
        const modal = document.getElementById('booking-modal');

        if (openBtn && modal) {
            openBtn.onclick = () => {
                const dateEl = document.getElementById('modal-date');
                if (dateEl && !dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
                this._recalcPatientBalance();
                modal.classList.remove('hidden');
            };
        }
        if (closeBtn && modal) closeBtn.onclick = () => modal.classList.add('hidden');

        const payTypeSelect = document.getElementById('modal-payment-type');
        const corpContainer = document.getElementById('modal-corporate-container');
        const amountInput = document.getElementById('modal-amount');
        const paidInput = document.getElementById('modal-paid-amount');
        const contractSelect = document.getElementById('modal-contract-select');

        if (payTypeSelect && corpContainer) {
            payTypeSelect.onchange = () => {
                corpContainer.classList.toggle('hidden', payTypeSelect.value !== 'corporate');
                this._recalcPatientBalance();
            };
        }
        if (contractSelect) contractSelect.onchange = () => this._recalcPatientBalance();
        if (amountInput) {
            amountInput.oninput = () => {
                if (paidInput && payTypeSelect?.value !== 'corporate') paidInput.value = amountInput.value;
                this._recalcPatientBalance();
            };
        }
        if (paidInput) paidInput.oninput = () => this._recalcPatientBalance();

        const form = document.getElementById('new-appointment-form');
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const name = document.getElementById('modal-patient-name').value.trim();
                const phone = document.getElementById('modal-patient-phone').value.trim();
                const age = document.getElementById('modal-patient-age')?.value?.trim() || '';
                const dateVal = document.getElementById('modal-date')?.value || new Date().toISOString().split('T')[0];
                const time = document.getElementById('modal-time').value || '14:00';
                const examDoctor = document.getElementById('modal-doctor-select')?.value || 'د. مؤمن البحيري';
                const supDoctor = document.getElementById('modal-supervising-doctor-select')?.value || examDoctor;
                const procName = document.getElementById('modal-procedure-select')?.value || 'جلسة علاج طبيعي';
                const procNotes = document.getElementById('modal-procedure-notes')?.value?.trim() || '';
                const amount = parseFloat(document.getElementById('modal-amount').value || 0);
                const payType = payTypeSelect ? payTypeSelect.value : 'cash';

                const payLabelMap = { cash: 'كاش', vodafone: 'فودافون كاش / إنستاباي', visa: 'فيزا', corporate: 'تعاقد' };
                let contractName = null;
                let discRate = 0;
                let discAmount = 0;
                let companyClaim = 0;
                let patientPaid = parseFloat(paidInput?.value || amount);
                let remainingBalance = Math.max(0, amount - patientPaid);

                if (payType === 'corporate' && contractSelect && contractSelect.selectedIndex > 0) {
                    const opt = contractSelect.options[contractSelect.selectedIndex];
                    contractName = opt.text.split('(')[0].trim();
                    discRate = Number(opt.getAttribute('data-discount') || 0);
                    discAmount = (amount * discRate) / 100;
                    companyClaim = amount - discAmount;
                    patientPaid = 0;
                    remainingBalance = 0;
                }

                const nextNum = 631 + this.appointments.filter(a => !a.from_google_sheet).length;
                const bookingCode = 'PE-2026-' + String(nextNum).padStart(3, '0');

                const newApt = {
                    id: 'apt_' + Date.now(),
                    booking_code: bookingCode,
                    date: dateVal,
                    patient_name: name,
                    patient_phone: phone,
                    patient_age: age,
                    doctor_name: examDoctor,
                    exam_doctor: examDoctor,
                    supervising_doctor: supDoctor,
                    procedure_name: procName,
                    procedure_notes: procNotes ? `${procName} | ${procNotes}` : procName,
                    time_slot: time,
                    amount,
                    payment_type: payType === 'corporate' ? 'corporate' : 'cash',
                    payment_method_label: payLabelMap[payType] || 'كاش',
                    contract_name: contractName,
                    discount_percentage: discRate,
                    discount_amount: discAmount,
                    patient_paid_amount: patientPaid,
                    remaining_balance: remainingBalance,
                    company_claim_amount: companyClaim,
                    status: 'confirmed',
                    sheet_synced: false
                };

                this.appointments.unshift(newApt);
                this.saveStoredAppointments();

                // تسميع فوري للحالة والإجراء في شيت جوجل
                if (typeof SheetsSync !== 'undefined') {
                    const syncRes = await SheetsSync.syncCaseToSheet(newApt, 'upsert_booking');
                    this.saveStoredAppointments();
                    if (syncRes.synced) {
                        Utils.showToast(`✅ تم حفظ الحالة (${newApt.booking_code}) وتسميعها مباشرة في شيت جوجل!`, 'success');
                    } else {
                        Utils.showToast(`✅ تم حفظ الحالة (${newApt.booking_code}) وإضافتها لقائمة المزامنة مع شيت جوجل`, 'success');
                    }
                } else {
                    Utils.showToast('تم تسجيل الحجز بنجاح', 'success');
                }

                modal.classList.add('hidden');
                form.reset();
                const dateReset = document.getElementById('modal-date');
                if (dateReset) dateReset.value = new Date().toISOString().split('T')[0];
                if (corpContainer) corpContainer.classList.add('hidden');
                this.populateQuickReceiptSelect(newApt.id);
                this.renderAppointmentsTable();
                this.updateShiftSummaryKPIs();
                this.updateSheetStatusBadge();

                // إذا اختار موظف الاستقبال «حفظ ومحاسبة وطباعة الإيصال فوراً»
                if (this._printAfterSave) {
                    this._printAfterSave = false;
                    const badge = document.getElementById('rec-last-paid-badge');
                    if (badge) badge.textContent = `✅ آخر محاسبة: ${newApt.patient_name} (${newApt.patient_paid_amount} ج.م)`;
                    const fmt = document.getElementById('rec-receipt-format')?.value || 'thermal';
                    this.printReceipt(newApt.id, fmt);
                }
            };
        }
    },

    sendWhatsAppConfirmation(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (apt && typeof WhatsAppService !== 'undefined') {
            WhatsAppService.showBookingConfirmationModal(apt);
        }
    },

    getMockContracts() {
        return [
            { id: 'c1', name: 'شركة مصر للتأمين', discount_percentage: 20 },
            { id: 'c2', name: 'نقابة المهندسين', discount_percentage: 25 },
            { id: 'c3', name: 'بتروتريد للخدمات البترولية', discount_percentage: 30 },
            { id: 'c4', name: 'أكسا للتأمين الطبي (AXA)', discount_percentage: 15 }
        ];
    },

    getMockAppointments() {
        const today = new Date().toISOString().split('T')[0];
        return [
            { id: '101', booking_code: 'PE-2026-628', date: today, patient_name: 'ساميه ابراهيم سلامه', patient_phone: '01099198491', doctor_name: 'د. مؤمن البحيري', exam_doctor: 'د. مؤمن البحيري', supervising_doctor: 'د. مريم علاء', procedure_name: 'جلسة علاج طبيعي كاملة', procedure_notes: 'جلسة علاج طبيعي كاملة', time_slot: '10:30', amount: 400, payment_type: 'cash', payment_method_label: 'كاش', patient_paid_amount: 400, remaining_balance: 0, company_claim_amount: 0, status: 'confirmed', sheet_synced: true },
            { id: '102', booking_code: 'PE-2026-629', date: today, patient_name: 'عمار هاني صلاح', patient_phone: '01111387559', doctor_name: 'د. مؤمن البحيري', exam_doctor: 'د. مؤمن البحيري', supervising_doctor: 'د. أحمد محمد', procedure_name: 'جلسة تنبيه كهربائي وألتراساوند', procedure_notes: 'جلسة تنبيه كهربائي وألتراساوند', time_slot: '11:30', amount: 300, payment_type: 'cash', payment_method_label: 'كاش', patient_paid_amount: 200, remaining_balance: 100, company_claim_amount: 0, status: 'confirmed', sheet_synced: true },
            { id: '103', booking_code: 'PE-2026-630', date: today, patient_name: 'كريم عادل مبروك', patient_phone: '01277835838', doctor_name: 'د. مؤمن البحيري', exam_doctor: 'د. مؤمن البحيري', supervising_doctor: 'د. أحمد محمد', procedure_name: 'جلسة علاج طبيعي كاملة', procedure_notes: 'جلسة علاج طبيعي كاملة', time_slot: '12:30', amount: 400, payment_type: 'cash', payment_method_label: 'كاش', patient_paid_amount: 400, remaining_balance: 0, company_claim_amount: 0, status: 'pending', sheet_synced: true }
        ];
    }
};

window.ReceptionistApp = ReceptionistApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => ReceptionistApp.init());
    } else {
        ReceptionistApp.init();
    }
}
