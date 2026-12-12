/**
 * مدير الأسعار والإجراءات والفحوصات الموحد (Unified Persistent Pricing & Catalog Manager)
 * يتيح لمدير العيادة:
 * - إضافة / تعديل / حذف / حفظ إجراءات وجلسات العيادة الأساسية وأسعارها (تظهر فوراً للريسبشن والمدير)
 * - إضافة / تعديل / حذف / حفظ إجراءات العيادات التخصصية وأسعارها ونسب الأطباء
 * - إضافة / تعديل / حذف / حفظ فحوصات التحاليل الطبية (LIS) وأسعارها
 * - إضافة / تعديل / حذف / حفظ فحوصات الأشعة التشخيصية (RIS) وأسعارها وحالة الصبغة
 */

const CatalogManager = {
    KEYS: {
        SHEET_PROCS: 'alwagih_managed_sheet_procs_v1',
        CLINIC_PROCS: 'alwagih_managed_clinic_procs_v1',
        LAB_TESTS: 'alwagih_managed_lab_tests_v1',
        RAD_EXAMS: 'alwagih_managed_rad_exams_v1'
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
    // 1. إجراءات العيادة والريسبشن الأساسية (Clinic & Sheet Procedures)
    // =========================================================================
    getSheetProcedures() {
        const stored = this._readJSON(this.KEYS.SHEET_PROCS);
        if (stored && stored.length > 0) return stored;

        const base = (typeof SheetsSync !== 'undefined' && Array.isArray(SheetsSync.STANDARD_PROCEDURES))
            ? SheetsSync.STANDARD_PROCEDURES.map((p, i) => ({
                id: 'sp_' + (i + 1),
                label: p.label,
                defaultPrice: Number(p.defaultPrice || 400),
                category: p.fromSheet ? 'إجراء شيت العيادة' : 'إجراء تأهيل وعلاج طبيعي',
                notes: p.notes || '',
                fromSheet: Boolean(p.fromSheet)
            }))
            : [
                { id: 'sp_1', label: 'جلسة', defaultPrice: 400, category: 'إجراء شيت العيادة', notes: '', fromSheet: true },
                { id: 'sp_2', label: 'كشف وجلسة', defaultPrice: 600, category: 'إجراء شيت العيادة', notes: '', fromSheet: true },
                { id: 'sp_3', label: 'كشف', defaultPrice: 300, category: 'إجراء شيت العيادة', notes: '', fromSheet: true }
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
        if (typeof SheetsSync !== 'undefined') {
            SheetsSync.STANDARD_PROCEDURES = clean;
        }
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
        const list = this.getSheetProcedures().filter(x => x.id !== id);
        return this.saveSheetProcedures(list);
    },

    // =========================================================================
    // 2. إجراءات العيادات التخصصية (Specialty Clinic Procedures)
    // =========================================================================
    getClinicProcedures() {
        const stored = this._readJSON(this.KEYS.CLINIC_PROCS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.clinicProcedures)) {
            return MedicalCatalog.clinicProcedures.map((p, i) => ({
                ...p,
                id: p.id || ('cp_' + (i + 1))
            }));
        }
        return [];
    },

    saveClinicProcedures(list) {
        this._writeJSON(this.KEYS.CLINIC_PROCS, list);
        if (typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.clinicProcedures = list;
        }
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
        const list = this.getClinicProcedures().filter(x => x.id !== id && x.code !== id);
        return this.saveClinicProcedures(list);
    },

    // =========================================================================
    // 3. فحوصات التحاليل الطبية (Lab Tests Catalog - LIS)
    // =========================================================================
    getLabTests() {
        const stored = this._readJSON(this.KEYS.LAB_TESTS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.labTests)) {
            return MedicalCatalog.labTests.map((t, i) => ({
                ...t,
                key: t.key || ('lab_' + (i + 1))
            }));
        }
        return [];
    },

    saveLabTests(list) {
        this._writeJSON(this.KEYS.LAB_TESTS, list);
        if (typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.labTests = list;
        }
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
        const list = this.getLabTests().filter(x => x.key !== keyOrCode && x.code !== keyOrCode);
        return this.saveLabTests(list);
    },

    // =========================================================================
    // 4. فحوصات الأشعة التشخيصية (Radiology Exams Catalog - RIS)
    // =========================================================================
    getRadiologyExams() {
        const stored = this._readJSON(this.KEYS.RAD_EXAMS);
        if (stored) return stored;
        if (typeof MedicalCatalog !== 'undefined' && Array.isArray(MedicalCatalog.radiologyExams)) {
            return MedicalCatalog.radiologyExams.map((r, i) => ({
                ...r,
                key: r.key || r.id || ('rad_' + (i + 1))
            }));
        }
        return [];
    },

    saveRadiologyExams(list) {
        this._writeJSON(this.KEYS.RAD_EXAMS, list);
        if (typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.radiologyExams = list;
        }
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
        const list = this.getRadiologyExams().filter(x => x.key !== keyOrCode && x.id !== keyOrCode && x.code !== keyOrCode);
        return this.saveRadiologyExams(list);
    },

    // مزامنة فورية عند تحميل الصفحة لتطبيق أي أسعار أو إجراءات محفوظة على الكتالوج والريسبشن والطبيب
    syncToRuntimeGlobals() {
        const sheetProcs = this._readJSON(this.KEYS.SHEET_PROCS);
        if (sheetProcs && sheetProcs.length > 0 && typeof SheetsSync !== 'undefined') {
            SheetsSync.STANDARD_PROCEDURES = sheetProcs;
        }
        const clinicProcs = this._readJSON(this.KEYS.CLINIC_PROCS);
        if (clinicProcs && typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.clinicProcedures = clinicProcs;
        }
        const labTests = this._readJSON(this.KEYS.LAB_TESTS);
        if (labTests && typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.labTests = labTests;
        }
        const radExams = this._readJSON(this.KEYS.RAD_EXAMS);
        if (radExams && typeof MedicalCatalog !== 'undefined') {
            MedicalCatalog.radiologyExams = radExams;
        }
    },

    resetCategoryToDefaults(cat) {
        if (cat === 'sheet_procs') localStorage.removeItem(this.KEYS.SHEET_PROCS);
        else if (cat === 'clinic_procs') localStorage.removeItem(this.KEYS.CLINIC_PROCS);
        else if (cat === 'lab_tests') localStorage.removeItem(this.KEYS.LAB_TESTS);
        else if (cat === 'rad_exams') localStorage.removeItem(this.KEYS.RAD_EXAMS);
        this._dispatchUpdate(cat);
    },

    _dispatchUpdate(category) {
        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_catalog_updated', { detail: { category } }));
        }
    }
};

if (typeof window !== 'undefined') {
    window.CatalogManager = CatalogManager;
    CatalogManager.syncToRuntimeGlobals();
}
