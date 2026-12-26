/**
 * سجل المرضى الموحد ومحرك استيراد شيتات إكسل (PatientRegistry & Universal Excel Importer v1.0)
 * متاح في كل شاشات وبوابات السيستم من الشريط العلوي:
 * - نقل وإدارة بيانات المرضى: الاسم، السن، الهاتف، الرقم القومي، العنوان، نوع التعاقد (كاش / شركة) + اسم الشركة، الحساسيات والأمراض المزمنة
 * - استيراد مباشر من شيت إكسل (.xlsx / .xls / .csv) مع معاينة فورية ومنع التكرار + تحميل قالب إكسل جاهز
 * - يدعم أيضاً استيراد الموظفين (HR) وأصناف المخازن (Warehouse) وأصناف وموردين المشتريات (Purchasing) من شيت إكسل!
 */
const PatientRegistry = {
    STORAGE_KEY: 'alwagih_unified_patients_registry_v1',
    _search: '',
    _filterContract: 'all',
    _editingId: null,
    _visibleLimit: 80,
    _pendingImportRows: [],
    _pendingImportTarget: 'patients',
    _appointmentsMergedBranch: null,

    DEFAULT_PATIENTS: [
        { id: 'PID-1001', name: 'أحمد محمد عبد الله', age: 38, phone: '01011223344', national_id: '28805120200112', address: 'الإسكندرية، سموحة', contract_type: 'cash', company_name: '', allergies: '', chronic_diseases: 'ضغط مرتفع', created_at: '2026-01-10' },
        { id: 'PID-1002', name: 'سارة محمود حسن', age: 29, phone: '01122334455', national_id: '29703150200451', address: 'الإسكندرية، لوران', contract_type: 'company', company_name: 'شركة مصر للتأمين', allergies: 'حساسية بنسلين', chronic_diseases: '', created_at: '2026-01-12' },
        { id: 'PID-1003', name: 'خالد إبراهيم السيد', age: 52, phone: '01233445566', national_id: '27408200200918', address: 'الإسكندرية، سيدي جابر', contract_type: 'company', company_name: 'نقابة المهندسين', allergies: '', chronic_diseases: 'سكر نوع 2', created_at: '2026-01-15' },
        { id: 'PID-1004', name: 'منى طارق فؤاد', age: 34, phone: '01544556677', national_id: '29211040200334', address: 'الإسكندرية، جليم', contract_type: 'cash', company_name: '', allergies: '', chronic_diseases: '', created_at: '2026-01-18' }
    ],

    _k(baseKey = this.STORAGE_KEY) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    getPatients() {
        let list = [];
        try {
            const raw = localStorage.getItem(this._k());
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) list = parsed;
            }
        } catch (e) {}

        // بداية نظيفة تماماً بدون أي مرضى تجريبيين (0 مريض حتى يضيف المستخدم بياناته)

        // دمج تلقائي (مرة واحدة لكل جلسة/فرع لتفادي أي بطء) لأي مرضى مسجلين من الحجوزات
        const activeKey = this._k();
        if (this._appointmentsMergedBranch !== activeKey) {
            this._appointmentsMergedBranch = activeKey;
            try {
                const appts = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]') || [];
                if (appts.length > 0) {
                    const idSet = new Set(list.map(x => x.id));
                    const phoneSet = new Set(list.map(x => String(x.phone || '').replace(/[^\d]/g, '')).filter(p => p.length >= 7));
                    let changed = false;
                    for (let i = 0; i < appts.length; i++) {
                        const a = appts[i];
                        const pName = (a.patient_name || a.patient?.full_name || '').trim();
                        const pPhone = String(a.patient_phone || a.patient?.phone || '').trim();
                        if (!pName) continue;
                        const cleanP = pPhone.replace(/[^\d]/g, '');
                        if ((a.patient_id && idSet.has(a.patient_id)) || (cleanP.length >= 7 && phoneSet.has(cleanP))) continue;
                        const pid = a.patient_id || ('PID-' + String(1100 + list.length));
                        list.push({
                            id: pid,
                            name: pName,
                            age: a.patient_age || '',
                            phone: pPhone,
                            national_id: a.national_id || '',
                            address: a.patient_address || '',
                            contract_type: a.payment_type === 'corporate' ? 'company' : 'cash',
                            company_name: a.contract_name || '',
                            allergies: a.allergies || '',
                            chronic_diseases: a.chronic_diseases || '',
                            created_at: a.date || new Date().toISOString().slice(0, 10)
                        });
                        idSet.add(pid);
                        if (cleanP.length >= 7) phoneSet.add(cleanP);
                        changed = true;
                    }
                    if (changed) this.savePatients(list);
                }
            } catch (e) {}
        }

        return list;
    },

    savePatients(list) {
        try {
            localStorage.setItem(this._k(), JSON.stringify(list));
            return { ok: true, count: list.length };
        } catch (e) {
            console.error('PatientRegistry savePatients quota/storage error:', e);
            // إذا امتلأت مساحة localStorage نحاول حفظ نسخة مضغوطة بدون حقول فارغة
            try {
                const compact = list.map(p => {
                    const c = { id: p.id, name: p.name, contract_type: p.contract_type || 'cash' };
                    if (p.age) c.age = p.age;
                    if (p.phone) c.phone = p.phone;
                    if (p.national_id) c.national_id = p.national_id;
                    if (p.address) c.address = p.address;
                    if (p.company_name) c.company_name = p.company_name;
                    if (p.allergies) c.allergies = p.allergies;
                    if (p.chronic_diseases) c.chronic_diseases = p.chronic_diseases;
                    return c;
                });
                localStorage.setItem(this._k(), JSON.stringify(compact));
                return { ok: true, count: compact.length, compacted: true };
            } catch (e2) {
                return { ok: false, error: e2.message || 'امتلاء مساحة التخزين المحلية بالمتصفح (QuotaExceeded)' };
            }
        }
    },

    /**
     * حفظ واستيراد دفعة كبيرة من المرضى في عملية واحدة سريعة O(N) بدون تعليق المتصفح
     */
    bulkUpsertPatients(records) {
        const list = this.getPatients();
        const nidMap = new Map();
        const phoneMap = new Map();
        const nameMap = new Map();

        list.forEach((p, idx) => {
            const nid = String(p.national_id || '').replace(/[^\d]/g, '');
            const ph = String(p.phone || '').replace(/[^\d]/g, '');
            if (nid.length >= 6) nidMap.set(nid, idx);
            if (ph.length >= 7) phoneMap.set(ph, idx);
            if (p.name) nameMap.set(this._normAr(p.name), idx);
        });

        let added = 0;
        let updated = 0;
        const baseSeq = Date.now();
        const today = new Date().toISOString().slice(0, 10);
        const emrBatch = [];

        for (let i = 0; i < records.length; i++) {
            const r = records[i];
            const cleanName = String(r.name || '').trim();
            if (!cleanName) continue;
            const cleanPhone = String(r.phone || '').replace(/[^\d]/g, '');
            const cleanNid = String(r.national_id || '').replace(/[^\d]/g, '');
            const normName = this._normAr(cleanName);

            let idx = -1;
            if (cleanNid.length >= 6 && nidMap.has(cleanNid)) idx = nidMap.get(cleanNid);
            else if (cleanPhone.length >= 7 && phoneMap.has(cleanPhone)) idx = phoneMap.get(cleanPhone);
            else if (!cleanPhone && !cleanNid && nameMap.has(normName)) idx = nameMap.get(normName);

            const isCorp = String(r.contract_type || '').toLowerCase().includes('comp') ||
                String(r.contract_type || '').includes('شرك') ||
                String(r.contract_type || '').includes('تعاقد') ||
                String(r.contract_type || '').includes('تأمين') ||
                Boolean(String(r.company_name || '').trim());

            const rec = {
                id: idx >= 0 ? list[idx].id : ('PID-' + String((baseSeq + i) % 10000000).padStart(7, '0')),
                name: cleanName,
                age: String(r.age || '').trim(),
                phone: String(r.phone || '').trim(),
                national_id: String(r.national_id || '').trim(),
                address: String(r.address || '').trim(),
                contract_type: isCorp ? 'company' : 'cash',
                company_name: isCorp ? String(r.company_name || 'تعاقد شركة').trim() : '',
                allergies: String(r.allergies || '').trim(),
                chronic_diseases: String(r.chronic_diseases || '').trim(),
                created_at: idx >= 0 ? (list[idx].created_at || today) : today
            };

            if (idx >= 0) {
                list[idx] = { ...list[idx], ...rec };
                updated++;
            } else {
                const newIdx = list.length;
                list.push(rec);
                if (cleanNid.length >= 6) nidMap.set(cleanNid, newIdx);
                if (cleanPhone.length >= 7) phoneMap.set(cleanPhone, newIdx);
                nameMap.set(normName, newIdx);
                added++;
            }

            if (rec.allergies || rec.chronic_diseases) {
                emrBatch.push(rec);
            }
        }

        const saveRes = this.savePatients(list);
        if (!saveRes.ok) {
            return { ok: false, added: 0, updated: 0, total: 0, error: saveRes.error };
        }

        // مزامنة دفعة واحدة فقط للحالات التي بها حساسية أو أمراض مزمنة (بدون تعليق)
        if (emrBatch.length > 0 && typeof PatientEMR360 !== 'undefined' && PatientEMR360.saveEmrProfile) {
            emrBatch.slice(0, 200).forEach(rec => {
                try {
                    PatientEMR360.saveEmrProfile(rec.id, {
                        fullName: rec.name, phone: rec.phone, nationalId: rec.national_id,
                        age: rec.age, allergies: rec.allergies, chronicDiseases: rec.chronic_diseases
                    });
                } catch (e) {}
            });
        }

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'patients_excel_import',
                entity: 'patient',
                entityId: 'bulk',
                summary: `استيراد شيت سجل المرضى: إضافة ${added} مريض جديد + تحديث ${updated} مريض (الإجمالي بالسجل: ${list.length})`
            });
        }
        return { ok: true, added, updated, total: added + updated, allCount: list.length };
    },

    upsertPatient({ id = '', name, age = '', phone = '', national_id = '', address = '', contract_type = 'cash', company_name = '', allergies = '', chronic_diseases = '' }) {
        const cleanName = String(name || '').trim();
        if (!cleanName) return null;
        const list = this.getPatients();
        const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
        const cleanNid = String(national_id || '').replace(/[^\d]/g, '');

        let idx = -1;
        if (id) idx = list.findIndex(p => p.id === id);
        if (idx === -1 && cleanNid.length >= 6) idx = list.findIndex(p => String(p.national_id || '').replace(/[^\d]/g, '') === cleanNid);
        if (idx === -1 && cleanPhone.length >= 7) idx = list.findIndex(p => String(p.phone || '').replace(/[^\d]/g, '') === cleanPhone);

        const isCorp = String(contract_type || '').toLowerCase().includes('comp') || String(contract_type || '').includes('شرك') || String(contract_type || '').includes('تعاقد') || String(contract_type || '').includes('تأمين') || Boolean(String(company_name || '').trim());
        const rec = {
            id: (idx >= 0 ? list[idx].id : (id || ('PID-' + String(Date.now()).slice(-6)))),
            name: cleanName,
            age: String(age || '').trim(),
            phone: String(phone || '').trim(),
            national_id: String(national_id || '').trim(),
            address: String(address || '').trim(),
            contract_type: isCorp ? 'company' : 'cash',
            company_name: isCorp ? String(company_name || 'تعاقد شركة').trim() : '',
            allergies: String(allergies || '').trim(),
            chronic_diseases: String(chronic_diseases || '').trim(),
            created_at: (idx >= 0 ? list[idx].created_at : new Date().toISOString().slice(0, 10))
        };

        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        this.savePatients(list);

        // مزامنة فورية مع PatientEMR360 لظهور الحساسية والأمراض المزمنة في شاشة الطبيب
        if (typeof PatientEMR360 !== 'undefined' && PatientEMR360.saveEmrProfile) {
            PatientEMR360.saveEmrProfile(rec.id, {
                fullName: rec.name,
                phone: rec.phone,
                nationalId: rec.national_id,
                age: rec.age,
                allergies: rec.allergies,
                chronicDiseases: rec.chronic_diseases
            });
        }
        return { patient: rec, updated: idx >= 0 };
    },

    deletePatient(id) {
        const list = this.getPatients();
        const target = list.find(p => p.id === id);
        if (!target) return;
        if (typeof confirm === 'function' && !confirm(`تأكيد حذف المريض «${target.name}» من سجل المرضى؟`)) return;
        this.savePatients(list.filter(p => p.id !== id));
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'booking_delete', entity: 'patient', entityId: id, summary: `حذف مريض من سجل المرضى: ${target.name}` });
        }
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم حذف المريض (${target.name}) من سجل المرضى`, 'info');
        this._renderTable();
    },

    _bookingTargetMode: 'auto', // 'auto' | 'weekly_clinic' | 'modal'

    openModalForClinicBooking() {
        this._bookingTargetMode = 'weekly_clinic';
        this.openModal('list');
    },

    transferPatientToBooking(id, targetMode = '') {
        const p = this.getPatients().find(x => x.id === id);
        if (!p) return;
        const mode = targetMode || this._bookingTargetMode || 'auto';
        this._bookingTargetMode = 'auto';

        // 1. إذا كنا في شاشة الاستقبال وطلب المستخدم الحجز داخل العيادة النشطة (أو عبر زر الاختيار داخل العيادة)
        const wcNameEl = document.getElementById('wc-qb-name');
        if (wcNameEl && (mode === 'weekly_clinic' || (mode === 'auto' && typeof ReceptionistApp !== 'undefined' && ReceptionistApp.wcSelectedClinicId))) {
            document.getElementById('alwagih-patient-registry-modal')?.remove();
            if (typeof ReceptionistApp !== 'undefined' && typeof ReceptionistApp.applyRegistryPatientToWeeklyClinic === 'function') {
                ReceptionistApp.applyRegistryPatientToWeeklyClinic(p);
                return;
            }
        }

        // 2. إذا كنا في شاشة الاستقبال نملأ نموذج الحجز الكامل مع ربط العيادة
        const nameEl = document.getElementById('modal-patient-name');
        if (nameEl) {
            document.getElementById('alwagih-patient-registry-modal')?.remove();
            if (typeof ReceptionistApp !== 'undefined' && typeof ReceptionistApp.populateModalClinicSelector === 'function') {
                ReceptionistApp.populateModalClinicSelector();
            }
            document.getElementById('booking-modal')?.classList.remove('hidden');
            nameEl.value = p.name || '';
            const set = (elId, v) => { const el = document.getElementById(elId); if (el && v !== undefined) el.value = v; };
            set('modal-patient-id', p.id || '');
            set('modal-patient-age', p.age || '');
            set('modal-patient-phone', p.phone || '');
            set('modal-patient-national-id', p.national_id || '');
            set('modal-patient-address', p.address || '');
            set('modal-patient-allergies', p.allergies || '');
            set('modal-patient-chronic', p.chronic_diseases || '');
            const paySel = document.getElementById('modal-payment-type');
            if (paySel) {
                paySel.value = p.contract_type === 'company' ? 'corporate' : 'cash';
                paySel.dispatchEvent(new Event('change'));
            }
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم نقل بيانات المريض (${p.name}) مباشرة لشاشة الحجز!`, 'success');
            return;
        }
        // من أي شاشة أخرى: حفظ المريض المختار والانتقال للريسبشن أو نسخ بياناته
        try { sessionStorage.setItem('alwagih_transfer_patient', JSON.stringify(p)); } catch (e) {}
        if (typeof Utils !== 'undefined') Utils.showToast(`📋 تم تجهيز بيانات المريض (${p.name}) — جاري فتح الاستقبال...`, 'success');
        const target = (typeof Auth !== 'undefined' && typeof Auth.getRelativePath === 'function')
            ? Auth.getRelativePath('dashboards/receptionist/index.html')
            : (window.location.pathname.includes('/dashboards/') ? '../receptionist/index.html' : './dashboards/receptionist/index.html');
        window.location.href = target;
    },

    // =========================================================================
    // النافذة الرئيسية: سجل المرضى الموحد (متاحة في كل شاشة بالنظام)
    // =========================================================================
    openModal(initialTab = 'list') {
        if (typeof document === 'undefined') return;
        this._editingId = null;
        document.getElementById('alwagih-patient-registry-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-patient-registry-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center text-xl shadow">📋</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">سجل المرضى الموحد (الاسم • السن • العنوان • التعاقد كاش/شركة)</h3>
                            <p class="text-[11px] text-slate-500">متاح ومشترك في جميع أقسام السيستم — يدعم الإضافة الفورية والاستيراد المباشر من شيت إكسل (.xlsx / .csv)</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" onclick="PatientRegistry.openExcelImportModal('patients')" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow">📥 استيراد من شيت إكسل</button>
                        <button type="button" onclick="PatientRegistry.downloadTemplate('patients')" class="btn-press px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 text-xs font-bold">📄 قالب إكسل</button>
                        <button type="button" onclick="PatientRegistry.exportPatientsCSV()" class="btn-press px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">📗 تصدير</button>
                        <button type="button" onclick="document.getElementById('alwagih-patient-registry-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                    </div>
                </div>

                <!-- إضافة / تعديل مريض سريع -->
                <form id="pr-quick-form" onsubmit="PatientRegistry._submitForm(event)" class="mt-3 p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800 space-y-2.5 text-xs shrink-0">
                    <div class="flex items-center justify-between">
                        <span id="pr-form-title" class="font-black text-teal-900 dark:text-teal-200">➕ تسجيل / نقل بيانات مريض جديد إلى سجل المرضى:</span>
                        <button type="button" id="pr-cancel-edit" onclick="PatientRegistry._resetForm()" class="hidden text-rose-600 font-bold hover:underline">✕ إلغاء التعديل</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                        <input type="text" id="pr-f-name" required placeholder="اسم المريض الكامل *" class="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        <input type="number" id="pr-f-age" min="0" max="120" placeholder="السن" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        <input type="tel" id="pr-f-phone" placeholder="رقم الموبايل" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        <input type="text" id="pr-f-address" placeholder="العنوان *" class="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                        <select id="pr-f-contract" onchange="document.getElementById('pr-f-company').classList.toggle('hidden', this.value !== 'company')" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="cash">💵 تعاقد: كاش (Cash)</option>
                            <option value="company">🏢 تعاقد: شركة / تأمين</option>
                        </select>
                        <input type="text" id="pr-f-company" placeholder="اسم الشركة / التأمين..." class="hidden px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-950 font-bold">
                        <input type="text" id="pr-f-nid" maxlength="14" placeholder="الرقم القومي (اختياري)" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        <input type="text" id="pr-f-allergies" placeholder="حساسيات (اختياري)" class="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-950">
                        <input type="text" id="pr-f-chronic" placeholder="أمراض مزمنة (اختياري)" class="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950">
                        <button type="submit" class="btn-press py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">💾 حفظ في السجل</button>
                    </div>
                </form>

                <!-- شريط البحث والتصفية -->
                <div class="flex flex-wrap items-center justify-between gap-2 py-3 text-xs shrink-0">
                    <div class="flex flex-wrap items-center gap-2 flex-1">
                        <input type="text" id="pr-search" oninput="PatientRegistry._search=this.value; PatientRegistry._renderTable();" placeholder="🔍 ابحث بالاسم أو السن أو الهاتف أو العنوان أو اسم الشركة..." class="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        <select id="pr-filter-contract" onchange="PatientRegistry._filterContract=this.value; PatientRegistry._renderTable();" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="all">الكل (كاش + شركات)</option>
                            <option value="cash">💵 كاش فقط</option>
                            <option value="company">🏢 تعاقد شركات فقط</option>
                        </select>
                    </div>
                    <span id="pr-count-pill" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-black">0 مريض</span>
                </div>

                <!-- جدول سجل المرضى -->
                <div class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800 sticky top-0">
                            <tr>
                                <th class="py-2.5 px-3">الكود / الاسم</th>
                                <th class="py-2.5 px-3">السن</th>
                                <th class="py-2.5 px-3">الموبايل / القومي</th>
                                <th class="py-2.5 px-3">العنوان</th>
                                <th class="py-2.5 px-3">التعاقد (كاش / شركة)</th>
                                <th class="py-2.5 px-3">ملاحظات طبية</th>
                                <th class="py-2.5 px-3 text-center">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody id="pr-table-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        this._renderTable();
        if (initialTab === 'import') this.openExcelImportModal('patients');
    },

    _submitForm(e) {
        if (e) e.preventDefault();
        const name = document.getElementById('pr-f-name')?.value?.trim();
        if (!name) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم المريض أولاً', 'warning');
            document.getElementById('pr-f-name')?.focus();
            return;
        }
        const contractType = document.getElementById('pr-f-contract')?.value || 'cash';
        const res = this.upsertPatient({
            id: this._editingId || '',
            name,
            age: document.getElementById('pr-f-age')?.value || '',
            phone: document.getElementById('pr-f-phone')?.value || '',
            national_id: document.getElementById('pr-f-nid')?.value || '',
            address: document.getElementById('pr-f-address')?.value || '',
            contract_type: contractType,
            company_name: contractType === 'company' ? (document.getElementById('pr-f-company')?.value || 'تعاقد شركة') : '',
            allergies: document.getElementById('pr-f-allergies')?.value || '',
            chronic_diseases: document.getElementById('pr-f-chronic')?.value || ''
        });
        this._resetForm();
        this._renderTable();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(res.updated ? `✅ تم تحديث بيانات المريض (${name}) في سجل المرضى!` : `✅ تم إضافة المريض (${name}) إلى سجل المرضى الموحد!`, 'success');
        }
    },

    _editPatient(id) {
        const p = this.getPatients().find(x => x.id === id);
        if (!p) return;
        this._editingId = p.id;
        const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v || ''; };
        set('pr-f-name', p.name);
        set('pr-f-age', p.age);
        set('pr-f-phone', p.phone);
        set('pr-f-nid', p.national_id);
        set('pr-f-address', p.address);
        set('pr-f-contract', p.contract_type || 'cash');
        set('pr-f-company', p.company_name);
        set('pr-f-allergies', p.allergies);
        set('pr-f-chronic', p.chronic_diseases);
        document.getElementById('pr-f-company')?.classList.toggle('hidden', p.contract_type !== 'company');
        const titleEl = document.getElementById('pr-form-title');
        if (titleEl) titleEl.textContent = `✏️ تعديل بيانات المريض: ${p.name} (${p.id})`;
        document.getElementById('pr-cancel-edit')?.classList.remove('hidden');
        document.getElementById('pr-f-name')?.focus();
    },

    _resetForm() {
        this._editingId = null;
        document.getElementById('pr-quick-form')?.reset();
        document.getElementById('pr-f-company')?.classList.add('hidden');
        const titleEl = document.getElementById('pr-form-title');
        if (titleEl) titleEl.textContent = '➕ تسجيل / نقل بيانات مريض جديد إلى سجل المرضى:';
        document.getElementById('pr-cancel-edit')?.classList.add('hidden');
    },

    _renderTable() {
        const tbody = document.getElementById('pr-table-tbody');
        if (!tbody) return;
        const q = (this._search || '').trim().toLowerCase();
        const f = this._filterContract || 'all';
        const list = this.getPatients().filter(p => {
            if (f !== 'all' && p.contract_type !== f) return false;
            if (q) {
                const hay = `${p.id} ${p.name} ${p.age} ${p.phone} ${p.national_id} ${p.address} ${p.company_name}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        const pill = document.getElementById('pr-count-pill');
        if (pill) pill.textContent = `${list.length} مريض`;

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">لا توجد بيانات مرضى مطابقة — أضف مريضاً بالأعلى أو استورد من شيت إكسل!</td></tr>`;
            return;
        }
        const limit = this._visibleLimit > 0 ? this._visibleLimit : list.length;
        const visible = list.slice(0, limit);
        const rowsHtml = visible.map(p => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3"><strong class="text-slate-900 dark:text-white">${p.name}</strong><div class="text-[10px] font-mono text-sky-600">${p.id}</div></td>
                <td class="py-2.5 px-3 font-mono font-bold">${p.age ? p.age + ' سنة' : '—'}</td>
                <td class="py-2.5 px-3 font-mono text-[11px]"><div>${p.phone || '—'}</div>${p.national_id ? `<div class="text-[10px] text-slate-400">🪪 ${p.national_id}</div>` : ''}</td>
                <td class="py-2.5 px-3">${p.address || '—'}</td>
                <td class="py-2.5 px-3">
                    ${p.contract_type === 'company'
                        ? `<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-black text-[10px]">🏢 شركة: ${p.company_name || 'تعاقد'}</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">💵 كاش</span>`}
                </td>
                <td class="py-2.5 px-3 text-[10px]">
                    ${p.allergies ? `<div class="text-rose-600 font-bold">🚫 ${p.allergies}</div>` : ''}
                    ${p.chronic_diseases ? `<div class="text-amber-700 font-bold">❤️‍🩹 ${p.chronic_diseases}</div>` : ''}
                    ${!p.allergies && !p.chronic_diseases ? '<span class="text-slate-400">—</span>' : ''}
                </td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        <button type="button" onclick="PatientRegistry.transferPatientToBooking('${p.id}', 'weekly_clinic')" class="btn-press px-2 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black" title="حجز داخل العيادة المفتوحة في قوائم العيادات">🏥 حجز بالعيادة</button>
                        <button type="button" onclick="PatientRegistry.transferPatientToBooking('${p.id}', 'modal')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black" title="فتح نافذة الحجز الكاملة">📅 حجز</button>
                        <button type="button" onclick="PatientRegistry._editPatient('${p.id}')" class="btn-press px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold">✏️</button>
                        <button type="button" onclick="PatientRegistry.deletePatient('${p.id}')" class="btn-press px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white text-[10px] font-bold">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
        const moreBtn = list.length > visible.length
            ? `<tr><td colspan="7" class="py-3 text-center bg-slate-50 dark:bg-slate-950">
                <button type="button" onclick="PatientRegistry._visibleLimit += 150; PatientRegistry._renderTable();" class="btn-press px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-sm">📋 عرض المزيد (معروض ${visible.length} من ${list.length} مريض)</button>
               </td></tr>`
            : '';
        tbody.innerHTML = rowsHtml + moreBtn;
    },

    exportPatientsCSV() {
        const list = this.getPatients();
        const header = ['الكود', 'الاسم', 'السن', 'الهاتف', 'الرقم القومي', 'العنوان', 'التعاقد', 'اسم الشركة', 'الحساسيات', 'الأمراض المزمنة'];
        const rows = list.map(p => [p.id, p.name, p.age, p.phone, p.national_id, p.address, p.contract_type === 'company' ? 'شركة' : 'كاش', p.company_name, p.allergies, p.chronic_diseases]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        this._downloadBlob(csv, `patients-registry-${new Date().toISOString().slice(0, 10)}.csv`);
        if (typeof Utils !== 'undefined') Utils.showToast(`📗 تم تصدير سجل المرضى (${list.length} مريض) بنجاح!`, 'success');
    },

    // =========================================================================
    // محرك استيراد شيت إكسل الشامل (Excel .xlsx / .xls / .csv)
    // يدعم: المرضى (patients) | الموظفين (employees) | المخازن (warehouse) | المشتريات (purchasing)
    // =========================================================================
    TEMPLATE_DEFS: {
        patients: {
            title: 'استيراد بيانات المرضى من شيت إكسل (الاسم • السن • العنوان • التعاقد كاش/شركة)',
            headers: ['الاسم', 'السن', 'الهاتف', 'العنوان', 'التعاقد', 'اسم الشركة', 'الرقم القومي', 'الحساسيات', 'الأمراض المزمنة'],
            sample: [
                ['محمد علي حسن', '41', '01012345678', 'الإسكندرية، سموحة', 'كاش', '', '28501010200111', '', 'ضغط'],
                ['نورا أحمد سعيد', '32', '01198765432', 'القاهرة، مدينة نصر', 'شركة', 'شركة مصر للتأمين', '29405050100222', 'بنسلين', '']
            ],
            fileName: 'template-patients-alwagih.csv'
        },
        employees: {
            title: 'استيراد بيانات الموظفين والأطباء من شيت إكسل (HR)',
            headers: ['الاسم', 'المسار', 'الوظيفة', 'الهاتف', 'الراتب الأساسي', 'البدلات', 'نسبة الطبيب %', 'الشيفت'],
            sample: [
                ['د. كريم سامي', 'طبيب', 'أخصائي باطنة', '01000112233', '8000', '1000', '35', 'صباحي'],
                ['أ. هبة طارق', 'موظف', 'موظفة استقبال', '01122334455', '4500', '500', '0', 'مسائي']
            ],
            fileName: 'template-employees-alwagih.csv'
        },
        warehouse: {
            title: 'استيراد أصناف وأرصدة المخازن من شيت إكسل (Warehouse)',
            headers: ['اسم الصنف', 'المخزن', 'الكمية', 'سعر الوحدة', 'الحد الأدنى', 'المورد', 'رقم التشغيلة', 'تاريخ الصلاحية'],
            sample: [
                ['قفازات فحص لاتكس (علبة)', 'المخزن الرئيسي', '50', '120', '10', 'المصرية للمستلزمات', 'B-2026-01', '2027-12-31'],
                ['جل سونار 5 لتر', 'مخزن العيادات', '20', '145', '5', 'ميديكال بلس', 'B-2026-02', '2027-08-30']
            ],
            fileName: 'template-warehouse-alwagih.csv'
        },
        purchasing: {
            title: 'استيراد أصناف وأوامر المشتريات والموردين من شيت إكسل (Purchasing)',
            headers: ['اسم الصنف', 'المورد', 'المخزن', 'الكمية', 'سعر الوحدة', 'هاتف المورد'],
            sample: [
                ['أنابيب سحب EDTA بنفسجي', 'ميديكال لاب كيميكالز', 'lab', '25', '260', '01223344556'],
                ['كمامات طبية جراحية', 'الشركة المصرية للمستلزمات', 'main', '40', '85', '01009988776']
            ],
            fileName: 'template-purchasing-alwagih.csv'
        },
        revenues: {
            title: 'استيراد شيت شغل الشهر والإيرادات (يسمّع في المحاسب + المدير + الريسبشن + سجل المرضى + الخزنة)',
            headers: ['التاريخ', 'اسم المريض', 'الهاتف', 'الطبيب', 'الإجراء', 'المبلغ', 'المدفوع', 'الخصم', 'طريقة الدفع', 'الشركة', 'ملاحظات'],
            sample: [
                ['2026-12-01', 'أحمد محمود علي', '01011223344', 'د. مؤمن البحيري', 'كشف', '300', '300', '0', 'كاش', '', 'شغل شهر ديسمبر'],
                ['2026-12-02', 'سارة إبراهيم حسن', '01122334455', 'د. معتز علاء', 'جلسة ليزر بارد', '450', '450', '0', 'فيزا', '', ''],
                ['2026-12-03', 'خالد سعيد محمد', '01233445566', 'د. محمد جمال', 'كشف وجلسة', '600', '120', '60', 'تعاقد', 'شركة مصر للتأمين', 'تحمل 20%']
            ],
            fileName: 'template-monthly-revenues-alwagih.csv'
        },
        expenses: {
            title: 'استيراد شيت المصروفات الشهرية (يسمّع في المحاسب + المدير + رصيد الخزنة تلقائياً)',
            headers: ['التاريخ', 'بيان المصروف', 'المبلغ', 'طريقة الصرف', 'القسم', 'ملاحظات'],
            sample: [
                ['2026-12-01', 'إيجار العيادات الشهري', '15000', 'تحويل بنكي', 'إدارة', 'إيجار شهر ديسمبر'],
                ['2026-12-02', 'مستلزمات تعقيم وملايات وجل سونار', '1850', 'كاش (خزنة)', 'مخازن', 'فاتورة رقم 412'],
                ['2026-12-05', 'فاتورة كهرباء ومياه وإنترنت', '2400', 'كاش (خزنة)', 'مرافق', 'سداد من الخزنة']
            ],
            fileName: 'template-monthly-expenses-alwagih.csv'
        }
    },

    downloadTemplate(target = 'patients') {
        const def = this.TEMPLATE_DEFS[target] || this.TEMPLATE_DEFS.patients;
        const csv = '\uFEFF' + [def.headers, ...def.sample].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        this._downloadBlob(csv, def.fileName);
        if (typeof Utils !== 'undefined') Utils.showToast(`📄 تم تحميل قالب الإكسل الجاهز (${def.fileName}) — املأه ثم ارفعه للاستيراد الفوري!`, 'success');
    },

    _downloadBlob(content, filename) {
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    openExcelImportModal(target = 'patients') {
        this._pendingImportTarget = target;
        this._pendingImportRows = [];
        const def = this.TEMPLATE_DEFS[target] || this.TEMPLATE_DEFS.patients;

        document.getElementById('alwagih-excel-import-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-excel-import-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border-2 border-emerald-400 space-y-4 my-auto text-slate-800 dark:text-slate-100 text-xs max-h-[92vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xl shadow">📥</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">${def.title}</h3>
                            <p class="text-[11px] text-slate-500">ارفع ملف Excel (.xlsx / .xls) أو (.csv) وسيقرأ السيستم الأعمدة تلقائياً بالعربي أو الإنجليزي</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-excel-import-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-dashed border-emerald-400 space-y-3 shrink-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="font-bold text-emerald-900 dark:text-emerald-200">الأعمدة المدعومة تلقائياً: <span class="font-mono text-[11px]">${def.headers.join(' • ')}</span></div>
                        <button type="button" onclick="PatientRegistry.downloadTemplate('${target}')" class="btn-press px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 text-emerald-800 dark:text-emerald-300 font-black">📄 تحميل قالب إكسل جاهز</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <input type="file" id="excel-import-file-input" accept=".xlsx,.xls,.csv,.txt" onchange="PatientRegistry._handleFileUpload(this)" class="block flex-1 text-xs file:ml-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-emerald-600 file:text-white file:font-black hover:file:bg-emerald-700 cursor-pointer">
                    </div>
                    <details class="text-[11px]">
                        <summary class="cursor-pointer font-bold text-sky-700 dark:text-sky-300">📋 أو الصق جدولاً منسوخاً مباشرة من إكسل (Copy & Paste)</summary>
                        <div class="mt-2 space-y-2">
                            <textarea id="excel-paste-textarea" rows="3" placeholder="انسخ الصفوف من إكسل والصقها هنا (مع صف العناوين في أول سطر)..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"></textarea>
                            <button type="button" onclick="PatientRegistry._parsePastedText()" class="btn-press px-4 py-1.5 rounded-xl bg-sky-600 text-white font-black">🔍 قراءة ومعاينة البيانات الملصقة</button>
                        </div>
                    </details>
                </div>

                <div id="excel-import-preview" class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 p-3 text-center text-slate-400">
                    اختر ملف إكسل بالأعلى لمعاينة الصفوف قبل اعتماد الاستيراد
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 shrink-0">
                    <span id="excel-import-status" class="font-bold text-slate-500">جاهز لاستقبال الملف</span>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="document.getElementById('alwagih-excel-import-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                        <button type="button" id="excel-confirm-btn" disabled onclick="PatientRegistry.confirmExcelImport()" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-600 disabled:opacity-40 hover:bg-emerald-700 text-white font-black shadow">✅ تأكيد استيراد البيانات إلى النظام</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    _normAr(str) {
        return String(str || '')
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    },

    _matrixToObjects(matrix) {
        const cleanRows = (matrix || []).filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
        if (cleanRows.length === 0) return [];
        // البحث الذكي عن صف العناوين الحقيقي داخل أول 15 صف (لتجاوز صفوف العناوين الفارغة أو اسم المركز أعلى الشيت)
        const headerHints = ['الاسم', 'اسم', 'مريض', 'الموظف', 'الصنف', 'name', 'patient', 'employee', 'item', 'هاتف', 'موبايل', 'تليفون', 'phone', 'العنوان', 'السن', 'التعاقد', 'التاريخ', 'date', 'كود', 'code', 'بيان', 'مصروف', 'المصروف', 'البند', 'المبلغ', 'القيمه', 'الاجمالي', 'ايراد', 'السعر', 'المدفوع', 'الدفع', 'الطبيب', 'الاجراء', 'amount', 'price', 'paid', 'expense', 'revenue', 'description', 'doctor', 'procedure'];
        let hdrIdx = 0;
        let bestScore = -1;
        const scanMax = Math.min(15, cleanRows.length);
        for (let i = 0; i < scanMax; i++) {
            const cells = cleanRows[i].map(c => this._normAr(c));
            let score = 0;
            cells.forEach(c => {
                if (headerHints.some(h => c.includes(this._normAr(h)))) score += 2;
            });
            if (score > bestScore) { bestScore = score; hdrIdx = i; }
        }

        // إذا لم يوجد صف عناوين واضح نهائياً نعتبر الصف الأول بيانات بأعمدة مرقمة تلقائياً (العمود 1 = الاسم...)
        if (bestScore <= 0) {
            const maxCols = cleanRows.reduce((m, r) => Math.max(m, r.length), 0);
            const fallbackNames = ['الاسم', 'الهاتف', 'السن', 'العنوان', 'التعاقد', 'اسم الشركة', 'الرقم القومي', 'الحساسيات', 'الأمراض المزمنة'];
            const headers = Array.from({ length: maxCols }, (_, i) => fallbackNames[i] || `عمود_${i + 1}`);
            return cleanRows.map(r => {
                const obj = {};
                headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? String(r[i]).trim() : ''; });
                return obj;
            });
        }

        const headers = cleanRows[hdrIdx].map((h, i) => {
            const t = String(h ?? '').trim();
            return t || `عمود_${i + 1}`;
        });
        return cleanRows.slice(hdrIdx + 1).map(r => {
            const obj = {};
            headers.forEach((h, i) => {
                let val = r[i];
                if (val instanceof Date && !isNaN(val.getTime())) {
                    val = val.toISOString().slice(0, 10);
                }
                obj[h] = val !== undefined && val !== null ? String(val).trim() : '';
            });
            return obj;
        });
    },

    _parseDelimitedText(text) {
        const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
        if (!clean) return [];
        const lines = clean.split('\n').filter(l => l.trim() !== '');
        if (lines.length === 0) return [];
        const sampleLine = lines[0];
        const delim = sampleLine.includes('\t') ? '\t' : (sampleLine.includes(';') && !sampleLine.includes(',') ? ';' : ',');
        const matrix = [];
        for (let li = 0; li < lines.length; li++) {
            const line = lines[li];
            const cells = [];
            let cur = '', inQ = false;
            for (let i = 0; i < line.length; i++) {
                const ch = line[i];
                if (ch === '"') {
                    if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
                    else inQ = !inQ;
                } else if (ch === delim && !inQ) {
                    cells.push(cur.trim()); cur = '';
                } else {
                    cur += ch;
                }
            }
            cells.push(cur.trim());
            matrix.push(cells);
        }
        return this._matrixToObjects(matrix);
    },

    _parsePastedText() {
        const txt = document.getElementById('excel-paste-textarea')?.value || '';
        const objs = this._parseDelimitedText(txt);
        this._setPreviewRows(objs);
    },

    _handleFileUpload(input) {
        const file = input && input.files && input.files[0];
        if (!file) return;
        const status = document.getElementById('excel-import-status');
        const preview = document.getElementById('excel-import-preview');
        const btn = document.getElementById('excel-confirm-btn');
        if (status) status.textContent = `⏳ جاري قراءة الملف (${file.name})...`;
        if (preview) preview.innerHTML = '<div class="py-6 text-sky-600 font-black animate-pulse">⏳ جاري تحليل صفوف شيت الإكسل بدون تعليق...</div>';
        if (btn) btn.disabled = true;

        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if (ext === 'csv' || ext === 'txt') {
            const reader = new FileReader();
            reader.onload = () => {
                const txt = String(reader.result || '');
                // إذا كان الملف محفوظاً بترميز ويندوز عربي (ANSI Windows-1256) نعيد قراءته تلقائياً
                if (txt.includes('\uFFFD')) {
                    const r2 = new FileReader();
                    r2.onload = () => this._setPreviewRows(this._parseDelimitedText(String(r2.result || '')));
                    r2.readAsText(file, 'windows-1256');
                } else {
                    this._setPreviewRows(this._parseDelimitedText(txt));
                }
            };
            reader.readAsText(file, 'UTF-8');
            return;
        }
        // ملفات .xlsx / .xls عبر SheetJS (XLSX) — يدعم قراءة كل أوراق الشيت الشهري معاً بدون تعليق
        const parseWithXlsx = () => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                setTimeout(() => {
                    try {
                        const data = new Uint8Array(ev.target.result);
                        const wb = window.XLSX.read(data, { type: 'array', cellDates: true, cellNF: false, cellStyles: false, sheetRows: 10000 });
                        let combined = [];
                        const target = this._pendingImportTarget || 'patients';
                        const sheetNames = wb.SheetNames || [];
                        // للشيت الشهري (الإيرادات والمصروفات) نقرأ كل الأوراق غير الفارغة في الملف (مثال: أسبوع 1، أسبوع 2...)
                        const namesToRead = (target === 'revenues' || target === 'expenses') ? sheetNames : sheetNames.slice(0, 1);
                        namesToRead.forEach(sName => {
                            const sheet = wb.Sheets[sName];
                            if (!sheet) return;
                            const matrix = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });
                            const objs = this._matrixToObjects(matrix);
                            objs.forEach(o => {
                                if (!o.__sheetName) o.__sheetName = sName;
                                combined.push(o);
                            });
                        });
                        this._setPreviewRows(combined);
                    } catch (err) {
                        if (preview) preview.innerHTML = `<div class="py-6 text-rose-600 font-bold">⚠️ تعذر قراءة ملف إكسل (${err.message || ''}) — احفظه كـ CSV UTF-8 أو انسخ الصفوف والصقها بالأسفل</div>`;
                        if (status) status.textContent = '⚠️ تعذر قراءة الملف';
                        if (typeof Utils !== 'undefined') Utils.showToast('⚠️ تعذر قراءة ملف إكسل — جرب حفظه كـ CSV أو انسخه والصقه بالأسفل', 'error');
                    }
                }, 30);
            };
            reader.readAsArrayBuffer(file);
        };

        if (typeof window.XLSX !== 'undefined' && typeof window.XLSX.read === 'function') {
            parseWithXlsx();
        } else {
            const sc = document.createElement('script');
            sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
            sc.onload = parseWithXlsx;
            sc.onerror = () => {
                if (preview) preview.innerHTML = '<div class="py-6 text-amber-700 font-bold">⚠️ تعذر تحميل مكتبة Excel — احفظ الملف كـ CSV أو انسخ الجدول والصقه بالأسفل</div>';
                if (typeof Utils !== 'undefined') Utils.showToast('⚠️ لقراءة .xlsx بدون إنترنت احفظ الملف كـ CSV أو انسخ الجدول والصقه بالأسفل', 'warning');
            };
            document.head.appendChild(sc);
        }
    },

    _pickCol(row, keys) {
        const entries = Object.entries(row || {});
        for (const k of keys) {
            const nk = this._normAr(k);
            const found = entries.find(([ek]) => this._normAr(ek).includes(nk));
            if (found && String(found[1] ?? '').trim() !== '') return String(found[1]).trim();
        }
        return '';
    },

    _isSummaryExcelRow(row) {
        const vals = Object.values(row || {}).map(v => this._normAr(v)).filter(Boolean);
        if (vals.length === 0) return true;
        const summaryTerms = ['الاجمالي', 'اجمالي', 'المجموع', 'مجموع', 'صافي', 'total', 'grand total', 'subtotal', 'sum'];
        return vals.some(v => summaryTerms.some(t => v === t || v.startsWith(t + ' ') || v.startsWith(t + ':')));
    },

    _parseFinanceNum(val) {
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.parseArabicNumber === 'function') {
            return SheetsSync.parseArabicNumber(val);
        }
        const s = String(val || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, '').trim();
        const m = s.match(/-?\d+(?:\.\d+)?/);
        return m ? parseFloat(m[0]) : 0;
    },

    _parseRevenueRow(r) {
        if (this._isSummaryExcelRow(r)) return null;
        const amountRaw = this._pickCol(r, ['المبلغ', 'القيمه', 'الاجمالي', 'السعر', 'الايراد', 'قيمة الاجراء', 'قيمه الكشف', 'amount', 'total', 'price', 'revenue', 'gross']);
        const paidRaw = this._pickCol(r, ['المدفوع', 'المحصل', 'المقبوض', 'الكاش المدفوع', 'paid', 'collected']);
        const discRaw = this._pickCol(r, ['الخصم', 'خصم', 'discount']);
        const refRaw = this._pickCol(r, ['المرتجع', 'مرتجع', 'refund']);
        const amount = Math.max(0, this._parseFinanceNum(amountRaw || paidRaw));
        const paidVal = paidRaw !== '' ? Math.max(0, this._parseFinanceNum(paidRaw)) : '';
        const discount = Math.max(0, this._parseFinanceNum(discRaw));
        const refund = Math.max(0, this._parseFinanceNum(refRaw));

        let name = this._pickCol(r, ['اسم المريض', 'المريض', 'الاسم', 'اسم الحاله', 'الحاله', 'بيان الايراد', 'البيان', 'patient', 'name']);
        const proc = this._pickCol(r, ['الاجراء الطبي', 'الاجراء', 'نوع الاجراء', 'نوع الكشف', 'الخدمه', 'الجلسه', 'النوع', 'الكشف', 'procedure', 'service', 'type']) || 'كشف / جلسة';
        if (!name && amount <= 0) return null;
        if (!name) name = proc || 'حالة إيراد شهري';

        const payMethod = this._pickCol(r, ['طريقه الدفع', 'الدفع', 'السداد', 'نوع الدفع', 'التعاقد', 'payment', 'method']) || 'كاش';
        const company = this._pickCol(r, ['الشركه', 'اسم الشركه', 'جهه التعاقد', 'التامين', 'النقابه', 'company', 'contract', 'insurance']);
        const isCorporate = payMethod.includes('تعاقد') || payMethod.includes('شرك') || payMethod.includes('تأمين') || payMethod.includes('تامين') || payMethod.includes('نقاب') || payMethod.toLowerCase().includes('corp') || Boolean(company);
        const docMain = this._pickCol(r, ['طبيب الكشف', 'الطبيب المعالج', 'دكتور الكشف', 'اسم الطبيب', 'اسم الدكتور', 'الطبيب', 'الدكتور', 'دكتور', 'اخصائي', 'doctor']) || 'غير محدد';
        const docSup = this._pickCol(r, ['الطبيب المشرف', 'دكتور الجلسات', 'المشرف', 'supervising']) || docMain;

        return {
            date: this._pickCol(r, ['التاريخ', 'تاريخ الزياره', 'تاريخ الكشف', 'تاريخ', 'اليوم', 'date']),
            booking_code: this._pickCol(r, ['كود الحجز', 'الكود', 'رقم الفاتوره', 'code', 'invoice']),
            patient_name: name,
            patient_phone: this._pickCol(r, ['الهاتف', 'الموبايل', 'تليفون', 'رقم الهاتف', 'phone', 'mobile']),
            doctor_name: docMain,
            supervising_doctor: docSup,
            procedure_name: proc,
            amount,
            paid: paidVal,
            discount,
            refund,
            payment_method_label: payMethod,
            contract_name: company || (isCorporate ? payMethod : ''),
            isCorporate,
            notes: this._pickCol(r, ['ملاحظات', 'تفاصيل', 'notes', 'remarks'])
        };
    },

    _parseExpenseRow(r) {
        if (this._isSummaryExcelRow(r)) return null;
        const amountRaw = this._pickCol(r, ['المبلغ', 'القيمه', 'التكلفه', 'المصروف', 'الاجمالي', 'amount', 'cost', 'value', 'total']);
        const amount = Math.max(0, this._parseFinanceNum(amountRaw));
        const desc = this._pickCol(r, ['بيان المصروف', 'البيان', 'البند', 'الوصف', 'اسم المصروف', 'تفاصيل المصروف', 'description', 'item', 'expense', 'title', 'name']);
        if (!desc || amount <= 0) return null;
        return {
            date: this._pickCol(r, ['التاريخ', 'تاريخ', 'اليوم', 'date']),
            description: desc,
            amount,
            payment_method: this._pickCol(r, ['طريقه الصرف', 'طريقه الدفع', 'الدفع', 'الخزنه', 'المصدر', 'payment', 'method']) || 'كاش (خزنة)',
            category: this._pickCol(r, ['القسم', 'التصنيف', 'الفئه', 'category', 'department']),
            notes: this._pickCol(r, ['ملاحظات', 'تفاصيل', 'notes', 'remarks'])
        };
    },

    _setPreviewRows(rawRows) {
        const list = (rawRows || []).filter(r => Object.values(r).some(v => String(v || '').trim() !== ''));
        this._pendingImportRows = list;
        const target = this._pendingImportTarget || 'patients';
        const preview = document.getElementById('excel-import-preview');
        const status = document.getElementById('excel-import-status');
        const btn = document.getElementById('excel-confirm-btn');

        if (list.length === 0) {
            if (preview) preview.innerHTML = '<div class="py-6 text-rose-600 font-bold">⚠️ لم يتم العثور على صفوف صالحة في الملف — تأكد من أن الشيت يحتوي على بيانات غير فارغة</div>';
            if (status) status.textContent = 'لا توجد صفوف صالحة';
            if (btn) btn.disabled = true;
            return;
        }

        let finSummaryBanner = '';
        let effectiveCount = list.length;
        if (target === 'revenues') {
            const parsed = list.map(r => this._parseRevenueRow(r)).filter(Boolean);
            const skipped = list.length - parsed.length;
            effectiveCount = parsed.length;
            let netRevC = 0, colC = 0, corpC = 0;
            let exCnt = 0, foCnt = 0, sesCnt = 0;
            const daysFound = new Set();
            const docsFound = new Set();
            let lastDt = '';
            parsed.forEach(p => {
                const normD = (typeof SheetsSync !== 'undefined' && SheetsSync.normalizeSheetDate) ? SheetsSync.normalizeSheetDate(p.date, p.date) : p.date;
                if (/^\d{4}-\d{2}-\d{2}$/.test(normD)) { lastDt = normD; daysFound.add(normD); }
                else if (lastDt) daysFound.add(lastDt);
                if (p.doctor_name) docsFound.add(p.doctor_name);
                if (typeof SheetsSync !== 'undefined' && SheetsSync.classifyCaseCategory) {
                    const cat = SheetsSync.classifyCaseCategory(p.procedure_name);
                    exCnt += cat.exam; foCnt += cat.followup; sesCnt += cat.session;
                }
                const aC = Math.round(p.amount * 100);
                const dC = Math.round(Math.min(p.amount, p.discount) * 100);
                const rC = Math.round(p.refund * 100);
                const pC = p.paid !== '' ? Math.round(p.paid * 100) : (p.isCorporate ? 0 : Math.max(0, aC - dC));
                netRevC += Math.max(0, aC - dC - rC);
                colC += Math.max(0, pC - rC);
                if (p.isCorporate) corpC += Math.max(0, aC - dC - pC);
            });
            finSummaryBanner = `
                <div class="mb-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-right space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-black text-emerald-900 dark:text-emerald-200">🧮 المراجعة الحسابية الدقيقة للشيت الشهري (${parsed.length} حركة • ${daysFound.size} يوم • ${docsFound.size} طبيب${skipped > 0 ? ` • تم تجاهل ${skipped} صف إجمالي/فارغ` : ''}):</span>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-amber-300">
                            <input type="checkbox" id="excel-replace-month-chk" class="rounded">
                            <span>🔄 استبدال إيرادات نفس الشهر فقط</span>
                        </label>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-black">
                        <span class="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800">🩺 كشف: ${exCnt}</span>
                        <span class="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800">🔁 متابعة: ${foCnt}</span>
                        <span class="px-2 py-0.5 rounded-lg bg-teal-100 text-teal-800">⚡ جلسات: ${sesCnt}</span>
                        <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700">👨‍⚕️ أطباء: ${docsFound.size}</span>
                    </div>
                    <div class="grid grid-cols-3 gap-2 text-center">
                        <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200"><div class="text-[10px] text-slate-500">صافي الإيراد بالشيت</div><strong class="font-mono text-sm text-emerald-700">${(Math.round(netRevC) / 100).toLocaleString()} ج.م</strong></div>
                        <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200"><div class="text-[10px] text-slate-500">المحصّل الفعلي (يدخل الخزنة)</div><strong class="font-mono text-sm text-amber-700">${(Math.round(colC) / 100).toLocaleString()} ج.م</strong></div>
                        <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-purple-200"><div class="text-[10px] text-slate-500">مطالبات شركات (آجل)</div><strong class="font-mono text-sm text-purple-700">${(Math.round(corpC) / 100).toLocaleString()} ج.م</strong></div>
                    </div>
                </div>`;
        } else if (target === 'expenses') {
            const parsed = list.map(r => this._parseExpenseRow(r)).filter(Boolean);
            const skipped = list.length - parsed.length;
            effectiveCount = parsed.length;
            let totExpC = 0;
            parsed.forEach(p => { totExpC += Math.round(p.amount * 100); });
            finSummaryBanner = `
                <div class="mb-3 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-right space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-black text-rose-900 dark:text-rose-200">🧮 المراجعة الحسابية الدقيقة للمصروفات (${parsed.length} بند${skipped > 0 ? ` • تم تجاهل ${skipped} صف إجمالي/فارغ لمنع التكرار` : ''}):</span>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-amber-300">
                            <input type="checkbox" id="excel-replace-month-chk" class="rounded">
                            <span>🔄 استبدال مصروفات نفس الشهر فقط (بدلاً من الإضافة)</span>
                        </label>
                    </div>
                    <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 flex items-center justify-between">
                        <span class="font-bold text-slate-700 dark:text-slate-300">إجمالي المصروفات بالشيت (سيُخصم تلقائياً من صافي الربح ورصيد الخزنة):</span>
                        <strong class="font-mono text-base font-black text-rose-700">${(Math.round(totExpC) / 100).toLocaleString()} ج.م</strong>
                    </div>
                </div>`;
        }

        const cols = Object.keys(list[0]).slice(0, 9);
        if (preview) {
            preview.innerHTML = finSummaryBanner + `
                <table class="w-full text-right text-[11px]">
                    <thead class="bg-emerald-50 dark:bg-emerald-950"><tr>${cols.map(c => `<th class="p-2 font-black">${c}</th>`).join('')}</tr></thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${list.slice(0, 15).map(r => `<tr>${cols.map(c => `<td class="p-2">${r[c] ?? ''}</td>`).join('')}</tr>`).join('')}
                    </tbody>
                </table>
                ${list.length > 15 ? `<div class="p-2 text-slate-500 font-bold">... وعدد ${list.length - 15} صف إضافي جاهز للاستيراد السريع</div>` : ''}
            `;
        }
        if (status) status.textContent = effectiveCount > 0 ? `✅ تم قراءة (${effectiveCount}) سجل جاهز للاستيراد والحفظ فوراً` : '⚠️ لا توجد سجلات صالحة بمبالغ/بيانات مكتملة';
        if (btn) btn.disabled = effectiveCount === 0;
    },

    confirmExcelImport() {
        const rows = this._pendingImportRows || [];
        const target = this._pendingImportTarget || 'patients';
        if (rows.length === 0) return 0;

        let count = 0;
        if (target === 'patients') {
            const parsed = [];
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                let name = this._pickCol(r, ['اسم المريض', 'الاسم', 'اسم الحاله', 'اسم', 'المريض', 'الحاله', 'name', 'patient']);
                if (!name) {
                    // Fallback: أول خلية نصية ليست رقماً خالصاً
                    const vals = Object.values(r).map(v => String(v || '').trim()).filter(Boolean);
                    const textVal = vals.find(v => !/^\d{5,}$/.test(v.replace(/[^\d]/g, '')) && v.length >= 2);
                    if (textVal) name = textVal;
                }
                if (!name) continue;
                const contractRaw = this._pickCol(r, ['التعاقد', 'نوع التعاقد', 'نوع الدفع', 'الدفع', 'كاش', 'الجهه', 'contract', 'payment']);
                const company = this._pickCol(r, ['اسم الشركه', 'الشركه', 'شركه', 'التامين', 'النقابه', 'company', 'insurance']);
                const isComp = contractRaw.includes('شرك') || contractRaw.includes('تعاقد') || contractRaw.includes('تأمين') || contractRaw.includes('تامين') || contractRaw.includes('نقاب') || contractRaw.toLowerCase().includes('comp') || Boolean(company);
                parsed.push({
                    name,
                    age: this._pickCol(r, ['السن', 'العمر', 'سن', 'عمر', 'age']),
                    phone: this._pickCol(r, ['رقم الهاتف', 'الهاتف', 'الموبايل', 'تليفون', 'موبايل', 'جوال', 'phone', 'mobile', 'tel']),
                    national_id: this._pickCol(r, ['الرقم القومي', 'القومي', 'الهويه', 'البطاقه', 'national', 'nid']),
                    address: this._pickCol(r, ['العنوان', 'المحافظه', 'المنطقه', 'السكن', 'address']),
                    contract_type: isComp ? 'company' : 'cash',
                    company_name: company || (isComp ? contractRaw : ''),
                    allergies: this._pickCol(r, ['الحساسيه', 'حساسيات', 'allerg']),
                    chronic_diseases: this._pickCol(r, ['المزمنه', 'امراض', 'chronic'])
                });
            }
            const res = this.bulkUpsertPatients(parsed);
            if (!res.ok) {
                if (typeof Utils !== 'undefined') Utils.showToast(`❌ تعذر الحفظ في المتصفح: ${res.error} — جرّب تقسيم الشيت أو حذف ملفات قديمة`, 'error');
                return 0;
            }
            count = res.total;
            this._visibleLimit = 80;
            this._renderTable();
            document.getElementById('alwagih-excel-import-modal')?.remove();
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`🎉 تم استيراد وحفظ (${res.added} مريض جديد + ${res.updated} محدّث) في سجل المرضى بنجاح! (الإجمالي: ${res.allCount})`, 'success');
            }
            return count;
        } else if (target === 'employees' && typeof HRPayroll !== 'undefined') {
            const staff = HRPayroll.getStaff();
            const existingNames = new Set(staff.map(s => this._normAr(s.name)));
            rows.forEach((r, idx) => {
                const name = this._pickCol(r, ['اسم الموظف', 'الاسم', 'اسم', 'name', 'employee']);
                if (!name) return;
                const trackRaw = this._pickCol(r, ['المسار', 'الفئه', 'track']);
                const track = trackRaw.includes('طبيب') || trackRaw.toLowerCase().includes('doc') ? 'doctor' : (trackRaw.includes('تمريض') || trackRaw.includes('فني') ? 'nursing' : 'staff');
                if (!existingNames.has(this._normAr(name))) {
                    staff.unshift({
                        id: 'st_' + Date.now() + '_' + idx,
                        code: this._pickCol(r, ['الكود', 'كود البصمه', 'code', 'id']) || ((track === 'doctor' ? 'DOC-' : track === 'nursing' ? 'NUR-' : 'ADM-') + String(staff.length + 1).padStart(2, '0')),
                        name,
                        track,
                        roleTitle: this._pickCol(r, ['الوظيفه', 'المسمي', 'التخصص', 'role', 'title']) || 'موظف',
                        phone: this._pickCol(r, ['الهاتف', 'الموبايل', 'phone']) || '—',
                        baseSalary: Number(this._pickCol(r, ['الراتب', 'الاساسي', 'salary', 'base']) || 4500),
                        allowance: Number(this._pickCol(r, ['البدلات', 'بدل', 'allowance']) || 0),
                        commissionPct: Number(this._pickCol(r, ['نسبه', 'عموله', 'commission']) || 0),
                        shift: this._pickCol(r, ['الشيفت', 'الورديه', 'shift']) || 'صباحي',
                        active: true
                    });
                    existingNames.add(this._normAr(name));
                    count++;
                }
            });
            HRPayroll.saveStaff(staff);
            if (typeof HRPayroll._renderBody === 'function') HRPayroll._renderBody();
            if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
        } else if (target === 'warehouse' && typeof WarehouseEngine !== 'undefined') {
            rows.forEach(r => {
                const itemName = this._pickCol(r, ['اسم الصنف', 'الصنف', 'المستلزم', 'item', 'name']);
                if (!itemName) return;
                const storeRaw = this._pickCol(r, ['المخزن', 'store']);
                const store = storeRaw.includes('عياد') ? 'clinic' : (storeRaw.includes('اسنان') ? 'dental' : (storeRaw.includes('معمل') || storeRaw.includes('اشعه') ? 'lab' : 'main'));
                WarehouseEngine.recordStockIn({
                    itemName,
                    store,
                    qty: Number(this._pickCol(r, ['الكميه', 'الرصيد', 'qty', 'quantity']) || 10),
                    unitCost: Number(this._pickCol(r, ['سعر', 'التكلفه', 'cost', 'price']) || 100),
                    minQty: Number(this._pickCol(r, ['الحد', 'min']) || 5),
                    supplier: this._pickCol(r, ['المورد', 'الشركه', 'supplier']) || 'مورد معتمد',
                    batch: this._pickCol(r, ['التشغيله', 'batch']) || 'B-2026',
                    expiryDate: this._pickCol(r, ['الصلاحيه', 'expiry']) || '2027-12-31',
                    postExpense: false
                });
                count++;
            });
            if (typeof WarehouseEngine._renderBody === 'function') WarehouseEngine._renderBody();
        } else if (target === 'revenues' && typeof SheetsSync !== 'undefined' && typeof SheetsSync.bulkImportRevenues === 'function') {
            const parsed = rows.map(r => this._parseRevenueRow(r)).filter(Boolean);
            const replaceMonth = Boolean(document.getElementById('excel-replace-month-chk')?.checked);
            const res = SheetsSync.bulkImportRevenues(parsed, { replaceMonth });
            if (!res.ok) {
                if (typeof Utils !== 'undefined') Utils.showToast(`❌ تعذر استيراد شيت الإيرادات: ${res.error || ''}`, 'error');
                return 0;
            }
            document.getElementById('alwagih-excel-import-modal')?.remove();
            const tr = res.summary ? res.summary.kpis.treasuryBalance : 0;
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`🎉 تم استيراد شغل الشهر (${res.added} حركة • إجمالي ${res.totalAmount.toLocaleString()} ج.م) — رصيد الخزنة الآن: ${tr.toLocaleString()} ج.م 🏦`, 'success');
            }
            return res.added;
        } else if (target === 'expenses' && typeof SheetsSync !== 'undefined' && typeof SheetsSync.bulkImportExpenses === 'function') {
            const parsed = rows.map(r => this._parseExpenseRow(r)).filter(Boolean);
            const replaceMonth = Boolean(document.getElementById('excel-replace-month-chk')?.checked);
            const res = SheetsSync.bulkImportExpenses(parsed, { replaceMonth });
            if (!res.ok) {
                if (typeof Utils !== 'undefined') Utils.showToast(`❌ تعذر استيراد شيت المصروفات: ${res.error || ''}`, 'error');
                return 0;
            }
            document.getElementById('alwagih-excel-import-modal')?.remove();
            const tr = res.summary ? res.summary.kpis.treasuryBalance : 0;
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`🎉 تم استيراد شيت المصروفات (${res.added} بند • إجمالي ${res.totalAmount.toLocaleString()} ج.م) — رصيد الخزنة الآن: ${tr.toLocaleString()} ج.م 🏦`, 'success');
            }
            return res.added;
        } else if (target === 'purchasing' && typeof PurchasingApp !== 'undefined') {
            rows.forEach(r => {
                const item = this._pickCol(r, ['اسم الصنف', 'الصنف', 'item', 'name']);
                const supplier = this._pickCol(r, ['المورد', 'الشركه', 'supplier']) || 'مورد معتمد';
                const supPhone = this._pickCol(r, ['هاتف', 'phone']);
                if (supplier && !PurchasingApp.getSuppliers().some(s => s.name === supplier)) {
                    const sups = PurchasingApp.getSuppliers();
                    sups.unshift({ id: 'sup_' + Date.now() + '_' + count, name: supplier, category: 'توريدات مستوردة', phone: supPhone || '—', terms: 'آجل 30 يوم' });
                    PurchasingApp.saveSuppliers(sups);
                }
                if (item) {
                    const storeRaw = this._pickCol(r, ['المخزن', 'store']);
                    const store = ['main', 'clinic', 'dental', 'lab'].includes(storeRaw) ? storeRaw : (storeRaw.includes('معمل') ? 'lab' : (storeRaw.includes('عياد') ? 'clinic' : 'main'));
                    PurchasingApp.createPO({
                        item, supplier, store,
                        qty: Number(this._pickCol(r, ['الكميه', 'qty']) || 10),
                        unitCost: Number(this._pickCol(r, ['سعر', 'cost', 'price']) || 100)
                    });
                    count++;
                }
            });
            PurchasingApp.refreshAll();
        }

        document.getElementById('alwagih-excel-import-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast(`🎉 تم استيراد وحفظ (${count}) سجل من شيت إكسل بنجاح!`, 'success');
        return count;
    }
};

window.PatientRegistry = PatientRegistry;
