/**
 * المرحلة 1: محرك إدارة المرضى والملف الطبي الإلكتروني الشامل وباقات الجلسات (Patient EMR 360° v1.0)
 * - ملف موحّد لكل مريض (PID-xxxx) يجمع: العيادات + الأسنان + المعمل + الأشعة + التقارير
 * - التاريخ المرضي المزمن والحساسيات وفصيلة الدم مع تنبيهات طبية حمراء
 * - متابعة رصيد باقات الجلسات (مثال: 12 جلسة علاج طبيعي — خصم جلسة بضغطة زر)
 * - كشف الحساب المالي + زر متابعة يدوي عبر واتساب + طباعة الملف الشامل A4 باسم المركز
 */

const PatientEMR360 = {
    PROFILES_KEY: 'alwagih_patient_emr_profiles_v1',
    PACKAGES_KEY: 'alwagih_patient_session_packages_v1',
    _activePid: null,

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _center() {
        return (typeof CenterBranding !== 'undefined')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
    },

    getEmrProfilesMap() {
        try { return JSON.parse(localStorage.getItem(this._k(this.PROFILES_KEY)) || '{}'); } catch (e) { return {}; }
    },

    saveEmrProfilesMap(map) {
        try { localStorage.setItem(this._k(this.PROFILES_KEY), JSON.stringify(map)); } catch (e) {}
    },

    getEmrProfile(pid) {
        const map = this.getEmrProfilesMap();
        return map[pid] || {
            pid,
            nationalId: '',
            phone: '',
            fullName: '',
            bloodType: 'غير محدد',
            chronicDiseases: '',
            allergies: '',
            surgicalHistory: '',
            emergencyPhone: '',
            vipTag: '',
            notes: ''
        };
    },

    saveEmrProfile(pid, data) {
        const map = this.getEmrProfilesMap();
        map[pid] = { ...this.getEmrProfile(pid), ...data, pid, updatedAt: new Date().toISOString() };
        this.saveEmrProfilesMap(map);
        return map[pid];
    },

    /**
     * فحص منع التكرار الفوري برقم الموبايل أو الرقم القومي (14 رقم)
     */
    findDuplicatePatient({ phone = '', nationalId = '' } = {}) {
        const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
        const cleanNid = String(nationalId || '').replace(/[^\d]/g, '');
        if (cleanPhone.length < 7 && cleanNid.length < 6) return null;

        // 1. البحث في ملفات EMR المحفوظة
        const emrMap = this.getEmrProfilesMap();
        for (const [pid, rec] of Object.entries(emrMap)) {
            const pPhone = String(rec.phone || '').replace(/[^\d]/g, '');
            const pNid = String(rec.nationalId || '').replace(/[^\d]/g, '');
            if (cleanNid.length >= 6 && pNid && pNid === cleanNid) {
                return { matchedBy: 'nationalId', patient_id: pid, full_name: rec.fullName || '', phone: rec.phone || '', nationalId: rec.nationalId, emr: rec };
            }
            if (cleanPhone.length >= 7 && pPhone && pPhone === cleanPhone) {
                return { matchedBy: 'phone', patient_id: pid, full_name: rec.fullName || '', phone: rec.phone || '', nationalId: rec.nationalId || '', emr: rec };
            }
        }

        // 2. البحث في سجل الحجوزات بالفرع
        try {
            const appts = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]') || [];
            for (const a of appts) {
                const aPhone = String(a.patient_phone || a.patient?.phone || '').replace(/[^\d]/g, '');
                const aNid = String(a.national_id || '').replace(/[^\d]/g, '');
                if (cleanNid.length >= 6 && aNid && aNid === cleanNid) {
                    const pid = a.patient_id || '';
                    return { matchedBy: 'nationalId', patient_id: pid, full_name: a.patient_name || a.patient?.full_name || '', phone: a.patient_phone || '', nationalId: aNid, emr: pid ? this.getEmrProfile(pid) : {} };
                }
                if (cleanPhone.length >= 7 && aPhone && aPhone === cleanPhone) {
                    const pid = a.patient_id || '';
                    return { matchedBy: 'phone', patient_id: pid, full_name: a.patient_name || a.patient?.full_name || '', phone: a.patient_phone || '', nationalId: aNid || '', emr: pid ? this.getEmrProfile(pid) : {} };
                }
            }
        } catch (e) {}
        return null;
    },

    registerOrUpdateUnifiedPatient({ patientId = '', name = '', phone = '', nationalId = '', age = '', allergies = '', chronicDiseases = '' } = {}) {
        const existing = this.findDuplicatePatient({ phone, nationalId });
        const finalPid = patientId
            || (existing && existing.patient_id)
            || ((typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId) ? ClinicLists.getOrCreatePatientId(name, phone) : ('PID-' + String(Date.now()).slice(-6)));
        const cur = this.getEmrProfile(finalPid);
        const updated = this.saveEmrProfile(finalPid, {
            fullName: name || cur.fullName || '',
            phone: phone || cur.phone || '',
            nationalId: nationalId || cur.nationalId || '',
            age: age || cur.age || '',
            allergies: allergies !== '' ? allergies : (cur.allergies || ''),
            chronicDiseases: chronicDiseases !== '' ? chronicDiseases : (cur.chronicDiseases || '')
        });
        if (!existing && typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'patient_create',
                entity: 'patient',
                entityId: finalPid,
                summary: `تسجيل ملف مريض موحد جديد: ${name} (${phone}${nationalId ? ' • قومي: ' + nationalId : ''})`
            });
        }
        return { patientId: finalPid, existed: Boolean(existing), profile: updated };
    },

    getAllPackages() {
        try { return JSON.parse(localStorage.getItem(this._k(this.PACKAGES_KEY)) || '[]'); } catch (e) { return []; }
    },

    saveAllPackages(list) {
        try { localStorage.setItem(this._k(this.PACKAGES_KEY), JSON.stringify(list)); } catch (e) {}
    },

    getPatientPackages(pid) {
        return this.getAllPackages().filter(p => p.patient_id === pid);
    },

    addSessionPackage({ patient_id, patient_name, package_name, total_sessions, total_price, paid_amount }) {
        const list = this.getAllPackages();
        const rec = {
            id: 'PKG-' + Date.now(),
            patient_id,
            patient_name,
            package_name: String(package_name || 'باقة جلسات علاج طبيعي').trim(),
            total_sessions: Math.max(1, Number(total_sessions || 6)),
            used_sessions: 0,
            total_price: Math.max(0, Number(total_price || 0)),
            paid_amount: Math.max(0, Number(paid_amount || 0)),
            sessions_log: [],
            created_at: new Date().toISOString().slice(0, 10)
        };
        list.unshift(rec);
        this.saveAllPackages(list);
        return rec;
    },

    consumePackageSession(pkgId, note = 'جلسة منفذة') {
        const list = this.getAllPackages();
        const pkg = list.find(p => p.id === pkgId);
        if (!pkg) return null;
        if (pkg.used_sessions >= pkg.total_sessions) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ اكتمل رصيد هذه الباقة بالكامل!', 'warning');
            return null;
        }
        pkg.used_sessions += 1;
        pkg.sessions_log = pkg.sessions_log || [];
        pkg.sessions_log.unshift({
            session_no: pkg.used_sessions,
            date: new Date().toISOString().slice(0, 10),
            time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
            note
        });
        this.saveAllPackages(list);
        return pkg;
    },

    /**
     * تجميع دليل المرضى الموحد من كافة الأقسام (عيادات + أسنان + معمل + أشعة) للفرع النشط
     */
    getUnifiedPatients() {
        const map = new Map();
        const add = (pid, name, phone) => {
            const cleanName = String(name || '').trim();
            if (!cleanName) return;
            const key = pid || (phone && phone !== '—' ? phone : cleanName);
            if (!map.has(key)) {
                map.set(key, {
                    patient_id: pid || ('PID-' + (1000 + map.size + 1)),
                    name: cleanName,
                    phone: (phone && phone !== '—') ? phone : '—'
                });
            }
        };

        if (typeof ClinicLists !== 'undefined' && ClinicLists.getPatientDirectory) {
            ClinicLists.getPatientDirectory().forEach(p => add(p.patient_id, p.name, p.phone));
        }

        const safeArr = (k) => { try { return JSON.parse(localStorage.getItem(this._k(k)) || '[]'); } catch (e) { return []; } };
        safeArr('alwagih_appointments').forEach(a => add(a.patient_id, a.patient_name || a.patient?.full_name, a.patient_phone || a.patient?.phone));
        safeArr('alwagih_dental_patients_v1').forEach(p => add(p.patient_id, p.name, p.phone));
        safeArr('alwagih_lab_orders').forEach(o => add(o.patient_id, o.patient_name, o.patient_phone));
        safeArr('alwagih_rad_orders').forEach(o => add(o.patient_id, o.patient_name, o.patient_phone));

        return Array.from(map.values());
    },

    /**
     * تجميع الخط الزمني الطبي والمالي الكامل لمريض محدد عبر كل الأقسام
     */
    getPatientFullRecord(pid) {
        const pts = this.getUnifiedPatients();
        const pt = pts.find(p => p.patient_id === pid) || pts[0] || null;
        if (!pt) return null;

        const matchPt = (rec) => {
            if (!rec) return false;
            if (rec.patient_id && rec.patient_id === pt.patient_id) return true;
            const n = String(rec.patient_name || rec.patient?.full_name || '').trim();
            const ph = String(rec.patient_phone || rec.patient?.phone || '').trim();
            return (n && n === pt.name) || (ph && ph !== '—' && ph === pt.phone);
        };

        const safeArr = (k) => { try { return JSON.parse(localStorage.getItem(this._k(k)) || '[]'); } catch (e) { return []; } };
        const visits = safeArr('alwagih_appointments').filter(matchPt);
        const dental = safeArr('alwagih_dental_procedures').filter(matchPt);
        const lab = safeArr('alwagih_lab_orders').filter(matchPt);
        const rad = [...safeArr('alwagih_rad_orders'), ...safeArr('alwagih_dental_rad_orders_v1')].filter(matchPt);
        const reports = safeArr('alwagih_medical_reports').filter(matchPt);
        const packages = this.getPatientPackages(pt.patient_id);
        const emr = this.getEmrProfile(pt.patient_id);

        const totalBilled = visits.reduce((s, v) => s + Number(v.amount || v.gross_amount || 0), 0)
            + lab.reduce((s, l) => s + Number(l.net_cost !== undefined ? l.net_cost : (l.cost || 0)), 0)
            + rad.reduce((s, r) => s + Number(r.net_cost !== undefined ? r.net_cost : (r.cost || 0)), 0);
        const totalPaid = visits.reduce((s, v) => s + Number(v.patient_paid_amount !== undefined ? v.patient_paid_amount : (v.amount || 0)), 0)
            + lab.reduce((s, l) => s + Number(l.paid || 0), 0)
            + rad.reduce((s, r) => s + Number(r.paid || 0), 0);

        return {
            patient: pt,
            emr,
            visits,
            dental,
            lab,
            rad,
            reports,
            packages,
            finance: {
                totalBilled: Math.round(totalBilled),
                totalPaid: Math.round(totalPaid),
                remaining: Math.max(0, Math.round(totalBilled - totalPaid))
            }
        };
    },

    // =========================================================================
    // نافذة ملف المرضى الشامل 360° (للمدير والريسبشن والطبيب وطبيب الأسنان)
    // =========================================================================
    openModal(initialPid = null) {
        let modal = document.getElementById('emr360-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'emr360-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const pts = this.getUnifiedPatients();
        if (initialPid) this._activePid = initialPid;
        else if (!this._activePid && pts.length > 0) this._activePid = pts[0].patient_id;

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center text-xl shadow-md">🧑‍⚕️</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">إدارة المرضى والملف الطبي الشامل 360° وباقات الجلسات</h3>
                            <p class="text-[11px] text-slate-500">تاريخ موحّد لكل مريض عبر العيادات، الأسنان، المعمل، الأشعة، ورصيد الجلسات وكشف الحساب</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('emr360-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 flex-1 overflow-hidden">
                    <!-- Left: Patient Directory -->
                    <div class="lg:col-span-4 flex flex-col gap-2 overflow-hidden border-l border-slate-100 dark:border-slate-800 pl-3">
                        <input type="text" id="emr360-search" oninput="PatientEMR360._renderList()" placeholder="🔍 بحث بالاسم أو ID (PID-...) أو الهاتف..." class="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        <div id="emr360-pts-list" class="flex-1 overflow-y-auto space-y-1.5 pr-1"></div>
                    </div>

                    <!-- Right: Selected Patient 360 View -->
                    <div id="emr360-detail-pane" class="lg:col-span-8 overflow-y-auto space-y-4 pr-1 text-xs"></div>
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
        this._renderList();
        this._renderDetail();
    },

    _renderList() {
        const box = document.getElementById('emr360-pts-list');
        if (!box) return;
        const q = (document.getElementById('emr360-search')?.value || '').toLowerCase().trim();
        let pts = this.getUnifiedPatients();
        if (q) {
            pts = pts.filter(p =>
                String(p.name || '').toLowerCase().includes(q) ||
                String(p.patient_id || '').toLowerCase().includes(q) ||
                String(p.phone || '').toLowerCase().includes(q)
            );
        }
        box.innerHTML = pts.slice(0, 80).map(p => {
            const active = p.patient_id === this._activePid;
            const emr = this.getEmrProfile(p.patient_id);
            const hasAlert = Boolean(emr.allergies || emr.chronicDiseases);
            return `
                <button type="button" onclick="PatientEMR360._select('${p.patient_id}')" class="w-full text-right p-2.5 rounded-2xl border transition ${active ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-sky-300'}">
                    <div class="flex items-center justify-between gap-1">
                        <strong class="text-xs text-slate-900 dark:text-white">${p.name}</strong>
                        <span class="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-200">${p.patient_id}</span>
                    </div>
                    <div class="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                        <span class="font-mono">📞 ${p.phone}</span>
                        ${hasAlert ? '<span class="text-rose-600 font-black">⚠️ تنبيه طبي</span>' : ''}
                    </div>
                </button>
            `;
        }).join('') || '<div class="p-6 text-center text-xs text-slate-400">لا يوجد مرضى مسجلون بهذا الفرع بعد</div>';
    },

    _select(pid) {
        this._activePid = pid;
        this._renderList();
        this._renderDetail();
    },

    _renderDetail() {
        const pane = document.getElementById('emr360-detail-pane');
        if (!pane) return;
        const rec = this._activePid ? this.getPatientFullRecord(this._activePid) : null;
        if (!rec) {
            pane.innerHTML = `<div class="p-10 text-center text-slate-400">اختر مريضاً من القائمة لعرض ملفه الطبي الشامل 360°</div>`;
            return;
        }
        const { patient, emr, visits, dental, lab, rad, reports, packages, finance } = rec;
        const canSeeMoney = typeof Auth === 'undefined' || Auth.canViewPrices();
        const waPhone = String(patient.phone || '').replace(/[^\d]/g, '');
        const waUrl = waPhone.length >= 10 ? `https://wa.me/${waPhone.startsWith('0') ? '2' + waPhone : waPhone}?text=${encodeURIComponent(`مرحباً أ/ ${patient.name}، معكم ${this._center().centerName} للاطمئنان على صحتكم ومتابعة خطة العلاج والجلسات.`)}` : '';

        pane.innerHTML = `
            <!-- Patient Header + Actions -->
            <div class="p-4 rounded-2xl bg-gradient-to-l from-sky-950 via-slate-900 to-teal-950 text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <h4 class="text-base font-black">${patient.name}</h4>
                        <span class="px-2 py-0.5 rounded-lg bg-white/15 font-mono text-xs font-black">${patient.patient_id}</span>
                        ${emr.vipTag ? `<span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">⭐ ${emr.vipTag}</span>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-300 mt-1">📞 ${patient.phone} • فصيلة الدم: <strong>${emr.bloodType}</strong></div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                    ${waUrl ? `<a href="${waUrl}" target="_blank" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px]">💬 متابعة واتساب (يدوي)</a>` : ''}
                    <button type="button" onclick="PatientEMR360.printFullPatientFile('${patient.patient_id}')" class="btn-press px-3.5 py-1.5 rounded-xl bg-white text-slate-900 font-black text-[11px]">🖨️ طباعة الملف 360° (فيزيو إكسبيرت)</button>
                </div>
            </div>

            ${(emr.allergies || emr.chronicDiseases) ? `
            <div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 space-y-1">
                <div class="font-black">⚠️ تنبيهات سريرية هامة (تظهر للطبيب وطبيب الأسنان):</div>
                ${emr.allergies ? `<div>🚫 <strong>حساسية أدوية/مواد:</strong> ${emr.allergies}</div>` : ''}
                ${emr.chronicDiseases ? `<div>❤️‍🩹 <strong>أمراض مزمنة:</strong> ${emr.chronicDiseases}</div>` : ''}
            </div>` : ''}

            <!-- Summary Counters -->
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><span class="text-[10px] text-slate-500 block">الزيارات والجلسات</span><strong class="text-sm font-mono font-black">${visits.length}</strong></div>
                <div class="p-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200"><span class="text-[10px] text-cyan-700 block">إجراءات الأسنان</span><strong class="text-sm font-mono font-black text-cyan-700">${dental.length}</strong></div>
                <div class="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200"><span class="text-[10px] text-indigo-700 block">تحاليل المعمل</span><strong class="text-sm font-mono font-black text-indigo-700">${lab.length}</strong></div>
                <div class="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200"><span class="text-[10px] text-purple-700 block">فحوصات الأشعة</span><strong class="text-sm font-mono font-black text-purple-700">${rad.length}</strong></div>
                ${canSeeMoney ? `<div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"><span class="text-[10px] text-emerald-700 block">إجمالي التعاملات</span><strong class="text-sm font-mono font-black text-emerald-700">${finance.totalBilled.toLocaleString()} ج.م</strong></div>` : `<div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"><span class="text-[10px] text-emerald-700 block">التقارير الطبية</span><strong class="text-sm font-mono font-black text-emerald-700">${reports.length}</strong></div>`}
            </div>

            <!-- Medical History & Allergies Editor -->
            <form onsubmit="PatientEMR360._saveProfileFromUI(event)" class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div class="font-black text-slate-900 dark:text-white">🩺 التاريخ المرضي المزمن والحساسيات وبيانات الأمان:</div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div><label class="block text-[10px] font-bold mb-1">فصيلة الدم</label>
                        <select id="emr-f-blood" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            ${['غير محدد','A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b => `<option value="${b}" ${emr.bloodType === b ? 'selected' : ''}>${b}</option>`).join('')}
                        </select>
                    </div>
                    <div><label class="block text-[10px] font-bold mb-1">الأمراض المزمنة</label><input type="text" id="emr-f-chronic" value="${String(emr.chronicDiseases || '').replace(/"/g,'&quot;')}" placeholder="مثال: ضغط، سكر، انزلاق غضروفي..." class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
                    <div><label class="block text-[10px] font-bold mb-1">حساسية الأدوية / الصبغة</label><input type="text" id="emr-f-allergy" value="${String(emr.allergies || '').replace(/"/g,'&quot;')}" placeholder="مثال: بنسلين، مسكنات NSAIDs..." class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input type="text" id="emr-f-surg" value="${String(emr.surgicalHistory || '').replace(/"/g,'&quot;')}" placeholder="عمليات أو إصابات سابقة..." class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <input type="text" id="emr-f-vip" value="${String(emr.vipTag || '').replace(/"/g,'&quot;')}" placeholder="تصنيف (VIP / تعاقد / متابعة دورية)" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <button type="submit" class="btn-press py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black">💾 حفظ الملف الطبي</button>
                </div>
            </form>

            <!-- Session Packages Balance Tracker -->
            <div class="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-2.5">
                <div class="font-black text-teal-900 dark:text-teal-200">🎟️ باقات ورصيد جلسات المريض (خصم تلقائي لكل جلسة):</div>
                <form onsubmit="PatientEMR360._addPkgFromUI(event)" class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input type="text" id="emr-pkg-name" required placeholder="اسم الباقة (مثال: 12 جلسة علاج طبيعي)" class="sm:col-span-5 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                    <input type="number" id="emr-pkg-count" required min="1" value="12" placeholder="عدد الجلسات" class="sm:col-span-2 px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    <input type="number" id="emr-pkg-price" min="0" value="3600" placeholder="سعر الباقة" class="sm:col-span-2 px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="sm:col-span-3 btn-press py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black">+ إضافة باقة</button>
                </form>
                <div class="space-y-1.5">
                    ${packages.map(pkg => {
                        const rem = Math.max(0, pkg.total_sessions - pkg.used_sessions);
                        const pct = Math.min(100, Math.round((pkg.used_sessions / pkg.total_sessions) * 100));
                        return `
                        <div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-2">
                            <div class="flex-1 min-w-[200px]">
                                <div class="font-black text-slate-900 dark:text-white">${pkg.package_name}</div>
                                <div class="text-[11px] text-slate-500">مستخدم: <strong>${pkg.used_sessions}</strong> / ${pkg.total_sessions} • <strong class="text-teal-700">متبقي ${rem} جلسة</strong></div>
                                <div class="w-full h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden"><div class="h-full bg-teal-600" style="width:${pct}%"></div></div>
                            </div>
                            <button type="button" ${rem === 0 ? 'disabled' : ''} onclick="PatientEMR360._consumeFromUI('${pkg.id}')" class="btn-press px-3 py-1.5 rounded-xl ${rem > 0 ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-slate-200 text-slate-400'} font-black text-[11px]">${rem > 0 ? '✓ خصم جلسة (-1)' : 'مكتملة'}</button>
                        </div>`;
                    }).join('') || '<div class="text-[11px] text-slate-400">لا توجد باقات جلسات مسجلة لهذا المريض بعد</div>'}
                </div>
            </div>

            <!-- Cross-Department Timeline (Visits + Lab + Radiology) -->
            <div class="space-y-2">
                <div class="font-black text-slate-800 dark:text-slate-200">📜 السجل الموحّد للزيارات ونتائج المعمل والأشعة:</div>
                <div class="max-h-56 overflow-y-auto space-y-1.5">
                    ${visits.slice(0, 10).map(v => `
                        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div><strong>🩺 ${v.procedure_name || 'زيارة عيادة'}</strong> — ${v.exam_doctor || v.doctor_name || ''} <div class="text-[10px] text-slate-500 font-mono">${v.date || ''}</div></div>
                            <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">${v.status || 'confirmed'}</span>
                        </div>`).join('')}
                    ${lab.slice(0, 8).map(l => `
                        <div class="p-2.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 flex items-center justify-between">
                            <div><strong>🔬 معمل: ${l.test_name}</strong> <div class="text-[10px] text-slate-500 font-mono">${String(l.created_at || '').slice(0, 10)} • ${l.sample_barcode || ''}</div></div>
                            <span class="px-2 py-0.5 rounded-full ${l.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'} text-[10px] font-bold">${l.status === 'completed' ? '✅ نتيجة جاهزة' : '⏳ قيد التحليل'}</span>
                        </div>`).join('')}
                    ${rad.slice(0, 8).map(r => `
                        <div class="p-2.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 flex items-center justify-between">
                            <div><strong>🩻 أشعة: ${r.exam_name || (r.items ? r.items.map(i=>i.name).join('، ') : 'فحص أشعة')}</strong> <div class="text-[10px] text-slate-500 font-mono">${r.date || String(r.created_at || '').slice(0, 10)}</div></div>
                            <span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">${r.status === 'completed' ? '✅ تقرير جاهز' : 'مطلوب'}</span>
                        </div>`).join('')}
                </div>
            </div>
        `;
    },

    _saveProfileFromUI(e) {
        if (e) e.preventDefault();
        if (!this._activePid) return;
        this.saveEmrProfile(this._activePid, {
            bloodType: document.getElementById('emr-f-blood')?.value || 'غير محدد',
            chronicDiseases: document.getElementById('emr-f-chronic')?.value?.trim() || '',
            allergies: document.getElementById('emr-f-allergy')?.value?.trim() || '',
            surgicalHistory: document.getElementById('emr-f-surg')?.value?.trim() || '',
            vipTag: document.getElementById('emr-f-vip')?.value?.trim() || ''
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ التاريخ المرضي والتنبيهات السريرية للمريض!', 'success');
        this._renderList();
        this._renderDetail();
    },

    _addPkgFromUI(e) {
        if (e) e.preventDefault();
        const rec = this.getPatientFullRecord(this._activePid);
        if (!rec) return;
        const name = document.getElementById('emr-pkg-name')?.value?.trim();
        const count = Number(document.getElementById('emr-pkg-count')?.value || 6);
        const price = Number(document.getElementById('emr-pkg-price')?.value || 0);
        if (!name) return;
        this.addSessionPackage({
            patient_id: rec.patient.patient_id,
            patient_name: rec.patient.name,
            package_name: name,
            total_sessions: count,
            total_price: price,
            paid_amount: price
        });
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تفعيل «${name}» (${count} جلسة) للمريض`, 'success');
        this._renderDetail();
    },

    _consumeFromUI(pkgId) {
        const updated = this.consumePackageSession(pkgId);
        if (updated && typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم خصم جلسة — متبقي ${updated.total_sessions - updated.used_sessions} من ${updated.total_sessions} جلسة`, 'success');
        }
        this._renderDetail();
    },

    printFullPatientFile(pid) {
        const rec = this.getPatientFullRecord(pid);
        if (!rec) return;
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('ملف المريض الطبي الشامل (EMR 360°)', `ID: ${rec.patient.patient_id} • ${new Date().toLocaleDateString('ar-EG')}`)
            : '';
        const win = typeof window !== 'undefined' && window.open ? window.open('', '_blank') : null;
        const html = `
            <html dir="rtl" lang="ar"><head><title>ملف المريض ${rec.patient.name}</title>
            <style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;padding:24px;color:#0f172a;}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px;}th,td{border:1px solid #cbd5e1;padding:7px;text-align:right;}th{background:#f1f5f9;}</style></head><body>
            ${hdr}
            <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:12px;border-radius:10px;margin-bottom:14px;font-size:12px;">
                <strong>المريض:</strong> ${rec.patient.name} &nbsp;|&nbsp; <strong>ID:</strong> ${rec.patient.patient_id} &nbsp;|&nbsp; <strong>الهاتف:</strong> ${rec.patient.phone} &nbsp;|&nbsp; <strong>فصيلة الدم:</strong> ${rec.emr.bloodType}<br>
                <strong>الأمراض المزمنة:</strong> ${rec.emr.chronicDiseases || 'لا يوجد'} &nbsp;|&nbsp; <strong>الحساسية:</strong> ${rec.emr.allergies || 'لا يوجد'}
            </div>
            <h3>باقات الجلسات (${rec.packages.length})</h3>
            <table><thead><tr><th>الباقة</th><th>المستخدم</th><th>المتبقي</th></tr></thead><tbody>${rec.packages.map(p => `<tr><td>${p.package_name}</td><td>${p.used_sessions} / ${p.total_sessions}</td><td>${p.total_sessions - p.used_sessions}</td></tr>`).join('') || '<tr><td colspan="3">لا توجد باقات</td></tr>'}</tbody></table>
            <h3>الزيارات والتحاليل والأشعة</h3>
            <table><thead><tr><th>التاريخ</th><th>القسم</th><th>التفاصيل</th></tr></thead><tbody>
                ${rec.visits.slice(0, 15).map(v => `<tr><td>${v.date || ''}</td><td>عيادة</td><td>${v.procedure_name || ''} — ${v.exam_doctor || v.doctor_name || ''}</td></tr>`).join('')}
                ${rec.lab.slice(0, 10).map(l => `<tr><td>${String(l.created_at || '').slice(0, 10)}</td><td>معمل</td><td>${l.test_name} (${l.status})</td></tr>`).join('')}
                ${rec.rad.slice(0, 10).map(r => `<tr><td>${r.date || String(r.created_at || '').slice(0, 10)}</td><td>أشعة</td><td>${r.exam_name || (r.items ? r.items.map(i=>i.name).join('، ') : '')}</td></tr>`).join('')}
            </tbody></table>
            <script>window.onload=function(){window.print();};</script></body></html>`;
        if (win) { win.document.write(html); win.document.close(); }
        return html;
    }
};

if (typeof window !== 'undefined') window.PatientEMR360 = PatientEMR360;
