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
    _modalSaveMode: 'pending',
    wcRosterTab: 'pending',
    wcScheduleMode: 'daily', // 'daily' | 'weekly' | 'monthly'
    wcDayOnlyFilter: true, // عرض حالات اليوم المختار فقط (يوم بيومه)
    wcSelectedDate: new Date().toISOString().split('T')[0],

    async init() {
        const authData = await Auth.protectRoute(['receptionist', 'reception_manager', 'accountant', 'admin', 'superadmin', 'trial']);
        if (!authData) return;

        this.currentStaff = authData.profile;
        const nameEl = document.getElementById('user-display-name');
        if (nameEl) nameEl.textContent = this.currentStaff.full_name || 'مسؤول الاستقبال';

        // إظهار زر إضافة يوزرات موظفين (بدون صلاحيات) لمدير الريسبشن ومدير العيادة
        const staffCreatorBtn = document.getElementById('rec-create-staff-btn');
        if (staffCreatorBtn && ['reception_manager', 'admin', 'superadmin'].includes(this.currentStaff.role)) {
            staffCreatorBtn.classList.remove('hidden');
        }

        // إظهار زر العودة للوحة المدير فقط لو المستخدم هو مدير العيادة
        const backAdminBtn = document.getElementById('rec-back-admin-btn');
        if (backAdminBtn && (this.currentStaff.role === 'admin' || this.currentStaff.role === 'superadmin')) {
            backAdminBtn.classList.remove('hidden');
        }

        // تهيئة اختيار التاريخ الاختياري (أيام الشهر كامل + الشهور + السنوات)
        this.initOptionalDatePickers();

        this.initShiftTracker();
        this.updateSheetStatusBadge();
        await this.loadContractsList();
        this.loadDoctorsList();
        this.loadProceduresList();
        await this.loadTodayAppointments();
        this.initWeeklyClinics();
        this._syncTableQuickTabStyles();
        this.bindEvents();

        // استقبال مريض محوّل مباشرة من «سجل المرضى الموحد»
        try {
            const rawTr = sessionStorage.getItem('alwagih_transfer_patient');
            if (rawTr) {
                sessionStorage.removeItem('alwagih_transfer_patient');
                const p = JSON.parse(rawTr);
                if (p && p.name && typeof PatientRegistry !== 'undefined') {
                    setTimeout(() => PatientRegistry.transferPatientToBooking(p.id), 150);
                }
            }
        } catch (e) {}

        window.addEventListener('alwagih_language_changed', () => this.renderAppointmentsTable());
    },

    updateSheetStatusBadge() {
        const badge = document.getElementById('rec-sheet-status-badge');
        if (!badge) return;
        const sheetsOn = typeof SheetsSync !== 'undefined' && typeof SheetsSync.isIntegrationEnabled === 'function' && SheetsSync.isIntegrationEnabled();
        if (!sheetsOn) {
            badge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/40';
            badge.textContent = '✅ قاعدة البيانات المستقلة نشطة ومؤمّنة';
            return;
        }
        const isWriteReady = SheetsSync.isWriteEndpointConfigured();
        const pendingCount = SheetsSync.getPendingQueue().length;
        if (isWriteReady) {
            badge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/40';
            badge.textContent = `✅ تكامل Google Sheets نشط${pendingCount > 0 ? ' • معلق: ' + pendingCount : ''}`;
        } else {
            badge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/30 text-amber-200 border border-amber-400/40';
            badge.textContent = `🔌 تكامل Sheets مفعّل (أكمل الإعداد من القائمة العلوية)`;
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
            if (typeof CatalogManager !== 'undefined') {
                this.contracts = CatalogManager.getContracts().filter(c => c.status !== 'inactive');
            } else if (typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
                const { data } = await window.db.from('corporate_contracts').select('*').eq('status', 'active');
                this.contracts = data || this.getMockContracts();
            } else {
                this.contracts = this.getMockContracts();
            }

            const select = document.getElementById('modal-contract-select');
            if (select) {
                select.innerHTML = '<option value="">اختر الشركة أو جهة التعاقد...</option>' +
                    this.contracts.map(c => `
                        <option value="${c.id}" data-discount="${c.discount_percentage || 0}" data-copay="${c.patient_copay_percentage || 0}">
                            ${c.name} (خصم ${c.discount_percentage || 0}% • تحصيل مريض ${c.patient_copay_percentage || 0}%)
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

        const regDocs = (typeof ClinicLists !== 'undefined' && typeof ClinicLists.getAllDoctors === 'function')
            ? ClinicLists.getAllDoctors()
            : { exam: [], sessions: [], all: [] };

        const examDocs = (regDocs && regDocs.exam) ? regDocs.exam : [];
        const supDocs = (regDocs && regDocs.sessions) ? regDocs.sessions : [];

        if (examSelect) {
            const prev = examSelect.value;
            examSelect.innerHTML = examDocs.length
                ? examDocs.map(d => `<option value="${d}">${d}</option>`).join('')
                : '<option value="">— أضف طبيباً من زر (👨‍⚕️ إدارة الأطباء) —</option>';
            if (prev && examDocs.includes(prev)) examSelect.value = prev;
        }
        if (supSelect) {
            const prev = supSelect.value;
            supSelect.innerHTML = supDocs.length
                ? supDocs.map(d => `<option value="${d}">${d}</option>`).join('')
                : '<option value="">— أضف طبيباً مشرفاً —</option>';
            if (prev && supDocs.includes(prev)) supSelect.value = prev;
        }
    },

    loadProceduresList() {
        const procSelect = document.getElementById('modal-procedure-select');
        if (!procSelect) return;
        const procs = (typeof CatalogManager !== 'undefined')
            ? CatalogManager.getSheetProcedures()
            : ((typeof SheetsSync !== 'undefined' && SheetsSync.STANDARD_PROCEDURES)
                ? SheetsSync.STANDARD_PROCEDURES
                : [{ label: 'كشف', defaultPrice: 0 }]);

        procSelect.innerHTML = procs.map(p => {
            const pr = Number(p.defaultPrice || 0);
            return `<option value="${p.label}" data-price="${pr}">${p.label}${pr > 0 ? ' (' + pr + ' ج.م)' : ''}</option>`;
        }).join('');
    },

    onProcedureSelected() {
        const procSelect = document.getElementById('modal-procedure-select');
        const amountInput = document.getElementById('modal-amount');
        const paidInput = document.getElementById('modal-paid-amount');
        if (!procSelect || !procSelect.options || procSelect.selectedIndex < 0) return;
        const opt = procSelect.options[procSelect.selectedIndex];
        const price = Number(opt.getAttribute('data-price') || 0);
        // لا نفرض سعراً افتراضياً إذا كان 0 — المستخدم يُدخل السعر يدوياً
        if (price > 0) {
            if (amountInput) amountInput.value = price;
            if (paidInput) paidInput.value = price;
        }
        // توجيه تلقائي لنوع العيادة (كشف ومتابعة vs جلسات) حسب الإجراء المختار
        const label = String(procSelect.value || '');
        const isSes = label.includes('جلس') || label.includes('ليزر') || label.includes('موجات') || label.includes('تأهيل') || label.includes('تنبيه');
        const listTypeSel = document.getElementById('modal-list-type');
        const desiredType = isSes ? 'sessions' : 'exam_followup';
        if (listTypeSel && listTypeSel.value !== desiredType) {
            listTypeSel.value = desiredType;
            this.populateModalClinicSelector(desiredType);
        }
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
            const copayRate = Number(opt.getAttribute('data-copay') || 0);
            const split = (typeof CatalogManager !== 'undefined')
                ? CatalogManager.calculateContractSplit(baseAmount, { discount_percentage: discRate, patient_copay_percentage: copayRate })
                : { discount: Math.round((baseAmount * discRate) / 100), patientPay: 0, companyClaim: baseAmount - Math.round((baseAmount * discRate) / 100) };
            if (paidInput) paidInput.value = split.patientPay;
            if (remInput) remInput.value = 0;
            if (calcDisplay) {
                calcDisplay.classList.remove('hidden');
                calcDisplay.innerHTML = `<div class="text-[11px] text-purple-800 dark:text-purple-200 font-bold">خصم التعاقد (${discRate}%): ${split.discount} ج.م | تحصيل المريض (${copayRate}%): <strong>${split.patientPay} ج.م</strong> | مطالبة الشركة: <strong>${split.companyClaim} ج.م</strong></div>`;
            }
        } else {
            if (calcDisplay) calcDisplay.classList.add('hidden');
            const paidVal = Number(paidInput?.value || 0);
            const remaining = Math.max(0, baseAmount - paidVal);
            if (remInput) remInput.value = remaining;
        }
    },

    _apptKey() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey('alwagih_appointments')
            : 'alwagih_appointments';
    },

    _overridesKey() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey('alwagih_visit_overrides_v1')
            : 'alwagih_visit_overrides_v1';
    },

    _deletedIdsKey() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey('alwagih_deleted_visits_v1')
            : 'alwagih_deleted_visits_v1';
    },

    getVisitOverridesMap() {
        try { return JSON.parse(localStorage.getItem(this._overridesKey()) || '{}') || {}; } catch (e) { return {}; }
    },

    saveVisitOverride(apt) {
        if (!apt) return;
        const map = this.getVisitOverridesMap();
        const key = String(apt.booking_code || apt.id);
        map[key] = { ...apt };
        if (apt.id) map[String(apt.id)] = { ...apt };
        localStorage.setItem(this._overridesKey(), JSON.stringify(map));
    },

    getDeletedVisitIds() {
        try { return JSON.parse(localStorage.getItem(this._deletedIdsKey()) || '[]') || []; } catch (e) { return []; }
    },

    markVisitDeleted(aptOrId) {
        const list = new Set(this.getDeletedVisitIds());
        if (typeof aptOrId === 'object' && aptOrId) {
            if (aptOrId.id) list.add(String(aptOrId.id));
            if (aptOrId.booking_code) list.add(String(aptOrId.booking_code));
        } else if (aptOrId) {
            list.add(String(aptOrId));
        }
        localStorage.setItem(this._deletedIdsKey(), JSON.stringify(Array.from(list)));
    },

    applyVisitOverridesAndDeletions(list) {
        const deleted = new Set(this.getDeletedVisitIds());
        const overrides = this.getVisitOverridesMap();
        return (list || [])
            .filter(a => !deleted.has(String(a.id)) && !deleted.has(String(a.booking_code || '')))
            .map(a => {
                const ov = overrides[String(a.id)] || overrides[String(a.booking_code || '')];
                return ov ? { ...a, ...ov } : a;
            });
    },

    getStoredAppointments() {
        const key = this._apptKey();
        const stored = localStorage.getItem(key);
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) return parsed;
            } catch (e) { }
        }
        // بداية نظيفة 100% بدون أي حجوزات أو مبالغ تجريبية (0 حالة)
        return [];
    },

    saveStoredAppointments() {
        localStorage.setItem(this._apptKey(), JSON.stringify(this.appointments));
    },

    _mergeWithSheetCases(sheetCases, isIsolated = false) {
        if (isIsolated) return this.applyVisitOverridesAndDeletions(sheetCases || []);
        const localKept = (this.appointments || []).filter(a => !a.from_google_sheet && !String(a.id).startsWith('10'));
        const localKeys = new Set();
        localKept.forEach(a => {
            if (a.booking_code) localKeys.add(String(a.booking_code));
            if (a.id) localKeys.add(String(a.id));
        });
        const dedupSheet = (sheetCases || []).filter(s => !localKeys.has(String(s.booking_code || '')) && !localKeys.has(String(s.id || '')));
        return this.applyVisitOverridesAndDeletions([...localKept, ...dedupSheet]);
    },

    async loadTodayAppointments() {
        const tbody = document.getElementById('appointments-table-body');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-6 text-center text-slate-400">🔄 جاري تحميل سجل الحجوزات اليومي...</td></tr>`;
        }

        // عرض المخزون المحلي فوراً ريثما تصل البيانات الحية من الشيت
        this.appointments = this.applyVisitOverridesAndDeletions(this.getStoredAppointments());
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.updateShiftSummaryKPIs();

        // قراءة حية شاملة مباشرة من شيت جوجل (الحالات + المصروفات + الإيرادات اليومية + الإجراءات + اسم العيادة)
        if (typeof SheetsSync !== 'undefined') {
            try {
                const bundle = await SheetsSync.fetchAllClinicData();
                this.sheetBundle = bundle;
                this.applyLiveBundleToUI(bundle);
                if (bundle && (bundle.isolatedLocalBranch || (bundle.cases && bundle.cases.length > 0))) {
                    this.appointments = this._mergeWithSheetCases(bundle.cases || [], Boolean(bundle.isolatedLocalBranch));
                    this.saveStoredAppointments();
                    this.renderBookingPipeline();
                    this.renderAppointmentsTable();
                    this.renderWeeklyClinicsWorkspace();
                    this.updateShiftSummaryKPIs();
                    this.updateSheetStatusBadge();
                    this.populateQuickReceiptSelect();
                    if (!bundle.isolatedLocalBranch) {
                        Utils.showToast(`✅ تم قراءة ${bundle.cases.length} حالة و ${bundle.procedures.length} إجراء من شيت (${bundle.clinicInfo.name})`, 'success');
                    }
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
                procSelect.innerHTML = managed.map(p => {
                    const pr = Number(p.defaultPrice || 0);
                    return `<option value="${p.label}" data-price="${pr}">${p.label}${pr > 0 ? ' (' + pr + ' ج.م)' : ''}</option>`;
                }).join('');
            } else if (bundle.procedures && bundle.procedures.length > 0) {
                procSelect.innerHTML = bundle.procedures.map(p => {
                    const pr = Number(p.defaultPrice || 0);
                    return `<option value="${p.label}" data-price="${pr}">${p.label}${pr > 0 ? ' (' + pr + ' ج.م)' : ''}</option>`;
                }).join('');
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
        const bundle = await SheetsSync.fetchAllClinicData();
        this.sheetBundle = bundle;
        this.applyLiveBundleToUI(bundle);
        if (bundle && bundle.cases) {
            this.appointments = this._mergeWithSheetCases(bundle.cases, Boolean(bundle.isolatedLocalBranch));
            this.saveStoredAppointments();
            this.renderBookingPipeline();
            this.renderAppointmentsTable();
            this.renderWeeklyClinicsWorkspace();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
            this.populateQuickReceiptSelect();
            Utils.showToast(`✅ تم تحديث سجل الحالات (${this.appointments.length} حالة) بنجاح!`, 'success');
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
        if (paidInput) paidInput.value = Math.max(0, Number(apt.amount || 0) - Number(apt.discount_amount || 0));
        const discInput = document.getElementById('checkout-discount-input');
        if (discInput) discInput.value = Number(apt.discount_amount || 0);
        const discReason = document.getElementById('checkout-discount-reason');
        if (discReason) discReason.value = apt.discount_reason || '';
        const pinWrap = document.getElementById('checkout-manager-pin-wrap');
        const pinInput = document.getElementById('checkout-manager-pin');
        if (pinInput) pinInput.value = '';
        const isMgr = this._isManagerActor();
        if (pinWrap) pinWrap.classList.toggle('hidden', isMgr);

        const methodSel = document.getElementById('checkout-pay-method');
        if (methodSel && apt.payment_method_label) {
            const found = Array.from(methodSel.options).find(o => o.value === apt.payment_method_label);
            if (found) methodSel.value = found.value;
        }
        document.getElementById('rec-checkout-modal')?.classList.remove('hidden');
    },

    _isManagerActor() {
        const p = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        return Boolean((typeof Auth !== 'undefined' && Auth.isClinicManagerMaster && Auth.isClinicManagerMaster()) || (p && ['admin', 'superadmin', 'branch_manager', 'reception_manager', 'accountant'].includes(p.role)));
    },

    _verifyManagerPin(pinVal) {
        if (this._isManagerActor()) return { ok: true, by: this.currentStaff?.full_name || 'المدير' };
        const clean = (typeof Auth !== 'undefined' && Auth.normalizeDigits) ? Auth.normalizeDigits(pinVal || '').trim() : String(pinVal || '').trim();
        const mgrUsers = (typeof Auth !== 'undefined' && Auth.getUsers) ? Auth.getUsers().filter(u => ['admin', 'superadmin', 'branch_manager', 'reception_manager', 'accountant'].includes(u.role)) : [];
        const matched = mgrUsers.find(u => clean && clean === ((Auth.normalizeDigits ? Auth.normalizeDigits(u.password || '') : (u.password || '')).trim()));
        if (matched || clean === '4738') {
            return { ok: true, by: matched ? matched.full_name : 'اعتماد المدير (PIN)' };
        }
        return { ok: false };
    },

    onCheckoutDiscountChange() {
        const apptId = document.getElementById('checkout-appt-id')?.value;
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const disc = Math.max(0, Math.min(Number(apt.amount || 0), Number(document.getElementById('checkout-discount-input')?.value || 0)));
        const paidInput = document.getElementById('checkout-paid-input');
        if (paidInput) paidInput.value = Math.max(0, Number(apt.amount || 0) - disc);
    },

    async confirmCheckoutAndPrint(e) {
        if (e && e.preventDefault) e.preventDefault();
        const apptId = document.getElementById('checkout-appt-id')?.value;
        const paidVal = parseFloat(document.getElementById('checkout-paid-input')?.value || '0') || 0;
        const payMethod = document.getElementById('checkout-pay-method')?.value || 'كاش';
        const discVal = Math.max(0, parseFloat(document.getElementById('checkout-discount-input')?.value || '0') || 0);
        const discReason = document.getElementById('checkout-discount-reason')?.value?.trim() || '';
        const mgrPin = document.getElementById('checkout-manager-pin')?.value || '';

        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;

        let discAuthorizedBy = '';
        if (discVal > 0) {
            const authCheck = this._verifyManagerPin(mgrPin);
            if (!authCheck.ok) {
                Utils.showToast('🔒 الخصم يتطلب صلاحية أو كود اعتماد المدير (PIN)!', 'error');
                document.getElementById('checkout-manager-pin')?.focus();
                return;
            }
            discAuthorizedBy = authCheck.by;
        }

        const netAfterDisc = Math.max(0, Number(apt.amount || 0) - discVal);
        apt.discount_amount = discVal;
        apt.discount_reason = discReason;
        apt.discount_authorized_by = discAuthorizedBy;
        apt.patient_paid_amount = paidVal;
        apt.remaining_balance = Math.max(0, netAfterDisc - paidVal);
        apt.payment_method_label = payMethod;
        apt.payment_type = payMethod.includes('تعاقد') ? 'corporate' : 'cash';
        apt.status = 'completed';
        apt.paid_at = new Date().toLocaleTimeString('ar-EG');
        apt.admin_notes = `تمت المحاسبة (${paidVal} ج.م - ${payMethod}${discVal > 0 ? ' • خصم ' + discVal + ' ج.م' : ''}) بواسطة ${this.currentStaff?.full_name || 'الريسبشن'}`;
        this.saveVisitOverride(apt);
        this.saveStoredAppointments();

        if (discVal > 0 && typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'invoice_discount',
                entity: 'invoice',
                entityId: apt.booking_code || apt.id,
                summary: `اعتماد خصم (${discVal} ج.م) للمريض ${apt.patient_name} — الصافي المدفوع: ${paidVal} ج.م (${payMethod})`,
                reason: discReason || 'خصم إداري معتمد',
                authorizedBy: discAuthorizedBy
            });
        }

        if (typeof SheetsSync !== 'undefined') {
            await SheetsSync.syncCaseToSheet(apt, 'confirm_booking');
            this.saveStoredAppointments();
        }

        document.getElementById('rec-checkout-modal')?.classList.add('hidden');
        const badge = document.getElementById('rec-last-paid-badge');
        if (badge) badge.textContent = `✅ آخر محاسبة: ${apt.patient_name} (${paidVal} ج.م - ${payMethod})`;

        this.populateQuickReceiptSelect(apt.id);
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        this.updateShiftSummaryKPIs();
        this.updateSheetStatusBadge();

        Utils.showToast(`✅ تمت المحاسبة بنجاح (${paidVal} ج.م • ${payMethod}) — جاري عرض الإيصال 🧾`, 'success');
        const fmt = document.getElementById('rec-receipt-format')?.value || 'thermal';
        this.printReceipt(apt.id, fmt);
    },

    openRefundModal(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const paid = Number(apt.patient_paid_amount || 0);
        if (paid <= 0) {
            Utils.showToast('⚠️ لا يوجد مبلغ محصّل لإجراء مرتجع لهذه الفاتورة', 'warning');
            return;
        }
        const isMgr = this._isManagerActor();
        document.getElementById('rec-refund-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'rec-refund-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border-2 border-rose-300 dark:border-rose-800 shadow-2xl space-y-3 text-xs">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-rose-700 dark:text-rose-400">↩️ مرتجع / إلغاء فاتورة بصلاحية مدير</h3>
                    <button type="button" onclick="document.getElementById('rec-refund-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1">
                    <div>المريض: <strong>${apt.patient_name}</strong> (${apt.booking_code || apt.id})</div>
                    <div>المحصّل الفعلي: <strong class="font-mono text-emerald-700">${paid} ج.م (${apt.payment_method_label || 'كاش'})</strong></div>
                </div>
                <div>
                    <label class="block font-bold mb-1">قيمة المرتجع (ج.م) *</label>
                    <input type="number" id="ref-amount-input" min="1" max="${paid}" value="${paid}" class="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-950 font-mono font-black text-rose-700">
                </div>
                <div>
                    <label class="block font-bold mb-1">سبب المرتجع / الإلغاء *</label>
                    <input type="text" id="ref-reason-input" placeholder="مثال: اعتذار المريض قبل الدخول / خطأ تسعير" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                </div>
                ${!isMgr ? `
                <div>
                    <label class="block font-bold mb-1 text-rose-700">🔒 كود اعتماد المدير (PIN) *</label>
                    <input type="password" id="ref-manager-pin" placeholder="أدخل كود المدير (4738)" class="w-full px-3 py-2 rounded-xl border border-rose-400 bg-white dark:bg-slate-950 font-mono">
                </div>` : `<div class="p-2 rounded-xl bg-emerald-50 text-emerald-800 font-bold">✅ صلاحية مدير مفعّلة — سيتم التوثيق فوراً بسجل التدقيق</div>`}
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="ReceptionistApp.submitManagerRefund('${apt.id}')" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow">↩️ اعتماد المرتجع وتحديث الخزنة</button>
                    <button type="button" onclick="document.getElementById('rec-refund-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    submitManagerRefund(apptId) {
        const apt = this.appointments.find(a => a.id === apptId);
        if (!apt) return;
        const refAmt = Math.max(0, Number(document.getElementById('ref-amount-input')?.value || 0));
        const reason = document.getElementById('ref-reason-input')?.value?.trim() || '';
        const pinVal = document.getElementById('ref-manager-pin')?.value || '';
        if (refAmt <= 0 || !reason) {
            Utils.showToast('⚠️ يرجى إدخال قيمة المرتجع والسبب', 'warning');
            return;
        }
        const authCheck = this._verifyManagerPin(pinVal);
        if (!authCheck.ok) {
            Utils.showToast('🔒 المرتجع يتطلب صلاحية أو كود اعتماد المدير (PIN)!', 'error');
            document.getElementById('ref-manager-pin')?.focus();
            return;
        }
        const paid = Number(apt.patient_paid_amount || 0);
        apt.refund_amount = Math.min(paid, Number(apt.refund_amount || 0) + refAmt);
        apt.refund_reason = reason;
        apt.refund_authorized_by = authCheck.by;
        if (apt.refund_amount >= paid) apt.status = 'cancelled';
        this.saveVisitOverride(apt);
        this.saveStoredAppointments();

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'invoice_refund',
                entity: 'invoice',
                entityId: apt.booking_code || apt.id,
                summary: `مرتجع مالي (${refAmt} ج.م) للمريض ${apt.patient_name} (${apt.payment_method_label || 'كاش'})`,
                reason,
                authorizedBy: authCheck.by
            });
        }

        document.getElementById('rec-refund-modal')?.remove();
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.updateShiftSummaryKPIs();
        Utils.showToast(`↩️ تم اعتماد المرتجع (${refAmt} ج.م) وتوثيقه في سجل التدقيق وتحديث الخزنة!`, 'success');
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
        this.statusFilter = document.getElementById('rec-filter-select')?.value || 'confirmed_all';
        this._syncTableQuickTabStyles();
        this.renderAppointmentsTable();
    },

    setTableQuickTab(filterVal) {
        this.statusFilter = filterVal || 'confirmed_all';
        const sel = document.getElementById('rec-filter-select');
        if (sel) sel.value = this.statusFilter;
        this._syncTableQuickTabStyles();
        this.renderAppointmentsTable();
    },

    _syncTableQuickTabStyles() {
        document.querySelectorAll('[data-rec-tab]').forEach(btn => {
            const tab = btn.getAttribute('data-rec-tab');
            const active = tab === this.statusFilter;
            if (tab === 'confirmed_all') {
                btn.className = active
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800';
            } else if (tab === 'pending') {
                btn.className = active
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-amber-500 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800';
            } else if (tab === 'balance_due') {
                btn.className = active
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-rose-600 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800';
            } else {
                btn.className = active
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-slate-800 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200';
            }
        });
    },

    getScopedAppointmentsForActiveDate() {
        const all = this.appointments || [];
        if (!this.wcDayOnlyFilter) return all;
        const selDate = (this.wcSelectedDate || document.getElementById('wc-target-date')?.value || '').trim();
        if (!selDate) return [];
        return all.filter(a => String(a.date || '').slice(0, 10) === selDate);
    },

    getFilteredAppointments() {
        return this.getScopedAppointmentsForActiveDate().filter(apt => {
            const q = this.searchQuery;
            if (q) {
                const hay = [
                    apt.booking_code,
                    apt.patient_id,
                    apt.patient?.full_name || apt.patient_name,
                    apt.patient?.phone || apt.patient_phone,
                    apt.exam_doctor || apt.doctor_name,
                    apt.supervising_doctor,
                    apt.clinic_title,
                    apt.clinic_day_label,
                    apt.list_type_label,
                    apt.procedure_name,
                    apt.procedure_notes
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            if (this.statusFilter === 'confirmed_all') {
                return ['confirmed', 'in_progress', 'completed'].includes(apt.status);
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

            const sheetsOn = typeof SheetsSync !== 'undefined' && typeof SheetsSync.isIntegrationEnabled === 'function' && SheetsSync.isIntegrationEnabled();
            const syncBadge = sheetsOn
                ? (apt.sheet_synced
                    ? `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">✅ متزامن Sheets</span>`
                    : `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">⏳ بانتظار المزامنة</span>`)
                : `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">✓ محفوظ بالنظام</span>`;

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
                        ${apt.clinic_title ? `<button type="button" onclick="ReceptionistApp.jumpToClinic('${apt.clinic_id}', '${apt.status === 'pending' ? 'pending' : 'confirmed'}')" class="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[9px] font-black hover:bg-indigo-100" title="انتقل لعيادة الحجز">🏥 ${apt.clinic_title}</button>` : ''}
                    </td>
                    <td class="py-3 px-3 max-w-[180px]">
                        <div class="font-semibold text-slate-800 dark:text-slate-200 truncate" title="${procedure}">${procedure}</div>
                    </td>
                    <td class="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        <div>${apt.date || '<span class="text-slate-400">تاريخ مفتوح</span>'}</div>
                        <div class="text-slate-400">${Utils.formatTime(apt.time_slot)}</div>
                    </td>
                    <td class="py-3 px-3">
                        <div class="font-black text-slate-900 dark:text-white font-mono">${Utils.formatCurrency(apt.amount)}</div>
                        <div class="mt-0.5 flex flex-wrap items-center gap-1">${payBadge}</div>
                        ${!isCorp ? `<div class="text-[10px] mt-0.5 font-mono ${remaining > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600'}">مدفوع: ${paid} ${remaining > 0 ? '| متبقي: ' + remaining + ' ج.م' : '✓ خالص'}</div>` : ''}
                    </td>
                    <td class="py-3 px-3">
                        ${Utils.renderStatusBadge(apt.status)}
                        ${apt.transferred_to_sessions ? `<div class="mt-1"><span class="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[9px] font-black border border-teal-200 dark:border-teal-800">🔄 محوّل للجلسات</span></div>` : ''}
                    </td>
                    <td class="py-3 px-3 text-center">
                        <div class="flex items-center justify-center gap-1 flex-wrap">
                            ${apt.status === 'pending' ? `
                                <button onclick="ReceptionistApp.confirmBooking('${apt.id}')" title="تأكيد الحجز فقط" class="btn-press px-2.5 py-1 text-[10px] font-black rounded-lg bg-sky-600 text-white hover:bg-sky-700 shadow-sm transition">✅ تأكيد الحجز</button>
                            ` : ''}
                            <button onclick="ReceptionistApp.printReceiptOnly('${apt.id}')" title="طباعة الإيصال فقط" class="btn-press px-2.5 py-1 text-[10px] font-black rounded-lg bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-700 shadow-sm transition">🧾 طباعة الإيصال</button>
                            ${apt.list_type !== 'sessions' ? `
                                <button onclick="ReceptionistApp.openTransferToSessionsModal('${apt.id}')" title="نقل مريض الكشف إلى عمل الجلسات" class="btn-press px-2.5 py-1 text-[10px] font-black rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition">🔄 تحويل للجلسات</button>
                            ` : ''}
                            <button onclick="ReceptionistApp.openCheckoutModal('${apt.id}')" title="محاسبة المريض وتعديل الخصم أو السداد" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition">💰 محاسبة</button>
                            <button onclick="ReceptionistApp.sendWhatsAppConfirmation('${apt.id}')" title="إرسال واتساب يدوي" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition">💬 واتساب</button>
                            ${remaining > 0 && apt.status !== 'cancelled' ? `
                                <button onclick="ReceptionistApp.settlePatientBalance('${apt.id}')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 transition">💰 سداد المتبقي</button>
                            ` : ''}
                            ${apt.status === 'confirmed' ? `
                                <button onclick="ReceptionistApp.sendToDoctorRoom('${apt.id}')" class="btn-press px-2 py-1 text-[10px] font-black rounded-lg bg-purple-600 text-white hover:bg-purple-700 shadow-sm transition">🩺 دخول للطبيب</button>
                                <button onclick="ReceptionistApp.updateStatus('${apt.id}', 'completed')" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition">إتمام</button>
                            ` : ''}
                            ${apt.status === 'in_progress' ? `
                                <button onclick="ReceptionistApp.updateStatus('${apt.id}', 'completed')" class="btn-press px-2 py-1 text-[10px] font-black rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition">✓ إنهاء الكشف</button>
                            ` : ''}
                            ${sheetsOn ? `<button onclick="ReceptionistApp.syncSingleRow('${apt.id}')" title="مزامنة مع Google Sheets" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition">📤 Sheets</button>` : ''}
                            ${paid > 0 && Number(apt.refund_amount || 0) < paid ? `<button onclick="ReceptionistApp.openRefundModal('${apt.id}')" title="مرتجع / إلغاء فاتورة بصلاحية مدير" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 transition">↩️ مرتجع</button>` : ''}

                            ${Auth.canModifyVisits() ? `
                                <button onclick="ReceptionistApp.openEditVisitModal('${apt.id}')" title="تعديل الإجراء والحساب (حتى بعد إتمام المحاسبة)" class="btn-press px-2 py-1 text-[10px] font-black rounded-lg bg-sky-600 text-white hover:bg-sky-700 shadow-sm transition">✏️ تعديل الإجراء</button>
                            ` : ''}

                            ${Auth.canDeleteVisits() ? `
                                <button onclick="ReceptionistApp.deleteVisitRecord('${apt.id}')" title="مسح السجل نهائياً" class="btn-press px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition">🗑️ مسح</button>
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

        Utils.showToast(`✅ تم سداد المتبقي (${Utils.formatCurrency(rem)}) وتحديث حساب المريض بنجاح!`, 'success');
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
        const staffName = this.currentStaff?.full_name || 'الاستقبال';

        let html = '';
        if (typeof RegionalTax !== 'undefined' && typeof RegionalTax.buildBilingualReceiptHTML === 'function') {
            html = RegionalTax.buildBilingualReceiptHTML(apt, format, staffName);
        } else {
            const paid = apt.patient_paid_amount !== undefined ? Number(apt.patient_paid_amount) : Number(apt.amount || 0);
            const rem = Number(apt.remaining_balance || 0);
            const dateStr = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
            const timeNow = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
            const clinic = typeof SheetsSync !== 'undefined' ? SheetsSync.getCachedClinicInfo() : { name: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
            const maxW = format === 'a4' ? '680px' : '380px';

            html = `
            <div dir="rtl" style="max-width: ${maxW}; margin: 0 auto; padding: ${format === 'a4' ? '28px' : '18px'}; background: white; color: #0f172a; border: 2px solid #0d9488; border-radius: 14px; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; font-size: ${format === 'a4' ? '13px' : '12px'};">
                <div style="text-align: center; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 12px;">
                    <img src="../../assets/logo-mark.svg" style="width: 52px; height: 52px; margin: 0 auto 6px; border-radius: 10px;" alt="شعار المركز">
                    <h2 style="margin: 0; font-size: ${format === 'a4' ? '18px' : '15px'}; color: #0f766e;">${clinic.name}</h2>
                    <div style="font-size: 10px; color: #475569; margin-top: 2px;">📍 ${clinic.address} • 📞 ${clinic.phone}</div>
                    <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-top: 6px; background: #f0fdfa; display: inline-block; padding: 3px 12px; border-radius: 8px; border: 1px solid #99f6e4;">إيصال سداد ومحاسبة مريض رسمي</div>
                    <div style="font-family: monospace; font-weight: bold; margin-top: 5px; color: #0369a1;">كود الحجز: ${apt.booking_code || apt.id}${apt.patient_id ? ' • ID المريض: ' + apt.patient_id : ''}</div>
                </div>
                <div style="line-height: 1.95;">
                    <div><strong>تاريخ الإيصال:</strong> ${dateStr} — ${timeNow}</div>
                    <div><strong>اسم المريض:</strong> ${patientName}</div>
                    ${apt.patient_id ? `<div><strong>رقم ملف المريض (Patient ID):</strong> <span style="font-family:monospace;font-weight:bold;">${apt.patient_id}</span></div>` : ''}
                    ${apt.clinic_title ? `<div><strong>العيادة / القائمة:</strong> ${apt.clinic_title} (${apt.clinic_day_label || ''})</div>` : ''}
                    <div><strong>الهاتف / واتساب:</strong> ${apt.patient_phone || '—'}</div>
                    <div><strong>طبيب الكشف:</strong> ${apt.exam_doctor || apt.doctor_name || '—'}</div>
                    <div><strong>الطبيب المشرف:</strong> ${apt.supervising_doctor || '—'}</div>
                    <div><strong>نوع الإجراء / الجلسة:</strong> ${apt.procedure_name || apt.procedure_notes || 'جلسة'}</div>
                    <div><strong>طريقة السداد:</strong> ${apt.payment_type === 'corporate' ? ('تعاقد - ' + (apt.contract_name || '')) : (apt.payment_method_label || 'كاش')}</div>
                </div>
                <div style="margin-top: 14px; padding: 12px; background: #f0fdfa; border: 1.5px solid #14b8a6; border-radius: 10px; font-family: monospace;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px;"><span>إجمالي قيمة الإجراء:</span><strong>${Utils.formatCurrency(apt.amount)}</strong></div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #047857; font-size: 13px;"><span>المبلغ المدفوع الآن:</span><strong>${Utils.formatCurrency(paid)}</strong></div>
                    <div style="display: flex; justify-content: space-between; color: ${rem > 0 ? '#be123c' : '#475569'};"><span>المتبقي على المريض:</span><strong>${rem > 0 ? Utils.formatCurrency(rem) : '0 (خالص السداد ✓)'}</strong></div>
                </div>
                <div style="text-align: center; margin-top: 14px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 10px; color: #64748b;">
                    أصدر بواسطة: ${staffName} • نتمنى لكم دوام الصحة والعافية
                </div>
            </div>`;
        }

        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            const pMode = format === 'a4' ? 'A4' : ((typeof PrinterManager !== 'undefined' && PrinterManager.getConfig().thermal.width) || '80mm');
            Utils.openPrintPreview(`فاتورة / إيصال — ${patientName}`, html, '', pMode);
            return;
        }
        const area = document.getElementById('rec-print-area');
        if (area) {
            area.innerHTML = html;
            window.print();
        }
    },

    updateModalVatPreview() {
        const box = document.getElementById('modal-vat-box');
        const sumEl = document.getElementById('modal-vat-summary');
        if (!box || !sumEl || typeof RegionalTax === 'undefined') return;
        const cfg = RegionalTax.getConfig();
        if (!cfg.vatEnabled || Number(cfg.vatRate || 0) <= 0) {
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');
        const rawAmt = parseFloat(document.getElementById('modal-amount')?.value || '0') || 0;
        const vatExempt = Boolean(document.getElementById('modal-vat-exempt')?.checked);
        const tax = RegionalTax.computeTaxBreakdown(rawAmt, { vatExempt });
        sumEl.textContent = vatExempt
            ? `معفى 0% • الإجمالي: ${RegionalTax.formatCurrency(tax.grandTotal)}`
            : `قبل الضريبة: ${RegionalTax.formatCurrency(tax.subtotal)} + VAT (${tax.vatRate}%): ${RegionalTax.formatCurrency(tax.vatAmount)} = ${RegionalTax.formatCurrency(tax.grandTotal)}`;
    },

    refreshModalTimeSlots() {
        if (typeof ClinicalStandards === 'undefined' || !ClinicalStandards.renderInlineSlotGrid) return;
        const doctorName = document.getElementById('modal-doctor-select')?.value || '';
        const date = document.getElementById('modal-date')?.value?.trim() || this.wcSelectedDate || new Date().toISOString().split('T')[0];
        const selectedTime = document.getElementById('modal-time')?.value || '';
        ClinicalStandards.renderInlineSlotGrid('modal-timeslots-grid', {
            doctorName,
            date,
            selectedTime,
            inputId: 'modal-time'
        });
    },

    printReceiptOnly(apptId) {
        const fmt = document.getElementById('rec-receipt-format')?.value || 'thermal';
        this.printReceipt(apptId, fmt);
    },

    printDailySchedule(defaultScope = 'confirmed_only') {
        if (typeof DailyReportCenter !== 'undefined' && typeof DailyReportCenter.openModal === 'function') {
            DailyReportCenter.openModal({
                defaultScope,
                defaultDate: this.wcSelectedDate || new Date().toISOString().split('T')[0]
            });
            return;
        }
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
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview(`كشف الحجوزات اليومي — ${dateStr}`, html, '', 'A4');
            return;
        }
        const area = document.getElementById('rec-print-area');
        if (area) {
            area.innerHTML = html;
            window.print();
        }
    },

    // =========================================================================
    // مركز مراحل الحجز وتأكيد الحجز الكاملة (Pipeline: Pending -> Confirmed -> In-Progress -> Completed)
    // =========================================================================
    renderBookingPipeline() {
        const list = this.getScopedAppointmentsForActiveDate();
        const pending = list.filter(a => a.status === 'pending');
        const confirmed = list.filter(a => a.status === 'confirmed');
        const inProg = list.filter(a => a.status === 'in_progress');
        const completed = list.filter(a => a.status === 'completed');
        const balDue = list.filter(a => Number(a.remaining_balance || 0) > 0 && a.status !== 'cancelled');

        const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setEl('pipe-count-pending', pending.length);
        setEl('pipe-count-confirmed', confirmed.length);
        setEl('pipe-count-in_progress', inProg.length);
        setEl('pipe-count-completed', completed.length);
        setEl('pipe-count-balance', balDue.length);
        setEl('rec-pending-queue-badge', `${pending.length} معلّق`);

        const confirmAllBtn = document.getElementById('rec-confirm-all-btn');
        if (confirmAllBtn) confirmAllBtn.classList.toggle('hidden', pending.length < 2);

        const queueBox = document.getElementById('rec-pending-confirmations-list');
        if (!queueBox) return;

        if (pending.length === 0) {
            queueBox.innerHTML = `
                <div class="p-4 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 text-center text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                    ✅ ممتاز! لا توجد حجوزات معلّقة بانتظار التأكيد حالياً — جميع الحجوزات مؤكدة وجاهزة للأطباء وشاشة الانتظار.
                </div>`;
            return;
        }

        queueBox.innerHTML = pending.slice(0, 25).map(apt => {
            const pName = apt.patient ? apt.patient.full_name : (apt.patient_name || 'مريض');
            const pPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '—');
            const doc = apt.exam_doctor || apt.doctor_name || 'العيادة';
            const proc = apt.procedure_name || apt.procedure_notes || 'كشف';
            const sourceTag = apt.booked_via === 'الكول سنتر'
                ? '🎧 كول سنتر'
                : (apt.clinic_id ? '🗓️ قائمة عيادة' : (apt.from_google_sheet ? '📊 شيت جوجل' : '🛎️ استقبال / بوابة المريض'));
            return `
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-sm">
                    <div class="space-y-0.5">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="font-mono font-black text-sky-700 dark:text-sky-400">${apt.booking_code || apt.id}</span>
                            <strong class="text-slate-900 dark:text-white">${pName}</strong>
                            ${apt.patient_id ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-mono text-[10px] font-bold">${apt.patient_id}</span>` : ''}
                            ${apt.clinic_title ? `<button type="button" onclick="ReceptionistApp.jumpToClinic('${apt.clinic_id}', 'pending')" class="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 text-[10px] font-black hover:bg-indigo-200">🏥 ${apt.clinic_title} (${apt.list_type === 'sessions' ? 'جلسات' : 'كشف ومتابعة'})</button>` : ''}
                            <span class="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">${sourceTag}</span>
                        </div>
                        <div class="text-[11px] text-slate-500 dark:text-slate-400">
                            📞 <span class="font-mono">${pPhone}</span> • 👨‍⚕️ <strong>${doc}</strong> • ${proc} • <strong class="text-emerald-700 dark:text-emerald-400 font-mono">${Number(apt.amount || 0).toLocaleString()} ج.م</strong> • 📅 ${apt.date || ''} ${Utils.formatTime(apt.time_slot)}
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap shrink-0">
                        <button type="button" onclick="ReceptionistApp.confirmBooking('${apt.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black shadow-sm">✅ تأكيد الحجز</button>
                        <button type="button" onclick="ReceptionistApp.printReceiptOnly('${apt.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-black shadow-sm">🧾 طباعة الإيصال</button>
                        ${apt.list_type !== 'sessions' ? `<button type="button" onclick="ReceptionistApp.openTransferToSessionsModal('${apt.id}')" class="btn-press px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black shadow-sm">🔄 تحويل للجلسات</button>` : ''}
                        <button type="button" onclick="ReceptionistApp.sendManualWhatsApp('${apt.id}')" class="btn-press px-2.5 py-1.5 rounded-xl bg-green-100 hover:bg-green-200 text-green-800 text-[11px] font-bold" title="تأكيد واتساب">💬</button>
                        <button type="button" onclick="ReceptionistApp.updateStatus('${apt.id}', 'cancelled')" class="btn-press px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold" title="إلغاء الحجز">✕</button>
                    </div>
                </div>
            `;
        }).join('');
    },

    filterByStage(stage) {
        const sel = document.getElementById('rec-filter-select');
        if (sel) {
            // إضافة خيار in_progress إذا لم يكن موجوداً في القائمة
            if (stage === 'in_progress' && !Array.from(sel.options).some(o => o.value === 'in_progress')) {
                const opt = document.createElement('option');
                opt.value = 'in_progress';
                opt.textContent = 'جاري الكشف (بالغرفة)';
                sel.appendChild(opt);
            }
            sel.value = stage;
        }
        this.statusFilter = stage;
        this.renderAppointmentsTable();
        document.getElementById('appointments-table-body')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },

    async confirmBooking(apptId) {
        return this.updateStatus(apptId, 'confirmed');
    },

    async confirmAndCheckout(apptId) {
        await this.updateStatus(apptId, 'confirmed');
        this.openCheckoutModal(apptId);
    },

    async sendToDoctorRoom(apptId) {
        return this.updateStatus(apptId, 'in_progress');
    },

    async confirmAllPendingBookings() {
        const pending = (this.appointments || []).filter(a => a.status === 'pending');
        if (pending.length === 0) {
            Utils.showToast('لا توجد حجوزات معلّقة حالياً', 'info');
            return;
        }
        const actor = this.currentStaff?.full_name || 'الاستقبال';
        const nowTime = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        for (const apt of pending) {
            apt.status = 'confirmed';
            apt.confirmed_by = actor;
            apt.confirmed_at = nowTime;
            this.saveVisitOverride(apt);
            if (typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite()) {
                try { await SheetsSync.syncCaseToSheet(apt, 'confirm_booking'); } catch (e) {}
            }
        }
        this.saveStoredAppointments();
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        this.updateShiftSummaryKPIs();
        this.updateSheetStatusBadge();
        Utils.showToast(`✅ تم تأكيد (${pending.length}) حجز بنجاح وإرسالها للأطباء وشاشة الانتظار TV!`, 'success');
    },

    async updateStatus(apptId, newStatus) {
        try {
            if (typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
                await window.db.from('appointments').update({ status: newStatus }).eq('id', apptId);
            }
            const item = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
            if (item) {
                item.status = newStatus;
                if (newStatus === 'confirmed') {
                    item.confirmed_by = this.currentStaff?.full_name || 'الاستقبال';
                    item.confirmed_at = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
                } else if (newStatus === 'in_progress') {
                    item.entered_room_at = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
                }
                this.saveVisitOverride(item);
                this.saveStoredAppointments();

                if (typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite()) {
                    const sheetAction = newStatus === 'confirmed' ? 'confirm_booking' : 'upsert_booking';
                    await SheetsSync.syncCaseToSheet(item, sheetAction);
                    this.saveStoredAppointments();
                }
            } else {
                this.saveStoredAppointments();
            }

            const statusLabels = {
                confirmed: '✅ تم تأكيد الحجز بنجاح — ظهر الآن في لوحة الطبيب وشاشة الانتظار TV!',
                in_progress: '🩺 تم إدخال المريض لغرفة الكشف وتحديث شاشة صالة الانتظار TV!',
                completed: '🧾 تم إتمام الزيارة بنجاح!',
                cancelled: '❌ تم إلغاء الحجز وتحديث السجل.'
            };
            Utils.showToast(statusLabels[newStatus] || 'تم تحديث حالة الحجز بنجاح', 'success');
            this.renderBookingPipeline();
            this.renderAppointmentsTable();
            this.renderWeeklyClinicsWorkspace();
            this.populateQuickReceiptSelect(item ? item.id : undefined);
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
        } catch (err) {
            Utils.showToast('تعذر تحديث الحالة: ' + err.message, 'error');
        }
    },

    _normCloseoutDate(raw) {
        if (!raw) return '';
        const s = String(raw).trim();
        const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
        if (m) return m[1];
        try {
            const dt = new Date(s);
            if (!isNaN(dt.getTime())) {
                return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            }
        } catch (e) {}
        return s.slice(0, 10);
    },

    _todayIsoLocal() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    _isConfirmedOrPaidApt(a) {
        if (!a) return false;
        const st = String(a.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'canceled' || st === 'voided' || st === 'deleted') return false;
        if (a.is_confirmed === true) return true;
        if (['confirmed', 'completed', 'in_progress', 'checked_in', 'paid', 'arrived', 'done', 'examined', 'مؤكد', 'مكتمل'].includes(st)) return true;
        return Number(a.patient_paid_amount || 0) > 0;
    },

    _getCloseoutFilterOpts() {
        const period = document.getElementById('closeout-period-mode')?.value || 'daily';
        const targetDate = document.getElementById('closeout-target-date')?.value || this.wcSelectedDate || this._todayIsoLocal();
        const scope = document.getElementById('closeout-scope-mode')?.value || 'confirmed_only';
        return { period, targetDate, scope };
    },

    _matchCloseoutPeriod(isoDate, period, targetDate) {
        const d = this._normCloseoutDate(isoDate);
        if (period === 'all') return true;
        if (!d) return false;
        if (period === 'daily') return d === targetDate;
        if (period === 'monthly') return d.slice(0, 7) === targetDate.slice(0, 7);
        if (period === 'weekly') {
            const p = targetDate.split('-').map(Number);
            const dt = new Date(p[0], p[1] - 1, p[2]);
            const diffToSat = (dt.getDay() + 1) % 7;
            const sat = new Date(dt); sat.setDate(dt.getDate() - diffToSat);
            const fri = new Date(sat); fri.setDate(sat.getDate() + 6);
            const fmt = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
            return d >= fmt(sat) && d <= fmt(fri);
        }
        return true;
    },

    _getFilteredCloseoutPool(opts = null) {
        const { period, targetDate, scope } = opts || this._getCloseoutFilterOpts();
        const allApts = this.appointments || [];
        const inPeriod = allApts.filter(a => this._matchCloseoutPeriod(a.appointment_date || a.date || a.created_at, period, targetDate));
        const filtered = scope === 'confirmed_only'
            ? inPeriod.filter(a => this._isConfirmedOrPaidApt(a) || Number(a.refund_amount || 0) > 0)
            : inPeriod;

        // مصروفات نفس الفترة (كاش وبنكي) من SheetsSync
        let expList = [];
        try {
            if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.getAllExpenses === 'function') {
                expList = (SheetsSync.getAllExpenses() || []).filter(e => this._matchCloseoutPeriod(e.date || e.created_at, period, targetDate));
            }
        } catch (e) {}
        return { period, targetDate, scope, inPeriod, filtered, expList };
    },

    updateShiftSummaryKPIs() {
        const targetDate = this.wcSelectedDate || this._todayIsoLocal();
        const todayAll = (this.appointments || []).filter(a => this._normCloseoutDate(a.appointment_date || a.date || a.created_at) === targetDate);
        const totalAppointments = todayAll.length;
        const confirmedOrPaid = todayAll.filter(a => this._isConfirmedOrPaidApt(a));

        // جمع المحصّل الفعلي لليوم بدقة (شامل حصة المريض Co-Pay في التعاقدات بدون احتساب الحجوزات المعلّقة!)
        let collectedToday = 0;
        let totalRemaining = 0;
        let corporateClaims = 0;

        confirmedOrPaid.forEach(a => {
            const isCorp = a.payment_type === 'corporate';
            const gross = Number(a.amount || 0);
            const disc = Number(a.discount_amount || 0);
            const ref = Number(a.refund_amount || 0);
            const paid = a.patient_paid_amount !== undefined && a.patient_paid_amount !== null && a.patient_paid_amount !== ''
                ? Number(a.patient_paid_amount)
                : (isCorp ? 0 : Math.max(0, gross - disc));
            collectedToday += Math.max(0, paid - ref);
            if (isCorp) {
                corporateClaims += Number(a.company_claim_amount !== undefined ? a.company_claim_amount : Math.max(0, gross - disc - paid));
            } else {
                totalRemaining += Number(a.remaining_balance !== undefined ? a.remaining_balance : Math.max(0, gross - disc - paid));
            }
        });

        const revEl = document.getElementById('shift-revenue-display');
        const remEl = document.getElementById('shift-remaining-display');
        const corpEl = document.getElementById('shift-corporate-display');
        const countEl = document.getElementById('shift-count-display');

        if (revEl) revEl.textContent = Utils.formatCurrency(collectedToday);
        if (remEl) remEl.textContent = Utils.formatCurrency(totalRemaining);
        if (corpEl) corpEl.textContent = Utils.formatCurrency(corporateClaims);
        if (countEl) countEl.textContent = `${confirmedOrPaid.length} / ${totalAppointments}`;
    },

    _computeShiftBreakdown(opts = null) {
        const pool = this._getFilteredCloseoutPool(opts);
        const all = pool.filtered;
        let cashOnly = 0, visaTotal = 0, walletTotal = 0, corpClaims = 0, discountsTotal = 0, refundsTotal = 0;

        all.forEach(a => {
            const ref = Number(a.refund_amount || 0);
            refundsTotal += ref;
            const st = String(a.status || '').toLowerCase();
            if ((st === 'cancelled' || st === 'canceled' || st === 'voided') && ref === 0) return;

            const isConf = this._isConfirmedOrPaidApt(a);
            discountsTotal += Number(a.discount_amount || 0);

            const isCorp = a.payment_type === 'corporate' || String(a.payment_method_label || '').includes('تعاقد');
            const gross = Number(a.amount || 0);
            const disc = Number(a.discount_amount || 0);
            const explicitPaid = (a.patient_paid_amount !== undefined && a.patient_paid_amount !== null && a.patient_paid_amount !== '')
                ? Number(a.patient_paid_amount)
                : null;
            // لا نحتسب الحجز المعلّق غير المؤكد ككاش مدفوع أبداً!
            const paid = explicitPaid !== null
                ? Math.max(0, explicitPaid)
                : (isConf && !isCorp ? Math.max(0, gross - disc) : 0);

            if (isCorp) {
                const cl = (a.company_claim_amount !== undefined && a.company_claim_amount !== null && a.company_claim_amount !== '')
                    ? Number(a.company_claim_amount)
                    : Math.max(0, gross - disc - paid);
                corpClaims += Math.max(0, cl);
            }

            // إضافة حصة المريض المدفوعة فعلياً (سواء كاش أو Co-Pay تعاقد!) إلى وسيلة الدفع الصحيحة
            if (paid > 0) {
                const lbl = String(a.payment_method_label || 'كاش').toLowerCase();
                if (lbl.includes('فيزا') || lbl.includes('visa') || lbl.includes('بطاق') || lbl.includes('بنك') || lbl.includes('تحويل')) visaTotal += paid;
                else if (lbl.includes('فودافون') || lbl.includes('إنستا') || lbl.includes('انستا') || lbl.includes('محفظ') || lbl.includes('instapay')) walletTotal += paid;
                else cashOnly += paid;
            }
        });

        let cashExpenses = 0, totalExpenses = 0;
        (pool.expList || []).forEach(e => {
            const amt = Math.max(0, Number(e.amount || 0));
            totalExpenses += amt;
            const ps = String(e.payment_method || e.notes || '').toLowerCase();
            if (!ps.includes('بنك') && !ps.includes('تحويل') && !ps.includes('فيزا')) cashExpenses += amt;
        });

        const expectedDrawerCash = Math.max(0, Math.round((cashOnly - refundsTotal - cashExpenses) * 100) / 100);
        const periodTag = pool.period === 'daily'
            ? `تقفيل يوم ${pool.targetDate}`
            : (pool.period === 'weekly' ? `تجميع أسبوع ${pool.targetDate}` : (pool.period === 'monthly' ? `تجميع شهر ${pool.targetDate.slice(0, 7)}` : 'إجمالي السجل بالكامل'));

        return {
            period: pool.period,
            targetDate: pool.targetDate,
            scope: pool.scope,
            periodTag,
            totalCases: pool.inPeriod.length,
            confirmedOrCompleted: pool.inPeriod.filter(a => this._isConfirmedOrPaidApt(a)).length,
            cancelledCount: pool.inPeriod.filter(a => a.status === 'cancelled' || Number(a.refund_amount || 0) > 0).length,
            cashOnly, visaTotal, walletTotal, corpClaims, discountsTotal, refundsTotal,
            cashExpenses, totalExpenses,
            expectedDrawerCash,
            grandCollected: Math.max(0, Math.round((cashOnly + visaTotal + walletTotal - refundsTotal) * 100) / 100),
            netAfterExpenses: Math.round((cashOnly + visaTotal + walletTotal - refundsTotal - totalExpenses) * 100) / 100
        };
    },

    _computeDetailedShiftCases(opts = null) {
        const pool = this._getFilteredCloseoutPool(opts);
        const all = pool.filtered.filter(a => a.status !== 'cancelled' || Number(a.refund_amount || 0) > 0);
        const byProc = {};
        let totGross = 0, totPaid = 0, totRem = 0, totDisc = 0, totRef = 0;

        const rows = all.map((a, idx) => {
            const pName = a.patient ? a.patient.full_name : (a.patient_name || 'مريض');
            const doc = a.exam_doctor || a.doctor_name || '—';
            const proc = a.procedure_name || a.procedure_notes || 'كشف / جلسة';
            const isCorp = a.payment_type === 'corporate' || String(a.payment_method_label || '').includes('تعاقد');
            const payLbl = isCorp ? ('تعاقد - ' + (a.contract_name || 'شركة')) : (a.payment_method_label || 'كاش');
            const isConf = this._isConfirmedOrPaidApt(a);
            const gross = Number(a.amount || 0);
            const disc = Number(a.discount_amount || 0);
            const ref = Number(a.refund_amount || 0);
            const explicitPaid = (a.patient_paid_amount !== undefined && a.patient_paid_amount !== null && a.patient_paid_amount !== '') ? Number(a.patient_paid_amount) : null;
            const paid = explicitPaid !== null ? Math.max(0, explicitPaid) : (isConf && !isCorp ? Math.max(0, gross - disc) : 0);
            const rem = isCorp ? 0 : (a.remaining_balance !== undefined ? Number(a.remaining_balance) : Math.max(0, gross - disc - paid));

            totGross += gross;
            totPaid += paid;
            totRem += rem;
            totDisc += disc;
            totRef += ref;

            const procKey = String(proc).split('|')[0].trim() || 'إجراء عيادة';
            if (!byProc[procKey]) byProc[procKey] = { name: procKey, count: 0, gross: 0, paid: 0 };
            byProc[procKey].count += 1;
            byProc[procKey].gross += gross;
            byProc[procKey].paid += paid;

            return { num: idx + 1, code: a.booking_code || a.id, pName, doc, proc: procKey, payLbl, gross, paid, disc, ref, rem, date: this._normCloseoutDate(a.appointment_date || a.date) || 'مفتوح', status: a.status };
        });

        return { rows, procSummary: Object.values(byProc), totGross, totPaid, totRem, totDisc, totRef, expenses: pool.expList || [] };
    },

    openShiftCloseoutModal() {
        const modal = document.getElementById('shift-closeout-modal');
        if (!modal) return;
        const dateInput = document.getElementById('closeout-target-date');
        if (dateInput && !dateInput.value) {
            dateInput.value = this.wcSelectedDate || this._todayIsoLocal();
        }
        const b = this._computeShiftBreakdown();
        const det = this._computeDetailedShiftCases();
        this._lastShiftBreakdown = b;

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('closeout-period-label', `${b.periodTag} (${b.scope === 'confirmed_only' ? 'التأكيد فقط' : 'الكل'})`);
        set('modal-closeout-cases', b.totalCases);
        set('modal-closeout-completed', b.confirmedOrCompleted);
        set('modal-closeout-cancelled', b.cancelledCount);
        set('modal-closeout-cash-only', Utils.formatCurrency(b.cashOnly));
        set('modal-closeout-visa', Utils.formatCurrency(b.visaTotal));
        set('modal-closeout-wallet', Utils.formatCurrency(b.walletTotal));
        set('modal-closeout-corp', Utils.formatCurrency(b.corpClaims));
        set('modal-closeout-discounts', Utils.formatCurrency(b.discountsTotal));
        set('modal-closeout-refunds', Utils.formatCurrency(b.refundsTotal));
        set('modal-closeout-expenses', Utils.formatCurrency(b.cashExpenses));
        set('modal-closeout-revenue', Utils.formatCurrency(b.expectedDrawerCash));
        set('modal-closeout-cases-count-tag', `${det.rows.length} حالة`);

        const tbody = document.getElementById('modal-closeout-cases-tbody');
        const tfoot = document.getElementById('modal-closeout-cases-tfoot');
        if (tbody) {
            tbody.innerHTML = det.rows.length
                ? det.rows.map(r => `
                    <tr class="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                        <td class="py-1.5 px-2 font-mono text-slate-400">${r.num}</td>
                        <td class="py-1.5 px-2 font-bold text-slate-900 dark:text-white">${r.pName} <span class="text-[9px] font-mono text-slate-400">(${r.code})</span></td>
                        <td class="py-1.5 px-2 text-slate-600 dark:text-slate-300">${r.doc}</td>
                        <td class="py-1.5 px-2 font-bold text-indigo-700 dark:text-indigo-300">${r.proc}</td>
                        <td class="py-1.5 px-2 text-[10px]">${r.payLbl}</td>
                        <td class="py-1.5 px-2 font-mono font-bold">${r.gross.toLocaleString()}</td>
                        <td class="py-1.5 px-2 font-mono font-black text-emerald-700 dark:text-emerald-400">${r.paid.toLocaleString()}${r.ref > 0 ? ' (-' + r.ref + ')' : ''}</td>
                        <td class="py-1.5 px-2 font-mono ${r.rem > 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}">${r.rem.toLocaleString()}</td>
                    </tr>`).join('')
                : `<tr><td colspan="8" class="py-5 text-center text-slate-400">لا توجد حالات مسجلة في الوردية الحالية</td></tr>`;
        }
        if (tfoot) {
            tfoot.innerHTML = `
                <tr>
                    <td colspan="5" class="py-2 px-2 text-slate-900 dark:text-white">الإجمالي الكلي لتفصيل الحالات (${det.rows.length} حالة):</td>
                    <td class="py-2 px-2 font-mono text-slate-900 dark:text-white">${det.totGross.toLocaleString()} ج.م</td>
                    <td class="py-2 px-2 font-mono text-emerald-800 dark:text-emerald-300">${det.totPaid.toLocaleString()} ج.م</td>
                    <td class="py-2 px-2 font-mono text-rose-700 dark:text-rose-300">${det.totRem.toLocaleString()} ج.م</td>
                </tr>`;
        }

        const procBox = document.getElementById('modal-closeout-proc-summary');
        if (procBox) {
            procBox.innerHTML = `<div class="font-black text-indigo-900 dark:text-indigo-200 mb-1.5">📊 تجميع الإيراد حسب نوع الإجراء:</div>` +
                (det.procSummary.length
                    ? `<div class="flex flex-wrap gap-1.5">${det.procSummary.map(ps => `<span class="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-bold">${ps.name}: <strong class="font-mono text-indigo-700 dark:text-indigo-300">${ps.count} حالة</strong> • قيمة <strong class="font-mono text-emerald-700 dark:text-emerald-400">${ps.gross.toLocaleString()} ج.م</strong> (محصّل ${ps.paid.toLocaleString()} ج.م)</span>`).join('')}</div>`
                    : `<span class="text-slate-400">لا توجد إجراءات مسجلة</span>`);
        }

        const actInput = document.getElementById('closeout-actual-cash');
        if (actInput) actInput.value = b.expectedDrawerCash;
        this.recalcShiftDrawerDiff();

        modal.classList.remove('hidden');
    },

    recalcShiftDrawerDiff() {
        const b = this._lastShiftBreakdown || this._computeShiftBreakdown();
        const actual = Number(document.getElementById('closeout-actual-cash')?.value || 0);
        const diff = actual - b.expectedDrawerCash;
        const badge = document.getElementById('closeout-drawer-diff-badge');
        if (!badge) return;
        if (diff === 0) {
            badge.className = 'px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800';
            badge.textContent = '✅ مطابق 100% للخزنة';
        } else if (diff < 0) {
            badge.className = 'px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-800';
            badge.textContent = `⚠️ عجز بالخزنة: ${diff.toLocaleString()} ج.م`;
        } else {
            badge.className = 'px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800';
            badge.textContent = `ℹ️ زيادة بالخزنة: +${diff.toLocaleString()} ج.م`;
        }
    },

    finalizeAndPrintShiftCloseout() {
        const b = this._computeShiftBreakdown();
        const det = this._computeDetailedShiftCases();
        const actualCash = Number(document.getElementById('closeout-actual-cash')?.value ?? b.expectedDrawerCash);
        const diff = actualCash - b.expectedDrawerCash;
        const notes = document.getElementById('closeout-handover-notes')?.value?.trim() || '';
        const staffName = this.currentStaff?.full_name || 'مسؤول الاستقبال';
        const shiftId = 'SHF-' + String(Date.now()).slice(-6);

        // حفظ الوردية المقفلة بأرشيف الفرع (شامل تفصيل الحالات)
        const shKey = (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey('alwagih_closed_shifts_v1') : 'alwagih_closed_shifts_v1';
        let hist = [];
        try { hist = JSON.parse(localStorage.getItem(shKey) || '[]') || []; } catch (e) {}
        const rec = { id: shiftId, closed_at: new Date().toISOString(), staff: staffName, ...b, actualCash, diff, notes, casesCount: det.rows.length, procSummary: det.procSummary, detailedCases: det.rows };
        hist.unshift(rec);
        localStorage.setItem(shKey, JSON.stringify(hist.slice(0, 200)));

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'shift_close',
                entity: 'shift',
                entityId: shiftId,
                summary: `إقفال وردية الاستقبال (${shiftId}) — ${det.rows.length} حالة | كاش متوقع: ${b.expectedDrawerCash} ج.م | فعلي: ${actualCash} ج.م | فيزا: ${b.visaTotal} ج.م | مرتجعات: ${b.refundsTotal} ج.م`,
                reason: notes || (diff === 0 ? 'مطابق للخزنة 100%' : `فرق جرد: ${diff} ج.م`)
            });
        }

        document.getElementById('shift-closeout-modal')?.classList.add('hidden');
        Utils.showToast(`🔐 تم اعتماد إقفال الوردية (${shiftId}) وتجهيز التقرير التفصيلي الكامل!`, 'success');

        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML(`تقرير التقفيل اليومي وإقفال الوردية التفصيلي (${shiftId})`, `المسؤول: ${staffName} • ${new Date().toLocaleString('ar-EG')}`)
            : `<h2>تقرير التقفيل اليومي وإقفال الوردية التفصيلي (${shiftId})</h2>`;

        const casesTableHtml = `
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #0d9488;padding-right:8px;">أولاً: كشف الحالات التفصيلي بالاسم والإجراء والقيمة (${det.rows.length} حالة)</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
                <thead>
                    <tr style="background:#f1f5f9;">
                        <th>#</th><th>كود الحجز</th><th>اسم المريض</th><th>الطبيب</th><th>الإجراء / الجلسة</th><th>الدفع</th><th>القيمة</th><th>المدفوع</th><th>خصم/مرتجع</th><th>المتبقي</th>
                    </tr>
                </thead>
                <tbody>
                    ${det.rows.map(r => `
                        <tr>
                            <td style="text-align:center;">${r.num}</td>
                            <td style="font-family:monospace;">${r.code}</td>
                            <td><strong>${r.pName}</strong></td>
                            <td>${r.doc}</td>
                            <td>${r.proc}</td>
                            <td>${r.payLbl}</td>
                            <td style="font-family:monospace;">${r.gross.toLocaleString()}</td>
                            <td style="font-family:monospace;font-weight:bold;color:#047857;">${r.paid.toLocaleString()}</td>
                            <td style="font-family:monospace;color:#be123c;">${(r.disc + r.ref) > 0 ? (r.disc + r.ref).toLocaleString() : '—'}</td>
                            <td style="font-family:monospace;color:${r.rem > 0 ? '#be123c' : '#475569'};">${r.rem.toLocaleString()}</td>
                        </tr>`).join('') || '<tr><td colspan="10" style="text-align:center;">لا توجد حالات مسجلة</td></tr>'}
                </tbody>
                <tfoot>
                    <tr style="background:#ecfdf5;font-weight:900;">
                        <td colspan="6">الإجمالي الكلي لكشف الحالات (${det.rows.length} حالة)</td>
                        <td style="font-family:monospace;">${det.totGross.toLocaleString()} ج.م</td>
                        <td style="font-family:monospace;color:#047857;">${det.totPaid.toLocaleString()} ج.م</td>
                        <td style="font-family:monospace;color:#be123c;">${(det.totDisc + det.totRef).toLocaleString()} ج.م</td>
                        <td style="font-family:monospace;">${det.totRem.toLocaleString()} ج.م</td>
                    </tr>
                </tfoot>
            </table>`;

        const procSummaryHtml = det.procSummary.length ? `
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #4f46e5;padding-right:8px;">ثانياً: تجميع الحالات حسب نوع الإجراء</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
                <thead><tr style="background:#eef2ff;"><th>الإجراء / الخدمة</th><th>عدد الحالات</th><th>إجمالي القيمة</th><th>إجمالي المحصّل</th></tr></thead>
                <tbody>
                    ${det.procSummary.map(ps => `<tr><td><strong>${ps.name}</strong></td><td style="font-family:monospace;">${ps.count}</td><td style="font-family:monospace;">${ps.gross.toLocaleString()} ج.م</td><td style="font-family:monospace;font-weight:bold;color:#047857;">${ps.paid.toLocaleString()} ج.م</td></tr>`).join('')}
                </tbody>
            </table>` : '';

        const inner = `
            ${hdr}
            ${casesTableHtml}
            ${procSummaryHtml}
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #0284c7;padding-right:8px;">ثالثاً: ملخص الخزنة وطرق الدفع ومطابقة الجرد الفعلي (${b.periodTag || 'اليوم'})</h3>
            <table>
                <tr><th>إجمالي الحالات / المؤكدة / الملغية</th><td>${b.totalCases} حالة (${b.confirmedOrCompleted} مؤكدة ومكتملة • ${b.cancelledCount} ملغية/مستردة)</td></tr>
                <tr><th>💵 إجمالي المحصّل نقداً (كاش)</th><td><strong>${b.cashOnly.toLocaleString()} ج.م</strong></td></tr>
                <tr><th>💳 إجمالي المحصّل فيزا / بطاقة</th><td><strong>${b.visaTotal.toLocaleString()} ج.م</strong></td></tr>
                <tr><th>📱 إجمالي إنستاباي / محافظ</th><td><strong>${b.walletTotal.toLocaleString()} ج.م</strong></td></tr>
                <tr><th>🏢 مطالبات شركات وتعاقدات آجلة</th><td>${b.corpClaims.toLocaleString()} ج.م</td></tr>
                <tr><th>🏷️ إجمالي الخصومات المعتمدة</th><td>${b.discountsTotal.toLocaleString()} ج.م</td></tr>
                <tr><th>↩️ إجمالي المرتجعات المعتمدة</th><td style="color:#be123c;">-${b.refundsTotal.toLocaleString()} ج.م</td></tr>
                <tr><th>💸 إجمالي المصروفات النقدية للفترة</th><td style="color:#be123c;">-${(b.cashExpenses || 0).toLocaleString()} ج.م</td></tr>
                <tr style="background:#f0fdf4;"><th>💰 صافي الكاش المتوقع بالخزنة</th><td><strong>${b.expectedDrawerCash.toLocaleString()} ج.م</strong></td></tr>
                <tr style="background:#eff6ff;"><th>🧮 الجرد الفعلي بالدرج</th><td><strong>${actualCash.toLocaleString()} ج.م</strong> (${diff === 0 ? '✅ مطابق 100%' : (diff < 0 ? '⚠️ عجز ' + diff + ' ج.م' : 'ℹ️ زيادة +' + diff + ' ج.م')})</td></tr>
                ${notes ? `<tr><th>ملاحظات التسليم</th><td>${notes}</td></tr>` : ''}
            </table>
            <div style="margin-top:28px;display:flex;justify-content:space-between;font-size:12px;">
                <div>مسؤول الاستقبال (المُسلّم): <strong>${staffName}</strong></div>
                <div>أمين الخزنة / المحاسب (المُستلم): ....................</div>
                <div>اعتماد مدير المركز: ....................</div>
            </div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`تقرير التقفيل التفصيلي للوردية ${shiftId}`, inner, '', 'A4');
        }
    },

    exportShiftExcel() {
        if (!window.Reports) return;
        const shiftInfo = {
            clinicName: (typeof CenterBranding !== 'undefined' && CenterBranding.getPrintCenterName) ? CenterBranding.getPrintCenterName() : 'مجمع الوجيه الطبي التخصصي',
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
                this.initOptionalDatePickers();
                if (this.wcSelectedDate) this.setCalendarValue('modal', 'modal-date', this.wcSelectedDate);
                this.populateModalClinicSelector(this.wcListType, this.wcSelectedClinicId);
                this._recalcPatientBalance();
                this.updateModalVatPreview();
                this.refreshModalTimeSlots();
                modal.classList.remove('hidden');
            };
        }
        if (closeBtn && modal) closeBtn.onclick = () => modal.classList.add('hidden');

        // إغلاق قوائم اقتراحات سجل المرضى عند النقر خارجها
        document.addEventListener('click', (ev) => {
            const wcBox = document.getElementById('wc-patient-suggestions');
            if (wcBox && !ev.target.closest('#wc-quick-book-form')) wcBox.classList.add('hidden');
            const mBox = document.getElementById('modal-patient-suggestions');
            if (mBox && !ev.target.closest('#booking-modal')) mBox.classList.add('hidden');
        });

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
                const nationalId = document.getElementById('modal-patient-national-id')?.value?.trim() || '';
                const allergies = document.getElementById('modal-patient-allergies')?.value?.trim() || '';
                const chronic = document.getElementById('modal-patient-chronic')?.value?.trim() || '';
                const bookingMode = document.getElementById('modal-booking-mode')?.value || 'walk_in';
                const age = document.getElementById('modal-patient-age')?.value?.trim() || '';
                const dateVal = document.getElementById('modal-date')?.value?.trim() || this.wcSelectedDate || new Date().toISOString().split('T')[0];
                const time = document.getElementById('modal-time').value || '14:00';
                const examDoctor = document.getElementById('modal-doctor-select')?.value || 'د. مؤمن البحيري';
                const supDoctor = document.getElementById('modal-supervising-doctor-select')?.value || examDoctor;

                // فحص تضارب المواعيد عند نفس الطبيب في نفس اليوم والوقت (Zero Double-Booking Guard)
                if (typeof ClinicalStandards !== 'undefined' && ClinicalStandards.checkBookingConflict) {
                    const chk = ClinicalStandards.checkBookingConflict({
                        doctorName: examDoctor,
                        date: dateVal,
                        time,
                        appointments: this.appointments
                    });
                    if (chk.hasConflict) {
                        const cName = chk.conflictingApt?.patient_name || chk.conflictingApt?.patient?.full_name || 'مريض آخر';
                        const suggestMsg = chk.nextFreeSlot ? `\nأقرب موعد متاح للطبيب: ${chk.nextFreeSlot}` : '';
                        const proceed = typeof confirm === 'function'
                            ? confirm(`⚠️ تنبيه تضارب مواعيد!\nالطبيب (${examDoctor}) لديه حجز بالفعل يوم ${dateVal} الساعة ${time} للمريض (${cName}).${suggestMsg}\n\nاضغط (إلغاء / Cancel) لاختيار أقرب موعد متاح تلقائياً، أو (موافق / OK) لتجاوز التحذير.`)
                            : false;
                        if (!proceed) {
                            if (chk.nextFreeSlot) {
                                const tInp = document.getElementById('modal-time');
                                if (tInp) tInp.value = chk.nextFreeSlot;
                                this.refreshModalTimeSlots();
                                Utils.showToast(`⏱️ تم تعديل الموعد تلقائياً إلى أقرب وقت متاح (${chk.nextFreeSlot}) — اضغط حفظ للتأكيد`, 'warning');
                            }
                            return;
                        }
                    }
                }
                const procName = document.getElementById('modal-procedure-select')?.value || 'جلسة علاج طبيعي';
                const procNotes = document.getElementById('modal-procedure-notes')?.value?.trim() || '';
                const amount = parseFloat(document.getElementById('modal-amount').value || 0);
                const payType = payTypeSelect ? payTypeSelect.value : 'cash';

                const payLabelMap = { cash: 'كاش', vodafone: 'فودافون كاش / إنستاباي', visa: 'فيزا', corporate: 'تعاقد' };
                const vatExempt = Boolean(document.getElementById('modal-vat-exempt')?.checked);
                const taxBreak = (typeof RegionalTax !== 'undefined')
                    ? RegionalTax.computeTaxBreakdown(amount, { vatExempt })
                    : { subtotal: amount, vatRate: 0, vatAmount: 0, grandTotal: amount, vatExempt: false, currencyCode: 'EGP' };
                const finalAmountWithVat = taxBreak.grandTotal;
                let contractName = null;
                let discRate = 0;
                let discAmount = 0;
                let companyClaim = 0;
                let patientPaid = (paidInput && paidInput.value !== '') ? parseFloat(paidInput.value) : finalAmountWithVat;
                let remainingBalance = Math.max(0, finalAmountWithVat - patientPaid);

                if (payType === 'corporate' && contractSelect && contractSelect.selectedIndex > 0) {
                    const opt = contractSelect.options[contractSelect.selectedIndex];
                    contractName = opt.text.split('(')[0].trim();
                    discRate = Number(opt.getAttribute('data-discount') || 0);
                    const copayRate = Number(opt.getAttribute('data-copay') || 0);
                    const split = (typeof CatalogManager !== 'undefined')
                        ? CatalogManager.calculateContractSplit(finalAmountWithVat, { discount_percentage: discRate, patient_copay_percentage: copayRate })
                        : { discount: Math.round((finalAmountWithVat * discRate) / 100), patientPay: 0, companyClaim: finalAmountWithVat - Math.round((finalAmountWithVat * discRate) / 100) };
                    discAmount = split.discount;
                    patientPaid = split.patientPay;
                    companyClaim = split.companyClaim;
                    remainingBalance = 0;
                }

                // توحيد ملف المريض ومنع التكرار وحفظ/تسميع فوري في «سجل المرضى الموحد»
                const existingPid = document.getElementById('modal-patient-id')?.value?.trim() || '';
                const patientAddress = document.getElementById('modal-patient-address')?.value?.trim() || '';
                let patientId = existingPid;
                if (!patientId && typeof PatientEMR360 !== 'undefined' && typeof PatientEMR360.registerOrUpdateUnifiedPatient === 'function') {
                    const unified = PatientEMR360.registerOrUpdateUnifiedPatient({
                        name, phone, nationalId, age, allergies, chronicDiseases: chronic
                    });
                    patientId = unified.patientId;
                } else if (!patientId && typeof ClinicLists !== 'undefined') {
                    patientId = ClinicLists.getOrCreatePatientId(name, phone);
                }
                if (typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.upsertPatient === 'function') {
                    try {
                        const regRes = PatientRegistry.upsertPatient({
                            id: patientId,
                            name,
                            age,
                            phone,
                            national_id: nationalId,
                            address: patientAddress,
                            contract_type: payType === 'corporate' ? 'company' : 'cash',
                            company_name: contractName || '',
                            allergies,
                            chronic_diseases: chronic
                        });
                        if (regRes && regRes.patient && regRes.patient.id) patientId = regRes.patient.id;
                    } catch (errReg) {}
                }

                // ربط الحجز بالعيادة المحددة (سواء كشف أو متابعة أو جلسة) حتى يظهر بداخل عيادتها مباشرة
                const selectedClinicId = document.getElementById('modal-clinic-select')?.value || '';
                const modalListType = document.getElementById('modal-list-type')?.value || '';
                let targetClinic = null;
                if (typeof ClinicLists !== 'undefined') {
                    const allCl = ClinicLists.getClinics();
                    targetClinic = allCl.find(c => c.id === selectedClinicId)
                        || ClinicLists.findMatchingClinic(modalListType === 'sessions' ? supDoctor : examDoctor, procName, dateVal, modalListType);
                }

                const targetStatus = (this._modalSaveMode === 'confirmed' || this._printAfterSave) ? 'confirmed' : 'pending';
                const nextNum = 631 + this.appointments.filter(a => !a.from_google_sheet).length;
                const bookingCode = 'PE-2026-' + String(nextNum).padStart(3, '0');
                const dayInfo = (targetClinic && typeof ClinicLists !== 'undefined') ? ClinicLists.getDayInfo(targetClinic.dayKey) : null;
                const typeInfo = (targetClinic && typeof ClinicLists !== 'undefined') ? (ClinicLists.LIST_TYPES[targetClinic.listType] || ClinicLists.LIST_TYPES.exam_followup) : null;
                const queueOrder = (targetClinic && typeof ClinicLists !== 'undefined')
                    ? (ClinicLists.getBookingsForClinic(targetClinic.id, dateVal).length + 1)
                    : undefined;

                const newApt = {
                    id: 'apt_' + Date.now(),
                    booking_code: bookingCode,
                    patient_id: patientId,
                    queue_order: queueOrder,
                    clinic_id: targetClinic ? targetClinic.id : undefined,
                    clinic_title: targetClinic ? targetClinic.clinicTitle : undefined,
                    clinic_day_key: targetClinic ? targetClinic.dayKey : undefined,
                    clinic_day_label: dayInfo ? dayInfo.label : undefined,
                    list_type: targetClinic ? targetClinic.listType : (modalListType || 'exam_followup'),
                    list_type_label: typeInfo ? typeInfo.shortLabel : (modalListType === 'sessions' ? 'جلسات' : 'كشف ومتابعة'),
                    national_id: nationalId,
                    allergies,
                    chronic_diseases: chronic,
                    booking_mode: bookingMode,
                    date: dateVal,
                    patient_name: name,
                    patient_phone: phone,
                    patient_age: age,
                    patient_address: patientAddress,
                    doctor_name: targetClinic ? targetClinic.doctorName : examDoctor,
                    exam_doctor: examDoctor,
                    supervising_doctor: supDoctor,
                    procedure_name: procName,
                    procedure_notes: procNotes ? `${procName} | ${procNotes}` : procName,
                    time_slot: time,
                    amount: finalAmountWithVat,
                    subtotal_amount: taxBreak.subtotal,
                    vat_rate: taxBreak.vatRate,
                    vat_amount: taxBreak.vatAmount,
                    vat_exempt: taxBreak.vatExempt,
                    currency_code: taxBreak.currencyCode,
                    payment_type: payType === 'corporate' ? 'corporate' : 'cash',
                    payment_method_label: payLabelMap[payType] || 'كاش',
                    contract_name: contractName,
                    discount_percentage: discRate,
                    discount_amount: discAmount,
                    patient_paid_amount: patientPaid,
                    remaining_balance: remainingBalance,
                    company_claim_amount: companyClaim,
                    status: targetStatus,
                    confirmed_by: targetStatus === 'confirmed' ? (this.currentStaff?.full_name || 'الاستقبال') : undefined,
                    confirmed_at: targetStatus === 'confirmed' ? new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : undefined,
                    sheet_synced: false
                };

                this.appointments.unshift(newApt);
                this.saveVisitOverride(newApt);
                this.saveStoredAppointments();
                if (typeof ClinicLists !== 'undefined') ClinicLists.saveAllAppointments(this.appointments);
                document.getElementById('modal-duplicate-alert')?.classList.add('hidden');
                document.getElementById('modal-patient-suggestions')?.classList.add('hidden');

                // تسميع فوري للحالة والإجراء في الشيت عند التفعيل
                if (typeof SheetsSync !== 'undefined') {
                    const sheetAct = targetStatus === 'confirmed' ? 'confirm_booking' : 'book_appointment';
                    await SheetsSync.syncCaseToSheet(newApt, sheetAct);
                    this.saveStoredAppointments();
                }

                const clLabel = targetClinic ? ` داخل «${targetClinic.clinicTitle}»` : '';
                Utils.showToast(targetStatus === 'confirmed'
                    ? `✅ تم الحجز والتأكيد (${newApt.booking_code})${clLabel} — ظهر في حالات التأكيد وشاشة الطبيب!`
                    : `📅 تم تسجيل الحجز (${newApt.booking_code})${clLabel} في قائمة الحجوزات بانتظار التأكيد!`, 'success');

                modal.classList.add('hidden');
                form.reset();
                const pidHidden = document.getElementById('modal-patient-id');
                if (pidHidden) pidHidden.value = '';
                const addrHidden = document.getElementById('modal-patient-address');
                if (addrHidden) addrHidden.value = '';
                this.clearModalDateOptional();
                if (corpContainer) corpContainer.classList.add('hidden');

                // توجيه شاشة قوائم العيادات والتاريخ والجدول السفلي تلقائياً لنفس يوم وعيادة الحجز حتى يظهر فوراً
                if (newApt.date && /^\d{4}-\d{2}-\d{2}$/.test(newApt.date)) {
                    this.wcSelectedDate = newApt.date;
                    this.wcDayKey = this._dateToWeekDayKey(newApt.date);
                    this.setCalendarValue('wc', 'wc-target-date', newApt.date);
                }
                if (targetClinic) {
                    this.wcListType = targetClinic.listType;
                    if (targetClinic.dayKey && targetClinic.dayKey !== 'all') this.wcDayKey = targetClinic.dayKey;
                    this.wcSelectedClinicId = targetClinic.id;
                    this.wcRosterTab = targetStatus === 'confirmed' ? 'confirmed' : 'pending';
                    this._syncWeeklyTypeButtons();
                    this._populateQuickClinicProcedures();
                }
                // التأكد أن فلتر الجدول السفلي لا يخفي الحالة الجديدة
                if ((targetStatus === 'pending' && this.statusFilter === 'confirmed_all') ||
                    (targetStatus === 'confirmed' && this.statusFilter === 'pending')) {
                    this.statusFilter = 'all';
                    const fSel = document.getElementById('rec-filter-select');
                    if (fSel) fSel.value = 'all';
                    this._syncTableQuickTabStyles();
                }

                this.populateQuickReceiptSelect(newApt.id);
                this.renderBookingPipeline();
                this.renderAppointmentsTable();
                this.renderWeeklyClinicsWorkspace();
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
                this._modalSaveMode = 'pending';
            };
        }
    },

    checkPatientDuplicate() {
        const box = document.getElementById('modal-duplicate-alert');
        if (!box || typeof PatientEMR360 === 'undefined' || !PatientEMR360.findDuplicatePatient) return null;
        const phone = document.getElementById('modal-patient-phone')?.value || '';
        const nationalId = document.getElementById('modal-patient-national-id')?.value || '';
        const found = PatientEMR360.findDuplicatePatient({ phone, nationalId });
        this._lastDuplicateFound = found;
        if (!found) {
            box.classList.add('hidden');
            return null;
        }
        const byLbl = found.matchedBy === 'nationalId' ? 'الرقم القومي' : 'رقم الموبايل';
        const emr = found.emr || {};
        box.innerHTML = `
            <div class="space-y-0.5">
                <div class="font-black text-amber-900 dark:text-amber-200">⚠️ تنبيه منع التكرار: يوجد ملف مريض مسجل مسبقاً بنفس ${byLbl}!</div>
                <div class="text-[11px] text-slate-700 dark:text-slate-300">
                    👤 <strong>${found.full_name || 'مريض مسجل'}</strong> • ID: <span class="font-mono font-bold">${found.patient_id || '—'}</span>
                    ${emr.allergies ? ` • <span class="text-rose-600 font-bold">🚫 حساسية: ${emr.allergies}</span>` : ''}
                    ${emr.chronicDiseases ? ` • <span class="text-amber-700 font-bold">❤️‍🩹 مزمن: ${emr.chronicDiseases}</span>` : ''}
                </div>
            </div>
            <button type="button" onclick="ReceptionistApp.applyDuplicatePatientProfile()" class="btn-press px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px] shadow">🔗 ربط بملف المريض الموجود</button>
        `;
        box.classList.remove('hidden');
        return found;
    },

    applyDuplicatePatientProfile() {
        const found = this._lastDuplicateFound;
        if (!found) return;
        const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
        setVal('modal-patient-name', found.full_name);
        setVal('modal-patient-phone', found.phone);
        setVal('modal-patient-national-id', found.nationalId);
        setVal('modal-patient-allergies', found.emr?.allergies);
        setVal('modal-patient-chronic', found.emr?.chronicDiseases);
        Utils.showToast(`🔗 تم الربط بملف المريض الموحد (${found.patient_id || found.full_name}) ومنع التكرار!`, 'success');
    },

    sendWhatsAppConfirmation(apptId) {
        const apt = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
        if (apt && typeof WhatsAppService !== 'undefined') {
            WhatsAppService.showBookingConfirmationModal(apt);
            return;
        }
        this.sendManualWhatsApp(apptId);
    },

    sendManualWhatsApp(bookingId) {
        let rec = this.appointments.find(a => String(a.id) === String(bookingId) || String(a.booking_code) === String(bookingId));
        if (!rec && typeof ClinicLists !== 'undefined' && typeof ClinicLists.getBookings === 'function') {
            rec = ClinicLists.getBookings().find(b => String(b.id) === String(bookingId) || String(b.patient_id) === String(bookingId));
        }
        if (!rec) {
            if (typeof Utils !== 'undefined') Utils.showToast('لم يتم العثور على بيانات الحجز لإرسال الواتساب', 'warning');
            return;
        }
        if (typeof WhatsAppService !== 'undefined' && typeof WhatsAppService.showBookingConfirmationModal === 'function') {
            WhatsAppService.showBookingConfirmationModal({
                ...rec,
                patient_name: rec.patient_name || (rec.patient && rec.patient.full_name) || 'المريض',
                patient_phone: rec.patient_phone || (rec.patient && rec.patient.phone) || '',
                doctor_name: rec.exam_doctor || rec.doctor_name || 'الطبيب المعالج',
                date: rec.date || new Date().toISOString().split('T')[0],
                time_slot: rec.time_slot || '12:00'
            });
            return;
        }
        const rawPhone = String(rec.patient_phone || (rec.patient && rec.patient.phone) || '').replace(/[^\d]/g, '');
        if (!rawPhone) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ لا يوجد رقم هاتف مسجل لهذا المريض', 'warning');
            return;
        }
        const intl = rawPhone.startsWith('20') ? rawPhone : (rawPhone.startsWith('0') ? '2' + rawPhone : '20' + rawPhone);
        const centerName = (typeof CenterBranding !== 'undefined' && CenterBranding.getPrintCenterName) ? CenterBranding.getPrintCenterName() : 'مجمع الوجيه الطبي التخصصي';
        const msg = encodeURIComponent(`مرحباً أ/ ${rec.patient_name || 'الكريم'}،\nتأكيد موعدكم في ${centerName}\nالطبيب: ${rec.exam_doctor || rec.doctor_name || ''}\nالتاريخ: ${rec.date || ''}\nنتمنى لكم دوام الصحة والعافية.`);
        window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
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
    },

    // =========================================================================
    // قوائم حجز العيادات الأسبوعية (السبت ← الخميس) — كشف ومتابعة وجلسات
    // =========================================================================
    wcListType: 'exam_followup',
    wcDayKey: 'sat',
    wcSelectedClinicId: null,

    scrollToWeeklyClinics() {
        const sec = document.getElementById('rec-weekly-clinics-section');
        if (sec && typeof sec.scrollIntoView === 'function') {
            sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    },

    // =========================================================================
    // التقويم الاختياري الكامل (أيام الشهر 1-31 + الشهور + إضافة سنوات)
    // =========================================================================
    _populateCalendarSelects(prefix, preserveValues = true) {
        if (typeof ClinicLists === 'undefined') return;
        const dayEl = document.getElementById(`${prefix}-date-day`);
        const monthEl = document.getElementById(`${prefix}-date-month`);
        const yearEl = document.getElementById(`${prefix}-date-year`);
        if (!dayEl || !monthEl || !yearEl) return;

        const prevD = preserveValues ? dayEl.value : '';
        const prevM = preserveValues ? monthEl.value : '';
        const prevY = preserveValues ? yearEl.value : '';

        const years = ClinicLists.getAvailableYears();
        yearEl.innerHTML = `<option value="">السنة (اختياري)</option>` + years.map(y => `<option value="${y}">${y}</option>`).join('');
        if (prevY && years.includes(Number(prevY))) yearEl.value = prevY;

        monthEl.innerHTML = `<option value="">الشهر (اختياري)</option>` + ClinicLists.MONTHS_AR.map(m => `<option value="${String(m.num).padStart(2, '0')}">${m.label}</option>`).join('');
        if (prevM) monthEl.value = prevM;

        const maxDays = ClinicLists.getDaysInMonth(yearEl.value || new Date().getFullYear(), monthEl.value || 1);
        dayEl.innerHTML = `<option value="">اليوم (1-${maxDays})</option>` + Array.from({ length: maxDays }, (_, i) => {
            const d = String(i + 1).padStart(2, '0');
            return `<option value="${d}">${i + 1}</option>`;
        }).join('');
        if (prevD && Number(prevD) <= maxDays) dayEl.value = prevD;
    },

    _syncHiddenDate(prefix, hiddenId) {
        const d = document.getElementById(`${prefix}-date-day`)?.value || '';
        const m = document.getElementById(`${prefix}-date-month`)?.value || '';
        const y = document.getElementById(`${prefix}-date-year`)?.value || '';
        const hidden = document.getElementById(hiddenId);
        if (!hidden) return '';
        if (y && m && d) {
            hidden.value = `${y}-${m}-${d}`;
        } else if (y && m) {
            hidden.value = `${y}-${m}`;
        } else if (y) {
            hidden.value = `${y}`;
        } else {
            hidden.value = '';
        }
        return hidden.value;
    },

    setCalendarValue(prefix, hiddenId, isoDate) {
        this._populateCalendarSelects(prefix, false);
        const dayEl = document.getElementById(`${prefix}-date-day`);
        const monthEl = document.getElementById(`${prefix}-date-month`);
        const yearEl = document.getElementById(`${prefix}-date-year`);
        const hidden = document.getElementById(hiddenId);
        if (!isoDate) {
            if (dayEl) dayEl.value = '';
            if (monthEl) monthEl.value = '';
            if (yearEl) yearEl.value = '';
            if (hidden) hidden.value = '';
            return;
        }
        const parts = String(isoDate).split('-');
        if (yearEl && parts[0]) {
            if (typeof ClinicLists !== 'undefined' && !ClinicLists.getAvailableYears().includes(Number(parts[0]))) {
                ClinicLists.addCustomYear(parts[0]);
                this._populateCalendarSelects(prefix, false);
            }
            yearEl.value = parts[0];
        }
        if (monthEl && parts[1]) monthEl.value = parts[1];
        this._populateCalendarSelects(prefix, true);
        if (dayEl && parts[2]) dayEl.value = parts[2];
        this._syncHiddenDate(prefix, hiddenId);
    },

    initOptionalDatePickers() {
        this._populateCalendarSelects('wc', true);
        this._populateCalendarSelects('modal', true);
    },

    onWcCalendarChange(rebuildDays = false) {
        if (rebuildDays) this._populateCalendarSelects('wc', true);
        const val = this._syncHiddenDate('wc', 'wc-target-date');
        if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
            this.wcSelectedDate = val;
            this.wcDayKey = this._dateToWeekDayKey(val);
            this.wcDayOnlyFilter = true;
        }
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
    },

    _dateToWeekDayKey(isoDate) {
        if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return (typeof ClinicLists !== 'undefined') ? ClinicLists.getTodayDayKey() : 'sat';
        const d = new Date(isoDate + 'T12:00:00');
        const jsDay = d.getDay();
        const map = { 6: 'sat', 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'sat' };
        return map[jsDay] || 'sat';
    },

    _formatArDateLabel(isoDate) {
        if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'بدون تاريخ محدد';
        const d = new Date(isoDate + 'T12:00:00');
        const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        return `${daysAr[d.getDay()]} — ${isoDate}`;
    },

    selectExactDate(isoDate) {
        if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
        this.wcSelectedDate = isoDate;
        this.wcDayKey = this._dateToWeekDayKey(isoDate);
        this.wcDayOnlyFilter = true;
        this.setCalendarValue('wc', 'wc-target-date', isoDate);
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
    },

    shiftSelectedDate(deltaDays = 1) {
        const base = (this.wcSelectedDate && /^\d{4}-\d{2}-\d{2}$/.test(this.wcSelectedDate))
            ? new Date(this.wcSelectedDate + 'T12:00:00')
            : new Date();
        base.setDate(base.getDate() + deltaDays);
        const y = base.getFullYear();
        const m = String(base.getMonth() + 1).padStart(2, '0');
        const dd = String(base.getDate()).padStart(2, '0');
        this.selectExactDate(`${y}-${m}-${dd}`);
    },

    setScheduleViewMode(mode = 'daily') {
        this.wcScheduleMode = ['daily', 'weekly', 'monthly'].includes(mode) ? mode : 'daily';
        ['daily', 'weekly', 'monthly'].forEach(m => {
            const btn = document.getElementById(`wc-mode-${m}`);
            if (!btn) return;
            btn.className = m === this.wcScheduleMode
                ? 'btn-press px-3 py-1.5 rounded-xl font-black bg-indigo-600 text-white shadow-sm'
                : 'btn-press px-3 py-1.5 rounded-xl font-bold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800';
        });
        this.renderWeeklyClinicsWorkspace();
    },

    toggleDayOnlyScope() {
        this.wcDayOnlyFilter = !this.wcDayOnlyFilter;
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        Utils.showToast(
            this.wcDayOnlyFilter
                ? `🔒 تم تفعيل عرض «يوم بيومه» — معروض الآن حالات يوم (${this.wcSelectedDate}) فقط`
                : '📂 تم عرض كافة الأيام معاً — اضغط أي يوم من الشريط الجانبي للعودة لـ «يوم بيومه»',
            'info'
        );
    },

    setWcDateToday() {
        const today = new Date().toISOString().split('T')[0];
        this.selectExactDate(today);
    },

    clearWcDateOptional() {
        this.wcDayOnlyFilter = false;
        this.setCalendarValue('wc', 'wc-target-date', '');
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
    },

    onModalCalendarChange(rebuildDays = false) {
        if (rebuildDays) this._populateCalendarSelects('modal', true);
        this._syncHiddenDate('modal', 'modal-date');
    },

    clearModalDateOptional() {
        this.setCalendarValue('modal', 'modal-date', '');
    },

    openAddYearModal(targetPrefix = 'wc') {
        document.getElementById('rec-add-year-modal')?.remove();
        const nextYr = (typeof ClinicLists !== 'undefined' ? Math.max(...ClinicLists.getAvailableYears()) : 2030) + 1;
        const m = document.createElement('div');
        m.id = 'rec-add-year-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-indigo-700 dark:text-indigo-300">📅 إضافة سنة جديدة لقوائم الحجز</h3>
                    <button type="button" onclick="document.getElementById('rec-add-year-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div>
                    <label class="block font-bold mb-1">أدخل السنة (مثال: ${nextYr} أو 2032)</label>
                    <input type="number" id="rec-new-year-input" min="2000" max="2100" value="${nextYr}" class="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white dark:bg-slate-950 font-mono font-black text-sm">
                </div>
                <div class="flex justify-end gap-2 pt-1">
                    <button type="button" onclick="ReceptionistApp.submitAddCustomYear('${targetPrefix}')" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow">➕ إضافة واختيار السنة</button>
                    <button type="button" onclick="document.getElementById('rec-add-year-modal')?.remove()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        document.getElementById('rec-new-year-input')?.focus();
    },

    submitAddCustomYear(targetPrefix = 'wc') {
        const val = document.getElementById('rec-new-year-input')?.value;
        if (typeof ClinicLists === 'undefined') return;
        const res = ClinicLists.addCustomYear(val);
        if (!res.ok) {
            Utils.showToast('⚠️ ' + res.error, 'warning');
            return;
        }
        this._populateCalendarSelects('wc', true);
        this._populateCalendarSelects('modal', true);
        const yrEl = document.getElementById(`${targetPrefix}-date-year`);
        if (yrEl) yrEl.value = String(res.year);
        if (targetPrefix === 'wc') this.onWcCalendarChange(true);
        else if (targetPrefix === 'modal') this.onModalCalendarChange(true);
        else {
            const trYr = document.getElementById('tr-ses-date-year');
            if (trYr) {
                this._populateCalendarSelects('tr-ses', true);
                trYr.value = String(res.year);
                this._syncHiddenDate('tr-ses', 'tr-ses-date');
            }
        }
        document.getElementById('rec-add-year-modal')?.remove();
        Utils.showToast(`✅ تمت إضافة سنة (${res.year}) بنجاح إلى كل قوائم الحجز!`, 'success');
    },

    initWeeklyClinics() {
        if (typeof ClinicLists === 'undefined') return;
        const today = new Date().toISOString().split('T')[0];
        this.wcSelectedDate = today;
        this.wcDayKey = this._dateToWeekDayKey(today);
        this.wcDayOnlyFilter = true;
        this.initOptionalDatePickers();
        this.setCalendarValue('wc', 'wc-target-date', today);
        this._populateQuickClinicProcedures();
        this.setScheduleViewMode(this.wcScheduleMode || 'daily');
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
    },

    _populateQuickClinicProcedures() {
        const sel = document.getElementById('wc-qb-proc');
        if (!sel) return;
        const allProcs = (typeof CatalogManager !== 'undefined')
            ? CatalogManager.getSheetProcedures()
            : ((typeof SheetsSync !== 'undefined' && SheetsSync.STANDARD_PROCEDURES) ? SheetsSync.STANDARD_PROCEDURES : []);

        const baseMandatory = this.wcListType === 'sessions'
            ? [{ label: 'جلسة', defaultPrice: 0 }]
            : [{ label: 'كشف', defaultPrice: 0 }, { label: 'متابعة', defaultPrice: 0 }];

        const merged = [...baseMandatory];
        allProcs.forEach(p => {
            if (!merged.some(m => m.label === p.label)) merged.push(p);
        });

        const preferred = this.wcListType === 'sessions'
            ? merged.filter(p => p.label.includes('جلس') || p.label.includes('ليزر') || p.label.includes('موجات') || p.label.includes('تأهيل'))
            : merged.filter(p => p.label.includes('كشف') || p.label.includes('متابع') || p.label.includes('استشار'));

        const ordered = [...preferred, ...merged.filter(p => !preferred.includes(p))];
        sel.innerHTML = ordered.map(p => {
            const pr = Number(p.defaultPrice || 0);
            return `<option value="${p.label}" data-price="${pr}">${p.label}${pr > 0 ? ' (' + pr + ' ج.م)' : ''}</option>`;
        }).join('');
        this.onQuickClinicProcChange();
    },

    _syncWeeklyTypeButtons() {
        const btnEx = document.getElementById('wc-type-exam_followup');
        const btnSes = document.getElementById('wc-type-sessions');
        if (!btnEx || !btnSes) return;
        if (this.wcListType === 'exam_followup') {
            btnEx.className = 'btn-press px-4 py-2.5 rounded-2xl text-xs font-black bg-sky-600 text-white shadow-md flex items-center gap-1.5';
            btnSes.className = 'btn-press px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1.5';
        } else {
            btnSes.className = 'btn-press px-4 py-2.5 rounded-2xl text-xs font-black bg-teal-600 text-white shadow-md flex items-center gap-1.5';
            btnEx.className = 'btn-press px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1.5';
        }
    },

    switchWcRosterTab(tab) {
        this.wcRosterTab = tab === 'confirmed' ? 'confirmed' : 'pending';
        this.renderWeeklyClinicsWorkspace();
    },

    jumpToClinic(clinicId, targetTab = 'pending') {
        if (typeof ClinicLists === 'undefined' || !clinicId) return;
        const clinic = ClinicLists.getClinics().find(c => c.id === clinicId);
        if (!clinic) return;
        this.wcListType = clinic.listType;
        this.wcDayKey = clinic.dayKey;
        this.wcSelectedClinicId = clinic.id;
        this.wcRosterTab = targetTab === 'confirmed' ? 'confirmed' : 'pending';
        this._syncWeeklyTypeButtons();
        this._populateQuickClinicProcedures();
        this.renderWeeklyClinicsWorkspace();
        this.scrollToWeeklyClinics();
    },

    populateModalClinicSelector(preferredType = '', preferredClinicId = '') {
        if (typeof ClinicLists === 'undefined') return;
        const typeSel = document.getElementById('modal-list-type');
        const clinicSel = document.getElementById('modal-clinic-select');
        if (!typeSel || !clinicSel) return;

        const listType = preferredType || typeSel.value || this.wcListType || 'exam_followup';
        typeSel.value = listType;

        const allClinics = ClinicLists.getClinics();
        const matching = allClinics.filter(c => c.listType === listType);
        const pool = matching.length ? matching : allClinics;

        clinicSel.innerHTML = pool.map(c => {
            const dLbl = ClinicLists.getDayInfo(c.dayKey).label;
            return `<option value="${c.id}">${dLbl} — ${c.clinicTitle} (${c.doctorName}${c.room ? ' • ' + c.room : ''})</option>`;
        }).join('');

        if (preferredClinicId && pool.some(c => c.id === preferredClinicId)) {
            clinicSel.value = preferredClinicId;
        } else if (this.wcSelectedClinicId && pool.some(c => c.id === this.wcSelectedClinicId)) {
            clinicSel.value = this.wcSelectedClinicId;
        }
        this.onModalClinicSelected();
    },

    onModalListTypeChanged() {
        const listType = document.getElementById('modal-list-type')?.value || 'exam_followup';
        this.populateModalClinicSelector(listType);
    },

    onModalClinicSelected() {
        if (typeof ClinicLists === 'undefined') return;
        const clinicId = document.getElementById('modal-clinic-select')?.value || '';
        const clinic = ClinicLists.getClinics().find(c => c.id === clinicId);
        if (!clinic) return;
        const exSel = document.getElementById('modal-doctor-select');
        const supSel = document.getElementById('modal-supervising-doctor-select');
        const ensureDocOption = (sel, docName) => {
            if (!sel || !docName) return;
            if (!Array.from(sel.options).some(o => o.value === docName)) {
                const opt = document.createElement('option');
                opt.value = docName;
                opt.textContent = docName;
                sel.insertBefore(opt, sel.firstChild);
            }
            sel.value = docName;
        };
        if (clinic.listType === 'sessions') ensureDocOption(supSel, clinic.doctorName);
        else ensureDocOption(exSel, clinic.doctorName);
    },

    onModalPatientLookup(query, showOnFocus = false) {
        const box = document.getElementById('modal-patient-suggestions');
        if (!box || typeof ClinicLists === 'undefined') return;
        const q = String(query || '').trim();
        if (!showOnFocus && q.length < 1) {
            box.classList.add('hidden');
            return;
        }
        const matches = ClinicLists.searchPatients(q);
        if (!matches.length) {
            box.classList.add('hidden');
            return;
        }
        this._modalPatientLookupCache = matches;
        box.innerHTML = matches.map((m, idx) => {
            const cBadge = m.contract_type === 'company'
                ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-black">🏢 ${m.company_name || 'شركة'}</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">💵 كاش</span>`;
            return `
            <button type="button" onclick="ReceptionistApp.pickModalPatientSuggestion(${idx})" class="w-full text-start px-3 py-2 hover:bg-teal-50 dark:hover:bg-teal-950/60 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                    <div class="font-black text-slate-900 dark:text-white truncate">${m.name} ${m.age ? `<span class="text-[10px] text-slate-400 font-normal">(${m.age} سنة)</span>` : ''}</div>
                    <div class="text-[10px] text-slate-500 font-mono">${m.phone || '—'} ${m.address ? '• ' + m.address : ''}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">${cBadge}<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[10px] font-bold">${m.patient_id || ''}</span></div>
            </button>`;
        }).join('');
        box.classList.remove('hidden');
    },

    pickModalPatientSuggestion(idx) {
        const list = this._modalPatientLookupCache || [];
        const p = list[idx];
        const box = document.getElementById('modal-patient-suggestions');
        if (box) box.classList.add('hidden');
        if (!p) return;
        const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
        set('modal-patient-id', p.patient_id || '');
        set('modal-patient-name', p.name || '');
        set('modal-patient-phone', (p.phone && p.phone !== '—') ? p.phone : '');
        set('modal-patient-age', p.age || '');
        set('modal-patient-national-id', p.national_id || '');
        set('modal-patient-address', p.address || '');
        set('modal-patient-allergies', p.allergies || '');
        set('modal-patient-chronic', p.chronic_diseases || '');
        const paySel = document.getElementById('modal-payment-type');
        if (paySel) {
            paySel.value = p.contract_type === 'company' ? 'corporate' : 'cash';
            paySel.dispatchEvent(new Event('change'));
        }
        Utils.showToast(`📋 تم جلب بيانات المريض (${p.name}) من سجل المرضى الموحد!`, 'success');
    },

    onQuickClinicProcChange() {
        const sel = document.getElementById('wc-qb-proc');
        const amt = document.getElementById('wc-qb-amount');
        if (!sel || !amt || sel.selectedIndex < 0) return;
        const opt = sel.options[sel.selectedIndex];
        const price = Number(opt.getAttribute('data-price') || 0);
        amt.value = price > 0 ? price : '';
    },

    switchWeeklyListType(typeKey) {
        this.wcListType = typeKey === 'sessions' ? 'sessions' : 'exam_followup';
        this.wcSelectedClinicId = null;
        this._syncWeeklyTypeButtons();
        this._populateQuickClinicProcedures();
        this.renderWeeklyClinicsWorkspace();
    },

    selectWeeklyDay(dayKey) {
        this.wcDayKey = dayKey;
        this.wcSelectedClinicId = null;
        this.renderWeeklyClinicsWorkspace();
    },

    selectWeeklyClinic(clinicId) {
        this.wcSelectedClinicId = clinicId;
        if (typeof ClinicLists !== 'undefined') {
            const targetDate = this.wcDayOnlyFilter
                ? (this.wcSelectedDate || document.getElementById('wc-target-date')?.value?.trim() || new Date().toISOString().split('T')[0])
                : '';
            const pCnt = ClinicLists.getBookingsForClinic(clinicId, targetDate, 'pending').length;
            const cCnt = ClinicLists.getBookingsForClinic(clinicId, targetDate, 'confirmed').length;
            // التبديل التلقائي للتبويب الذي يحتوي على حالات عند الضغط على العيادة حتى لا تظهر فارغة أبداً
            if (this.wcRosterTab === 'pending' && pCnt === 0 && cCnt > 0) {
                this.wcRosterTab = 'confirmed';
            } else if (this.wcRosterTab === 'confirmed' && cCnt === 0 && pCnt > 0) {
                this.wcRosterTab = 'pending';
            }
        }
        this.renderWeeklyClinicsWorkspace();
    },

    _renderSidebarCalendar() {
        const box = document.getElementById('wc-sidebar-calendar-box');
        if (!box || typeof ClinicLists === 'undefined') return;
        const selDate = this.wcSelectedDate || new Date().toISOString().split('T')[0];
        const allAppts = (this.appointments || []).filter(a => a && a.status !== 'cancelled' && a.status !== 'voided');

        // خريطة عدادات سريعة لكل تاريخ (حجز vs تأكيد)
        const byDate = {};
        allAppts.forEach(a => {
            const d = String(a.date || '').slice(0, 10);
            if (!d) return;
            if (!byDate[d]) byDate[d] = { p: 0, c: 0 };
            if (a.status === 'pending') byDate[d].p++;
            else byDate[d].c++;
        });

        const baseDateObj = /^\d{4}-\d{2}-\d{2}$/.test(selDate) ? new Date(selDate + 'T12:00:00') : new Date();
        const year = baseDateObj.getFullYear();
        const monthIdx = baseDateObj.getMonth();
        const monthPrefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;

        if (this.wcScheduleMode === 'daily') {
            const monthDaysWithData = Object.entries(byDate)
                .filter(([d]) => d.startsWith(monthPrefix))
                .sort((a, b) => a[0].localeCompare(b[0]));
            const curCounts = byDate[selDate] || { p: 0, c: 0 };
            box.innerHTML = `
                <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-indigo-300 dark:border-indigo-700 space-y-2">
                    <div class="flex items-center justify-between text-xs">
                        <strong class="text-indigo-900 dark:text-indigo-200">📅 ${this._formatArDateLabel(selDate)}</strong>
                        <span class="text-[10px] font-mono text-slate-400">عرض يومي</span>
                    </div>
                    <div class="grid grid-cols-2 gap-1.5 text-center text-[11px]">
                        <div class="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 font-black text-amber-800 dark:text-amber-200">📅 ${curCounts.p} حجز</div>
                        <div class="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 font-black text-emerald-800 dark:text-emerald-200">✅ ${curCounts.c} مؤكد</div>
                    </div>
                </div>
                ${monthDaysWithData.length > 0 ? `
                <div class="space-y-1">
                    <div class="text-[10px] font-black text-slate-500">أيام بها حجوزات في (${monthPrefix}):</div>
                    <div class="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        ${monthDaysWithData.map(([d, cnt]) => `
                            <button type="button" onclick="ReceptionistApp.selectExactDate('${d}')" class="px-2 py-1 rounded-lg text-[10px] font-mono font-black border transition ${d === selDate ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 hover:border-indigo-400'}">
                                ${d.slice(8)}/${d.slice(5, 7)} (${cnt.p + cnt.c})
                            </button>`).join('')}
                    </div>
                </div>` : `<div class="text-[10px] text-slate-400 text-center">اختر أي يوم من القائمة بالأعلى أو اضغط «🗓️ أسبوعي» / «📆 شهري»</div>`}
            `;
        } else if (this.wcScheduleMode === 'weekly') {
            // حساب بداية الأسبوع (السبت) الذي يحتوي على selDate
            const dow = baseDateObj.getDay(); // 6=Sat, 0=Sun..4=Thu, 5=Fri
            const offsetToSat = (dow + 1) % 7;
            const satDate = new Date(baseDateObj);
            satDate.setDate(baseDateObj.getDate() - offsetToSat);

            const weekCards = ClinicLists.WEEK_DAYS.map((wd, i) => {
                const dt = new Date(satDate);
                dt.setDate(satDate.getDate() + i);
                const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                const cnt = byDate[iso] || { p: 0, c: 0 };
                const isSel = iso === selDate;
                return `
                    <button type="button" onclick="ReceptionistApp.selectExactDate('${iso}')" class="btn-press p-2 rounded-xl border text-right transition flex items-center justify-between gap-2 ${isSel ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-400'}">
                        <div>
                            <div class="text-xs font-black">${wd.label}</div>
                            <div class="text-[10px] font-mono ${isSel ? 'text-indigo-100' : 'text-slate-400'}">${iso}</div>
                        </div>
                        <div class="flex items-center gap-1 text-[10px] font-mono font-black">
                            <span class="px-1.5 py-0.5 rounded ${isSel ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}">📅${cnt.p}</span>
                            <span class="px-1.5 py-0.5 rounded ${isSel ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}">✅${cnt.c}</span>
                        </div>
                    </button>`;
            }).join('');

            box.innerHTML = `
                <div class="flex items-center justify-between text-[11px] font-black text-slate-600 dark:text-slate-300">
                    <button type="button" onclick="ReceptionistApp.shiftSelectedDate(-7)" class="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border hover:bg-slate-100">▶ أسبوع سابق</button>
                    <span>🗓️ جدول الأسبوع</span>
                    <button type="button" onclick="ReceptionistApp.shiftSelectedDate(7)" class="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border hover:bg-slate-100">أسبوع تالي ◀</button>
                </div>
                <div class="grid grid-cols-1 gap-1.5">${weekCards}</div>
            `;
        } else {
            // شهري: شبكة أيام الشهر كاملة 1..31 مع عداد كل يوم
            const daysInMonth = ClinicLists.getDaysInMonth(year, monthIdx + 1);
            const mName = (ClinicLists.MONTHS_AR[monthIdx] && ClinicLists.MONTHS_AR[monthIdx].label) || (monthIdx + 1);
            const cells = [];
            for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
                const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const cnt = byDate[iso] || { p: 0, c: 0 };
                const total = cnt.p + cnt.c;
                const isSel = iso === selDate;
                cells.push(`
                    <button type="button" onclick="ReceptionistApp.selectExactDate('${iso}')" title="${iso} — حجز: ${cnt.p} • مؤكد: ${cnt.c}" class="p-1.5 rounded-xl border text-center transition ${isSel ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-300' : (total > 0 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-slate-900 dark:text-white hover:border-indigo-400' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300')}">
                        <div class="text-[11px] font-mono font-black">${dayNum}</div>
                        <div class="text-[9px] font-mono ${isSel ? 'text-indigo-100' : (total > 0 ? 'text-emerald-700 dark:text-emerald-300 font-black' : 'text-slate-300')}">${total > 0 ? `${cnt.p}/${cnt.c}` : '·'}</div>
                    </button>
                `);
            }
            box.innerHTML = `
                <div class="flex items-center justify-between text-[11px] font-black text-indigo-900 dark:text-indigo-200">
                    <span>📆 تقويم شهر ${mName} ${year}</span>
                    <span class="text-[9px] text-slate-400">(حجز/مؤكد)</span>
                </div>
                <div class="grid grid-cols-7 gap-1">${cells.join('')}</div>
            `;
        }
    },

    renderWeeklyClinicsWorkspace() {
        if (typeof ClinicLists === 'undefined') return;
        const allClinics = ClinicLists.getClinics();
        const targetDate = this.wcDayOnlyFilter
            ? (this.wcSelectedDate || document.getElementById('wc-target-date')?.value?.trim() || new Date().toISOString().split('T')[0])
            : '';
        const dateDisplayLabel = targetDate ? this._formatArDateLabel(targetDate) : 'كافة الأيام (بدون تصفية يومية)';
        const typeInfo = ClinicLists.LIST_TYPES[this.wcListType] || ClinicLists.LIST_TYPES.exam_followup;

        // تحديث شريط اليوم المختار أعلى القسم
        const lblEl = document.getElementById('rec-active-date-label');
        const cntEl = document.getElementById('rec-active-date-counts');
        const togBtn = document.getElementById('rec-day-scope-toggle');
        const scoped = this.getScopedAppointmentsForActiveDate();
        const scPend = scoped.filter(a => a.status === 'pending').length;
        const scConf = scoped.filter(a => ['confirmed', 'in_progress', 'completed'].includes(a.status)).length;
        if (lblEl) lblEl.textContent = this.wcDayOnlyFilter ? `اليوم المختار: ${this._formatArDateLabel(targetDate)}` : 'المعروض: كافة الأيام';
        if (cntEl) cntEl.textContent = `📅 ${scPend} حجز • ✅ ${scConf} مؤكد`;
        if (togBtn) {
            togBtn.textContent = this.wcDayOnlyFilter ? '🔒 عرض اليوم المختار فقط' : '📂 عرض كل الأيام (اضغط لـ يوم بيومه)';
            togBtn.className = this.wcDayOnlyFilter
                ? 'btn-press px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-[11px]'
                : 'btn-press px-3 py-1.5 rounded-xl bg-amber-500 text-white font-black text-[11px]';
        }

        // 1. رسم الشريط الجانبي للتقويم (يومي / أسبوعي / شهري)
        this._renderSidebarCalendar();

        // 2. رسم عيادات اليوم المختار (تشمل العيادات اليومية dayKey='all' + عيادات يوم الأسبوع المختار)
        const dayInfo = ClinicLists.getDayInfo(this.wcDayKey);
        const typeClinicsAllDays = allClinics.filter(c => c.listType === this.wcListType);
        let dayClinics = typeClinicsAllDays.filter(c => c.dayKey === this.wcDayKey || c.dayKey === 'all');
        let showingFallbackOtherDays = false;
        if (dayClinics.length === 0 && typeClinicsAllDays.length > 0) {
            dayClinics = typeClinicsAllDays;
            showingFallbackOtherDays = true;
        }
        const headingEl = document.getElementById('wc-clinics-list-heading');
        if (headingEl) {
            headingEl.textContent = showingFallbackOtherDays
                ? `${typeInfo.icon} كل العيادات المُنشأة (${dayClinics.length})`
                : `${typeInfo.icon} عيادات ${dayInfo.label} (${dayClinics.length})`;
        }

        if (!this.wcSelectedClinicId || !dayClinics.some(c => c.id === this.wcSelectedClinicId)) {
            this.wcSelectedClinicId = dayClinics.length > 0 ? dayClinics[0].id : null;
        }

        const cardsEl = document.getElementById('wc-clinics-cards');
        if (cardsEl) {
            if (dayClinics.length === 0) {
                cardsEl.innerHTML = `
                    <div class="p-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400 space-y-2">
                        <div>لا توجد عيادات مضافة في ${typeInfo.label} بعد</div>
                        <button type="button" onclick="ReceptionistApp.openCreateClinicModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs">+ إنشاء عيادة الآن</button>
                    </div>`;
            } else {
                cardsEl.innerHTML = dayClinics.map(c => {
                    const pendingCount = ClinicLists.getBookingsForClinic(c.id, targetDate, 'pending').length;
                    const confirmedCount = ClinicLists.getBookingsForClinic(c.id, targetDate, 'confirmed').length;
                    const totalCount = pendingCount + confirmedCount;
                    const allDaysTotal = targetDate ? ClinicLists.getBookingsForClinic(c.id, '', 'all').length : totalCount;
                    const otherDaysCount = Math.max(0, allDaysTotal - totalCount);
                    const isSel = c.id === this.wcSelectedClinicId;
                    const cDayLbl = ClinicLists.getDayInfo(c.dayKey).label;
                    return `
                        <div onclick="ReceptionistApp.selectWeeklyClinic('${c.id}')" class="cursor-pointer p-3.5 rounded-2xl border transition ${isSel ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-600 shadow-sm' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-300'}">
                            <div class="flex items-start justify-between gap-2">
                                <div>
                                    <div class="text-xs font-black text-slate-900 dark:text-white">${c.clinicTitle}</div>
                                    <div class="text-[11px] text-slate-500 mt-0.5">👨‍⚕️ ${c.doctorName} • 🚪 ${c.room || 'عيادة'}</div>
                                    <div class="text-[10px] text-slate-400 mt-0.5">🕒 ${c.timeRange || ''} • 📅 ${cDayLbl}</div>
                                    <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                        <span class="px-2 py-0.5 rounded-lg text-[10px] font-black ${pendingCount > 0 ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}">📅 ${pendingCount} حجز</span>
                                        <span class="px-2 py-0.5 rounded-lg text-[10px] font-black ${confirmedCount > 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}">✅ ${confirmedCount} مؤكد</span>
                                        ${otherDaysCount > 0 ? `<span class="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-sky-50 text-sky-700 border border-sky-200">+${otherDaysCount} بأيام أخرى</span>` : ''}
                                    </div>
                                </div>
                                <div class="flex flex-col items-end gap-1">
                                    <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${totalCount > 0 ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}">${totalCount} / ${c.capacity}</span>
                                    <div class="flex items-center gap-1.5">
                                        <button type="button" onclick="event.stopPropagation(); ReceptionistApp.openCreateClinicModal('${c.id}')" class="text-[11px] text-sky-600 hover:text-sky-800 font-bold" title="تعديل بيانات العيادة">✏️</button>
                                        <button type="button" onclick="event.stopPropagation(); ReceptionistApp.deleteWeeklyClinic('${c.id}')" class="text-[11px] text-rose-500 hover:text-rose-700 font-bold" title="حذف العيادة">🗑️</button>
                                    </div>
                                </div>
                            </div>
                        </div>`;
                }).join('');
            }
        }

        // 3. رسم تفاصيل وجدول مرضى العيادة المختارة (مفصول تماماً: حالات الحجز vs حالات التأكيد)
        const activeClinic = dayClinics.find(c => c.id === this.wcSelectedClinicId) || null;
        const titleEl = document.getElementById('wc-active-clinic-title');
        const badgeEl = document.getElementById('wc-active-clinic-badge');
        const metaEl = document.getElementById('wc-active-clinic-meta');
        const tbody = document.getElementById('wc-roster-tbody');
        const tabPendBtn = document.getElementById('wc-roster-tab-pending');
        const tabConfBtn = document.getElementById('wc-roster-tab-confirmed');
        const cntPendEl = document.getElementById('wc-roster-count-pending');
        const cntConfEl = document.getElementById('wc-roster-count-confirmed');

        if (!activeClinic) {
            if (titleEl) titleEl.textContent = 'اختر أو أنشئ عيادة لليوم المختار';
            if (badgeEl) badgeEl.textContent = dayInfo.label;
            if (metaEl) metaEl.textContent = 'اضغط على «➕ إنشاء / تعديل عيادة» لإضافة عيادة جديدة';
            if (cntPendEl) cntPendEl.textContent = '0';
            if (cntConfEl) cntConfEl.textContent = '0';
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد عيادة مختارة حالياً</td></tr>`;
            return;
        }

        const pendingRoster = ClinicLists.getBookingsForClinic(activeClinic.id, targetDate, 'pending');
        const confirmedRoster = ClinicLists.getBookingsForClinic(activeClinic.id, targetDate, 'confirmed');
        const roster = this.wcRosterTab === 'confirmed' ? confirmedRoster : pendingRoster;

        if (cntPendEl) cntPendEl.textContent = String(pendingRoster.length);
        if (cntConfEl) cntConfEl.textContent = String(confirmedRoster.length);
        if (tabPendBtn && tabConfBtn) {
            if (this.wcRosterTab === 'pending') {
                tabPendBtn.className = 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-amber-500 text-white shadow-sm flex items-center gap-1.5';
                tabConfBtn.className = 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1.5';
            } else {
                tabConfBtn.className = 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 text-white shadow-sm flex items-center gap-1.5';
                tabPendBtn.className = 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center gap-1.5';
            }
        }

        if (titleEl) titleEl.textContent = activeClinic.clinicTitle;
        if (badgeEl) badgeEl.textContent = `${typeInfo.icon} ${typeInfo.shortLabel} • ${dayInfo.label} (${dateDisplayLabel})`;
        if (metaEl) metaEl.textContent = `👨‍⚕️ ${activeClinic.doctorName} • 🕒 ${activeClinic.timeRange} • 📅 حجوزات معلّقة: ${pendingRoster.length} • ✅ حالات مؤكدة: ${confirmedRoster.length} (الحد: ${activeClinic.capacity})`;

        if (tbody) {
            if (roster.length === 0) {
                tbody.innerHTML = this.wcRosterTab === 'pending'
                    ? `<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد حالات حجز معلّقة في «${activeClinic.clinicTitle}» (${dateDisplayLabel}) — احجز مريضاً من الخانة بالأعلى ☝️${confirmedRoster.length > 0 ? ` أو اضغط تبويب «✅ حالات التأكيد (${confirmedRoster.length})»` : ''}</td></tr>`
                    : `<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد حالات مؤكدة في «${activeClinic.clinicTitle}» بعد — أكّد الحجوزات من تبويب «📅 حالات الحجز (${pendingRoster.length})» لتنتقل هنا ✅</td></tr>`;
            } else {
                tbody.innerHTML = roster.map((b, idx) => {
                    const isConfirmed = b.status === 'confirmed' || b.status === 'completed';
                    const pid = b.patient_id || b.booking_code || '—';
                    return `
                    <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td class="py-2.5 px-2.5 text-center font-mono font-black text-indigo-700 dark:text-indigo-300">#${b.queue_order || (idx + 1)}</td>
                        <td class="py-2.5 px-2.5">
                            <span class="px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-mono font-black text-[11px]">${pid}</span>
                            <div class="text-[10px] font-mono text-slate-400 mt-0.5">${b.booking_code || ''}</div>
                        </td>
                        <td class="py-2.5 px-2.5">
                            <div class="font-black text-slate-900 dark:text-white">${b.patient_name}</div>
                            <div class="text-[10px] font-mono text-slate-500">📞 ${b.patient_phone || '—'} • 📅 ${b.date || 'مفتوح'} • 🕒 ${Utils.formatTime(b.time_slot)}</div>
                        </td>
                        <td class="py-2.5 px-2.5">
                            <div class="font-bold text-slate-800 dark:text-slate-200">${b.procedure_name || 'كشف'}</div>
                            <div class="text-[10px] font-mono font-black text-emerald-700 dark:text-emerald-400">${Number(b.amount || 0).toLocaleString()} ج.م (${b.payment_method_label || 'كاش'})</div>
                        </td>
                        <td class="py-2.5 px-2.5">
                            ${Utils.renderStatusBadge(b.status)}
                            ${b.transferred_to_sessions ? `<div class="text-[9px] mt-0.5 text-teal-600 font-black">🔄 محوّل للجلسات</div>` : `<div class="text-[9px] mt-0.5 text-emerald-600 font-bold">✓ مسجّل بالنظام</div>`}
                        </td>
                        <td class="py-2.5 px-2.5 text-center">
                            <div class="flex items-center justify-center gap-1 flex-wrap">
                                ${!isConfirmed ? `
                                    <button type="button" onclick="ReceptionistApp.confirmWeeklyClinicBooking('${b.id}')" title="تأكيد الحجز فقط" class="btn-press px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black shadow-sm">✅ تأكيد الحجز</button>
                                ` : `
                                    <span class="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold border border-emerald-200 dark:border-emerald-800">✅ مؤكد</span>
                                `}
                                <button type="button" onclick="ReceptionistApp.printReceiptOnly('${b.id}')" title="طباعة الإيصال فقط" class="btn-press px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-black shadow-sm">🧾 طباعة الإيصال</button>
                                ${this.wcListType !== 'sessions' ? `
                                    <button type="button" onclick="ReceptionistApp.openTransferToSessionsModal('${b.id}')" title="نقل مريض الكشف لعمل الجلسات" class="btn-press px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black shadow-sm">🔄 تحويل للجلسات</button>
                                ` : ''}
                                <button type="button" onclick="ReceptionistApp.checkoutAndPrintClinicBooking('${b.id}')" title="محاسبة وتعديل السداد/الخصم" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-sm">💰</button>
                                <button type="button" onclick="ReceptionistApp.sendManualWhatsApp('${b.id}')" class="btn-press px-2 py-1 rounded-lg bg-green-100 hover:bg-green-200 text-green-800 text-[10px] font-bold" title="إرسال واتساب يدوي">💬</button>
                                ${Auth.canModifyVisits() ? `<button type="button" onclick="ReceptionistApp.openEditVisitModal('${b.id}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10px] font-black" title="تعديل الإجراء والحساب (حتى بعد إتمام الحساب)">✏️ تعديل</button>` : ''}
                                ${Auth.canDeleteVisits() ? `<button type="button" onclick="ReceptionistApp.deleteWeeklyClinicBooking('${b.id}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold" title="مسح">🗑️</button>` : ''}
                            </div>
                        </td>
                    </tr>`;
                }).join('');
            }
        }
    },

    // =========================================================================
    // تحويل مريض الكشف إلى قائمة عمل الجلسات (Checkup -> Sessions Transfer Modal)
    // =========================================================================
    openTransferToSessionsModal(bookingId) {
        if (typeof ClinicLists === 'undefined') return;
        const apt = (this.appointments || []).find(a => String(a.id) === String(bookingId) || String(a.booking_code) === String(bookingId));
        if (!apt) return;

        const sessionsClinics = ClinicLists.getClinics().filter(c => c.listType === 'sessions');
        const procs = (typeof CatalogManager !== 'undefined' ? CatalogManager.getSheetProcedures() : [])
            .filter(p => p.label.includes('جلس') || p.label.includes('ليزر') || p.label.includes('موجات') || p.label.includes('تأهيل'));
        const procOpts = (procs.length ? procs : [{ label: 'جلسة' }, { label: 'جلسة ليزر بارد' }, { label: 'جلسة موجات تصادمية' }, { label: 'جلسة تأهيل رياضي' }])
            .map(p => `<option value="${p.label}">${p.label}</option>`).join('');

        const pName = apt.patient ? apt.patient.full_name : (apt.patient_name || '');
        const pPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '');

        document.getElementById('rec-transfer-sessions-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'rec-transfer-sessions-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-6 border border-teal-300 dark:border-teal-800 shadow-2xl space-y-4 text-xs my-auto text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-sm sm:text-base font-black text-teal-700 dark:text-teal-300">🔄 تحويل مريض الكشف إلى عمل الجلسات</h3>
                        <p class="text-[11px] text-slate-500 mt-0.5">نقل بيانات المريض مباشرة إلى قائمة الجلسات مع تحديد السعر يدوياً والتاريخ اختيارياً</p>
                    </div>
                    <button type="button" onclick="document.getElementById('rec-transfer-sessions-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <div class="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div class="font-black text-slate-900 dark:text-white text-sm">${pName}</div>
                        <div class="text-[11px] text-slate-600 dark:text-slate-300 font-mono">📞 ${pPhone} • 🩺 طبيب الكشف: ${apt.exam_doctor || apt.doctor_name || '—'}</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-mono font-black">${apt.patient_id || apt.booking_code || ''}</span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="sm:col-span-2">
                        <label class="block font-bold mb-1">قائمة / عيادة الجلسات المستهدفة *</label>
                        <select id="tr-ses-clinic" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            ${sessionsClinics.map(c => `<option value="${c.id}">${ClinicLists.getDayInfo(c.dayKey).label} — ${c.clinicTitle} (${c.timeRange})</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">نوع الجلسة *</label>
                        <select id="tr-ses-proc" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">${procOpts}</select>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">عدد الجلسات المطلوبة</label>
                        <input type="number" id="tr-ses-count" min="1" max="100" value="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-black">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">السعر اليدوي للجلسة / الباقة (ج.م)</label>
                        <input type="number" id="tr-ses-amount" min="0" value="" placeholder="أدخل السعر يدوياً..." class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 dark:text-emerald-300">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">طريقة الدفع</label>
                        <select id="tr-ses-pay" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="كاش" ${(apt.payment_method_label || '').includes('كاش') ? 'selected' : ''}>💵 كاش</option>
                            <option value="فيزا" ${(apt.payment_method_label || '').includes('فيزا') ? 'selected' : ''}>💳 فيزا</option>
                            <option value="فودافون كاش / إنستاباي">📱 فودافون كاش / إنستاباي</option>
                            <option value="تعاقد" ${apt.payment_type === 'corporate' ? 'selected' : ''}>🏢 تعاقد شركة / تأمين</option>
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block font-bold mb-1">تاريخ الجلسة <span class="text-teal-600">(اختياري — يوم / شهر / سنة)</span></label>
                        <div class="grid grid-cols-12 gap-1.5">
                            <select id="tr-ses-date-day" onchange="ReceptionistApp._syncHiddenDate('tr-ses','tr-ses-date')" class="col-span-3 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></select>
                            <select id="tr-ses-date-month" onchange="ReceptionistApp._populateCalendarSelects('tr-ses',true); ReceptionistApp._syncHiddenDate('tr-ses','tr-ses-date')" class="col-span-4 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></select>
                            <select id="tr-ses-date-year" onchange="ReceptionistApp._populateCalendarSelects('tr-ses',true); ReceptionistApp._syncHiddenDate('tr-ses','tr-ses-date')" class="col-span-3 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"></select>
                            <button type="button" onclick="ReceptionistApp.openAddYearModal('tr-ses')" class="col-span-2 px-1.5 py-2 rounded-xl bg-indigo-100 text-indigo-800 font-black text-[11px]">+سنة</button>
                        </div>
                        <input type="hidden" id="tr-ses-date" value="">
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block font-bold mb-1">ملاحظات التحويل / التشخيص</label>
                        <input type="text" id="tr-ses-notes" value="${(apt.diagnosis || '').replace(/"/g, '&quot;')}" placeholder="ملاحظات للطبيب المشرف على الجلسات..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                </div>

                <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onclick="ReceptionistApp.submitTransferToSessions('${apt.id}')" class="btn-press px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow-md">🔄 تأكيد النقل لقائمة الجلسات</button>
                    <button type="button" onclick="document.getElementById('rec-transfer-sessions-modal')?.remove()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        this._populateCalendarSelects('tr-ses', false);
    },

    async submitTransferToSessions(sourceBookingId) {
        if (typeof ClinicLists === 'undefined') return;
        const clinicId = document.getElementById('tr-ses-clinic')?.value || '';
        const procName = document.getElementById('tr-ses-proc')?.value || 'جلسة';
        const sessionsCount = Number(document.getElementById('tr-ses-count')?.value || 1);
        const amount = Number(document.getElementById('tr-ses-amount')?.value || 0);
        const payLabel = document.getElementById('tr-ses-pay')?.value || 'كاش';
        const dateVal = document.getElementById('tr-ses-date')?.value || '';
        const notes = document.getElementById('tr-ses-notes')?.value?.trim() || '';

        const res = await ClinicLists.transferExamToSessions(sourceBookingId, clinicId, {
            procedure_name: procName,
            sessions_count: sessionsCount,
            amount,
            paid: amount,
            payment_method_label: payLabel,
            date: dateVal,
            notes,
            status: 'pending'
        });

        document.getElementById('rec-transfer-sessions-modal')?.remove();
        if (res && res.booking) {
            this.appointments = this.applyVisitOverridesAndDeletions(ClinicLists.getAllAppointments());
            this.saveStoredAppointments();
            this.wcListType = 'sessions';
            this.wcDayKey = res.booking.clinic_day_key || this.wcDayKey;
            this.wcSelectedClinicId = res.booking.clinic_id;
            this.switchWeeklyListType('sessions');
            this.wcDayKey = res.booking.clinic_day_key || this.wcDayKey;
            this.wcSelectedClinicId = res.booking.clinic_id;
            this.wcRosterTab = 'pending';
            if (dateVal) this.setCalendarValue('wc', 'wc-target-date', dateVal);
            else this.setCalendarValue('wc', 'wc-target-date', '');
            this.renderBookingPipeline();
            this.renderWeeklyClinicsWorkspace();
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.populateQuickReceiptSelect(res.booking.id);
            Utils.showToast(`✅ تم نقل المريض (${res.booking.patient_name}) بنجاح إلى قائمة الجلسات (${res.booking.clinic_title})!`, 'success');
        }
    },

    openCreateClinicModal(editClinicId = '') {
        const modal = document.getElementById('rec-create-clinic-modal');
        if (!modal || typeof ClinicLists === 'undefined') return;
        const editIdEl = document.getElementById('cc-edit-clinic-id');
        const titleHdr = document.getElementById('cc-modal-title');
        const submitBtn = document.getElementById('cc-submit-btn');
        const typeSel = document.getElementById('cc-list-type');
        const daySel = document.getElementById('cc-day-key');
        const docIn = document.getElementById('cc-doctor-name');
        const titleIn = document.getElementById('cc-clinic-title');
        const timeIn = document.getElementById('cc-time-range');
        const roomIn = document.getElementById('cc-room');
        const capIn = document.getElementById('cc-capacity');
        const dl = document.getElementById('cc-doctors-datalist');

        if (dl) {
            const docs = ClinicLists.getAllDoctors().all;
            dl.innerHTML = docs.map(d => `<option value="${d}"></option>`).join('');
        }

        const existing = editClinicId ? ClinicLists.getClinics().find(c => c.id === editClinicId) : null;
        if (existing) {
            if (editIdEl) editIdEl.value = existing.id;
            if (titleHdr) titleHdr.textContent = '✏️ تعديل بيانات العيادة والطبيب';
            if (submitBtn) submitBtn.textContent = '💾 حفظ تعديلات العيادة';
            if (typeSel) typeSel.value = existing.listType;
            if (daySel) daySel.value = existing.dayKey;
            if (docIn) docIn.value = existing.doctorName || '';
            if (titleIn) titleIn.value = existing.clinicTitle || '';
            if (timeIn) timeIn.value = existing.timeRange || '12:00 م - 09:00 م';
            if (roomIn) roomIn.value = existing.room || 'عيادة 1';
            if (capIn) capIn.value = existing.capacity || 20;
        } else {
            document.getElementById('rec-create-clinic-form')?.reset();
            if (editIdEl) editIdEl.value = '';
            if (titleHdr) titleHdr.textContent = '➕ إنشاء عيادة جديدة لطبيب في يوم محدد';
            if (submitBtn) submitBtn.textContent = '💾 حفظ وإنشاء العيادة';
            if (typeSel) typeSel.value = this.wcListType;
            if (daySel) daySel.value = 'all';
        }
        modal.classList.remove('hidden');
    },

    submitCreateClinic(e) {
        if (e) e.preventDefault();
        if (typeof ClinicLists === 'undefined') return;
        const editId = document.getElementById('cc-edit-clinic-id')?.value?.trim() || '';
        const listType = document.getElementById('cc-list-type')?.value || 'exam_followup';
        const dayKey = document.getElementById('cc-day-key')?.value || 'sat';
        const doctorName = document.getElementById('cc-doctor-name')?.value?.trim() || '';
        if (!doctorName) return;

        const payload = {
            listType,
            dayKey,
            doctorName,
            clinicTitle: document.getElementById('cc-clinic-title')?.value?.trim() || '',
            timeRange: document.getElementById('cc-time-range')?.value?.trim() || '12:00 م - 09:00 م',
            room: document.getElementById('cc-room')?.value?.trim() || 'عيادة 1',
            capacity: Number(document.getElementById('cc-capacity')?.value || 20)
        };

        const saved = editId ? ClinicLists.updateClinic(editId, payload) : ClinicLists.createClinic(payload);
        if (!saved) return;

        document.getElementById('rec-create-clinic-form')?.reset();
        if (document.getElementById('cc-edit-clinic-id')) document.getElementById('cc-edit-clinic-id').value = '';
        document.getElementById('rec-create-clinic-modal')?.classList.add('hidden');
        this.loadDoctorsList();
        this.wcListType = saved.listType;
        if (saved.dayKey && saved.dayKey !== 'all') this.wcDayKey = saved.dayKey;
        this.wcSelectedClinicId = saved.id;
        this._syncWeeklyTypeButtons();
        this._populateQuickClinicProcedures();
        this.renderWeeklyClinicsWorkspace();
        Utils.showToast(editId ? `✅ تم تعديل العيادة: ${saved.clinicTitle} بنجاح!` : `✅ تم إنشاء العيادة: ${saved.clinicTitle} بنجاح!`, 'success');
    },

    deleteWeeklyClinic(clinicId) {
        if (!Auth.canModifyVisits()) {
            Utils.showToast('⛔ صلاحية إدارة العيادات غير متاحة لهذا الحساب', 'error');
            return;
        }
        if (typeof ClinicLists === 'undefined') return;
        if (typeof confirm === 'function' && !confirm('هل تريد حذف هذه العيادة من جدول اليوم؟')) return;
        ClinicLists.deleteClinic(clinicId);
        if (this.wcSelectedClinicId === clinicId) this.wcSelectedClinicId = null;
        this.renderWeeklyClinicsWorkspace();
        Utils.showToast('🗑️ تم حذف العيادة من القائمة', 'info');
    },

    // =========================================================================
    // إدارة وإضافة وتعديل الأطباء مباشرة من الريسبشن
    // =========================================================================
    openDoctorsManagerModal() {
        if (typeof ClinicLists === 'undefined') return;
        document.getElementById('rec-doctors-mgr-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'rec-doctors-mgr-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 text-xs my-auto text-slate-800 dark:text-slate-100 max-h-[90vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div>
                        <h3 class="text-sm sm:text-base font-black text-teal-700 dark:text-teal-300">👨‍⚕️ إدارة الأطباء (إضافة / تعديل / حذف) — صلاحية الاستقبال</h3>
                        <p class="text-[11px] text-slate-500 mt-0.5">أي طبيب تضيفه أو تعدّله هنا يظهر فوراً في قوائم العيادات وحجز الكشف والجلسات</p>
                    </div>
                    <button type="button" onclick="document.getElementById('rec-doctors-mgr-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <form id="rec-doc-mgr-form" onsubmit="ReceptionistApp._saveDoctorFromModal(event)" class="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end shrink-0">
                    <input type="hidden" id="rdm-id" value="">
                    <div class="sm:col-span-4">
                        <label class="block font-bold mb-1">اسم الطبيب *</label>
                        <input type="text" id="rdm-name" required placeholder="مثال: د. كريم محمود" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">التخصص</label>
                        <input type="text" id="rdm-spec" placeholder="عظام / باطنة / علاج طبيعي" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">نوع العمل</label>
                        <select id="rdm-type" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="both">🩺⚡ كشف وجلسات معاً</option>
                            <option value="exam">🩺 كشف ومتابعة فقط</option>
                            <option value="sessions">⚡ جلسات وإشراف فقط</option>
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <button type="submit" id="rdm-submit-btn" class="btn-press w-full py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">➕ حفظ</button>
                    </div>
                </form>

                <div class="overflow-y-auto flex-1 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0">
                            <tr>
                                <th class="py-2.5 px-3">اسم الطبيب</th>
                                <th class="py-2.5 px-3">التخصص</th>
                                <th class="py-2.5 px-3">نوع العمل</th>
                                <th class="py-2.5 px-3 text-center">تعديل / حذف</th>
                            </tr>
                        </thead>
                        <tbody id="rec-doc-mgr-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderDoctorsManagerRows();
    },

    _renderDoctorsManagerRows() {
        const tbody = document.getElementById('rec-doc-mgr-tbody');
        if (!tbody || typeof ClinicLists === 'undefined') return;
        const docs = ClinicLists.getDoctorsRegistry();
        const typeLbl = { both: '🩺⚡ كشف وجلسات', exam: '🩺 كشف ومتابعة', sessions: '⚡ جلسات وإشراف' };
        tbody.innerHTML = docs.map(d => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3 font-black text-slate-900 dark:text-white">${d.name}</td>
                <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">${d.specialty || '—'}</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">${typeLbl[d.type] || typeLbl.both}</span></td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1.5">
                        <button type="button" onclick="ReceptionistApp._editDoctorInModal('${d.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold text-[10px]">✏️ تعديل</button>
                        <button type="button" onclick="ReceptionistApp._deleteDoctorInModal('${d.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-[10px]">🗑️ حذف</button>
                    </div>
                </td>
            </tr>
        `).join('') || `<tr><td colspan="4" class="py-6 text-center text-slate-400">لا يوجد أطباء مسجلون بعد</td></tr>`;
    },

    _editDoctorInModal(docId) {
        if (typeof ClinicLists === 'undefined') return;
        const doc = ClinicLists.getDoctorsRegistry().find(d => d.id === docId);
        if (!doc) return;
        document.getElementById('rdm-id').value = doc.id;
        document.getElementById('rdm-name').value = doc.name;
        document.getElementById('rdm-spec').value = doc.specialty || '';
        document.getElementById('rdm-type').value = doc.type || 'both';
        const btn = document.getElementById('rdm-submit-btn');
        if (btn) btn.textContent = '💾 تحديث';
    },

    _saveDoctorFromModal(e) {
        if (e) e.preventDefault();
        if (typeof ClinicLists === 'undefined') return;
        const id = document.getElementById('rdm-id')?.value?.trim() || '';
        const name = document.getElementById('rdm-name')?.value?.trim() || '';
        const specialty = document.getElementById('rdm-spec')?.value?.trim() || 'عيادة تخصصية';
        const type = document.getElementById('rdm-type')?.value || 'both';
        if (!name) return;

        ClinicLists.upsertDoctor({ id: id || undefined, name, specialty, type });
        document.getElementById('rec-doc-mgr-form')?.reset();
        if (document.getElementById('rdm-id')) document.getElementById('rdm-id').value = '';
        const btn = document.getElementById('rdm-submit-btn');
        if (btn) btn.textContent = '➕ حفظ';
        this.loadDoctorsList();
        this.renderWeeklyClinicsWorkspace();
        this._renderDoctorsManagerRows();
        Utils.showToast(id ? `✅ تم تحديث بيانات الطبيب (${name}) في كل القوائم!` : `✅ تمت إضافة الطبيب (${name}) بنجاح!`, 'success');
    },

    _deleteDoctorInModal(docId) {
        if (typeof ClinicLists === 'undefined') return;
        if (typeof confirm === 'function' && !confirm('هل تريد حذف هذا الطبيب من دليل الأطباء؟')) return;
        ClinicLists.deleteDoctor(docId);
        this.loadDoctorsList();
        this._renderDoctorsManagerRows();
        Utils.showToast('🗑️ تم حذف الطبيب من الدليل', 'info');
    },

    onQuickPatientLookup(query, showOnFocus = false) {
        const box = document.getElementById('wc-patient-suggestions');
        const pidInput = document.getElementById('wc-qb-patient-id');
        const pidBadge = document.getElementById('wc-selected-pid-badge');
        if (!showOnFocus) {
            if (pidInput) pidInput.value = '';
            if (pidBadge) pidBadge.classList.add('hidden');
        }

        if (!box || typeof ClinicLists === 'undefined') return;
        const q = String(query || '').trim();
        if (!showOnFocus && q.length < 1) {
            box.classList.add('hidden');
            return;
        }
        const matches = ClinicLists.searchPatients(q);
        if (!matches.length) {
            box.classList.add('hidden');
            return;
        }
        this._wcPatientLookupCache = matches;
        box.innerHTML = matches.map((m, idx) => {
            const cBadge = m.contract_type === 'company'
                ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[9px] font-black">🏢 ${m.company_name || 'شركة'}</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">💵 كاش</span>`;
            return `
            <button type="button" onclick="ReceptionistApp.pickQuickPatientSuggestion(${idx})" class="w-full text-start px-3 py-2 hover:bg-teal-50 dark:hover:bg-teal-950/60 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                    <div class="font-black text-slate-900 dark:text-white truncate">${m.name} ${m.age ? `<span class="text-[10px] text-slate-400 font-normal">(${m.age} سنة)</span>` : ''}</div>
                    <div class="text-[10px] text-slate-500 font-mono">${m.phone || '—'} ${m.address ? '• ' + m.address : ''}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    ${cBadge}
                    <span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-mono text-[10px] font-bold">${m.patient_id || ''}</span>
                </div>
            </button>`;
        }).join('');
        box.classList.remove('hidden');
    },

    pickQuickPatientSuggestion(idxOrPid, fallbackName, fallbackPhone) {
        let p = null;
        if (typeof idxOrPid === 'number' && Array.isArray(this._wcPatientLookupCache)) {
            p = this._wcPatientLookupCache[idxOrPid];
        } else {
            p = { patient_id: idxOrPid, name: fallbackName, phone: fallbackPhone };
        }
        const box = document.getElementById('wc-patient-suggestions');
        if (box) box.classList.add('hidden');
        if (!p) return;
        this.applyRegistryPatientToWeeklyClinic(p, false);
    },

    applyRegistryPatientToWeeklyClinic(p, scrollAndToast = true) {
        if (!p) return;
        const pid = p.patient_id || p.id || '';
        const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
        set('wc-qb-name', p.name || '');
        set('wc-qb-phone', (p.phone && p.phone !== '—') ? p.phone : '');
        set('wc-qb-patient-id', pid);
        set('wc-qb-age', p.age || '');
        set('wc-qb-address', p.address || '');
        set('wc-qb-company', p.company_name || '');
        const paySel = document.getElementById('wc-qb-pay');
        if (paySel && p.contract_type) {
            paySel.value = p.contract_type === 'company' ? 'تعاقد' : 'كاش';
        }
        const pidBadge = document.getElementById('wc-selected-pid-badge');
        if (pidBadge && pid) {
            pidBadge.textContent = `ID: ${pid}${p.contract_type === 'company' ? ' • 🏢 ' + (p.company_name || 'تعاقد') : ''}`;
            pidBadge.classList.remove('hidden');
        }
        document.getElementById('wc-patient-suggestions')?.classList.add('hidden');
        if (scrollAndToast) {
            document.getElementById('wc-quick-book-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('wc-qb-amount')?.focus();
            Utils.showToast(`✅ تم سحب بيانات المريض (${p.name}) من سجل المرضى إلى العيادة المفتوحة — اختر الإجراء واضغط حجز!`, 'success');
        }
    },

    async submitQuickClinicBooking(e) {
        if (e) e.preventDefault();
        if (typeof ClinicLists === 'undefined' || !this.wcSelectedClinicId) {
            Utils.showToast('يرجى اختيار عيادة أولاً من قائمة اليوم', 'warning');
            return;
        }

        const name = document.getElementById('wc-qb-name')?.value?.trim() || '';
        const phone = document.getElementById('wc-qb-phone')?.value?.trim() || '';
        if (!name) return;

        const targetDate = this.wcSelectedDate || document.getElementById('wc-target-date')?.value?.trim() || new Date().toISOString().split('T')[0];
        const procName = document.getElementById('wc-qb-proc')?.value || (this.wcListType === 'sessions' ? 'جلسة' : 'كشف');
        const amount = Number(document.getElementById('wc-qb-amount')?.value || 0);
        const timeSlot = document.getElementById('wc-qb-time')?.value || '14:00';
        const payLabel = document.getElementById('wc-qb-pay')?.value || 'كاش';
        const notes = document.getElementById('wc-qb-notes')?.value?.trim() || '';
        const existingPid = document.getElementById('wc-qb-patient-id')?.value?.trim() || '';
        const ageVal = document.getElementById('wc-qb-age')?.value?.trim() || '';
        const addrVal = document.getElementById('wc-qb-address')?.value?.trim() || '';
        const compVal = document.getElementById('wc-qb-company')?.value?.trim() || '';

        const res = await ClinicLists.bookPatientIntoClinic(this.wcSelectedClinicId, {
            date: targetDate,
            patient_name: name,
            patient_phone: phone,
            patient_id: existingPid,
            patient_age: ageVal,
            patient_address: addrVal,
            contract_name: compVal,
            procedure_name: procName,
            amount,
            patient_paid_amount: amount,
            time_slot: timeSlot,
            payment_method_label: payLabel,
            notes,
            status: 'pending'
        });

        if (res && res.booking) {
            this.appointments = ClinicLists.getAllAppointments();
            this.saveVisitOverride(res.booking);
            this.saveStoredAppointments();
            this.wcSelectedDate = res.booking.date || targetDate;
            this.setCalendarValue('wc', 'wc-target-date', this.wcSelectedDate);
            document.getElementById('wc-qb-name').value = '';
            document.getElementById('wc-qb-phone').value = '';
            document.getElementById('wc-qb-notes').value = '';
            document.getElementById('wc-qb-patient-id').value = '';
            const clr = (id) => { const el = document.getElementById(id); if (el) el.value = ''; };
            clr('wc-qb-age'); clr('wc-qb-address'); clr('wc-qb-company');
            document.getElementById('wc-selected-pid-badge')?.classList.add('hidden');
            document.getElementById('wc-patient-suggestions')?.classList.add('hidden');

            // إظهار تبويب «حالات الحجز بالعيادة» + ضمان ظهور الحالة فوراً في الجدول السفلي
            this.wcRosterTab = 'pending';
            if (this.statusFilter === 'confirmed_all' || this.statusFilter === 'confirmed') {
                this.statusFilter = 'all';
                const fSel = document.getElementById('rec-filter-select');
                if (fSel) fSel.value = 'all';
                this._syncTableQuickTabStyles();
            }
            this.renderBookingPipeline();
            this.renderWeeklyClinicsWorkspace();
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
            this.populateQuickReceiptSelect(res.booking.id);

            Utils.showToast(`📅 تم حجز ${res.booking.patient_name} (ID: ${res.booking.patient_id}) داخل «${res.booking.clinic_title}» وتسميعه بسجل المرضى!`, 'success');
        }
    },

    async confirmWeeklyClinicBooking(bookingId) {
        if (typeof ClinicLists === 'undefined') return;
        const res = await ClinicLists.confirmBooking(bookingId);
        if (res && res.booking) {
            this.appointments = this.applyVisitOverridesAndDeletions(ClinicLists.getAllAppointments());
            this.saveVisitOverride(res.booking);
            this.saveStoredAppointments();
            this.renderBookingPipeline();
            this.renderWeeklyClinicsWorkspace();
            this.renderAppointmentsTable();
            this.updateShiftSummaryKPIs();
            this.updateSheetStatusBadge();
            this.populateQuickReceiptSelect(res.booking.id);
            Utils.showToast(`✅ تم تأكيد حجز ${res.booking.patient_name} ونقله إلى تبويب «حالات التأكيد بالعيادة» ولوحة الطبيب وشاشة TV!`, 'success');
        }
    },

    checkoutAndPrintClinicBooking(bookingId) {
        this.appointments = typeof ClinicLists !== 'undefined' ? ClinicLists.getAllAppointments() : this.appointments;
        if (typeof this.openCheckoutModal === 'function') {
            this.openCheckoutModal(bookingId);
        } else {
            this.printReceipt(bookingId);
        }
    },

    deleteWeeklyClinicBooking(bookingId) {
        if (!Auth.canDeleteVisits()) {
            Utils.showToast('⛔ صلاحية المسح متاحة فقط لمدير الريسبشن، المحاسب، أو مدير العيادة', 'error');
            return;
        }
        this.deleteVisitRecord(bookingId);
    },

    reopenVisitForEdit(apptId) {
        if (!Auth.canModifyVisits()) {
            Utils.showToast('⛔ صلاحية فتح الزيارات للتعديل مقتصرة على مدير الريسبشن والمحاسب ومدير العيادة', 'error');
            return;
        }
        const apt = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
        if (!apt) return;
        apt.status = 'confirmed';
        apt.reopened_for_edit = true;
        apt.reopened_by = this.currentStaff?.full_name || 'مدير الريسبشن';
        apt.reopened_at = new Date().toLocaleString('ar-EG');
        this.saveVisitOverride(apt);
        this.saveStoredAppointments();
        if (typeof ClinicLists !== 'undefined') ClinicLists.saveAllAppointments(this.appointments);
        Auth.logVisitPrivilegeAction('فتح زيارة مغلقة للتعديل', apt.booking_code || apt.id, `المريض: ${apt.patient_name || apt.patient?.full_name || ''}`);
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        Utils.showToast('🔓 تم إعادة فتح الزيارة للتعديل — يمكنك تعديل البيانات وحفظها الآن', 'info');
        this.openEditVisitModal(apt.id);
    },

    openEditVisitModal(apptId) {
        if (!Auth.canModifyVisits()) {
            Utils.showToast('⛔ صلاحية تعديل البيانات مقتصرة على مدير الريسبشن والمحاسب ومدير العيادة', 'error');
            return;
        }
        const apt = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
        if (!apt) return;

        const pName = apt.patient ? apt.patient.full_name : (apt.patient_name || '');
        const pPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '');
        const exDoc = apt.exam_doctor || apt.doctor_name || 'د. مؤمن البحيري';
        const supDoc = apt.supervising_doctor || exDoc;
        const proc = apt.procedure_name || apt.procedure_notes || 'كشف';
        const amt = Number(apt.amount || 0);
        const paid = Number(apt.patient_paid_amount !== undefined ? apt.patient_paid_amount : amt);

        document.getElementById('rec-priv-edit-visit-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'rec-priv-edit-visit-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">✏️ تعديل بيانات الزيارة والحجز (${apt.booking_code || apt.id})</h3>
                        <p class="text-[11px] text-amber-600 font-bold">صلاحية معتمدة: ${this.currentStaff?.role_label || 'مدير الريسبشن'}</p>
                    </div>
                    <button type="button" onclick="document.getElementById('rec-priv-edit-visit-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                        <label class="block font-bold mb-1">اسم المريض</label>
                        <input type="text" id="pev-name" value="${pName}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">رقم الهاتف</label>
                        <input type="text" id="pev-phone" value="${pPhone}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">طبيب الكشف</label>
                        <input type="text" id="pev-exdoc" value="${exDoc}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">الطبيب المشرف</label>
                        <input type="text" id="pev-supdoc" value="${supDoc}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">الإجراء / الخدمة</label>
                        <input type="text" id="pev-proc" value="${proc}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">تاريخ الزيارة</label>
                        <input type="date" id="pev-date" value="${apt.date || new Date().toISOString().split('T')[0]}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">إجمالي المبلغ (ج.م)</label>
                        <input type="number" id="pev-amt" value="${amt}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">المدفوع من المريض (ج.م)</label>
                        <input type="number" id="pev-paid" value="${paid}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">طريقة الدفع</label>
                        <select id="pev-paymethod" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="كاش" ${(apt.payment_method_label || 'كاش') === 'كاش' ? 'selected' : ''}>💵 كاش</option>
                            <option value="فيزا" ${(apt.payment_method_label || '').includes('فيزا') ? 'selected' : ''}>💳 فيزا</option>
                            <option value="فودافون كاش / إنستاباي" ${(apt.payment_method_label || '').includes('فودافون') || (apt.payment_method_label || '').includes('إنستا') ? 'selected' : ''}>📱 فودافون كاش / إنستاباي</option>
                            <option value="تعاقد" ${apt.payment_type === 'corporate' ? 'selected' : ''}>🏢 تعاقد شركة / تأمين</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">حالة الزيارة بعد التعديل</label>
                        <select id="pev-status" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="pending" ${apt.status === 'pending' ? 'selected' : ''}>قيد الانتظار</option>
                            <option value="confirmed" ${apt.status === 'confirmed' ? 'selected' : ''}>مؤكد (مفتوح)</option>
                            <option value="completed" ${apt.status === 'completed' ? 'selected' : ''}>مكتمل (تم الحساب)</option>
                            <option value="cancelled" ${apt.status === 'cancelled' ? 'selected' : ''}>ملغى</option>
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block font-bold mb-1">سبب / ملاحظة التعديل (يُوثّق في سجل التدقيق)</label>
                        <input type="text" id="pev-edit-reason" placeholder="مثال: تعديل نوع الإجراء أو إضافة جلسة بعد الحساب..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="ReceptionistApp.saveEditedVisit('${apt.id}')" class="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-md">💾 حفظ التعديلات وتسميع الشيت</button>
                    <button type="button" onclick="document.getElementById('rec-priv-edit-visit-modal').remove()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    async saveEditedVisit(apptId) {
        if (!Auth.canModifyVisits()) return;
        const apt = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
        if (!apt) return;

        const pName = document.getElementById('pev-name')?.value.trim() || apt.patient_name;
        const pPhone = document.getElementById('pev-phone')?.value.trim() || '';
        const exDoc = document.getElementById('pev-exdoc')?.value.trim() || apt.exam_doctor;
        const supDoc = document.getElementById('pev-supdoc')?.value.trim() || exDoc;
        const proc = document.getElementById('pev-proc')?.value.trim() || apt.procedure_name;
        const dt = document.getElementById('pev-date')?.value || apt.date;
        const amt = Number(document.getElementById('pev-amt')?.value || 0);
        const paid = Number(document.getElementById('pev-paid')?.value || 0);
        const payMethod = document.getElementById('pev-paymethod')?.value || apt.payment_method_label || 'كاش';
        const st = document.getElementById('pev-status')?.value || apt.status;
        const editReason = document.getElementById('pev-edit-reason')?.value?.trim() || 'تعديل الإجراء/الحساب من الاستقبال';
        const prevProc = apt.procedure_name || '';
        const prevAmt = Number(apt.amount || 0);

        apt.patient_name = pName;
        apt.patient_phone = pPhone;
        if (apt.patient) { apt.patient.full_name = pName; apt.patient.phone = pPhone; }
        apt.exam_doctor = exDoc;
        apt.doctor_name = exDoc;
        apt.supervising_doctor = supDoc;
        apt.procedure_name = proc;
        apt.date = dt;
        apt.amount = amt;
        apt.payment_method_label = payMethod;
        apt.payment_type = payMethod.includes('تعاقد') ? 'corporate' : 'cash';
        apt.patient_paid_amount = paid;
        apt.remaining_balance = apt.payment_type === 'corporate' ? 0 : Math.max(0, amt - paid);
        apt.status = st;

        this.saveVisitOverride(apt);
        this.saveStoredAppointments();
        if (typeof ClinicLists !== 'undefined') ClinicLists.saveAllAppointments(this.appointments);
        Auth.logVisitPrivilegeAction('تعديل إجراء/حساب زيارة', apt.booking_code || apt.id, `المريض: ${pName} • الإجراء: ${prevProc} ← ${proc} • القيمة: ${prevAmt} ← ${amt} ج.م`);
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'visit_post_billing_edit',
                entity: 'appointment',
                entityId: apt.booking_code || apt.id,
                summary: `تعديل إجراء وحساب المريض (${pName}): ${prevProc} (${prevAmt} ج.م) ← ${proc} (${amt} ج.م • مدفوع: ${paid} ج.م • ${payMethod})`,
                reason: editReason
            });
        }

        if (typeof SheetsSync !== 'undefined') {
            await SheetsSync.syncCaseToSheet(apt, 'upsert_booking');
            this.saveStoredAppointments();
        }

        document.getElementById('rec-priv-edit-visit-modal')?.remove();
        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        this.updateShiftSummaryKPIs();
        Utils.showToast(`✅ تم حفظ تعديلات الزيارة (${apt.booking_code || apt.id}) بنجاح!`, 'success');
    },

    deleteVisitRecord(apptId) {
        if (!Auth.canDeleteVisits()) {
            Utils.showToast('⛔ صلاحية مسح البيانات مقتصرة على مدير الريسبشن والمحاسب ومدير العيادة فقط', 'error');
            return;
        }
        const apt = this.appointments.find(a => String(a.id) === String(apptId) || String(a.booking_code) === String(apptId));
        if (!apt) return;
        const pName = apt.patient ? apt.patient.full_name : (apt.patient_name || '');
        if (typeof confirm === 'function' && !confirm(`تأكيد مسح وحذف زيارة المريض (${pName}) نهائياً؟`)) return;

        this.markVisitDeleted(apt);
        this.appointments = this.appointments.filter(a => String(a.id) !== String(apt.id));
        this.saveStoredAppointments();
        if (typeof ClinicLists !== 'undefined') ClinicLists.saveAllAppointments(this.appointments);
        Auth.logVisitPrivilegeAction('مسح وحذف زيارة', apt.booking_code || apt.id, `تم حذف زيارة المريض: ${pName}`);

        this.renderBookingPipeline();
        this.renderAppointmentsTable();
        this.renderWeeklyClinicsWorkspace();
        this.updateShiftSummaryKPIs();
        Utils.showToast(`🗑️ تم مسح سجل الزيارة (${pName}) نهائياً وتوثيق العملية`, 'info');
    },

    async syncActiveClinicToSheet() {
        if (typeof ClinicLists === 'undefined' || !this.wcSelectedClinicId) return;
        const sheetsOn = typeof SheetsSync !== 'undefined' && typeof SheetsSync.isIntegrationEnabled === 'function' && SheetsSync.isIntegrationEnabled();
        if (!sheetsOn) {
            this.appointments = this.applyVisitOverridesAndDeletions(ClinicLists.getAllAppointments());
            this.renderBookingPipeline();
            this.renderWeeklyClinicsWorkspace();
            this.renderAppointmentsTable();
            Utils.showToast('✅ تم تحديث قائمة العيادة بنجاح!', 'success');
            return;
        }
        if (typeof SheetsSync !== 'undefined' && !SheetsSync.isWriteEndpointConfigured()) {
            Utils.showToast('⚠️ لتفعيل المزامنة مع Google Sheets، أكمل رابط Web App من نافذة التكامل', 'warning');
            SheetsSync.openSyncModal();
            return;
        }
        const targetDate = document.getElementById('wc-target-date')?.value || '';
        const res = await ClinicLists.syncClinicRosterToSheet(this.wcSelectedClinicId, targetDate);
        this.appointments = ClinicLists.getAllAppointments();
        this.renderWeeklyClinicsWorkspace();
        this.updateSheetStatusBadge();
        Utils.showToast(`📊 تمت مزامنة ${res.synced} من ${res.count} حالة مع Google Sheets!`, 'success');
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
