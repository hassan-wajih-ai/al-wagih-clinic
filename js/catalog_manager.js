/**
 * المركز الموحد لإدارة التعاقدات والخصم والتحصيل + الأسعار والإجراءات والفحوصات + الجرد والمخزون
 * يعمل بشكل متزامن ومشترك في: مدير العيادة (Admin) + المحاسب المالي (Accountant) + الريسبشن (Reception) + الطبيب (Doctor)
 * Al Wagih / Physio Expert Master Catalog, Contracts & Inventory Manager v2.0
 */

const CatalogManager = {
    KEYS: {
        SHEET_PROCS: 'alwagih_managed_sheet_procs_v1',
        CLINIC_PROCS: 'alwagih_managed_clinic_procs_v1',
        LAB_TESTS: 'alwagih_managed_lab_tests_v1',
        RAD_EXAMS: 'alwagih_managed_rad_exams_v1',
        CONTRACTS: 'alwagih_managed_contracts_v1',
        INVENTORY: 'alwagih_managed_inventory_v1'
    },

    _readJSON(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : null;
        } catch (e) {
            return null;
        }
    },

    _writeJSON(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (e) {
            console.error('CatalogManager save error:', e);
            return false;
        }
    },

    // =========================================================================
    // 1. التعاقدات والشركات ونسب الخصم والتحصيل (Corporate Contracts)
    // =========================================================================
    DEFAULT_CONTRACTS: [
        { id: 'c1', code: 'CORP-01', name: 'شركة مصر للتأمين', discount_percentage: 20, patient_copay_percentage: 20, collection_days: 30, credit_limit: 50000, status: 'active', notes: 'تغطية جلسات العلاج الطبيعي والكشف بموافقة مسبقة' },
        { id: 'c2', code: 'CORP-02', name: 'نقابة المهندسين', discount_percentage: 25, patient_copay_percentage: 20, collection_days: 30, credit_limit: 40000, notes: 'بكارت النقابة الساري', status: 'active' },
        { id: 'c3', code: 'CORP-03', name: 'بتروتريد للخدمات البترولية', discount_percentage: 30, patient_copay_percentage: 15, collection_days: 45, credit_limit: 75000, notes: 'مطالبة شهرية موحدة', status: 'active' },
        { id: 'c4', code: 'CORP-04', name: 'أكسا للتأمين الطبي (AXA)', discount_percentage: 15, patient_copay_percentage: 10, collection_days: 30, credit_limit: 100000, notes: 'تغطية شاملة بحد أقصى 12 جلسة', status: 'active' }
    ],

    getContracts() {
        const stored = this._readJSON(this.KEYS.CONTRACTS);
        if (stored && stored.length > 0) return stored;
        return JSON.parse(JSON.stringify(this.DEFAULT_CONTRACTS));
    },

    saveContracts(list) {
        const clean = (list || []).map((c, idx) => ({
            id: c.id || ('corp_' + Date.now() + '_' + idx),
            code: String(c.code || ('CORP-' + String(idx + 1).padStart(2, '0'))).trim(),
            name: String(c.name || '').trim(),
            discount_percentage: Math.min(100, Math.max(0, Number(c.discount_percentage || 0))),
            patient_copay_percentage: Math.min(100, Math.max(0, Number(c.patient_copay_percentage || 0))),
            collection_days: Math.max(0, Number(c.collection_days || 30)),
            credit_limit: Math.max(0, Number(c.credit_limit || 50000)),
            status: c.status === 'inactive' ? 'inactive' : 'active',
            notes: String(c.notes || '').trim()
        })).filter(c => c.name.length > 0);

        this._writeJSON(this.KEYS.CONTRACTS, clean);
        this._dispatchUpdate('contracts');
        return clean;
    },

    upsertContract(item) {
        const list = this.getContracts();
        const idx = item.id ? list.findIndex(x => x.id === item.id) : -1;
        const rec = {
            id: item.id || ('corp_' + Date.now()),
            code: String(item.code || ('CORP-' + String(list.length + 1).padStart(2, '0'))).trim(),
            name: String(item.name || '').trim(),
            discount_percentage: Math.min(100, Math.max(0, Number(item.discount_percentage || 0))),
            patient_copay_percentage: Math.min(100, Math.max(0, Number(item.patient_copay_percentage || 0))),
            collection_days: Math.max(0, Number(item.collection_days || 30)),
            credit_limit: Math.max(0, Number(item.credit_limit || 50000)),
            status: item.status === 'inactive' ? 'inactive' : 'active',
            notes: String(item.notes || '').trim()
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveContracts(list);
    },

    deleteContract(id) {
        return this.saveContracts(this.getContracts().filter(x => x.id !== id));
    },

    /**
     * حساب توزيع التكلفة بدقة حسب التعاقد (الخصم + تحصيل المريض + مطالبة الشركة)
     */
    calculateContractSplit(grossAmount, contract) {
        const gross = Math.max(0, Number(grossAmount || 0));
        if (!contract) return { gross, discount: 0, netAfterDiscount: gross, patientPay: gross, companyClaim: 0 };
        const discPct = Math.min(100, Math.max(0, Number(contract.discount_percentage || 0)));
        const copayPct = Math.min(100, Math.max(0, Number(contract.patient_copay_percentage || 0)));
        const discount = Math.round((gross * discPct) / 100);
        const netAfterDiscount = Math.max(0, gross - discount);
        const patientPay = Math.round((netAfterDiscount * copayPct) / 100);
        const companyClaim = Math.max(0, netAfterDiscount - patientPay);
        return { gross, discount, netAfterDiscount, patientPay, companyClaim };
    },

    // =========================================================================
    // 2. الجرد والمخزون والمستهلكات الطبية (Inventory & Stocktaking)
    // =========================================================================
    DEFAULT_INVENTORY: [
        { id: 'inv_1', code: 'STK-001', name: 'جيل موجات فوق صوتية (Ultrasound Gel 5L)', category: 'مستهلكات جلسات', quantity: 24, min_qty: 8, unit_cost: 185, expiry_date: '2027-06-30', supplier: 'ميديكال بلس' },
        { id: 'inv_2', code: 'STK-002', name: 'إلكترودات تنبيه كهربائي لاصقة (TENS Pads)', category: 'مستهلكات أجهزة', quantity: 45, min_qty: 15, unit_cost: 95, expiry_date: '2027-03-15', supplier: 'فيزيو تك' },
        { id: 'inv_3', code: 'STK-003', name: 'شريط كينيزيو رياضي لاصق (Kinesio Tape)', category: 'تأهيل رياضي', quantity: 32, min_qty: 10, unit_cost: 140, expiry_date: '2027-09-01', supplier: 'سبورت ميد' },
        { id: 'inv_4', code: 'STK-004', name: 'إبر جافة معقمة (Dry Needling Box 100)', category: 'مستلزمات طبية', quantity: 14, min_qty: 5, unit_cost: 320, expiry_date: '2027-12-01', supplier: 'ميديكال بلس' },
        { id: 'inv_5', code: 'STK-005', name: 'ملاءات فحص ورقية طبية رول (Bed Rolls)', category: 'تعقيم وعيادات', quantity: 60, min_qty: 20, unit_cost: 75, expiry_date: '2028-01-01', supplier: 'النيل للمستلزمات' },
        { id: 'inv_6', code: 'STK-006', name: 'كحول طبي مطهر 70% (جالون 4 لتر)', category: 'تعقيم وعيادات', quantity: 10, min_qty: 4, unit_cost: 220, expiry_date: '2027-08-20', supplier: 'النيل للمستلزمات' }
    ],

    _invKey() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(this.KEYS.INVENTORY)
            : this.KEYS.INVENTORY;
    },

    getInventory() {
        const stored = this._readJSON(this._invKey());
        if (stored) return stored;
        // الفروع الجديدة تبدأ بمخزون نظيف ومستقل عن الفرع الرئيسي
        if (typeof BranchManager !== 'undefined' && typeof BranchManager.isMainBranch === 'function' && !BranchManager.isMainBranch()) {
            return [];
        }
        return JSON.parse(JSON.stringify(this.DEFAULT_INVENTORY));
    },

    saveInventory(list) {
        const clean = (list || []).map((it, idx) => ({
            id: it.id || ('inv_' + Date.now() + '_' + idx),
            code: String(it.code || ('STK-' + String(idx + 1).padStart(3, '0'))).trim(),
            name: String(it.name || '').trim(),
            category: String(it.category || 'مستهلكات طبية').trim(),
            quantity: Math.max(0, Number(it.quantity || 0)),
            min_qty: Math.max(0, Number(it.min_qty || 5)),
            unit_cost: Math.max(0, Number(it.unit_cost || 0)),
            expiry_date: String(it.expiry_date || '').trim(),
            supplier: String(it.supplier || 'مورد العيادة').trim()
        })).filter(it => it.name.length > 0);
        this._writeJSON(this._invKey(), clean);
        this._dispatchUpdate('inventory');
        return clean;
    },

    upsertInventoryItem(item) {
        const list = this.getInventory();
        const idx = item.id ? list.findIndex(x => x.id === item.id) : -1;
        const rec = {
            id: item.id || ('inv_' + Date.now()),
            code: String(item.code || ('STK-' + String(list.length + 1).padStart(3, '0'))).trim(),
            name: String(item.name || '').trim(),
            category: String(item.category || 'مستهلكات طبية').trim(),
            quantity: Math.max(0, Number(item.quantity || 0)),
            min_qty: Math.max(0, Number(item.min_qty || 5)),
            unit_cost: Math.max(0, Number(item.unit_cost || 0)),
            expiry_date: String(item.expiry_date || '').trim(),
            supplier: String(item.supplier || 'مورد العيادة').trim()
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveInventory(list);
    },

    deleteInventoryItem(id) {
        return this.saveInventory(this.getInventory().filter(x => x.id !== id));
    },

    // =========================================================================
    // 3. إجراءات العيادة والريسبشن الأساسية (Clinic & Sheet Procedures)
    // =========================================================================
    getSheetProcedures() {
        const stored = this._readJSON(this.KEYS.SHEET_PROCS);
        if (stored && stored.length > 0) return stored;

        const base = (typeof SheetsSync !== 'undefined' && Array.isArray(SheetsSync.STANDARD_PROCEDURES))
            ? SheetsSync.STANDARD_PROCEDURES.map((p, i) => ({
                id: 'sp_' + (i + 1),
                label: p.label,
                defaultPrice: Number(p.defaultPrice || 0),
                category: p.fromSheet ? 'إجراء عيادة أساسي' : 'إجراء تأهيل وجلسات',
                notes: p.notes || '',
                fromSheet: Boolean(p.fromSheet)
            }))
            : [
                { id: 'sp_1', label: 'كشف', defaultPrice: 0, category: 'إجراء عيادة أساسي', notes: '', fromSheet: true },
                { id: 'sp_2', label: 'متابعة', defaultPrice: 0, category: 'إجراء عيادة أساسي', notes: '', fromSheet: true },
                { id: 'sp_3', label: 'استشارة', defaultPrice: 0, category: 'إجراء عيادة أساسي', notes: '', fromSheet: true },
                { id: 'sp_4', label: 'كشف وجلسة', defaultPrice: 0, category: 'إجراء عيادة أساسي', notes: '', fromSheet: true },
                { id: 'sp_5', label: 'جلسة', defaultPrice: 0, category: 'إجراء عيادة أساسي', notes: '', fromSheet: true }
            ];
        return base;
    },

    saveSheetProcedures(list) {
        const clean = (list || []).map((p, idx) => ({
            id: p.id || ('sp_' + Date.now() + '_' + idx),
            label: String(p.label || '').trim(),
            defaultPrice: Math.max(0, Number(p.defaultPrice || 0)),
            category: String(p.category || 'إجراء عيادة').trim(),
            notes: String(p.notes || '').trim(),
            fromSheet: Boolean(p.fromSheet)
        })).filter(p => p.label.length > 0);

        this._writeJSON(this.KEYS.SHEET_PROCS, clean);
        if (typeof SheetsSync !== 'undefined') SheetsSync.STANDARD_PROCEDURES = clean;
        this._dispatchUpdate('sheet_procs');
        return clean;
    },

    upsertSheetProcedure(item) {
        const list = this.getSheetProcedures();
        const idx = item.id ? list.findIndex(x => x.id === item.id) : -1;
        const rec = {
            id: item.id || ('sp_' + Date.now()),
            label: String(item.label || '').trim(),
            defaultPrice: Math.max(0, Number(item.defaultPrice || 0)),
            category: String(item.category || 'إجراء عيادة').trim(),
            notes: String(item.notes || '').trim(),
            fromSheet: Boolean(item.fromSheet)
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveSheetProcedures(list);
    },

    deleteSheetProcedure(id) {
        return this.saveSheetProcedures(this.getSheetProcedures().filter(x => x.id !== id));
    },

    // =========================================================================
    // 4. إجراءات العيادات التخصصية (Specialty Clinic Procedures)
    // =========================================================================
    getClinicProcedures() {
        const stored = this._readJSON(this.KEYS.CLINIC_PROCS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.clinicProcedures)) {
            return MedicalCatalog.clinicProcedures.map((p, i) => ({ ...p, fee: 0, id: p.id || ('cp_' + (i + 1)) }));
        }
        return [];
    },

    saveClinicProcedures(list) {
        this._writeJSON(this.KEYS.CLINIC_PROCS, list);
        if (typeof MedicalCatalog !== 'undefined') MedicalCatalog.clinicProcedures = list;
        this._dispatchUpdate('clinic_procs');
        return list;
    },

    upsertClinicProcedure(item) {
        const list = this.getClinicProcedures();
        const idx = item.id ? list.findIndex(x => x.id === item.id || x.code === item.id) : -1;
        const rec = {
            id: item.id || ('cp_' + Date.now()),
            code: String(item.code || ('PROC-' + String(list.length + 1).padStart(3, '0'))).trim(),
            name_ar: String(item.name_ar || '').trim(),
            name_en: String(item.name_en || item.name_ar || '').trim(),
            specialty: item.specialty || 'orthopedic',
            fee: Math.max(0, Number(item.fee || 0)),
            doctor_commission_rate: Math.min(100, Math.max(0, Number(item.doctor_commission_rate ?? 35))),
            duration_min: Math.max(5, Number(item.duration_min || 20)),
            equipment: String(item.equipment || 'تجهيزات العيادة').trim(),
            consumables: String(item.consumables || 'مستهلكات طبية معقمة').trim()
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveClinicProcedures(list);
    },

    deleteClinicProcedure(id) {
        return this.saveClinicProcedures(this.getClinicProcedures().filter(x => x.id !== id && x.code !== id));
    },

    // =========================================================================
    // 5. فحوصات التحاليل الطبية (Lab Tests - LIS)
    // =========================================================================
    getLabTests() {
        const stored = this._readJSON(this.KEYS.LAB_TESTS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.labTests)) {
            return MedicalCatalog.labTests.map((t, i) => ({ ...t, key: t.key || ('lab_' + (i + 1)) }));
        }
        return [];
    },

    saveLabTests(list) {
        this._writeJSON(this.KEYS.LAB_TESTS, list);
        if (typeof MedicalCatalog !== 'undefined') MedicalCatalog.labTests = list;
        this._dispatchUpdate('lab_tests');
        return list;
    },

    upsertLabTest(item) {
        const list = this.getLabTests();
        const key = item.key || item.code;
        const idx = key ? list.findIndex(x => x.key === key || x.code === key) : -1;
        const catObj = (typeof MedicalCatalog !== 'undefined' && MedicalCatalog.labCategories && MedicalCatalog.labCategories[item.category])
            ? MedicalCatalog.labCategories[item.category]
            : { name: 'تحاليل طبية' };
        const rec = {
            key: item.key || ('lab_' + Date.now()),
            code: String(item.code || ('LAB-' + String(list.length + 1).padStart(3, '0'))).trim(),
            name: String(item.name_ar || item.name || '').trim() + (item.name_en ? ` (${item.name_en})` : ''),
            name_ar: String(item.name_ar || item.name || '').trim(),
            name_en: String(item.name_en || item.name_ar || '').trim(),
            category: item.category || 'biochemistry',
            category_name: catObj.name,
            price: Math.max(0, Number(item.price || 0)),
            tube: String(item.tube || 'أنبوبة صفراء (Serum Gel) 🟡').trim(),
            tube_name_ar: String(item.tube || 'أنبوبة صفراء').trim(),
            prep: String(item.prep || 'لا يشترط الصيام').trim(),
            prep_notes_ar: String(item.prep || 'لا يشترط الصيام').trim(),
            fasting_hours: Number(item.fasting_hours || 0),
            tat: String(item.tat || '2 ساعة').trim(),
            parameters: Array.isArray(item.parameters) ? item.parameters : []
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveLabTests(list);
    },

    deleteLabTest(keyOrCode) {
        return this.saveLabTests(this.getLabTests().filter(x => x.key !== keyOrCode && x.code !== keyOrCode));
    },

    // =========================================================================
    // 6. فحوصات الأشعة التشخيصية (Radiology Exams - RIS)
    // =========================================================================
    getRadiologyExams() {
        const stored = this._readJSON(this.KEYS.RAD_EXAMS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.radiologyExams)) {
            return MedicalCatalog.radiologyExams.map((r, i) => ({ ...r, key: r.key || r.id || ('rad_' + (i + 1)) }));
        }
        return [];
    },

    getRadExams() {
        return this.getRadiologyExams();
    },

    saveRadiologyExams(list) {
        this._writeJSON(this.KEYS.RAD_EXAMS, list);
        if (typeof MedicalCatalog !== 'undefined') MedicalCatalog.radiologyExams = list;
        this._dispatchUpdate('rad_exams');
        return list;
    },

    upsertRadiologyExam(item) {
        const list = this.getRadiologyExams();
        const key = item.key || item.id || item.code;
        const idx = key ? list.findIndex(x => x.key === key || x.id === key || x.code === key) : -1;
        const isContrast = Boolean(item.contrast === true || item.contrast === 'true' || item.contrast === 'yes');
        const rec = {
            key: item.key || ('rad_' + Date.now()),
            id: item.id || item.key || ('rad_' + Date.now()),
            code: String(item.code || ('RAD-' + String(list.length + 1).padStart(3, '0'))).trim(),
            name: String(item.name_ar || item.name || '').trim(),
            name_ar: String(item.name_ar || item.name || '').trim(),
            name_en: String(item.name_en || item.name_ar || '').trim(),
            modality: item.modality || 'X-Ray',
            contrast: isContrast,
            contrast_label: isContrast ? 'بالصبغة (With Contrast)' : 'بدون صبغة (Plain)',
            price: Math.max(0, Number(item.price || 0)),
            prep: String(item.prep || (isContrast ? 'صيام 6 ساعات + تحليل وظائف كلى (Creatinine)' : 'لا يشترط تحضير خاص')).trim(),
            duration: String(item.duration || '15 دقيقة').trim()
        };
        if (idx >= 0) list[idx] = { ...list[idx], ...rec };
        else list.unshift(rec);
        return this.saveRadiologyExams(list);
    },

    deleteRadiologyExam(keyOrCode) {
        return this.saveRadiologyExams(this.getRadiologyExams().filter(x => x.key !== keyOrCode && x.id !== keyOrCode && x.code !== keyOrCode));
    },

    syncToRuntimeGlobals() {
        const sheetProcs = this._readJSON(this.KEYS.SHEET_PROCS);
        if (sheetProcs && sheetProcs.length > 0 && typeof SheetsSync !== 'undefined') SheetsSync.STANDARD_PROCEDURES = sheetProcs;
        const clinicProcs = this._readJSON(this.KEYS.CLINIC_PROCS);
        if (clinicProcs && typeof MedicalCatalog !== 'undefined') MedicalCatalog.clinicProcedures = clinicProcs;
        const labTests = this._readJSON(this.KEYS.LAB_TESTS);
        if (labTests && typeof MedicalCatalog !== 'undefined') MedicalCatalog.labTests = labTests;
        const radExams = this._readJSON(this.KEYS.RAD_EXAMS);
        if (radExams && typeof MedicalCatalog !== 'undefined') MedicalCatalog.radiologyExams = radExams;
    },

    resetCategoryToDefaults(cat) {
        const map = {
            contracts: this.KEYS.CONTRACTS,
            inventory: this.KEYS.INVENTORY,
            sheet_procs: this.KEYS.SHEET_PROCS,
            clinic_procs: this.KEYS.CLINIC_PROCS,
            lab_tests: this.KEYS.LAB_TESTS,
            rad_exams: this.KEYS.RAD_EXAMS
        };
        if (map[cat]) localStorage.removeItem(map[cat]);
        this._dispatchUpdate(cat);
    },

    _dispatchUpdate(category) {
        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_catalog_updated', { detail: { category } }));
        }
    },

    // =========================================================================
    // الواجهة الموحدة الشاملة (6 أقسام) — تعمل مباشرة في المحاسب ومدير العيادة!
    // =========================================================================
    _studioTab: 'contracts',

    openMasterCatalogModal(defaultTab = 'contracts') {
        this._studioTab = defaultTab || 'contracts';
        let modal = document.getElementById('cm-master-studio-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cm-master-studio-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <!-- Header -->
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-600 text-white flex items-center justify-center text-xl shadow-md">⚙️</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">مركز التحكم الشامل: التعاقدات والخصم والتحصيل • الأسعار والإجراءات • الفحوصات • الجرد</h3>
                            <p class="text-[11px] text-slate-500">أي تعديل أو إضافة تحفظها هنا تسمّع لحظياً في السيستم بالكامل (الريسبشن + المحاسب + مدير العيادة + الطبيب)</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="CatalogManager._saveAllVisibleStudioRows()" class="btn-press px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md">💾 حفظ كل التعديلات</button>
                        <button type="button" onclick="document.getElementById('cm-master-studio-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                    </div>
                </div>

                <!-- 6 Tabs -->
                <div class="flex flex-wrap items-center gap-1.5 py-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <button type="button" id="cm-tab-contracts" onclick="CatalogManager._switchStudioTab('contracts')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-black">🏢 التعاقدات والخصم (<span id="cm-cnt-contracts">0</span>)</button>
                    <button type="button" id="cm-tab-sheet_procs" onclick="CatalogManager._switchStudioTab('sheet_procs')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-bold">🩺 أسعار إجراءات العيادة (<span id="cm-cnt-sheet_procs">0</span>)</button>
                    <button type="button" id="cm-tab-clinic_procs" onclick="CatalogManager._switchStudioTab('clinic_procs')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-bold">🏥 إجراءات التخصصات (<span id="cm-cnt-clinic_procs">0</span>)</button>
                    <button type="button" id="cm-tab-lab_tests" onclick="CatalogManager._switchStudioTab('lab_tests')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-bold">🔬 فحوصات التحاليل (<span id="cm-cnt-lab_tests">0</span>)</button>
                    <button type="button" id="cm-tab-rad_exams" onclick="CatalogManager._switchStudioTab('rad_exams')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-bold">🩻 فحوصات الأشعة (<span id="cm-cnt-rad_exams">0</span>)</button>
                    <button type="button" id="cm-tab-inventory" onclick="CatalogManager._switchStudioTab('inventory')" class="btn-press px-3 py-1.5 rounded-xl text-xs font-bold">📦 الجرد والمخزون (<span id="cm-cnt-inventory">0</span>)</button>
                </div>

                <!-- Search + Add New Button -->
                <div class="py-2.5 space-y-2.5 shrink-0">
                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                        <input type="text" id="cm-search-input" oninput="CatalogManager._renderStudioTable()" placeholder="🔍 ابحث بالاسم أو الكود أو الشركة أو الصنف..." class="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        <button type="button" onclick="CatalogManager._openStudioAddForm()" class="btn-press px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-sm">➕ <span id="cm-add-label">إضافة بند جديد</span></button>
                    </div>

                    <!-- Dynamic Add/Edit Form -->
                    <form id="cm-studio-form" onsubmit="CatalogManager._submitStudioForm(event)" class="hidden p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-3 text-xs">
                        <div class="flex items-center justify-between">
                            <h5 id="cm-form-title" class="font-black text-indigo-900 dark:text-indigo-200">➕ إضافة جديد</h5>
                            <button type="button" onclick="document.getElementById('cm-studio-form').classList.add('hidden')" class="text-slate-500 hover:text-rose-600 font-bold">✕ إغلاق</button>
                        </div>
                        <input type="hidden" id="cm-edit-id" value="">
                        <div id="cm-form-fields" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"></div>
                        <div id="cm-contract-live-preview" class="hidden p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-800 dark:text-emerald-300"></div>
                        <div class="flex justify-end gap-2">
                            <button type="button" onclick="document.getElementById('cm-studio-form').classList.add('hidden')" class="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 font-bold">إلغاء</button>
                            <button type="submit" class="btn-press px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">💾 حفظ وتعميم على السيستم</button>
                        </div>
                    </form>
                </div>

                <!-- Table -->
                <div class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead id="cm-thead" class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700"></thead>
                        <tbody id="cm-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>

                <!-- Footer -->
                <div class="pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
                    <span>💡 عدّل القيم أو النسب أو الأسعار مباشرة داخل الجدول ثم اضغط «💾 حفظ» أو «💾 حفظ كل التعديلات» بالأعلى ليسمّع في كل الشاشات فوراً.</span>
                    <button type="button" onclick="CatalogManager._resetStudioTabDefaults()" class="text-rose-600 hover:underline font-bold">↺ استعادة الافتراضي لهذا القسم</button>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        this._switchStudioTab(this._studioTab);
    },

    _refreshStudioCounts() {
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('cm-cnt-contracts', this.getContracts().length);
        set('cm-cnt-sheet_procs', this.getSheetProcedures().length);
        set('cm-cnt-clinic_procs', this.getClinicProcedures().length);
        set('cm-cnt-lab_tests', this.getLabTests().length);
        set('cm-cnt-rad_exams', this.getRadiologyExams().length);
        set('cm-cnt-inventory', this.getInventory().length);
    },

    _switchStudioTab(tab) {
        this._studioTab = tab;
        const tabs = ['contracts', 'sheet_procs', 'clinic_procs', 'lab_tests', 'rad_exams', 'inventory'];
        tabs.forEach(t => {
            const btn = document.getElementById(`cm-tab-${t}`);
            if (!btn) return;
            btn.className = t === tab
                ? 'btn-press px-3 py-1.5 rounded-xl text-xs font-black bg-indigo-600 text-white shadow-sm'
                : 'btn-press px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200';
        });
        const labels = {
            contracts: 'إضافة تعاقد شركة / تأمين جديد',
            sheet_procs: 'إضافة إجراء وسعر جديد للعيادة',
            clinic_procs: 'إضافة إجراء تخصصي جديد',
            lab_tests: 'إضافة تحليل طبي جديد',
            rad_exams: 'إضافة فحص أشعة جديد',
            inventory: 'إضافة صنف جرد ومخزون جديد'
        };
        const lbl = document.getElementById('cm-add-label');
        if (lbl) lbl.textContent = labels[tab] || 'إضافة جديد';
        const sEl = document.getElementById('cm-search-input');
        if (sEl) sEl.value = '';
        document.getElementById('cm-studio-form')?.classList.add('hidden');
        this._refreshStudioCounts();
        this._renderStudioTable();
    },

    _updateContractPreviewInForm() {
        const box = document.getElementById('cm-contract-live-preview');
        if (!box) return;
        const disc = Number(document.getElementById('cm-f-disc')?.value || 0);
        const copay = Number(document.getElementById('cm-f-copay')?.value || 0);
        const split = this.calculateContractSplit(400, { discount_percentage: disc, patient_copay_percentage: copay });
        box.classList.remove('hidden');
        box.textContent = `📊 مثال توضيحي على جلسة بـ 400 ج.م: خصم (${disc}%) = ${split.discount} ج.م ← الصافي ${split.netAfterDiscount} ج.م ← تحصيل المريض (${copay}%) = ${split.patientPay} ج.م | مطالبة الشركة (${100 - copay}%) = ${split.companyClaim} ج.م`;
    },

    _openStudioAddForm(editId = '') {
        const form = document.getElementById('cm-studio-form');
        const fields = document.getElementById('cm-form-fields');
        const idInput = document.getElementById('cm-edit-id');
        const title = document.getElementById('cm-form-title');
        const preview = document.getElementById('cm-contract-live-preview');
        if (!form || !fields) return;
        if (idInput) idInput.value = editId || '';
        if (preview) preview.classList.add('hidden');

        const tab = this._studioTab;
        let item = null;
        if (editId) {
            if (tab === 'contracts') item = this.getContracts().find(x => x.id === editId);
            else if (tab === 'sheet_procs') item = this.getSheetProcedures().find(x => x.id === editId);
            else if (tab === 'clinic_procs') item = this.getClinicProcedures().find(x => x.id === editId || x.code === editId);
            else if (tab === 'lab_tests') item = this.getLabTests().find(x => x.key === editId || x.code === editId);
            else if (tab === 'rad_exams') item = this.getRadiologyExams().find(x => x.key === editId || x.id === editId || x.code === editId);
            else if (tab === 'inventory') item = this.getInventory().find(x => x.id === editId);
        }

        if (title) title.textContent = item ? `✏️ تعديل: ${item.name || item.label || item.name_ar}` : '➕ إضافة بند جديد';
        const esc = (v) => String(v ?? '').replace(/"/g, '&quot;');

        if (tab === 'contracts') {
            fields.innerHTML = `
                <div><label class="block text-[10px] font-bold mb-1">كود التعاقد</label><input id="cm-f-code" type="text" value="${esc(item?.code || '')}" placeholder="CORP-05" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div class="sm:col-span-2"><label class="block text-[10px] font-bold mb-1">اسم الشركة / النقابة / شركة التأمين *</label><input id="cm-f-name" type="text" required value="${esc(item?.name || '')}" placeholder="مثال: شركة بوبا للتأمين الطبي..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">الحالة</label><select id="cm-f-status" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"><option value="active" ${item?.status !== 'inactive' ? 'selected' : ''}>✅ نشط ومفعّل</option><option value="inactive" ${item?.status === 'inactive' ? 'selected' : ''}>⛔ موقوف</option></select></div>
                <div><label class="block text-[10px] font-bold mb-1">نسبة الخصم (%) *</label><input id="cm-f-disc" type="number" min="0" max="100" required value="${item?.discount_percentage ?? 20}" oninput="CatalogManager._updateContractPreviewInForm()" class="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white dark:bg-slate-900 font-mono font-black text-amber-700"></div>
                <div><label class="block text-[10px] font-bold mb-1">نسبة تحصيل المريض / التحمل (%) *</label><input id="cm-f-copay" type="number" min="0" max="100" required value="${item?.patient_copay_percentage ?? 20}" oninput="CatalogManager._updateContractPreviewInForm()" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-black text-emerald-700"></div>
                <div><label class="block text-[10px] font-bold mb-1">دورة التحصيل من الشركة (يوم)</label><input id="cm-f-days" type="number" min="0" value="${item?.collection_days ?? 30}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">سقف الائتمان (ج.م)</label><input id="cm-f-limit" type="number" min="0" value="${item?.credit_limit ?? 50000}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div class="sm:col-span-2 lg:col-span-4"><label class="block text-[10px] font-bold mb-1">شروط التعاقد وملاحظات التحصيل</label><input id="cm-f-notes" type="text" value="${esc(item?.notes || '')}" placeholder="مثال: يتطلب خطاب تحويل وموافقة مسبقة..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
            `;
            this._updateContractPreviewInForm();
        } else if (tab === 'sheet_procs') {
            fields.innerHTML = `
                <div class="sm:col-span-2"><label class="block text-[10px] font-bold mb-1">اسم الإجراء / الجلسة *</label><input id="cm-f-name" type="text" required value="${esc(item?.label || '')}" placeholder="مثال: جلسة علاج طبيعي / ليزر / كشف..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">السعر اليدوي (ج.م — اختياري / 0 = إدخال عند الحجز)</label><input id="cm-f-price" type="number" min="0" value="${item?.defaultPrice ?? ''}" placeholder="يُضاف يدوياً" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-black text-emerald-700"></div>
                <div><label class="block text-[10px] font-bold mb-1">التصنيف</label><input id="cm-f-cat" type="text" value="${esc(item?.category || 'إجراء عيادة')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
            `;
        } else if (tab === 'clinic_procs') {
            fields.innerHTML = `
                <div><label class="block text-[10px] font-bold mb-1">الكود</label><input id="cm-f-code" type="text" value="${esc(item?.code || '')}" placeholder="PROC-100" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">اسم الإجراء بالعربي *</label><input id="cm-f-name" type="text" required value="${esc(item?.name_ar || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">السعر اليدوي (ج.م — اختياري)</label><input id="cm-f-price" type="number" min="0" value="${item?.fee ?? ''}" placeholder="يُضاف يدوياً" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                <div><label class="block text-[10px] font-bold mb-1">نسبة الطبيب (%)</label><input id="cm-f-comm" type="number" min="0" max="100" value="${item?.doctor_commission_rate ?? 35}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
            `;
        } else if (tab === 'lab_tests') {
            fields.innerHTML = `
                <div><label class="block text-[10px] font-bold mb-1">كود التحليل</label><input id="cm-f-code" type="text" value="${esc(item?.code || '')}" placeholder="LAB-205" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">اسم التحليل *</label><input id="cm-f-name" type="text" required value="${esc(item?.name_ar || item?.name || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">السعر (ج.م) *</label><input id="cm-f-price" type="number" min="0" required value="${item?.price ?? 250}" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                <div><label class="block text-[10px] font-bold mb-1">شروط التحضير / الأنبوبة</label><input id="cm-f-prep" type="text" value="${esc(item?.prep || 'لا يشترط الصيام')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
            `;
        } else if (tab === 'rad_exams') {
            const mods = ['X-Ray', 'CT', 'MRI', 'Ultrasound', 'Fluoroscopy', 'Mammography', 'DEXA', 'PET-CT', 'Dental X-Ray'];
            fields.innerHTML = `
                <div><label class="block text-[10px] font-bold mb-1">كود الفحص</label><input id="cm-f-code" type="text" value="${esc(item?.code || '')}" placeholder="RAD-180" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">اسم فحص الأشعة *</label><input id="cm-f-name" type="text" required value="${esc(item?.name_ar || item?.name || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">الجهاز</label><select id="cm-f-mod" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">${mods.map(m => `<option value="${m}" ${item?.modality === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
                <div><label class="block text-[10px] font-bold mb-1">الصبغة والسعر (ج.م) *</label><div class="flex gap-1"><select id="cm-f-contrast" class="px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"><option value="no" ${!item?.contrast ? 'selected' : ''}>بدون</option><option value="yes" ${item?.contrast ? 'selected' : ''}>💉 بصبغة</option></select><input id="cm-f-price" type="number" min="0" required value="${item?.price ?? 850}" class="w-full px-2 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-black"></div></div>
            `;
        } else if (tab === 'inventory') {
            fields.innerHTML = `
                <div><label class="block text-[10px] font-bold mb-1">كود الصنف</label><input id="cm-f-code" type="text" value="${esc(item?.code || '')}" placeholder="STK-007" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">اسم الصنف / المستلزم *</label><input id="cm-f-name" type="text" required value="${esc(item?.name || '')}" placeholder="مثال: جيل ألتراساوند / إبر جافة..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">الرصيد الحالي (الكمية) *</label><input id="cm-f-qty" type="number" min="0" required value="${item?.quantity ?? 10}" class="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                <div><label class="block text-[10px] font-bold mb-1">حد إعادة الطلب</label><input id="cm-f-min" type="number" min="0" value="${item?.min_qty ?? 5}" class="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">تكلفة الوحدة (ج.م)</label><input id="cm-f-price" type="number" min="0" value="${item?.unit_cost ?? 100}" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                <div><label class="block text-[10px] font-bold mb-1">تاريخ الصلاحية</label><input id="cm-f-exp" type="date" value="${esc(item?.expiry_date || '2027-12-31')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                <div><label class="block text-[10px] font-bold mb-1">التصنيف</label><input id="cm-f-cat" type="text" value="${esc(item?.category || 'مستهلكات طبية')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
                <div><label class="block text-[10px] font-bold mb-1">المورد</label><input id="cm-f-sup" type="text" value="${esc(item?.supplier || 'مورد العيادة')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
            `;
        }
        form.classList.remove('hidden');
    },

    _submitStudioForm(e) {
        if (e) e.preventDefault();
        const tab = this._studioTab;
        const editId = (document.getElementById('cm-edit-id')?.value || '').trim();
        const v = (id) => document.getElementById(id)?.value || '';

        if (tab === 'contracts') {
            this.upsertContract({
                id: editId || undefined,
                code: v('cm-f-code'), name: v('cm-f-name'),
                discount_percentage: Number(v('cm-f-disc')),
                patient_copay_percentage: Number(v('cm-f-copay')),
                collection_days: Number(v('cm-f-days')),
                credit_limit: Number(v('cm-f-limit')),
                status: v('cm-f-status'), notes: v('cm-f-notes')
            });
        } else if (tab === 'sheet_procs') {
            this.upsertSheetProcedure({ id: editId || undefined, label: v('cm-f-name'), defaultPrice: Number(v('cm-f-price')), category: v('cm-f-cat') });
        } else if (tab === 'clinic_procs') {
            this.upsertClinicProcedure({ id: editId || undefined, code: v('cm-f-code'), name_ar: v('cm-f-name'), fee: Number(v('cm-f-price')), doctor_commission_rate: Number(v('cm-f-comm')) });
        } else if (tab === 'lab_tests') {
            this.upsertLabTest({ key: editId || undefined, code: v('cm-f-code'), name_ar: v('cm-f-name'), price: Number(v('cm-f-price')), prep: v('cm-f-prep') });
        } else if (tab === 'rad_exams') {
            this.upsertRadiologyExam({ key: editId || undefined, id: editId || undefined, code: v('cm-f-code'), name_ar: v('cm-f-name'), modality: v('cm-f-mod'), contrast: v('cm-f-contrast') === 'yes', price: Number(v('cm-f-price')) });
        } else if (tab === 'inventory') {
            this.upsertInventoryItem({ id: editId || undefined, code: v('cm-f-code'), name: v('cm-f-name'), quantity: Number(v('cm-f-qty')), min_qty: Number(v('cm-f-min')), unit_cost: Number(v('cm-f-price')), expiry_date: v('cm-f-exp'), category: v('cm-f-cat'), supplier: v('cm-f-sup') });
        }

        document.getElementById('cm-studio-form')?.classList.add('hidden');
        this._refreshStudioCounts();
        this._renderStudioTable();
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم الحفظ والتعميم الفوري على كافة شاشات السيستم!', 'success');
    },

    _renderStudioTable() {
        const thead = document.getElementById('cm-thead');
        const tbody = document.getElementById('cm-tbody');
        if (!thead || !tbody) return;
        const tab = this._studioTab;
        const q = (document.getElementById('cm-search-input')?.value || '').toLowerCase().trim();
        const esc = (s) => String(s ?? '').replace(/"/g, '&quot;');

        if (tab === 'contracts') {
            thead.innerHTML = `<tr><th class="py-2.5 px-2.5">الكود</th><th class="py-2.5 px-2.5">الشركة / الجهة المتعاقدة</th><th class="py-2.5 px-2 w-24">الخصم %</th><th class="py-2.5 px-2 w-28">تحصيل المريض %</th><th class="py-2.5 px-2 w-24">مطالبة الشركة %</th><th class="py-2.5 px-2 w-24">دورة التحصيل</th><th class="py-2.5 px-2 text-center w-44">حفظ / تعديل / حذف</th></tr>`;
            const list = this.getContracts().filter(c => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q));
            tbody.innerHTML = list.map(c => `
                <tr data-cm-id="${esc(c.id)}" class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td class="py-2 px-2.5 font-mono font-bold text-purple-600">${esc(c.code)}</td>
                    <td class="py-2 px-2.5"><input type="text" data-f="name" value="${esc(c.name)}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"></td>
                    <td class="py-2 px-2"><input type="number" min="0" max="100" data-f="disc" value="${c.discount_percentage}" class="w-full px-2 py-1 rounded-lg border border-amber-300 bg-amber-50/40 dark:bg-slate-950 font-mono font-black text-amber-700 text-xs"></td>
                    <td class="py-2 px-2"><input type="number" min="0" max="100" data-f="copay" value="${c.patient_copay_percentage}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td>
                    <td class="py-2 px-2 font-mono font-black text-purple-700 dark:text-purple-300 text-center">${Math.max(0, 100 - c.patient_copay_percentage)}%</td>
                    <td class="py-2 px-2"><input type="number" min="0" data-f="days" value="${c.collection_days || 30}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"></td>
                    <td class="py-2 px-2 text-center"><div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="CatalogManager._saveStudioRow('contracts','${esc(c.id)}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button>
                        <button type="button" onclick="CatalogManager._openStudioAddForm('${esc(c.id)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button>
                        <button type="button" onclick="CatalogManager._deleteStudioRow('contracts','${esc(c.id)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button>
                    </div></td>
                </tr>`).join('') || `<tr><td colspan="7" class="py-8 text-center text-slate-400">لا توجد تعاقدات مطابقة</td></tr>`;
            return;
        }

        if (tab === 'inventory') {
            thead.innerHTML = `<tr><th class="py-2.5 px-2.5">الكود</th><th class="py-2.5 px-2.5">الصنف والمستلزم الطبي</th><th class="py-2.5 px-2 w-24">الرصيد الحالي</th><th class="py-2.5 px-2 w-24">حد الطلب</th><th class="py-2.5 px-2 w-28">تكلفة الوحدة</th><th class="py-2.5 px-2 w-28">الصلاحية</th><th class="py-2.5 px-2 text-center w-44">حفظ / تعديل / حذف</th></tr>`;
            const list = this.getInventory().filter(it => !q || it.name.toLowerCase().includes(q) || it.code.toLowerCase().includes(q) || it.category.toLowerCase().includes(q));
            tbody.innerHTML = list.map(it => {
                const isLow = it.quantity <= it.min_qty;
                return `
                <tr data-cm-id="${esc(it.id)}" class="${isLow ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''} hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td class="py-2 px-2.5 font-mono font-bold text-indigo-600">${esc(it.code)}</td>
                    <td class="py-2 px-2.5"><input type="text" data-f="name" value="${esc(it.name)}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs">${isLow ? '<span class="text-[9px] text-rose-600 font-black">⚠️ قارب على النفاد</span>' : ''}</td>
                    <td class="py-2 px-2"><input type="number" min="0" data-f="qty" value="${it.quantity}" class="w-full px-2 py-1 rounded-lg border ${isLow ? 'border-rose-400 text-rose-700' : 'border-sky-300 text-sky-700'} bg-white dark:bg-slate-950 font-mono font-black text-xs"></td>
                    <td class="py-2 px-2"><input type="number" min="0" data-f="min" value="${it.min_qty}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"></td>
                    <td class="py-2 px-2"><input type="number" min="0" data-f="price" value="${it.unit_cost}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td>
                    <td class="py-2 px-2 font-mono text-[11px] text-slate-500">${esc(it.expiry_date || '—')}</td>
                    <td class="py-2 px-2 text-center"><div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="CatalogManager._saveStudioRow('inventory','${esc(it.id)}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button>
                        <button type="button" onclick="CatalogManager._openStudioAddForm('${esc(it.id)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button>
                        <button type="button" onclick="CatalogManager._deleteStudioRow('inventory','${esc(it.id)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button>
                    </div></td>
                </tr>`;
            }).join('') || `<tr><td colspan="7" class="py-8 text-center text-slate-400">لا توجد أصناف مخزون مطابقة</td></tr>`;
            return;
        }

        if (tab === 'sheet_procs') {
            thead.innerHTML = `<tr><th class="py-2.5 px-3">اسم الإجراء / الجلسة</th><th class="py-2.5 px-3">التصنيف</th><th class="py-2.5 px-3 w-32">السعر (ج.م)</th><th class="py-2.5 px-3 text-center w-48">حفظ / تعديل / حذف</th></tr>`;
            const list = this.getSheetProcedures().filter(p => !q || p.label.toLowerCase().includes(q));
            tbody.innerHTML = list.map(p => `
                <tr data-cm-id="${esc(p.id)}">
                    <td class="py-2 px-3"><input type="text" data-f="name" value="${esc(p.label)}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"></td>
                    <td class="py-2 px-3"><input type="text" data-f="cat" value="${esc(p.category || '')}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"></td>
                    <td class="py-2 px-3"><input type="number" min="0" data-f="price" value="${p.defaultPrice}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td>
                    <td class="py-2 px-3 text-center"><div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="CatalogManager._saveStudioRow('sheet_procs','${esc(p.id)}')" class="btn-press px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button>
                        <button type="button" onclick="CatalogManager._openStudioAddForm('${esc(p.id)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button>
                        <button type="button" onclick="CatalogManager._deleteStudioRow('sheet_procs','${esc(p.id)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button>
                    </div></td>
                </tr>`).join('');
            return;
        }

        if (tab === 'clinic_procs') {
            thead.innerHTML = `<tr><th class="py-2.5 px-2.5 w-24">الكود</th><th class="py-2.5 px-2.5">اسم الإجراء التخصصي</th><th class="py-2.5 px-2 w-28">السعر (ج.م)</th><th class="py-2.5 px-2 w-24">نسبة الطبيب %</th><th class="py-2.5 px-2 text-center w-44">حفظ / تعديل / حذف</th></tr>`;
            const list = this.getClinicProcedures().filter(p => !q || (p.name_ar || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q)).slice(0, 120);
            tbody.innerHTML = list.map(p => {
                const rid = p.id || p.code;
                return `<tr data-cm-id="${esc(rid)}"><td class="py-2 px-2.5 font-mono font-bold text-indigo-600">${esc(p.code || rid)}</td><td class="py-2 px-2.5"><input type="text" data-f="name" value="${esc(p.name_ar || '')}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"></td><td class="py-2 px-2"><input type="number" min="0" data-f="price" value="${p.fee || 0}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td><td class="py-2 px-2"><input type="number" min="0" max="100" data-f="comm" value="${p.doctor_commission_rate ?? 35}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"></td><td class="py-2 px-2 text-center"><div class="flex items-center justify-center gap-1"><button type="button" onclick="CatalogManager._saveStudioRow('clinic_procs','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button><button type="button" onclick="CatalogManager._openStudioAddForm('${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button><button type="button" onclick="CatalogManager._deleteStudioRow('clinic_procs','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button></div></td></tr>`;
            }).join('');
            return;
        }

        if (tab === 'lab_tests') {
            thead.innerHTML = `<tr><th class="py-2.5 px-2.5 w-24">الكود</th><th class="py-2.5 px-2.5">اسم التحليل الطبي</th><th class="py-2.5 px-2 w-28">السعر (ج.م)</th><th class="py-2.5 px-2 text-center w-44">حفظ / تعديل / حذف</th></tr>`;
            const list = this.getLabTests().filter(t => !q || (t.name_ar || t.name || '').toLowerCase().includes(q) || (t.code || '').toLowerCase().includes(q)).slice(0, 120);
            tbody.innerHTML = list.map(t => {
                const rid = t.key || t.code;
                return `<tr data-cm-id="${esc(rid)}"><td class="py-2 px-2.5 font-mono font-bold text-cyan-600">${esc(t.code || rid)}</td><td class="py-2 px-2.5"><input type="text" data-f="name" value="${esc(t.name_ar || t.name || '')}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"></td><td class="py-2 px-2"><input type="number" min="0" data-f="price" value="${t.price || 0}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td><td class="py-2 px-2 text-center"><div class="flex items-center justify-center gap-1"><button type="button" onclick="CatalogManager._saveStudioRow('lab_tests','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button><button type="button" onclick="CatalogManager._openStudioAddForm('${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button><button type="button" onclick="CatalogManager._deleteStudioRow('lab_tests','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button></div></td></tr>`;
            }).join('');
            return;
        }

        // rad_exams
        thead.innerHTML = `<tr><th class="py-2.5 px-2.5 w-24">الكود</th><th class="py-2.5 px-2.5">اسم فحص الأشعة</th><th class="py-2.5 px-2 w-24">الجهاز</th><th class="py-2.5 px-2 w-28">الصبغة</th><th class="py-2.5 px-2 w-28">السعر (ج.م)</th><th class="py-2.5 px-2 text-center w-44">حفظ / تعديل / حذف</th></tr>`;
        const list = this.getRadiologyExams().filter(r => !q || (r.name_ar || r.name || '').toLowerCase().includes(q) || (r.code || '').toLowerCase().includes(q) || (r.modality || '').toLowerCase().includes(q)).slice(0, 120);
        tbody.innerHTML = list.map(r => {
            const rid = r.key || r.id || r.code;
            return `<tr data-cm-id="${esc(rid)}"><td class="py-2 px-2.5 font-mono font-bold text-purple-600">${esc(r.code || rid)}</td><td class="py-2 px-2.5"><input type="text" data-f="name" value="${esc(r.name_ar || r.name || '')}" class="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"></td><td class="py-2 px-2 font-mono text-[11px]">${esc(r.modality || 'X-Ray')}</td><td class="py-2 px-2"><select data-f="contrast" class="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white dark:bg-slate-950 text-[11px] font-bold"><option value="no" ${!r.contrast ? 'selected' : ''}>بدون صبغة</option><option value="yes" ${r.contrast ? 'selected' : ''}>💉 بصبغة</option></select></td><td class="py-2 px-2"><input type="number" min="0" data-f="price" value="${r.price || 0}" class="w-full px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50/40 dark:bg-slate-950 font-mono font-black text-emerald-700 text-xs"></td><td class="py-2 px-2 text-center"><div class="flex items-center justify-center gap-1"><button type="button" onclick="CatalogManager._saveStudioRow('rad_exams','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">💾 حفظ</button><button type="button" onclick="CatalogManager._openStudioAddForm('${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-sky-100 text-sky-800 text-[10px] font-bold">✏️</button><button type="button" onclick="CatalogManager._deleteStudioRow('rad_exams','${esc(rid)}')" class="btn-press px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">🗑️</button></div></td></tr>`;
        }).join('');
    },

    _saveStudioRow(tab, id, silent = false) {
        const row = document.querySelector(`#cm-tbody tr[data-cm-id="${CSS && CSS.escape ? CSS.escape(id) : id}"]`);
        if (!row) return false;
        const g = (f) => { const el = row.querySelector(`[data-f="${f}"]`); return el ? el.value : null; };

        if (tab === 'contracts') {
            const ex = this.getContracts().find(x => x.id === id);
            if (!ex) return false;
            this.upsertContract({ ...ex, name: g('name') || ex.name, discount_percentage: Number(g('disc') ?? ex.discount_percentage), patient_copay_percentage: Number(g('copay') ?? ex.patient_copay_percentage), collection_days: Number(g('days') ?? ex.collection_days) });
        } else if (tab === 'inventory') {
            const ex = this.getInventory().find(x => x.id === id);
            if (!ex) return false;
            this.upsertInventoryItem({ ...ex, name: g('name') || ex.name, quantity: Number(g('qty') ?? ex.quantity), min_qty: Number(g('min') ?? ex.min_qty), unit_cost: Number(g('price') ?? ex.unit_cost) });
        } else if (tab === 'sheet_procs') {
            const ex = this.getSheetProcedures().find(x => x.id === id);
            if (!ex) return false;
            this.upsertSheetProcedure({ ...ex, label: g('name') || ex.label, category: g('cat') ?? ex.category, defaultPrice: Number(g('price') ?? ex.defaultPrice) });
        } else if (tab === 'clinic_procs') {
            const ex = this.getClinicProcedures().find(x => x.id === id || x.code === id);
            if (!ex) return false;
            this.upsertClinicProcedure({ ...ex, name_ar: g('name') || ex.name_ar, fee: Number(g('price') ?? ex.fee), doctor_commission_rate: Number(g('comm') ?? ex.doctor_commission_rate) });
        } else if (tab === 'lab_tests') {
            const ex = this.getLabTests().find(x => x.key === id || x.code === id);
            if (!ex) return false;
            this.upsertLabTest({ ...ex, name_ar: g('name') || ex.name_ar, price: Number(g('price') ?? ex.price) });
        } else if (tab === 'rad_exams') {
            const ex = this.getRadiologyExams().find(x => x.key === id || x.id === id || x.code === id);
            if (!ex) return false;
            this.upsertRadiologyExam({ ...ex, name_ar: g('name') || ex.name_ar, contrast: g('contrast') === 'yes', price: Number(g('price') ?? ex.price) });
        }
        if (!silent) {
            this._refreshStudioCounts();
            if (tab === 'contracts' || tab === 'inventory') this._renderStudioTable();
            if (typeof Utils !== 'undefined') Utils.showToast('💾 تم حفظ التعديل وتعميمه فوراً على السيستم!', 'success');
        }
        return true;
    },

    _saveAllVisibleStudioRows() {
        let count = 0;
        document.querySelectorAll('#cm-tbody tr[data-cm-id]').forEach(tr => {
            const id = tr.getAttribute('data-cm-id');
            if (id && this._saveStudioRow(this._studioTab, id, true)) count++;
        });
        this._refreshStudioCounts();
        this._renderStudioTable();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم حفظ كافة التعديلات (${count} بند) وتعميمها على كل شاشات السيستم!`, 'success');
    },

    _deleteStudioRow(tab, id) {
        if (typeof confirm === 'function' && !confirm('هل أنت متأكد من حذف هذا البند نهائياً؟')) return;
        if (tab === 'contracts') this.deleteContract(id);
        else if (tab === 'inventory') this.deleteInventoryItem(id);
        else if (tab === 'sheet_procs') this.deleteSheetProcedure(id);
        else if (tab === 'clinic_procs') this.deleteClinicProcedure(id);
        else if (tab === 'lab_tests') this.deleteLabTest(id);
        else if (tab === 'rad_exams') this.deleteRadiologyExam(id);
        this._refreshStudioCounts();
        this._renderStudioTable();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم الحذف وتحديث السيستم بنجاح', 'warning');
    },

    _resetStudioTabDefaults() {
        if (typeof confirm === 'function' && !confirm('هل تريد استعادة البيانات الافتراضية لهذا القسم؟')) return;
        this.resetCategoryToDefaults(this._studioTab);
        this._refreshStudioCounts();
        this._renderStudioTable();
        if (typeof Utils !== 'undefined') Utils.showToast('↺ تمت الاستعادة بنجاح', 'info');
    }
};

if (typeof window !== 'undefined') {
    window.CatalogManager = CatalogManager;
    CatalogManager.syncToRuntimeGlobals();
}
