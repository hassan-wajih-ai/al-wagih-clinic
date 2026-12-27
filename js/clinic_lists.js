/**
 * نظام قوائم العيادات الأسبوعية (السبت ← الخميس) وحجز الكشف والمتابعة والجلسات برقم ID المريض
 * Al Wagih / Physio Expert Weekly Clinic Rosters & Patient ID Engine
 *
 * يدعم:
 * 1. قائمة حجز كشف ومتابعة (exam_followup) وقائمة حجز جلسات (sessions)
 * 2. إنشاء عيادة لأي طبيب في أي يوم من السبت إلى الخميس
 * 3. توليد رقم ID دائم ومميز لكل مريض (PID-xxxx) والبحث السريع في دليل المرضى
 * 4. تأكيد الحجز وطباعة الإيصال والتسميع المباشر في شيت جوجل (الورقة1)
 * 5. جلب اسم المريض ورقم الـ ID مباشرة في لوحة الطبيب لطباعة العلاج والتحاليل والأشعة والتقارير
 */

const ClinicLists = {
    CLINICS_KEY: 'alwagih_weekly_clinics_v1',
    DOCTORS_KEY: 'alwagih_doctors_registry_v1',
    PATIENTS_DIR_KEY: 'alwagih_patient_directory_v1',
    APPOINTMENTS_KEY: 'alwagih_appointments',
    CUSTOM_YEARS_KEY: 'alwagih_custom_years_v1',

    MONTHS_AR: [
        { num: 1, label: 'يناير (1)' },
        { num: 2, label: 'فبراير (2)' },
        { num: 3, label: 'مارس (3)' },
        { num: 4, label: 'أبريل (4)' },
        { num: 5, label: 'مايو (5)' },
        { num: 6, label: 'يونيو (6)' },
        { num: 7, label: 'يوليو (7)' },
        { num: 8, label: 'أغسطس (8)' },
        { num: 9, label: 'سبتمبر (9)' },
        { num: 10, label: 'أكتوبر (10)' },
        { num: 11, label: 'نوفمبر (11)' },
        { num: 12, label: 'ديسمبر (12)' }
    ],

    getAvailableYears() {
        const cur = new Date().getFullYear();
        const base = [];
        for (let y = Math.min(2025, cur - 1); y <= Math.max(2030, cur + 4); y++) base.push(y);
        let extra = [];
        try {
            extra = JSON.parse(localStorage.getItem(this.CUSTOM_YEARS_KEY) || '[]') || [];
        } catch (e) { extra = []; }
        return Array.from(new Set([...base, ...extra.map(Number).filter(n => n >= 2000 && n <= 2100)])).sort((a, b) => a - b);
    },

    addCustomYear(yr) {
        const y = parseInt(String(yr || '').trim(), 10);
        if (!y || y < 2000 || y > 2100) return { ok: false, error: 'يرجى إدخال سنة صحيحة بين 2000 و 2100' };
        let extra = [];
        try { extra = JSON.parse(localStorage.getItem(this.CUSTOM_YEARS_KEY) || '[]') || []; } catch (e) {}
        if (!extra.includes(y)) extra.push(y);
        try { localStorage.setItem(this.CUSTOM_YEARS_KEY, JSON.stringify(extra)); } catch (e) {}
        return { ok: true, year: y, years: this.getAvailableYears() };
    },

    getDaysInMonth(year, month) {
        const y = parseInt(year, 10) || new Date().getFullYear();
        const m = parseInt(month, 10);
        if (!m || m < 1 || m > 12) return 31;
        return new Date(y, m, 0).getDate();
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    WEEK_DAYS: [
        { key: 'sat', label: 'السبت', label_en: 'Saturday', jsDay: 6 },
        { key: 'sun', label: 'الأحد', label_en: 'Sunday', jsDay: 0 },
        { key: 'mon', label: 'الإثنين', label_en: 'Monday', jsDay: 1 },
        { key: 'tue', label: 'الثلاثاء', label_en: 'Tuesday', jsDay: 2 },
        { key: 'wed', label: 'الأربعاء', label_en: 'Wednesday', jsDay: 3 },
        { key: 'thu', label: 'الخميس', label_en: 'Thursday', jsDay: 4 }
    ],

    LIST_TYPES: {
        exam_followup: { key: 'exam_followup', label: 'قائمة حجز كشف ومتابعة', shortLabel: 'كشف ومتابعة', icon: '🩺', color: 'sky' },
        sessions: { key: 'sessions', label: 'قائمة حجز جلسات', shortLabel: 'جلسات', icon: '⚡', color: 'teal' }
    },

    getTodayDayKey() {
        const d = new Date().getDay();
        const found = this.WEEK_DAYS.find(w => w.jsDay === d);
        return found ? found.key : 'sat';
    },

    getDayInfo(dayKey) {
        if (dayKey === 'all') return { key: 'all', label: 'كل الأيام (يومياً)', label_en: 'Daily', jsDay: -1 };
        return this.WEEK_DAYS.find(w => w.key === dayKey) || this.WEEK_DAYS[0];
    },

    getDateForWeekDay(dayKey) {
        const info = this.getDayInfo(dayKey);
        const now = new Date();
        const diff = (info.jsDay - now.getDay() + 7) % 7;
        const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
        const y = target.getFullYear();
        const m = String(target.getMonth() + 1).padStart(2, '0');
        const dd = String(target.getDate()).padStart(2, '0');
        return `${y}-${m}-${dd}`;
    },

    getDoctorsRegistry() {
        try {
            const raw = localStorage.getItem(this._k(this.DOCTORS_KEY));
            if (raw !== null) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        // بداية نظيفة بدون أطباء تجريبيين — المستخدم يضيف أطباء مركزه بنفسه
        return [];
    },

    saveDoctorsRegistry(list) {
        try { localStorage.setItem(this._k(this.DOCTORS_KEY), JSON.stringify(list)); } catch (e) {}
        if (typeof SheetsSync !== 'undefined') {
            const d = this._extractDoctorArrays(list);
            SheetsSync.CLINIC_EXAM_DOCTORS = d.exam;
            SheetsSync.CLINIC_SUPERVISING_DOCTORS = d.sessions;
        }
        return list;
    },

    _extractDoctorArrays(list) {
        const exam = list.filter(d => d.type === 'exam' || d.type === 'both').map(d => d.name);
        const sessions = list.filter(d => d.type === 'sessions' || d.type === 'both').map(d => d.name);
        const all = Array.from(new Set(list.map(d => d.name)));
        return { exam: exam.length ? exam : all, sessions: sessions.length ? sessions : all, all };
    },

    upsertDoctor({ id, name, specialty, type, phone, notes }) {
        const cleanName = String(name || '').trim();
        if (!cleanName) return null;
        const list = this.getDoctorsRegistry();
        const idx = id ? list.findIndex(d => d.id === id) : list.findIndex(d => d.name === cleanName);
        const oldName = idx >= 0 ? list[idx].name : null;
        const rec = {
            id: id || (idx >= 0 ? list[idx].id : 'doc_' + Date.now()),
            name: cleanName,
            specialty: String(specialty || 'عيادة تخصصية').trim(),
            type: ['exam', 'sessions', 'both'].includes(type) ? type : 'both',
            phone: String(phone || '').trim(),
            notes: String(notes || '').trim()
        };
        if (idx >= 0) list[idx] = rec;
        else list.unshift(rec);
        this.saveDoctorsRegistry(list);

        // إذا تم تعديل اسم الطبيب نحدّثه تلقائياً في عياداته المرتبطة
        if (oldName && oldName !== cleanName) {
            const clinics = this.getClinics().map(c => c.doctorName === oldName ? { ...c, doctorName: cleanName, clinicTitle: c.clinicTitle.replace(oldName, cleanName) } : c);
            this.saveClinics(clinics);
        }
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'doctor_upsert', entity: 'doctor', entityId: rec.id, summary: `${idx >= 0 ? 'تعديل بيانات طبيب' : 'إضافة طبيب جديد'}: ${rec.name} (${rec.specialty})` });
        }
        return rec;
    },

    deleteDoctor(docId) {
        const list = this.getDoctorsRegistry();
        const target = list.find(d => d.id === docId);
        const next = list.filter(d => d.id !== docId);
        this.saveDoctorsRegistry(next);
        if (target && typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'doctor_delete', entity: 'doctor', entityId: docId, summary: `حذف طبيب من الدليل: ${target.name}` });
        }
        return next;
    },

    getAllDoctors() {
        return this._extractDoctorArrays(this.getDoctorsRegistry());
    },

    _buildDefaultClinics() {
        const examDocs = ['د. مؤمن البحيري', 'د. محمد جمال', 'د. مي فريد', 'د. بسمة عبد المطلب'];
        const sessionDocs = ['د. معتز علاء', 'د. أحمد محمد', 'د. مريم مصطفى', 'د. مريم علاء', 'د. منصور السعيد', 'د. عمر عصام', 'د. سلمى الشعراوي'];
        const clinics = [];

        this.WEEK_DAYS.forEach((day, idx) => {
            // عيادتان كشف ومتابعة يومياً
            const doc1 = examDocs[idx % examDocs.length];
            const doc2 = examDocs[(idx + 1) % examDocs.length];
            clinics.push({
                id: `cl_ex_${day.key}_1`,
                listType: 'exam_followup',
                dayKey: day.key,
                doctorName: doc1,
                clinicTitle: `عيادة كشف ومتابعة — ${doc1}`,
                timeRange: '12:00 م - 06:00 م',
                room: 'عيادة 1',
                capacity: 20
            });
            clinics.push({
                id: `cl_ex_${day.key}_2`,
                listType: 'exam_followup',
                dayKey: day.key,
                doctorName: doc2,
                clinicTitle: `عيادة كشف ومتابعة — ${doc2}`,
                timeRange: '05:00 م - 10:00 م',
                room: 'عيادة 2',
                capacity: 20
            });

            // عيادتان جلسات يومياً
            const sDoc1 = sessionDocs[idx % sessionDocs.length];
            const sDoc2 = sessionDocs[(idx + 2) % sessionDocs.length];
            clinics.push({
                id: `cl_ses_${day.key}_1`,
                listType: 'sessions',
                dayKey: day.key,
                doctorName: sDoc1,
                clinicTitle: `قائمة جلسات — ${sDoc1}`,
                timeRange: '10:00 ص - 04:00 م',
                room: 'قسم الجلسات أ',
                capacity: 25
            });
            clinics.push({
                id: `cl_ses_${day.key}_2`,
                listType: 'sessions',
                dayKey: day.key,
                doctorName: sDoc2,
                clinicTitle: `قائمة جلسات — ${sDoc2}`,
                timeRange: '04:00 م - 10:00 م',
                room: 'قسم الجلسات ب',
                capacity: 25
            });
        });

        return clinics;
    },

    getClinics() {
        try {
            const raw = localStorage.getItem(this._k(this.CLINICS_KEY));
            if (raw !== null) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        // بداية نظيفة بدون عيادات تجريبية — المستخدم ينشئ عياداته بنفسه
        return [];
    },

    saveClinics(list) {
        try {
            localStorage.setItem(this._k(this.CLINICS_KEY), JSON.stringify(list));
        } catch (e) {}
        return list;
    },

    createClinic({ listType, dayKey, doctorName, clinicTitle, timeRange, room, capacity }) {
        const list = this.getClinics();
        const typeKey = listType === 'sessions' ? 'sessions' : 'exam_followup';
        const dKey = (dayKey === 'all' || this.WEEK_DAYS.some(w => w.key === dayKey)) ? dayKey : 'all';
        const doc = String(doctorName || 'د. مؤمن البحيري').trim();
        const defaultTitle = typeKey === 'sessions' ? `قائمة جلسات — ${doc}` : `عيادة كشف ومتابعة — ${doc}`;

        const rec = {
            id: `cl_${typeKey}_${dKey}_${Date.now()}`,
            listType: typeKey,
            dayKey: dKey,
            doctorName: doc,
            clinicTitle: String(clinicTitle || defaultTitle).trim(),
            timeRange: String(timeRange || '12:00 م - 09:00 م').trim(),
            room: String(room || (typeKey === 'sessions' ? 'قسم الجلسات' : 'عيادة الكشف')).trim(),
            capacity: Math.max(1, Number(capacity || 20))
        };

        list.unshift(rec);
        this.saveClinics(list);
        // إضافة الطبيب تلقائياً لدليل الأطباء إن لم يكن موجوداً
        const docs = this.getDoctorsRegistry();
        if (!docs.some(d => d.name === doc)) {
            this.upsertDoctor({ name: doc, specialty: typeKey === 'sessions' ? 'جلسات وتأهيل' : 'كشف ومتابعة', type: typeKey === 'sessions' ? 'sessions' : 'exam' });
        }
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'clinic_create', entity: 'clinic', entityId: rec.id, summary: `إنشاء عيادة جديدة: ${rec.clinicTitle} (${this.getDayInfo(rec.dayKey).label})` });
        }
        return rec;
    },

    updateClinic(clinicId, { listType, dayKey, doctorName, clinicTitle, timeRange, room, capacity }) {
        const list = this.getClinics();
        const idx = list.findIndex(c => c.id === clinicId);
        if (idx === -1) return null;
        const typeKey = listType === 'sessions' ? 'sessions' : 'exam_followup';
        const dKey = (dayKey === 'all' || this.WEEK_DAYS.some(w => w.key === dayKey)) ? dayKey : list[idx].dayKey;
        const doc = String(doctorName || list[idx].doctorName).trim();
        const defaultTitle = typeKey === 'sessions' ? `قائمة جلسات — ${doc}` : `عيادة كشف ومتابعة — ${doc}`;
        list[idx] = {
            ...list[idx],
            listType: typeKey,
            dayKey: dKey,
            doctorName: doc,
            clinicTitle: String(clinicTitle || defaultTitle).trim(),
            timeRange: String(timeRange || list[idx].timeRange || '12:00 م - 09:00 م').trim(),
            room: String(room || list[idx].room || 'عيادة 1').trim(),
            capacity: Math.max(1, Number(capacity || list[idx].capacity || 20))
        };
        this.saveClinics(list);
        const docs = this.getDoctorsRegistry();
        if (!docs.some(d => d.name === doc)) {
            this.upsertDoctor({ name: doc, specialty: typeKey === 'sessions' ? 'جلسات وتأهيل' : 'كشف ومتابعة', type: typeKey === 'sessions' ? 'sessions' : 'exam' });
        }
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'clinic_update', entity: 'clinic', entityId: clinicId, summary: `تعديل عيادة: ${list[idx].clinicTitle} (${this.getDayInfo(dKey).label})` });
        }
        return list[idx];
    },

    deleteClinic(clinicId) {
        const list = this.getClinics().filter(c => c.id !== clinicId);
        this.saveClinics(list);
        return list;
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

    findMatchingClinic(doctorName = '', procedureName = '', dateStr = '', preferredListType = '') {
        const clinics = this.getClinics();
        if (!clinics.length) return null;
        const proc = String(procedureName || '');
        const isSessionProc = preferredListType === 'sessions' ||
            (!preferredListType && (proc.includes('جلس') || proc.includes('ليزر') || proc.includes('موجات') || proc.includes('تأهيل') || proc.includes('تنبيه')));
        const targetType = isSessionProc ? 'sessions' : 'exam_followup';

        let dayKey = '';
        if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            const jsDay = new Date(dateStr + 'T12:00:00').getDay();
            const foundDay = this.WEEK_DAYS.find(w => w.jsDay === jsDay);
            if (foundDay) dayKey = foundDay.key;
        }

        const normDoc = this._normAr(doctorName);
        const byType = clinics.filter(c => c.listType === targetType);
        const pool = byType.length ? byType : clinics;

        if (normDoc && dayKey) {
            const exact = pool.find(c => this._normAr(c.doctorName) === normDoc && (c.dayKey === dayKey || c.dayKey === 'all'));
            if (exact) return exact;
        }
        if (normDoc) {
            const docMatch = pool.find(c => this._normAr(c.doctorName) === normDoc || this._normAr(c.clinicTitle).includes(normDoc));
            if (docMatch) return docMatch;
        }
        if (dayKey) {
            const dayMatch = pool.find(c => c.dayKey === dayKey || c.dayKey === 'all');
            if (dayMatch) return dayMatch;
        }
        return pool[0];
    },

    // =========================================================================
    // دليل المرضى وتوليد رقم الـ ID المميز والدائم لكل مريض (PID-xxxx)
    // مربوط ثنائياً بسجل المرضى الموحد (PatientRegistry) لظهور كل المرضى المستوردين والمسجلين
    // =========================================================================
    getPatientDirectory() {
        const seen = new Map();
        const addEntry = (entry) => {
            const name = String(entry.name || '').trim();
            if (!name) return;
            const cleanPhone = String(entry.phone || '').replace(/[^\d]/g, '');
            const cleanNid = String(entry.national_id || '').replace(/[^\d]/g, '');
            const key = (cleanPhone.length >= 7) ? ('ph:' + cleanPhone) : (cleanNid.length >= 6 ? ('nid:' + cleanNid) : ('nm:' + this._normAr(name)));
            if (!seen.has(key)) {
                seen.set(key, {
                    patient_id: entry.patient_id || entry.id || '',
                    name,
                    phone: String(entry.phone || '').trim() || '—',
                    age: entry.age || '',
                    national_id: entry.national_id || '',
                    address: entry.address || '',
                    contract_type: entry.contract_type || 'cash',
                    company_name: entry.company_name || '',
                    allergies: entry.allergies || '',
                    chronic_diseases: entry.chronic_diseases || '',
                    source: entry.source || 'registry'
                });
            } else {
                const cur = seen.get(key);
                if (!cur.patient_id && (entry.patient_id || entry.id)) cur.patient_id = entry.patient_id || entry.id;
                if ((!cur.phone || cur.phone === '—') && entry.phone && entry.phone !== '—') cur.phone = entry.phone;
                if (!cur.age && entry.age) cur.age = entry.age;
                if (!cur.national_id && entry.national_id) cur.national_id = entry.national_id;
                if (!cur.address && entry.address) cur.address = entry.address;
                if (cur.contract_type !== 'company' && entry.contract_type === 'company') {
                    cur.contract_type = 'company';
                    cur.company_name = entry.company_name || cur.company_name;
                }
                if (!cur.allergies && entry.allergies) cur.allergies = entry.allergies;
                if (!cur.chronic_diseases && entry.chronic_diseases) cur.chronic_diseases = entry.chronic_diseases;
            }
        };

        // 1. الأولوية القصوى: قراءة كافة المرضى من «سجل المرضى الموحد» (بما فيها شيت الإكسل المرفوع)
        if (typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.getPatients === 'function') {
            try {
                const regPatients = PatientRegistry.getPatients() || [];
                for (let i = 0; i < regPatients.length; i++) {
                    const p = regPatients[i];
                    addEntry({
                        patient_id: p.id,
                        name: p.name,
                        phone: p.phone,
                        age: p.age,
                        national_id: p.national_id,
                        address: p.address,
                        contract_type: p.contract_type,
                        company_name: p.company_name,
                        allergies: p.allergies,
                        chronic_diseases: p.chronic_diseases,
                        source: 'registry'
                    });
                }
            } catch (e) {}
        }

        // 2. دليل المرضى السريع المحفوظ بالعيادات
        let dir = [];
        try {
            const raw = localStorage.getItem(this._k(this.PATIENTS_DIR_KEY));
            if (raw) dir = JSON.parse(raw) || [];
        } catch (e) { dir = []; }
        dir.forEach(p => addEntry({ ...p, source: 'directory' }));

        // 3. دمج المرضى المسجلين في الحجوزات السابقة
        const apts = this.getAllAppointments();
        let nextNum = 1001 + seen.size;
        apts.forEach(a => {
            const name = (a.patient ? a.patient.full_name : a.patient_name || '').trim();
            const phone = (a.patient ? a.patient.phone : a.patient_phone || '').trim();
            if (!name) return;
            addEntry({
                patient_id: a.patient_id || a.booking_code || ('PID-' + (nextNum++)),
                name,
                phone: phone || '—',
                age: a.patient_age || '',
                national_id: a.national_id || '',
                address: a.patient_address || '',
                contract_type: a.payment_type === 'corporate' ? 'company' : 'cash',
                company_name: a.contract_name || '',
                allergies: a.allergies || '',
                chronic_diseases: a.chronic_diseases || '',
                source: 'appointments'
            });
        });

        return Array.from(seen.values());
    },

    getOrCreatePatientId(name, phone, existingPid = '') {
        const cleanName = String(name || '').trim();
        const cleanPhone = String(phone || '').trim();
        const digitsPhone = cleanPhone.replace(/[^\d]/g, '');
        const dirKey = this._k(this.PATIENTS_DIR_KEY);
        let dir = [];
        try {
            const raw = localStorage.getItem(dirKey);
            if (raw) dir = JSON.parse(raw) || [];
        } catch (e) { dir = []; }

        // فحص سجل المرضى الموحد أولاً لمنع إنشاء ID مكرر لنفس المريض
        if (!existingPid && typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.getPatients === 'function') {
            try {
                const reg = PatientRegistry.getPatients() || [];
                const normN = this._normAr(cleanName);
                const regMatch = reg.find(p =>
                    (digitsPhone.length >= 7 && String(p.phone || '').replace(/[^\d]/g, '') === digitsPhone) ||
                    (normN && this._normAr(p.name) === normN)
                );
                if (regMatch && regMatch.id) existingPid = regMatch.id;
            } catch (e) {}
        }

        if (existingPid && existingPid.trim()) {
            const pid = existingPid.trim();
            if (!dir.some(p => p.patient_id === pid)) {
                dir.unshift({ patient_id: pid, name: cleanName, phone: cleanPhone || '—' });
                try { localStorage.setItem(dirKey, JSON.stringify(dir.slice(0, 2000))); } catch (e) {}
            }
            return pid;
        }

        const normN = this._normAr(cleanName);
        const match = dir.find(p =>
            (digitsPhone.length >= 7 && String(p.phone || '').replace(/[^\d]/g, '') === digitsPhone) ||
            (normN && this._normAr(p.name) === normN)
        );
        if (match) return match.patient_id;

        const maxNum = dir.reduce((max, p) => {
            const m = String(p.patient_id || '').match(/(\d+)$/);
            return m ? Math.max(max, parseInt(m[1], 10)) : max;
        }, 1000);

        const newPid = 'PID-' + (maxNum + 1);
        dir.unshift({ patient_id: newPid, name: cleanName, phone: cleanPhone || '—' });
        try { localStorage.setItem(dirKey, JSON.stringify(dir.slice(0, 2000))); } catch (e) {}
        return newPid;
    },

    searchPatients(query) {
        const rawQ = String(query || '').trim();
        const qNorm = this._normAr(rawQ);
        const qDigits = rawQ.replace(/[^\d]/g, '');
        const dir = this.getPatientDirectory();
        if (!qNorm) return dir.slice(0, 20);
        const results = [];
        for (let i = 0; i < dir.length; i++) {
            const p = dir[i];
            const hit =
                this._normAr(p.name).includes(qNorm) ||
                String(p.patient_id || '').toLowerCase().includes(qNorm) ||
                (qDigits.length >= 2 && (String(p.phone || '').replace(/[^\d]/g, '').includes(qDigits) || String(p.national_id || '').replace(/[^\d]/g, '').includes(qDigits))) ||
                String(p.phone || '').toLowerCase().includes(qNorm) ||
                this._normAr(p.company_name).includes(qNorm);
            if (hit) {
                results.push(p);
                if (results.length >= 25) break;
            }
        }
        return results;
    },

    // =========================================================================
    // الحجوزات المرتبطة بالعيادات الأسبوعية والمزامنة الفورية مع شيت جوجل
    // =========================================================================
    getAllAppointments() {
        try {
            const raw = localStorage.getItem(this._k(this.APPOINTMENTS_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        return [];
    },

    saveAllAppointments(list) {
        try {
            localStorage.setItem(this._k(this.APPOINTMENTS_KEY), JSON.stringify(list));
        } catch (e) {}
        return list;
    },

    getBookingsForClinic(clinicId, dateFilter = '', statusGroup = 'all') {
        const all = this.getAllAppointments();
        const targetClinic = this.getClinics().find(c => c.id === clinicId) || null;
        const normClinicDoc = targetClinic ? this._normAr(targetClinic.doctorName) : '';
        const cleanDate = String(dateFilter || '').trim().slice(0, 10);

        return all.filter(a => {
            if (!a || a.status === 'cancelled' || a.status === 'voided') return false;
            const explicitMatch = a.clinic_id === clinicId;
            let fallbackMatch = false;
            if (!explicitMatch && !a.clinic_id && targetClinic && normClinicDoc) {
                const aDoc = this._normAr(a.exam_doctor || a.doctor_name || a.supervising_doctor || '');
                const aType = a.list_type || (String(a.procedure_name || '').includes('جلس') ? 'sessions' : 'exam_followup');
                fallbackMatch = (aDoc === normClinicDoc && aType === targetClinic.listType);
            }
            if (!explicitMatch && !fallbackMatch) return false;

            const aDate = String(a.date || '').trim().slice(0, 10);
            if (cleanDate) {
                if (!aDate || aDate !== cleanDate) return false;
            }
            if (statusGroup === 'pending') return a.status === 'pending';
            if (statusGroup === 'confirmed') return a.status === 'confirmed' || a.status === 'in_progress' || a.status === 'completed';
            return true;
        });
    },

    async bookPatientIntoClinic(clinicId, payload) {
        const clinics = this.getClinics();
        const clinic = clinics.find(c => c.id === clinicId);
        if (!clinic) return null;

        const dayInfo = this.getDayInfo(clinic.dayKey);
        const typeInfo = this.LIST_TYPES[clinic.listType] || this.LIST_TYPES.exam_followup;
        // ضمان وجود تاريخ صالح دائماً (تاريخ اليوم المختار) حتى لا تختفي الحالة في تصفية يوم بيومه
        const rawDate = payload.date !== undefined ? String(payload.date || '').trim() : '';
        const dateVal = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : new Date().toISOString().split('T')[0];
        const patientName = String(payload.patient_name || '').trim();
        const patientPhone = String(payload.patient_phone || '').trim();
        let patientId = this.getOrCreatePatientId(patientName, patientPhone, payload.patient_id || '');

        // تسميع وحفظ فوري في «سجل المرضى الموحد» (PatientRegistry) لضمان التزامن الكامل في الاتجاهين
        const payLabel = payload.payment_method_label || 'كاش';
        const isCorp = payLabel.includes('تعاقد') || payload.payment_type === 'corporate';
        if (typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.upsertPatient === 'function' && patientName) {
            try {
                const regRes = PatientRegistry.upsertPatient({
                    id: patientId,
                    name: patientName,
                    age: payload.patient_age || '',
                    phone: patientPhone,
                    national_id: payload.national_id || '',
                    address: payload.patient_address || '',
                    contract_type: isCorp ? 'company' : 'cash',
                    company_name: isCorp ? (payload.contract_name || 'تعاقد شركة') : '',
                    allergies: payload.allergies || '',
                    chronic_diseases: payload.chronic_diseases || ''
                });
                if (regRes && regRes.patient && regRes.patient.id) {
                    patientId = regRes.patient.id;
                }
            } catch (e) {}
        }

        const existingInClinic = this.getBookingsForClinic(clinicId, dateVal);
        const queueOrder = existingInClinic.length + 1;

        const all = this.getAllAppointments();
        const nextCodeNum = 631 + all.filter(a => !a.from_google_sheet).length;
        const bookingCode = payload.booking_code || ('PE-2026-' + String(nextCodeNum).padStart(3, '0'));

        const amount = Math.max(0, Number(payload.amount || 0));
        const paid = payload.patient_paid_amount !== undefined ? Number(payload.patient_paid_amount) : amount;
        const remaining = Math.max(0, amount - paid);

        const isSessions = clinic.listType === 'sessions';
        const procName = payload.procedure_name || (isSessions ? 'جلسة' : 'كشف');

        const booking = {
            id: 'clb_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            booking_code: bookingCode,
            patient_id: patientId,
            queue_order: queueOrder,
            clinic_id: clinic.id,
            clinic_title: clinic.clinicTitle,
            clinic_day_key: clinic.dayKey,
            clinic_day_label: dayInfo.label,
            list_type: clinic.listType,
            list_type_label: typeInfo.shortLabel,
            date: dateVal,
            date_label: dateVal || 'تاريخ مفتوح (اختياري)',
            time_slot: payload.time_slot || '14:00',
            patient_name: patientName,
            patient_phone: patientPhone || '—',
            patient_age: payload.patient_age || '',
            patient_address: payload.patient_address || '',
            national_id: payload.national_id || '',
            allergies: payload.allergies || '',
            chronic_diseases: payload.chronic_diseases || '',
            doctor_name: clinic.doctorName,
            exam_doctor: isSessions ? (payload.exam_doctor || clinic.doctorName) : clinic.doctorName,
            supervising_doctor: isSessions ? clinic.doctorName : (payload.supervising_doctor || clinic.doctorName),
            procedure_name: procName,
            procedure_notes: `${procName} | ${typeInfo.shortLabel} (${dayInfo.label}) | ID: ${patientId}${payload.sessions_count ? ' | عدد الجلسات: ' + payload.sessions_count : ''}${payload.notes ? ' | ' + payload.notes : ''}`,
            sessions_count: payload.sessions_count ? Number(payload.sessions_count) : undefined,
            transferred_from_exam_id: payload.transferred_from_exam_id || undefined,
            amount,
            payment_type: isCorp ? 'corporate' : 'cash',
            payment_method_label: payLabel,
            contract_name: payload.contract_name || undefined,
            patient_paid_amount: paid,
            remaining_balance: remaining,
            company_claim_amount: isCorp ? amount : 0,
            status: payload.status || 'pending',
            admin_notes: `قائمة ${typeInfo.shortLabel} - ${dayInfo.label} - ${clinic.clinicTitle} - ID: ${patientId}`,
            sheet_synced: false,
            from_google_sheet: false
        };

        all.unshift(booking);
        this.saveAllAppointments(all);

        // تسميع مباشر في شيت جوجل: صفحة «حجز المواعيد» (ولو مؤكد يترحل لـ «الورقة1» أيضاً)
        let syncResult = { ok: false, queued: false };
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.syncCaseToSheet === 'function' && SheetsSync.canCurrentUserWrite()) {
            const actionName = booking.status === 'confirmed' ? 'confirm_booking' : 'book_appointment';
            syncResult = await SheetsSync.syncCaseToSheet(booking, actionName);
            const updatedAll = this.getAllAppointments();
            const idx = updatedAll.findIndex(x => x.id === booking.id);
            if (idx >= 0) {
                updatedAll[idx].sheet_synced = Boolean(syncResult && syncResult.synced);
                this.saveAllAppointments(updatedAll);
            }
        }

        return { booking, syncResult };
    },

    async confirmBooking(bookingId) {
        const all = this.getAllAppointments();
        const idx = all.findIndex(a => String(a.id) === String(bookingId) || String(a.booking_code) === String(bookingId));
        if (idx === -1) return null;

        const prof = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        all[idx].status = 'confirmed';
        all[idx].confirmed_by = prof ? (prof.full_name || prof.role_label) : 'الاستقبال';
        all[idx].confirmed_at = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        this.saveAllAppointments(all);

        // حفظ التعديل في overrides حتى لا يتأثر بسحب شيت جوجل
        try {
            const ovKey = this._k('alwagih_visit_overrides_v1');
            const ov = JSON.parse(localStorage.getItem(ovKey) || '{}') || {};
            ov[String(all[idx].id)] = { ...all[idx] };
            if (all[idx].booking_code) ov[String(all[idx].booking_code)] = { ...all[idx] };
            localStorage.setItem(ovKey, JSON.stringify(ov));
        } catch (e) {}

        let syncResult = { ok: false, queued: false };
        if (typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite()) {
            // تأكيد الحجز يسمّع في صفحتي «حجز المواعيد» (مؤكد + تم الترحيل) و«تاكيد الحجز »
            syncResult = await SheetsSync.syncCaseToSheet(all[idx], 'confirm_booking');
            all[idx].sheet_synced = Boolean(syncResult && syncResult.synced);
            this.saveAllAppointments(all);
        }
        return { booking: all[idx], syncResult };
    },

    /**
     * نقل مريض الكشف مباشرة إلى قائمة عمل الجلسات (Checkup -> Sessions Transfer)
     */
    async transferExamToSessions(sourceBookingId, targetClinicId, opts = {}) {
        const all = this.getAllAppointments();
        const srcIdx = all.findIndex(a => String(a.id) === String(sourceBookingId) || String(a.booking_code) === String(sourceBookingId));
        const src = srcIdx >= 0 ? all[srcIdx] : null;
        if (!src) return null;

        const sessionsClinics = this.getClinics().filter(c => c.listType === 'sessions');
        const chosenClinic = sessionsClinics.find(c => c.id === targetClinicId) || sessionsClinics[0];
        if (!chosenClinic) return null;

        const patientName = src.patient ? src.patient.full_name : (src.patient_name || '');
        const patientPhone = src.patient ? src.patient.phone : (src.patient_phone || '');
        const sessionsCount = Math.max(1, Number(opts.sessions_count || 1));
        const procLabel = String(opts.procedure_name || 'جلسة').trim();
        const fullProc = sessionsCount > 1 ? `${procLabel} (${sessionsCount} جلسات)` : procLabel;
        const amount = Math.max(0, Number(opts.amount || 0));

        const res = await this.bookPatientIntoClinic(chosenClinic.id, {
            date: opts.date !== undefined ? opts.date : '',
            patient_name: patientName,
            patient_phone: patientPhone,
            patient_id: src.patient_id || '',
            exam_doctor: src.exam_doctor || src.doctor_name || chosenClinic.doctorName,
            procedure_name: fullProc,
            sessions_count: sessionsCount,
            transferred_from_exam_id: src.id,
            amount,
            patient_paid_amount: opts.paid !== undefined ? Number(opts.paid) : amount,
            time_slot: opts.time_slot || src.time_slot || '14:00',
            payment_method_label: opts.payment_method_label || src.payment_method_label || 'كاش',
            contract_name: src.contract_name || '',
            notes: `محوّل من الكشف (${src.booking_code || src.id})${opts.notes ? ' — ' + opts.notes : ''}`,
            status: opts.status || 'pending'
        });

        if (res && res.booking) {
            const refreshed = this.getAllAppointments();
            const idx2 = refreshed.findIndex(a => String(a.id) === String(src.id));
            if (idx2 >= 0) {
                refreshed[idx2].transferred_to_sessions = true;
                refreshed[idx2].transferred_session_id = res.booking.id;
                refreshed[idx2].transferred_session_clinic = chosenClinic.clinicTitle;
                this.saveAllAppointments(refreshed);
            }
            if (typeof AuditLog !== 'undefined') {
                AuditLog.log({
                    action: 'transfer_to_sessions',
                    entity: 'appointment',
                    entityId: res.booking.booking_code || res.booking.id,
                    summary: `تحويل مريض الكشف (${patientName}) إلى قائمة الجلسات (${chosenClinic.clinicTitle}) — ${fullProc} • السعر: ${amount} ج.م`
                });
            }
        }
        return res;
    },

    async syncClinicRosterToSheet(clinicId, dateFilter = '') {
        const bookings = this.getBookingsForClinic(clinicId, dateFilter);
        if (!bookings.length) return { count: 0, synced: 0, queued: 0 };
        let synced = 0;
        let queued = 0;
        for (const b of bookings) {
            if (typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite()) {
                const act = (b.status === 'confirmed' || b.status === 'completed') ? 'confirm_booking' : 'book_appointment';
                const res = await SheetsSync.syncCaseToSheet(b, act);
                if (res && res.synced) synced++;
                else if (res && res.queued) queued++;
            }
        }
        return { count: bookings.length, synced, queued };
    }
};

if (typeof window !== 'undefined') {
    window.ClinicLists = ClinicLists;
}
