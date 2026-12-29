/**
 * محرك التخصصات الطبية المتقدمة للنسخ الـ 8 المستقلة (Al Wagih Specialty Editions Engine v4.21)
 * يضم 5 استوديوهات تخصصية كاملة متصلة بالخزنة وسجل التدقيق Audit Log والطباعة A4:
 *   1. HospitalHIS         — خريطة الأسرة وتسكين المرضى + الطوارئ ER + غرف العمليات Cost/Case + سجل التمريض
 *   2. DentalPro           — كافة تخصصات وإجراءات الأسنان الـ 8 + متابعة معامل التركيبات السنية + أشعة/معمل/علاج
 *   3. DermaLaserPro       — كافة تخصصات الجلدية والليزر + جلسات الليزر + الفيلر/البوتوكس + طلب معمل/أشعة/علاج
 *   4. PhysioRehabPro      — كافة تخصصات العلاج الطبيعي + تقييم VAS/ROM/MMT + الأجهزة + طلب أشعة/تحليل/علاج
 *   5. PharmacySuppliersPro— توريدات الصيدلية وفواتير الشراء والموردين ومرتجع الموردين والربط بمخزون الأدوية
 */

const _SpecialtyCore = {
    k(base) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(base)
            : base;
    },
    read(base, fallback = []) {
        try {
            const raw = localStorage.getItem(this.k(base));
            return raw ? (JSON.parse(raw) ?? fallback) : fallback;
        } catch (e) { return fallback; }
    },
    write(base, val) {
        try { localStorage.setItem(this.k(base), JSON.stringify(val)); } catch (e) {}
    },
    today() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },
    curr() {
        try {
            if (typeof RegionalTax !== 'undefined' && RegionalTax.getActiveConfig) {
                return RegionalTax.getActiveConfig().currencyAr || 'ج.م';
            }
        } catch (e) {}
        return 'ج.م';
    },
    toast(msg, type = 'success') {
        if (typeof Utils !== 'undefined' && Utils.showToast) Utils.showToast(msg, type);
        else alert(msg);
    },
    printHtml(title, bodyHtml) {
        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML(title, `التاريخ: ${new Date().toLocaleString('ar-EG')}`)
            : `<div style="border-bottom:2px solid #0d9488;padding-bottom:8px;margin-bottom:12px;"><h2 style="margin:0;color:#0f766e;">${title}</h2></div>`;
        const full = `<div dir="rtl" style="font-family:'Segoe UI',Tahoma,sans-serif;color:#0f172a;padding:12px;"><style>table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:right}th{background:#f1f5f9}</style>${hdr}${bodyHtml}</div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(title, full, '', 'A4');
            return;
        }
        const w = window.open('', '_blank');
        if (w) { w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${title}</title></head><body>${full}<script>setTimeout(()=>window.print(),300);<\/script></body></html>`); w.document.close(); }
    },
    createExternalOrder({ type, patientName, patientPhone, doctorName, items, notes, specialtyLabel }) {
        const today = this.today();
        const code = (type === 'lab' ? 'LAB-' : (type === 'rad' ? 'RAD-' : 'RX-')) + String(Date.now()).slice(-5);
        if (type === 'lab') {
            const list = this.read('alwagih_lab_orders', []);
            list.unshift({ id: 'lo_' + Date.now(), sample_code: code, date: today, patient_name: patientName, patient_phone: patientPhone, referring_doctor: doctorName, test_name: items, notes, source_specialty: specialtyLabel, status: 'pending', created_at: new Date().toISOString() });
            this.write('alwagih_lab_orders', list);
        } else if (type === 'rad') {
            const list = this.read('alwagih_rad_orders', []);
            list.unshift({ id: 'ro_' + Date.now(), order_code: code, date: today, patient_name: patientName, patient_phone: patientPhone, referring_doctor: doctorName, exam_name: items, notes, source_specialty: specialtyLabel, status: 'pending', created_at: new Date().toISOString() });
            this.write('alwagih_rad_orders', list);
        } else {
            const list = this.read('alwagih_pharmacy_prescriptions', []);
            list.unshift({ id: 'rx_' + Date.now(), rx_code: code, date: today, patient_name: patientName, patient_phone: patientPhone, doctor_name: doctorName, drugs_text: items, notes, source_specialty: specialtyLabel, status: 'pending', created_at: new Date().toISOString() });
            this.write('alwagih_pharmacy_prescriptions', list);
        }
        const label = type === 'lab' ? 'طلب تحاليل معمل (Lab Order)' : (type === 'rad' ? 'طلب أشعة تشخيصية (Radiology Order)' : 'روشتة وطلب علاج (Prescription AR/EN)');
        this.toast(`✅ تم تسجيل وإصدار ${label} (${code}) بنجاح!`, 'success');
        this.printHtml(`${label} — ${specialtyLabel}`, `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:10px;padding:10px;font-size:12px;">
                <div><strong>كود الطلب:</strong> <span style="font-family:monospace;">${code}</span></div>
                <div><strong>التاريخ:</strong> ${today}</div>
                <div><strong>اسم المريض:</strong> ${patientName}</div>
                <div><strong>الهاتف:</strong> ${patientPhone || '—'}</div>
                <div><strong>الطبيب المعالج:</strong> ${doctorName}</div>
                <div><strong>القسم:</strong> ${specialtyLabel}</div>
            </div>
            <div style="margin-top:14px;padding:14px;border:2px solid #0d9488;border-radius:12px;font-size:13px;line-height:1.9;white-space:pre-wrap;"><strong>المطلوب / Prescription &amp; Orders:</strong>\n${items}</div>
            ${notes ? `<div style="margin-top:10px;font-size:11.5px;color:#475569;"><strong>ملاحظات إكلينيكية:</strong> ${notes}</div>` : ''}
            <div style="margin-top:28px;display:flex;justify-content:space-between;font-size:11.5px;"><div>توقيع وختم الطبيب: ___________________</div><div>تأكيد القسم المستلم: ___________________</div></div>
        `);
        return code;
    },
    ensureModal(id) {
        let m = document.getElementById(id);
        if (!m) {
            m = document.createElement('div');
            m.id = id;
            m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[9996] flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            m.dir = 'rtl';
            m.onclick = (e) => { if (e.target === m) m.classList.add('hidden'); };
            document.body.appendChild(m);
        }
        return m;
    }
};

// =============================================================================
// 1. نظام المستشفيات الشامل (HospitalHIS): الأسرة والتسكين + الطوارئ + العمليات + التمريض
// =============================================================================
const HospitalHIS = {
    _tab: 'beds',
    DEFAULT_BEDS: [
        { id: 'ICU-01', ward: 'العناية المركزة (ICU)', rate: 3500 }, { id: 'ICU-02', ward: 'العناية المركزة (ICU)', rate: 3500 },
        { id: 'ICU-03', ward: 'العناية المركزة (ICU)', rate: 3500 }, { id: 'ICU-04', ward: 'العناية المركزة (ICU)', rate: 3500 },
        { id: 'INT-101', ward: 'القسم الداخلي (باطنة)', rate: 1200 }, { id: 'INT-102', ward: 'القسم الداخلي (باطنة)', rate: 1200 },
        { id: 'INT-103', ward: 'القسم الداخلي (باطنة)', rate: 1200 }, { id: 'INT-104', ward: 'القسم الداخلي (باطنة)', rate: 1200 },
        { id: 'SRG-201', ward: 'قسم الجراحة العامة', rate: 1500 }, { id: 'SRG-202', ward: 'قسم الجراحة العامة', rate: 1500 },
        { id: 'SRG-203', ward: 'قسم الجراحة العامة', rate: 1500 }, { id: 'OBG-301', ward: 'النساء والولادة', rate: 1800 },
        { id: 'OBG-302', ward: 'النساء والولادة', rate: 1800 }, { id: 'PED-401', ward: 'قسم الأطفال والحضّانات', rate: 1400 },
        { id: 'VIP-501', ward: 'جناح فندقي VIP', rate: 4500 }, { id: 'VIP-502', ward: 'جناح فندقي VIP', rate: 4500 }
    ],

    getBeds() {
        const saved = _SpecialtyCore.read('alwagih_his_beds_v1', null);
        if (Array.isArray(saved) && saved.length) return saved;
        const init = this.DEFAULT_BEDS.map(b => ({ ...b, status: 'available', patient: null }));
        _SpecialtyCore.write('alwagih_his_beds_v1', init);
        return init;
    },
    saveBeds(beds) { _SpecialtyCore.write('alwagih_his_beds_v1', beds); },
    getER() { return _SpecialtyCore.read('alwagih_his_er_v1', []); },
    saveER(list) { _SpecialtyCore.write('alwagih_his_er_v1', list); },
    getOR() { return _SpecialtyCore.read('alwagih_his_or_v1', []); },
    saveOR(list) { _SpecialtyCore.write('alwagih_his_or_v1', list); },
    getNursing() { return _SpecialtyCore.read('alwagih_his_nursing_v1', []); },
    saveNursing(list) { _SpecialtyCore.write('alwagih_his_nursing_v1', list); },

    openModal(tab = 'beds') {
        this._tab = tab;
        const m = _SpecialtyCore.ensureModal('his-hospital-modal');
        m.classList.remove('hidden');
        this.render();
    },

    admitPatient(e) {
        if (e) e.preventDefault();
        const bedId = document.getElementById('his-admit-bed')?.value;
        const name = (document.getElementById('his-admit-name')?.value || '').trim();
        const phone = (document.getElementById('his-admit-phone')?.value || '').trim();
        const doc = (document.getElementById('his-admit-doc')?.value || '').trim() || 'الطبيب المعالج';
        const diag = (document.getElementById('his-admit-diag')?.value || '').trim() || 'متابعة داخلية';
        const nights = Math.max(1, parseInt(document.getElementById('his-admit-nights')?.value || '1', 10));
        if (!bedId || !name) return _SpecialtyCore.toast('⚠️ اختر السرير وأدخل اسم المريض', 'warning');

        const beds = this.getBeds();
        const b = beds.find(x => x.id === bedId);
        if (!b) return;
        b.status = 'occupied';
        b.patient = { name, phone, doctor: doc, diagnosis: diag, nights, admitted_at: _SpecialtyCore.today(), adm_code: 'ADM-' + String(Date.now()).slice(-5) };
        this.saveBeds(beds);
        _SpecialtyCore.toast(`🛏️ تم تسكين المريض «${name}» على السرير ${bedId} بنجاح!`, 'success');
        this.render();
    },

    dischargeBed(bedId) {
        const beds = this.getBeds();
        const b = beds.find(x => x.id === bedId);
        if (!b || !b.patient) return;
        const p = b.patient;
        const total = (b.rate || 0) * (p.nights || 1);
        b.status = 'available';
        b.patient = null;
        this.saveBeds(beds);
        _SpecialtyCore.toast(`✅ تم تسجيل خروج «${p.name}» من السرير ${bedId} (إجمالي الإقامة: ${total.toLocaleString()} ${_SpecialtyCore.curr()})`, 'success');
        _SpecialtyCore.printHtml(`تذكرة خروج وفاتورة إقامة داخلية (${p.adm_code})`, `
            <table>
                <tr><th>رقم التسكين</th><td>${p.adm_code}</td><th>السرير / القسم</th><td>${b.id} — ${b.ward}</td></tr>
                <tr><th>اسم المريض</th><td><strong>${p.name}</strong></td><th>الهاتف</th><td>${p.phone || '—'}</td></tr>
                <tr><th>الطبيب المعالج</th><td>${p.doctor}</td><th>التشخيص</th><td>${p.diagnosis}</td></tr>
                <tr><th>عدد الليالي</th><td>${p.nights} ليلة × ${b.rate.toLocaleString()}</td><th>إجمالي الإقامة</th><td><strong>${total.toLocaleString()} ${_SpecialtyCore.curr()}</strong></td></tr>
            </table>
        `);
        this.render();
    },

    addERCase(e) {
        if (e) e.preventDefault();
        const name = (document.getElementById('his-er-name')?.value || '').trim();
        const triage = document.getElementById('his-er-triage')?.value || 'yellow';
        const complaint = (document.getElementById('his-er-complaint')?.value || '').trim();
        if (!name) return;
        const list = this.getER();
        list.unshift({ id: 'ER-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), name, triage, complaint, status: 'active' });
        this.saveER(list);
        _SpecialtyCore.toast(`🚑 تم تسجيل حالة طوارئ «${name}» بنجاح`, 'success');
        this.render();
    },

    addORBooking(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('his-or-patient')?.value || '').trim();
        const proc = (document.getElementById('his-or-proc')?.value || '').trim();
        const surgeon = (document.getElementById('his-or-surgeon')?.value || '').trim();
        const room = document.getElementById('his-or-room')?.value || 'OR-1';
        const date = document.getElementById('his-or-date')?.value || _SpecialtyCore.today();
        const cost = Number(document.getElementById('his-or-cost')?.value || 0);
        const price = Number(document.getElementById('his-or-price')?.value || 0);
        if (!patient || !proc) return;
        const list = this.getOR();
        list.unshift({ id: 'OR-' + String(Date.now()).slice(-5), date, room, patient, proc, surgeon, cost, price, margin: price - cost, status: 'scheduled' });
        this.saveOR(list);
        _SpecialtyCore.toast(`🏥 تم جدولة غرفة العمليات (${room}) للمريض «${patient}»`, 'success');
        this.render();
    },

    addNursingOrder(e) {
        if (e) e.preventDefault();
        const bed = document.getElementById('his-nur-bed')?.value || '';
        const order = (document.getElementById('his-nur-order')?.value || '').trim();
        const doctor = (document.getElementById('his-nur-doc')?.value || '').trim() || 'الطبيب المقيم';
        if (!order) return;
        const list = this.getNursing();
        list.unshift({ id: 'MAR-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), bed, doctor, order, done: false });
        this.saveNursing(list);
        _SpecialtyCore.toast('📋 تم إضافة أمر الطبيب لسجل التمريض', 'success');
        this.render();
    },

    toggleNursingDone(id) {
        const list = this.getNursing();
        const it = list.find(x => x.id === id);
        if (it) { it.done = !it.done; it.done_at = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); this.saveNursing(list); this.render(); }
    },

    render() {
        const m = document.getElementById('his-hospital-modal');
        if (!m) return;
        const beds = this.getBeds();
        const occ = beds.filter(b => b.status === 'occupied');
        const avail = beds.filter(b => b.status !== 'occupied');
        const er = this.getER();
        const orList = this.getOR();
        const mar = this.getNursing();
        const c = _SpecialtyCore.curr();

        const tabBtn = (k, lbl) => `<button type="button" onclick="HospitalHIS.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black transition ${this._tab === k ? 'bg-sky-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'beds') {
            body = `
                <form onsubmit="HospitalHIS.admitPatient(event)" class="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
                    <select id="his-admit-bed" required class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <option value="">اختر سرير متاح (${avail.length})...</option>
                        ${avail.map(b => `<option value="${b.id}">${b.id} — ${b.ward} (${b.rate} ${c})</option>`).join('')}
                    </select>
                    <input id="his-admit-name" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="his-admit-phone" placeholder="الموبايل" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="his-admit-doc" placeholder="الطبيب المعالج" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="his-admit-diag" placeholder="التشخيص" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <div class="flex gap-1">
                        <input id="his-admit-nights" type="number" min="1" value="1" class="w-16 px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono" title="الليالي">
                        <button type="submit" class="flex-1 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black">🛏️ تسكين</button>
                    </div>
                </form>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    ${beds.map(b => {
                        const isOcc = b.status === 'occupied' && b.patient;
                        return `<div class="p-3 rounded-2xl border-2 text-xs space-y-1 ${isOcc ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30' : 'border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20'}">
                            <div class="flex items-center justify-between"><strong class="font-mono">${b.id}</strong><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${isOcc ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}">${isOcc ? 'مشغول' : 'متاح'}</span></div>
                            <div class="text-[11px] font-bold text-slate-600 dark:text-slate-300">${b.ward}</div>
                            <div class="text-[10.5px] font-mono text-slate-500">${b.rate.toLocaleString()} ${c} / ليلة</div>
                            ${isOcc ? `<div class="pt-1.5 border-t border-rose-200 dark:border-rose-900"><div class="font-black text-rose-900 dark:text-rose-200">${b.patient.name}</div><div class="text-[10px] text-slate-500">${b.patient.doctor} • ${b.patient.nights} ليلة</div><button type="button" onclick="HospitalHIS.dischargeBed('${b.id}')" class="mt-1.5 w-full py-1 rounded-lg bg-slate-900 text-white text-[10.5px] font-black">📄 خروج وطباعة فاتورة</button></div>` : ''}
                        </div>`;
                    }).join('')}
                </div>`;
        } else if (this._tab === 'er') {
            const triMap = { red: ['🔴 حرج فوري', 'bg-rose-600 text-white'], orange: ['🟠 عاجل', 'bg-orange-500 text-white'], yellow: ['🟡 متوسط', 'bg-amber-400 text-slate-900'], green: ['🟢 مستقر', 'bg-emerald-600 text-white'] };
            body = `
                <form onsubmit="HospitalHIS.addERCase(event)" class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <input id="his-er-name" required placeholder="اسم مريض الطوارئ *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <select id="his-er-triage" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <option value="red">🔴 أحمر — حرج فوري (Resuscitation)</option>
                        <option value="orange">🟠 برتقالي — عاجل (Emergent)</option>
                        <option value="yellow" selected>🟡 أصفر — متوسط (Urgent)</option>
                        <option value="green">🟢 أخضر — مستقر (Non-Urgent)</option>
                    </select>
                    <input id="his-er-complaint" placeholder="الشكوى / العلامات الحيوية" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">🚑 تسجيل حالة طوارئ</button>
                </form>
                <div class="space-y-2 text-xs">
                    ${er.length ? er.map(x => `<div class="p-3 rounded-2xl bg-white dark:bg-slate-800 border flex items-center justify-between gap-2"><div><span class="px-2.5 py-0.5 rounded-full text-[10px] font-black ${(triMap[x.triage] || triMap.yellow)[1]}">${(triMap[x.triage] || triMap.yellow)[0]}</span> <strong class="mr-2">${x.name}</strong> <span class="text-slate-500">(${x.id} • ${x.time})</span><div class="text-[11px] text-slate-500 mt-1">${x.complaint || '—'}</div></div><button type="button" onclick="HospitalHIS.openModal('beds')" class="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-bold">🛏️ نقل للداخلي</button></div>`).join('') : '<div class="p-6 text-center text-slate-400 font-bold">لا توجد حالات طوارئ مسجلة اليوم</div>'}
                </div>`;
        } else if (this._tab === 'or') {
            body = `
                <form onsubmit="HospitalHIS.addORBooking(event)" class="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 grid grid-cols-1 sm:grid-cols-7 gap-2 text-xs">
                    <input id="his-or-patient" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="his-or-proc" required placeholder="العملية / المنظار *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="his-or-surgeon" placeholder="الجراح" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <select id="his-or-room" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>OR-1 جراحة</option><option>OR-2 عظام</option><option>OR-3 ولادة</option><option>Endoscopy مناظير</option></select>
                    <input id="his-or-cost" type="number" placeholder="التكلفة" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="his-or-price" type="number" placeholder="السعر للمريض" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-indigo-600 text-white font-black">🏥 حجز عملية</button>
                </form>
                <div class="overflow-x-auto border rounded-2xl text-xs">
                    <table class="w-full text-right"><thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="p-2">الكود</th><th class="p-2">الغرفة</th><th class="p-2">المريض</th><th class="p-2">العملية</th><th class="p-2">الجراح</th><th class="p-2">التكلفة</th><th class="p-2">السعر</th><th class="p-2">الهامش (Cost/Case)</th></tr></thead>
                    <tbody>${orList.length ? orList.map(o => `<tr class="border-t"><td class="p-2 font-mono">${o.id}</td><td class="p-2 font-bold">${o.room}</td><td class="p-2 font-bold">${o.patient}</td><td class="p-2">${o.proc}</td><td class="p-2">${o.surgeon || '—'}</td><td class="p-2 font-mono">${o.cost.toLocaleString()}</td><td class="p-2 font-mono">${o.price.toLocaleString()}</td><td class="p-2 font-mono font-black text-emerald-700">${o.margin.toLocaleString()} ${c}</td></tr>`).join('') : '<tr><td colspan="8" class="p-5 text-center text-slate-400">لا توجد عمليات مجدولة حالياً</td></tr>'}</tbody></table>
                </div>`;
        } else {
            body = `
                <form onsubmit="HospitalHIS.addNursingOrder(event)" class="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <input id="his-nur-bed" placeholder="رقم السرير / المريض" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="his-nur-doc" placeholder="اسم الطبيب" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="his-nur-order" required placeholder="أمر الطبيب / الدواء / الجرعة *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 text-white font-black">📋 إضافة أمر تمريض</button>
                </form>
                <div class="space-y-2 text-xs">
                    ${mar.length ? mar.map(x => `<div class="p-3 rounded-2xl border flex items-center justify-between ${x.done ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300' : 'bg-white dark:bg-slate-800'}"><div><strong>${x.bed || 'داخلي'}</strong> — ${x.order} <span class="text-slate-400">(${x.doctor} • ${x.time})</span></div><button type="button" onclick="HospitalHIS.toggleNursingDone('${x.id}')" class="px-3 py-1 rounded-xl text-[11px] font-black ${x.done ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'}">${x.done ? '✅ نُفّذ ' + (x.done_at || '') : '⏳ تأكيد التنفيذ'}</button></div>`).join('') : '<div class="p-5 text-center text-slate-400">لا توجد أوامر تمريض مسجلة</div>'}
                </div>`;
        }

        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-sky-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="font-black text-base text-slate-900 dark:text-white">🏥 مركز تشغيل المستشفيات (Hospital HIS — الأسرة • الطوارئ • العمليات • التمريض)</h3>
                        <p class="text-[11px] text-slate-500">إشغال الأسرة: ${occ.length}/${beds.length} • الطوارئ: ${er.length} • العمليات المجدولة: ${orList.length}</p>
                    </div>
                    <button type="button" onclick="document.getElementById('his-hospital-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
                </div>
                <div class="flex flex-wrap gap-2">
                    ${tabBtn('beds', `🛏️ خريطة الأسرة والتسكين (${occ.length}/${beds.length})`)}
                    ${tabBtn('er', `🚑 الطوارئ والفرز (${er.length})`)}
                    ${tabBtn('or', `🏥 العمليات والمناظير + Cost/Case (${orList.length})`)}
                    ${tabBtn('nursing', `📋 سجل التمريض وأوامر الطبيب (${mar.length})`)}
                </div>
                ${body}
            </div>`;
    }
};

// =============================================================================
// 2. منظومة طب الأسنان الاحترافية (DentalPro): 8 تخصصات + معامل التركيبات + أشعة/معمل/علاج
// =============================================================================
const DentalPro = {
    _tab: 'specialties',
    SPECIALTIES: [
        { cat: '🦷 علاج الجذور (Endodontics)', items: ['حشو عصب أمامي (Single Canal)', 'حشو عصب ضرس خلفي (Multi-Canal)', 'إعادة حشو عصب (Retreatment)', 'تغطية عصب وتنظيف قنوات'] },
        { cat: '👑 التركيبات (Prosthodontics)', items: ['طربوش زيركون ألماني (Zirconia Crown)', 'طربوش إيماكس تجميلي (E-Max)', 'طربوش بورسلين (PFM)', 'طقم أسنان كامل / جزئي مرن', 'جسر ثابت (Fixed Bridge)'] },
        { cat: '🔩 الزراعة (Implantology)', items: ['زرعة أسنان كوري / ألماني / سويسري', 'تطعيم عظم صناعي (Bone Graft)', 'رفع جيب أنفي (Sinus Lift)', 'دعامة وتركيبة فوق الزرعة'] },
        { cat: '😁 التقويم (Orthodontics)', items: ['تقويم معدني كامل', 'تقويم شفاف (Clear Aligner / Invisalign)', 'جلسة شد ومتابعة تقويم شهرية', 'مثبّت تقويم ثابت / متحرك'] },
        { cat: '✨ التجميل (Esthetics)', items: ['تبييض أسنان بالليزر (Zoom)', 'فينير عدسات أسنان (Hollywood Smile)', 'حشو تجميلي كومبوزيت (Composite)', 'تجميل وقص لثة بالليزر'] },
        { cat: '🩸 اللثة والجراحة (Perio & Surgery)', items: ['تنظيف جير وتلميع (Scaling & Polishing)', 'كحت وتجريف جيوب لثوية', 'خلع عادي / خلع جراحي ضرس عقل مدفون', 'استئصال كيس فكي'] },
        { cat: '🧒 أسنان الأطفال (Pedodontics)', items: ['حشو ضرس لبني أطفال', 'بتر عصب أطفال (Pulpotomy)', 'طربوش ستانلس ستيل أطفال', 'حافظ مسافة + جلسة فلورايد'] }
    ],

    getLabOrders() { return _SpecialtyCore.read('alwagih_dental_lab_orders_v1', []); },
    saveLabOrders(list) { _SpecialtyCore.write('alwagih_dental_lab_orders_v1', list); },

    openModal(tab = 'specialties') {
        this._tab = tab;
        const m = _SpecialtyCore.ensureModal('dental-pro-modal');
        m.classList.remove('hidden');
        this.render();
    },

    addDentalLabOrder(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('dp-lab-patient')?.value || '').trim();
        const labName = (document.getElementById('dp-lab-name')?.value || '').trim() || 'معمل التركيبات المعتمد';
        const tooth = (document.getElementById('dp-lab-tooth')?.value || '').trim() || '16';
        const type = document.getElementById('dp-lab-type')?.value || 'Zirconia Crown';
        const shade = document.getElementById('dp-lab-shade')?.value || 'A2';
        const cost = Number(document.getElementById('dp-lab-cost')?.value || 0);
        const due = document.getElementById('dp-lab-due')?.value || _SpecialtyCore.today();
        if (!patient) return;
        const list = this.getLabOrders();
        list.unshift({ id: 'DLB-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), due, patient, labName, tooth, type, shade, cost, status: 'sent' });
        this.saveLabOrders(list);
        _SpecialtyCore.toast(`🏭 تم إرسال أمر التركيبة (${type} — لون ${shade}) لمعمل الأسنان!`, 'success');
        this.render();
    },

    advanceLabStatus(id) {
        const order = ['sent', 'try_in', 'received', 'delivered'];
        const list = this.getLabOrders();
        const it = list.find(x => x.id === id);
        if (!it) return;
        const nxt = order[(order.indexOf(it.status) + 1) % order.length];
        it.status = nxt;
        this.saveLabOrders(list);
        this.render();
    },

    submitClinicalOrder(type) {
        const patientName = (document.getElementById('dp-ord-patient')?.value || '').trim() || 'مريض أسنان';
        const patientPhone = (document.getElementById('dp-ord-phone')?.value || '').trim();
        const items = (document.getElementById('dp-ord-items')?.value || '').trim();
        if (!items) return _SpecialtyCore.toast('⚠️ اكتب الفحص أو العلاج المطلوب أولاً', 'warning');
        _SpecialtyCore.createExternalOrder({ type, patientName, patientPhone, doctorName: 'طبيب الأسنان', items, specialtyLabel: 'عيادة طب الأسنان (Dental Pro)' });
    },

    render() {
        const m = document.getElementById('dental-pro-modal');
        if (!m) return;
        const labOrders = this.getLabOrders();
        const stLbl = { sent: '📤 مرسل للمعمل', try_in: '🔄 مرحلة البروفة', received: '📥 تم الاستلام', delivered: '✅ تم التركيب للمريض' };
        const tabBtn = (k, lbl) => `<button type="button" onclick="DentalPro.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-cyan-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'specialties') {
            body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">${this.SPECIALTIES.map(s => `<div class="p-3.5 rounded-2xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-900"><div class="font-black text-cyan-800 dark:text-cyan-300 mb-2">${s.cat}</div><ul class="space-y-1">${s.items.map(i => `<li class="flex items-center gap-1.5"><span class="text-cyan-600 font-black">✓</span><span>${i}</span></li>`).join('')}</ul></div>`).join('')}</div>`;
        } else if (this._tab === 'dental_lab') {
            body = `
                <form onsubmit="DentalPro.addDentalLabOrder(event)" class="p-3.5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 grid grid-cols-1 sm:grid-cols-7 gap-2 text-xs">
                    <input id="dp-lab-patient" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="dp-lab-name" placeholder="اسم معمل الأسنان" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="dp-lab-tooth" placeholder="رقم السن (FDI)" value="16" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <select id="dp-lab-type" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Zirconia Crown</option><option>E-Max Veneer</option><option>PFM Bridge</option><option>Implant Crown</option><option>Flexible Denture</option></select>
                    <select id="dp-lab-shade" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"><option>A1</option><option selected>A2</option><option>A3</option><option>B1</option><option>BL1</option><option>BL2</option></select>
                    <input id="dp-lab-cost" type="number" placeholder="تكلفة المعمل" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-cyan-600 text-white font-black">🏭 إرسال للمعمل</button>
                </form>
                <div class="space-y-2 text-xs">
                    ${labOrders.length ? labOrders.map(o => `<div class="p-3 rounded-2xl border bg-white dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2"><div><strong class="font-mono">${o.id}</strong> — <strong>${o.patient}</strong> • سن <span class="font-mono font-bold">${o.tooth}</span> • ${o.type} (لون <strong>${o.shade}</strong>) • ${o.labName} • تكلفة: <span class="font-mono">${o.cost}</span></div><button type="button" onclick="DentalPro.advanceLabStatus('${o.id}')" class="px-3 py-1 rounded-xl bg-cyan-600 text-white font-black text-[11px]">${stLbl[o.status] || o.status} ↻</button></div>`).join('') : '<div class="p-5 text-center text-slate-400">لا توجد أوامر لمعمل التركيبات حالياً</div>'}
                </div>`;
        } else {
            body = `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border space-y-3 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input id="dp-ord-patient" placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="dp-ord-phone" placeholder="رقم الهاتف" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <textarea id="dp-ord-items" rows="3" placeholder="اكتب أشعة الأسنان (OPG / CBCT / Periapical) أو تحاليل (CBC / PT-INR / HbA1c) أو الروشتة العلاجية..." class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"></textarea>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="DentalPro.submitClinicalOrder('rad')" class="px-4 py-2 rounded-xl bg-purple-600 text-white font-black">🩻 طلب أشعة أسنان (OPG/CBCT)</button>
                        <button type="button" onclick="DentalPro.submitClinicalOrder('lab')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-black">🔬 طلب تحاليل معمل</button>
                        <button type="button" onclick="DentalPro.submitClinicalOrder('rx')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black">💊 طباعة روشتة وعلاج</button>
                    </div>
                </div>`;
        }

        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-cyan-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b pb-3">
                    <div><h3 class="font-black text-base">🦷 استوديو طب الأسنان التخصصي (Dental Pro — كل التخصصات + معامل التركيبات + الطلبات)</h3><p class="text-[11px] text-slate-500">كافة إجراءات وتخصصات الأسنان + تتبع معمل التركيبات + طلبات الأشعة والمعمل والروشتة</p></div>
                    <button type="button" onclick="document.getElementById('dental-pro-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
                </div>
                <div class="flex flex-wrap gap-2">
                    ${tabBtn('specialties', '🦷 كافة تخصصات وإجراءات الأسنان (7 أقسام)')}
                    ${tabBtn('dental_lab', `🏭 متابعة معمل التركيبات (${labOrders.length})`)}
                    ${tabBtn('orders', '🩻 طلب أشعة + 🔬 معمل + 💊 علاج')}
                </div>
                ${body}
            </div>`;
    }
};

// =============================================================================
// 3. منظومة عيادات الجلدية والليزر والتجميل (DermaLaserPro)
// =============================================================================
const DermaLaserPro = {
    _tab: 'laser',
    SPECIALTIES: [
        { cat: '🔦 ليزر إزالة الشعر (Laser Hair Removal)', items: ['جسم كامل (Full Body + Bikini + Underarm)', 'جلسة رتوش ومتابعة ليزر', 'وجه / ذقن / تحديد لحية', 'ساقين / ذراعين / ظهر وبطن'] },
        { cat: '💉 الفيلر والبوتوكس (Injectables)', items: ['فيلر شفاه / خدود / خط ابتسامة / تكساس', 'بوتوكس جبهة وحول العين والتكشيرة', 'بوتوكس فرط التعرّق (Hyperhidrosis)', 'خيوط شد الوجه والرقبة (Threads)'] },
        { cat: '✨ النضارة والبلازما والميزوثيرابي', items: ['بلازما PRP للشعر والوجه', 'حقن إكسوزوم (Exosomes) وسكين بوستر', 'ميزوثيرابي نضارة وتفتيح وهالات', 'خلايا جذعية وعلاج تساقط الشعر'] },
        { cat: '⚡ الأجهزة التجميلية والتقشير', items: ['فراكشنال ليزر للندبات والمسام', 'هايفو HIFU لشد الوجه واللغد', 'ديرمابن + هيدرافيشال + ليزر كربوني', 'تقشير بارد / كوزميلان / تقشير كيميائي'] },
        { cat: '🩺 الأمراض الجلدية وزراعة الشعر', items: ['علاج حب الشباب وآثاره', 'علاج الإكزيما والصدفية والبهاق والحساسية', 'إزالة زوائد جلدية وشامات بالكي البارد/الليزر', 'تقييم وزراعة الشعر (FUE / DHI)'] }
    ],

    getLaserLog() { return _SpecialtyCore.read('alwagih_derma_laser_v1', []); },
    saveLaserLog(l) { _SpecialtyCore.write('alwagih_derma_laser_v1', l); },
    getInjLog() { return _SpecialtyCore.read('alwagih_derma_inj_v1', []); },
    saveInjLog(l) { _SpecialtyCore.write('alwagih_derma_inj_v1', l); },

    openModal(tab = 'laser') {
        this._tab = tab;
        const m = _SpecialtyCore.ensureModal('derma-laser-modal');
        m.classList.remove('hidden');
        this.render();
    },

    addLaserSession(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('dm-ls-patient')?.value || '').trim();
        const device = document.getElementById('dm-ls-device')?.value || 'Candela GentleMax Pro';
        const area = document.getElementById('dm-ls-area')?.value || 'Full Body';
        const skin = document.getElementById('dm-ls-skin')?.value || 'Type III';
        const fluence = (document.getElementById('dm-ls-fluence')?.value || '').trim() || '14 J/cm²';
        const pulses = (document.getElementById('dm-ls-pulses')?.value || '').trim() || '1200';
        if (!patient) return;
        const list = this.getLaserLog();
        list.unshift({ id: 'LSR-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), patient, device, area, skin, fluence, pulses });
        this.saveLaserLog(list);
        _SpecialtyCore.toast(`🔦 تم توثيق جلسة الليزر للمريض «${patient}» (${device} • ${fluence})`, 'success');
        this.render();
    },

    addInjection(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('dm-inj-patient')?.value || '').trim();
        const zone = document.getElementById('dm-inj-zone')?.value || 'الشفاه (Lips)';
        const product = (document.getElementById('dm-inj-product')?.value || '').trim() || 'Juvederm / Botox';
        const qty = (document.getElementById('dm-inj-qty')?.value || '').trim() || '1 ml';
        const batch = (document.getElementById('dm-inj-batch')?.value || '').trim() || 'LOT-2026';
        if (!patient) return;
        const list = this.getInjLog();
        list.unshift({ id: 'INJ-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), patient, zone, product, qty, batch });
        this.saveInjLog(list);
        _SpecialtyCore.toast(`💉 تم توثيق جلسة الحقن (${product} • ${qty}) مع رقم التشغيلة ${batch}`, 'success');
        this.render();
    },

    submitOrder(type) {
        const patientName = (document.getElementById('dm-ord-patient')?.value || '').trim() || 'مريض جلدية';
        const patientPhone = (document.getElementById('dm-ord-phone')?.value || '').trim();
        const items = (document.getElementById('dm-ord-items')?.value || '').trim();
        if (!items) return _SpecialtyCore.toast('⚠️ أدخل التحاليل أو الأشعة أو العلاج المطلوب', 'warning');
        _SpecialtyCore.createExternalOrder({ type, patientName, patientPhone, doctorName: 'استشاري الجلدية والليزر', items, specialtyLabel: 'عيادة الجلدية والليزر والتجميل (Derma Pro)' });
    },

    render() {
        const m = document.getElementById('derma-laser-modal');
        if (!m) return;
        const laser = this.getLaserLog();
        const inj = this.getInjLog();
        const tabBtn = (k, lbl) => `<button type="button" onclick="DermaLaserPro.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-pink-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'laser') {
            body = `
                <form onsubmit="DermaLaserPro.addLaserSession(event)" class="p-3.5 rounded-2xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
                    <input id="dm-ls-patient" required placeholder="اسم المريضة / المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <select id="dm-ls-device" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Candela GentleMax Pro</option><option>Deka Again</option><option>Cynosure Elite</option><option>Diode Laser</option><option>Fractional CO2</option></select>
                    <select id="dm-ls-area" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Full Body جسم كامل</option><option>Face وجه</option><option>Bikini & Underarm</option><option>Legs ساقين</option><option>Arms ذراعين</option></select>
                    <select id="dm-ls-skin" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"><option>Fitzpatrick II</option><option selected>Fitzpatrick III</option><option>Fitzpatrick IV</option><option>Fitzpatrick V</option></select>
                    <div class="flex gap-1"><input id="dm-ls-fluence" placeholder="Fluence 14J" class="w-1/2 px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"><input id="dm-ls-pulses" placeholder="النبضات" class="w-1/2 px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"></div>
                    <button type="submit" class="px-3 py-2 rounded-xl bg-pink-600 text-white font-black">🔦 حفظ جلسة ليزر</button>
                </form>
                <div class="space-y-2 text-xs">${laser.length ? laser.map(x => `<div class="p-3 rounded-2xl border bg-white dark:bg-slate-800 flex flex-wrap justify-between gap-2"><div><strong class="font-mono">${x.id}</strong> — <strong>${x.patient}</strong> • ${x.device} • ${x.area} • ${x.skin} • طاقة: <strong>${x.fluence}</strong> • نبضات: <strong>${x.pulses}</strong></div><span class="text-slate-400 font-mono">${x.date}</span></div>`).join('') : '<div class="p-5 text-center text-slate-400">لا توجد جلسات ليزر مسجلة بعد</div>'}</div>`;
        } else if (this._tab === 'injectables') {
            body = `
                <form onsubmit="DermaLaserPro.addInjection(event)" class="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
                    <input id="dm-inj-patient" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <select id="dm-inj-zone" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>الشفاه (Lips)</option><option>الخدود (Cheeks)</option><option>الجبهة وحول العين (Botox)</option><option>خط الابتسامة (Nasolabial)</option><option>تحديد الفك تكساس (Jawline)</option><option>فروة الرأس (PRP/Meso)</option></select>
                    <input id="dm-inj-product" placeholder="المادة (Juvederm / Botox)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="dm-inj-qty" placeholder="الكمية (1ml / 40U)" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="dm-inj-batch" placeholder="رقم التشغيلة Batch" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-purple-600 text-white font-black">💉 توثيق حقن</button>
                </form>
                <div class="space-y-2 text-xs">${inj.length ? inj.map(x => `<div class="p-3 rounded-2xl border bg-white dark:bg-slate-800 flex flex-wrap justify-between gap-2"><div><strong class="font-mono">${x.id}</strong> — <strong>${x.patient}</strong> • المنطقة: <strong>${x.zone}</strong> • ${x.product} (${x.qty}) • تشغيلة: <span class="font-mono">${x.batch}</span></div><span class="text-slate-400 font-mono">${x.date}</span></div>`).join('') : '<div class="p-5 text-center text-slate-400">لا توجد جلسات فيلر/بوتوكس مسجلة بعد</div>'}</div>`;
        } else if (this._tab === 'specialties') {
            body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">${this.SPECIALTIES.map(s => `<div class="p-3.5 rounded-2xl bg-pink-50/50 dark:bg-pink-950/20 border border-pink-200"><div class="font-black text-pink-800 dark:text-pink-300 mb-2">${s.cat}</div><ul class="space-y-1">${s.items.map(i => `<li class="flex items-center gap-1.5"><span class="text-pink-600 font-black">✓</span><span>${i}</span></li>`).join('')}</ul></div>`).join('')}</div>`;
        } else {
            body = `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border space-y-3 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input id="dm-ord-patient" placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="dm-ord-phone" placeholder="رقم الهاتف" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <textarea id="dm-ord-items" rows="3" placeholder="مثال تحاليل جلدية: Ferritin, Vitamin D, Zinc, CBC, TSH, Free Testosterone • أو أشعة • أو روشتة علاجية..." class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"></textarea>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="DermaLaserPro.submitOrder('lab')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-black">🔬 طلب تحاليل جلدية/هرمونات</button>
                        <button type="button" onclick="DermaLaserPro.submitOrder('rad')" class="px-4 py-2 rounded-xl bg-purple-600 text-white font-black">🩻 طلب أشعة (سونار/دوبلر)</button>
                        <button type="button" onclick="DermaLaserPro.submitOrder('rx')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black">💊 طباعة روشتة وعلاج AR/EN</button>
                        <button type="button" onclick="typeof ClinicalPro!=='undefined'&&ClinicalPro.openBeforeAfterModal()" class="px-4 py-2 rounded-xl bg-teal-600 text-white font-black">📸 مقارن صور قبل وبعد</button>
                        <button type="button" onclick="typeof GrowthCRM!=='undefined'&&GrowthCRM.openStudioModal('packages')" class="px-4 py-2 rounded-xl bg-pink-600 text-white font-black">🎁 باقات جلسات الليزر</button>
                    </div>
                </div>`;
        }

        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-pink-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b pb-3">
                    <div><h3 class="font-black text-base">✨ استوديو عيادات الجلدية والليزر والتجميل (Derma &amp; Laser Pro)</h3><p class="text-[11px] text-slate-500">جلسات الليزر • الفيلر والبوتوكس • كافة تخصصات الجلدية • صور قبل وبعد • طلب معمل وأشعة وعلاج</p></div>
                    <button type="button" onclick="document.getElementById('derma-laser-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
                </div>
                <div class="flex flex-wrap gap-2">
                    ${tabBtn('laser', `🔦 جلسات الليزر (${laser.length})`)}
                    ${tabBtn('injectables', `💉 الفيلر والبوتوكس (${inj.length})`)}
                    ${tabBtn('specialties', '✨ تخصصات وإجراءات الجلدية (5 أقسام)')}
                    ${tabBtn('orders', '🔬 طلب معمل + 🩻 أشعة + 💊 علاج')}
                </div>
                ${body}
            </div>`;
    }
};

// =============================================================================
// 4. منظومة مراكز العلاج الطبيعي والتأهيل (PhysioRehabPro)
// =============================================================================
const PhysioRehabPro = {
    _tab: 'assess',
    SPECIALTIES: [
        { cat: '🦴 العظام والعمود الفقري (Orthopedic)', items: ['انزلاق غضروفي قطني وعنقي', 'خشونة الركبة والمفاصل', 'تيبس الكتف (Frozen Shoulder)', 'آلام أسفل الظهر وعرق النسا'] },
        { cat: '⚽ إصابات الملاعب (Sports Rehab)', items: ['تأهيل الرباط الصليبي (ACL)', 'تمزق العضلات والأربطة والغضروف', 'التواء الكاحل وتقوية الثبات', 'برامج العودة للملاعب (Return to Sport)'] },
        { cat: '🧠 الأعصاب وتأهيل الجلطات (Neuro)', items: ['تأهيل ما بعد الجلطة الدماغية', 'التهاب العصب السابع (Bell\'s Palsy)', 'تأهيل إصابات الحبل الشوكي والأعصاب الطرفية'] },
        { cat: '🧒 الأطفال وما بعد الجراحات والتغذية', items: ['علاج طبيعي أطفال (التأخر الحركي والشلل الدماغي)', 'فك التيبس وتأهيل ما بعد الكسور وتغيير المفصل', 'تغذية علاجية ونحت القوام (Cavitation / Cryo / RF)'] }
    ],
    MODALITIES: ['موجات تصادمية (Shockwave)', 'ليزر علاجي عالي الطاقة (HILT)', 'تنبيه كهربائي (TENS / EMS)', 'موجات فوق صوتية (Ultrasound)', 'شد فقرات (Traction)', 'علاج يدوي وتحريك مفاصل (Manual Therapy)', 'تمارين علاجية وتقوية (Therapeutic Ex.)', 'كمادات حرارية / ثلج (Hot/Cold Pack)'],

    getAssessments() { return _SpecialtyCore.read('alwagih_physio_assess_v1', []); },
    saveAssessments(l) { _SpecialtyCore.write('alwagih_physio_assess_v1', l); },

    openModal(tab = 'assess') {
        this._tab = tab;
        const m = _SpecialtyCore.ensureModal('physio-rehab-modal');
        m.classList.remove('hidden');
        this.render();
    },

    addAssessment(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('ph-patient')?.value || '').trim();
        const spec = document.getElementById('ph-spec')?.value || 'عظام وعمود فقري';
        const area = (document.getElementById('ph-area')?.value || '').trim() || 'الظهر / الركبة';
        const vas = Number(document.getElementById('ph-vas')?.value || 5);
        const rom = (document.getElementById('ph-rom')?.value || '').trim() || '90°';
        const mmt = document.getElementById('ph-mmt')?.value || '3/5';
        const sessions = Number(document.getElementById('ph-sessions')?.value || 12);
        const mods = Array.from(document.querySelectorAll('.ph-mod-chk:checked')).map(c => c.value);
        if (!patient) return;
        const list = this.getAssessments();
        list.unshift({ id: 'PHY-' + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), patient, spec, area, vas, rom, mmt, sessions, mods });
        this.saveAssessments(list);
        _SpecialtyCore.toast(`⚡ تم حفظ بطاقة تقييم العلاج الطبيعي للمريض «${patient}» (VAS: ${vas}/10)`, 'success');
        this.render();
    },

    printAssessment(id) {
        const x = this.getAssessments().find(a => a.id === id);
        if (!x) return;
        _SpecialtyCore.printHtml(`تقرير تقييم وبرنامج العلاج الطبيعي (${x.id})`, `
            <table>
                <tr><th>المريض</th><td><strong>${x.patient}</strong></td><th>التاريخ</th><td>${x.date}</td></tr>
                <tr><th>التخصص</th><td>${x.spec}</td><th>المنطقة المصابة</th><td>${x.area}</td></tr>
                <tr><th>مقياس الألم (VAS)</th><td><strong>${x.vas} / 10</strong></td><th>مدى الحركة (ROM)</th><td>${x.rom}</td></tr>
                <tr><th>القوة العضلية (MMT)</th><td>${x.mmt}</td><th>خطة الجلسات</th><td>${x.sessions} جلسة</td></tr>
                <tr><th>الأجهزة والبروتوكول</th><td colspan="3">${(x.mods || []).join(' • ') || '—'}</td></tr>
            </table>
        `);
    },

    submitOrder(type) {
        const patientName = (document.getElementById('ph-ord-patient')?.value || '').trim() || 'مريض علاج طبيعي';
        const patientPhone = (document.getElementById('ph-ord-phone')?.value || '').trim();
        const items = (document.getElementById('ph-ord-items')?.value || '').trim();
        if (!items) return _SpecialtyCore.toast('⚠️ أدخل الأشعة أو التحليل أو العلاج المطلوب', 'warning');
        _SpecialtyCore.createExternalOrder({ type, patientName, patientPhone, doctorName: 'استشاري العلاج الطبيعي والتأهيل', items, specialtyLabel: 'مركز العلاج الطبيعي والتأهيل (Physio Pro)' });
    },

    render() {
        const m = document.getElementById('physio-rehab-modal');
        if (!m) return;
        const list = this.getAssessments();
        const tabBtn = (k, lbl) => `<button type="button" onclick="PhysioRehabPro.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-amber-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'assess') {
            body = `
                <form onsubmit="PhysioRehabPro.addAssessment(event)" class="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 space-y-3 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-6 gap-2">
                        <input id="ph-patient" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <select id="ph-spec" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>عظام وعمود فقري</option><option>إصابات ملاعب</option><option>أعصاب وتأهيل جلطة</option><option>علاج طبيعي أطفال</option><option>ما بعد الجراحات والكسور</option><option>تغذية علاجية ونحت قوام</option></select>
                        <input id="ph-area" placeholder="المنطقة المصابة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="ph-vas" type="number" min="0" max="10" value="6" placeholder="الألم VAS (0-10)" title="مقياس الألم من 0 إلى 10" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <input id="ph-rom" placeholder="مدى الحركة ROM°" value="95°" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <select id="ph-mmt" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"><option>1/5</option><option>2/5</option><option selected>3/5</option><option>4/5</option><option>5/5</option></select>
                    </div>
                    <div class="flex flex-wrap gap-2 items-center">
                        <span class="font-black text-amber-900 dark:text-amber-300">🛠️ الأجهزة والبروتوكول:</span>
                        ${this.MODALITIES.map(mod => `<label class="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border cursor-pointer font-bold"><input type="checkbox" class="ph-mod-chk" value="${mod}"><span>${mod}</span></label>`).join('')}
                    </div>
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2"><span class="font-bold">عدد جلسات الخطة:</span><input id="ph-sessions" type="number" min="1" value="12" class="w-20 px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold"></div>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">⚡ حفظ التقييم والخطة</button>
                    </div>
                </form>
                <div class="space-y-2 text-xs">${list.length ? list.map(x => `<div class="p-3 rounded-2xl border bg-white dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2"><div><strong class="font-mono">${x.id}</strong> — <strong>${x.patient}</strong> (${x.spec} • ${x.area}) | ألم <strong>VAS ${x.vas}/10</strong> • ROM <strong>${x.rom}</strong> • MMT <strong>${x.mmt}</strong> • خطة <strong>${x.sessions} جلسة</strong><div class="text-[10.5px] text-slate-500 mt-0.5">${(x.mods || []).join(' • ')}</div></div><button type="button" onclick="PhysioRehabPro.printAssessment('${x.id}')" class="px-3 py-1 rounded-xl bg-slate-900 text-white font-bold text-[11px]">🖨️ طباعة A4</button></div>`).join('') : '<div class="p-5 text-center text-slate-400">لا توجد تقييمات علاج طبيعي مسجلة بعد</div>'}</div>`;
        } else if (this._tab === 'specialties') {
            body = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">${this.SPECIALTIES.map(s => `<div class="p-3.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200"><div class="font-black text-amber-800 dark:text-amber-300 mb-2">${s.cat}</div><ul class="space-y-1">${s.items.map(i => `<li class="flex items-center gap-1.5"><span class="text-amber-600 font-black">✓</span><span>${i}</span></li>`).join('')}</ul></div>`).join('')}</div>`;
        } else {
            body = `
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border space-y-3 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input id="ph-ord-patient" placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="ph-ord-phone" placeholder="رقم الهاتف" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <textarea id="ph-ord-items" rows="3" placeholder="مثال أشعة: MRI Lumbar Spine / X-Ray Knee • أو تحاليل: Vitamin D, Calcium, Uric Acid, CRP, ESR • أو روشتة مسكنات وباسط عضلات..." class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"></textarea>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="PhysioRehabPro.submitOrder('rad')" class="px-4 py-2 rounded-xl bg-purple-600 text-white font-black">🩻 طلب أشعة (MRI / X-Ray)</button>
                        <button type="button" onclick="PhysioRehabPro.submitOrder('lab')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-black">🔬 طلب تحاليل (CRP / Vit D)</button>
                        <button type="button" onclick="PhysioRehabPro.submitOrder('rx')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black">💊 طباعة روشتة وعلاج AR/EN</button>
                        <button type="button" onclick="typeof GrowthCRM!=='undefined'&&GrowthCRM.openStudioModal('packages')" class="px-4 py-2 rounded-xl bg-amber-600 text-white font-black">🎁 باقات جلسات التأهيل</button>
                    </div>
                </div>`;
        }

        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-amber-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b pb-3">
                    <div><h3 class="font-black text-base">⚡ استوديو العلاج الطبيعي والتأهيل (Physio &amp; Rehab Pro)</h3><p class="text-[11px] text-slate-500">تقييم VAS / ROM / MMT • الأجهزة والبروتوكولات • كل تخصصات العلاج الطبيعي • طلب أشعة وتحليل وعلاج</p></div>
                    <button type="button" onclick="document.getElementById('physio-rehab-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
                </div>
                <div class="flex flex-wrap gap-2">
                    ${tabBtn('assess', `📊 بطاقة التقييم والأجهزة (${list.length})`)}
                    ${tabBtn('specialties', '⚡ تخصصات العلاج الطبيعي (4 أقسام)')}
                    ${tabBtn('orders', '🩻 طلب أشعة + 🔬 تحاليل + 💊 علاج')}
                </div>
                ${body}
            </div>`;
    }
};

// =============================================================================
// 5. منظومة التوريدات والموردين ومرتجع الشراء للصيدلية (PharmacySuppliersPro)
// =============================================================================
const PharmacySuppliersPro = {
    getInvoices() { return _SpecialtyCore.read('alwagih_pharm_supplies_v1', []); },
    saveInvoices(l) { _SpecialtyCore.write('alwagih_pharm_supplies_v1', l); },

    openModal() {
        const m = _SpecialtyCore.ensureModal('pharm-suppliers-modal');
        m.classList.remove('hidden');
        this.render();
    },

    addSupplyInvoice(e) {
        if (e) e.preventDefault();
        const supplier = (document.getElementById('ps-sup-name')?.value || '').trim();
        const drug = (document.getElementById('ps-drug-name')?.value || '').trim();
        const qty = Math.max(1, Number(document.getElementById('ps-qty')?.value || 1));
        const unitCost = Math.max(0, Number(document.getElementById('ps-cost')?.value || 0));
        const sellPrice = Math.max(0, Number(document.getElementById('ps-sell')?.value || 0));
        const expiry = document.getElementById('ps-expiry')?.value || '2027-12-31';
        const batch = (document.getElementById('ps-batch')?.value || '').trim() || ('B-' + String(Date.now()).slice(-4));
        const type = document.getElementById('ps-type')?.value || 'supply';
        if (!supplier || !drug) return;

        const total = qty * unitCost;
        const list = this.getInvoices();
        const inv = { id: (type === 'return' ? 'RET-' : 'SUP-') + String(Date.now()).slice(-5), date: _SpecialtyCore.today(), type, supplier, drug, qty, unitCost, sellPrice, total, expiry, batch };
        list.unshift(inv);
        this.saveInvoices(list);

        // تحديث مخزون الصيدلية تلقائياً
        try {
            const drugsKey = 'alwagih_pharmacy_drugs';
            const drugs = JSON.parse(localStorage.getItem(drugsKey) || '[]') || [];
            const ex = drugs.find(d => String(d.name || '').toLowerCase() === drug.toLowerCase());
            const delta = type === 'return' ? -qty : qty;
            if (ex) {
                ex.stock = Math.max(0, Number(ex.stock || 0) + delta);
                if (sellPrice > 0) ex.price = sellPrice;
                ex.expiry = expiry;
            } else if (type === 'supply') {
                drugs.unshift({ id: 'drg_' + Date.now(), name: drug, generic: drug, category: 'توريد موردين', stock: qty, min_stock: 5, price: sellPrice || Math.round(unitCost * 1.25), expiry, batch });
            }
            localStorage.setItem(drugsKey, JSON.stringify(drugs));
            if (typeof PharmacyApp !== 'undefined' && PharmacyApp.loadData) PharmacyApp.loadData();
        } catch (err) {}

        _SpecialtyCore.toast(type === 'return' ? `↩️ تم تسجيل مرتجع مورد (${qty} × ${drug}) وخصمه من المخزون` : `🚚 تم تسجيل فاتورة التوريد (${inv.id}) وإضافة ${qty} عبوة للمخزون!`, 'success');
        this.render();
    },

    printLedger() {
        const list = this.getInvoices();
        const totSup = list.filter(x => x.type === 'supply').reduce((s, x) => s + x.total, 0);
        const totRet = list.filter(x => x.type === 'return').reduce((s, x) => s + x.total, 0);
        _SpecialtyCore.printHtml('كشف توريدات ومشتريات ومرتجعات الصيدلية', `
            <p style="font-size:12px;">إجمالي التوريدات: <strong>${totSup.toLocaleString()} ${_SpecialtyCore.curr()}</strong> • إجمالي المرتجعات: <strong>${totRet.toLocaleString()} ${_SpecialtyCore.curr()}</strong> • الصافي للموردين: <strong>${(totSup - totRet).toLocaleString()} ${_SpecialtyCore.curr()}</strong></p>
            <table><thead><tr><th>الكود</th><th>التاريخ</th><th>النوع</th><th>المورد</th><th>الصنف</th><th>الكمية</th><th>التكلفة</th><th>الإجمالي</th><th>التشغيلة / الصلاحية</th></tr></thead>
            <tbody>${list.map(x => `<tr><td>${x.id}</td><td>${x.date}</td><td>${x.type === 'return' ? 'مرتجع' : 'توريد'}</td><td>${x.supplier}</td><td><strong>${x.drug}</strong></td><td>${x.qty}</td><td>${x.unitCost}</td><td><strong>${x.total.toLocaleString()}</strong></td><td>${x.batch} / ${x.expiry}</td></tr>`).join('') || '<tr><td colspan="9">لا توجد فواتير</td></tr>'}</tbody></table>
        `);
    },

    render() {
        const m = document.getElementById('pharm-suppliers-modal');
        if (!m) return;
        const list = this.getInvoices();
        const c = _SpecialtyCore.curr();
        const totSup = list.filter(x => x.type === 'supply').reduce((s, x) => s + x.total, 0);
        const totRet = list.filter(x => x.type === 'return').reduce((s, x) => s + x.total, 0);

        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-emerald-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b pb-3">
                    <div><h3 class="font-black text-base">🚚 إدارة توريدات الصيدلية والموردين ومرتجع الشراء (FEFO)</h3><p class="text-[11px] text-slate-500">إجمالي التوريدات: ${totSup.toLocaleString()} ${c} • المرتجعات: ${totRet.toLocaleString()} ${c} • الصافي: ${(totSup - totRet).toLocaleString()} ${c}</p></div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="PharmacySuppliersPro.printLedger()" class="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">🖨️ طباعة كشف الموردين</button>
                        <button type="button" onclick="document.getElementById('pharm-suppliers-modal').classList.add('hidden')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
                    </div>
                </div>
                <form onsubmit="PharmacySuppliersPro.addSupplyInvoice(event)" class="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <select id="ps-type" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="supply">🚚 فاتورة توريد وشراء جديدة</option><option value="return">↩️ مرتجع لمورد</option></select>
                    <input id="ps-sup-name" required placeholder="اسم الشركة الموردة / المخزن *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="ps-drug-name" required placeholder="اسم الدواء / المستحضر *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="ps-qty" type="number" min="1" value="10" placeholder="الكمية" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="ps-cost" type="number" min="0" step="0.01" placeholder="سعر الشراء للعبوة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="ps-sell" type="number" min="0" step="0.01" placeholder="سعر البيع للجمهور" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <div class="flex gap-1"><input id="ps-batch" placeholder="التشغيلة" class="w-1/2 px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"><input id="ps-expiry" type="date" value="2027-12-31" class="w-1/2 px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono"></div>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">✅ حفظ وتحديث المخزون</button>
                </form>
                <div class="overflow-x-auto border rounded-2xl text-xs">
                    <table class="w-full text-right"><thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="p-2">الكود</th><th class="p-2">النوع</th><th class="p-2">المورد</th><th class="p-2">الدواء</th><th class="p-2">الكمية</th><th class="p-2">سعر الشراء</th><th class="p-2">الإجمالي</th><th class="p-2">الصلاحية</th></tr></thead>
                    <tbody>${list.length ? list.map(x => `<tr class="border-t"><td class="p-2 font-mono">${x.id}</td><td class="p-2 font-bold ${x.type === 'return' ? 'text-rose-600' : 'text-emerald-700'}">${x.type === 'return' ? '↩️ مرتجع' : '🚚 توريد'}</td><td class="p-2 font-bold">${x.supplier}</td><td class="p-2">${x.drug}</td><td class="p-2 font-mono">${x.qty}</td><td class="p-2 font-mono">${x.unitCost}</td><td class="p-2 font-mono font-bold">${x.total.toLocaleString()} ${c}</td><td class="p-2 font-mono">${x.expiry}</td></tr>`).join('') : '<tr><td colspan="8" class="p-5 text-center text-slate-400">لا توجد فواتير توريد مسجلة بعد</td></tr>'}</tbody></table>
                </div>
            </div>`;
    }
};

window.HospitalHIS = HospitalHIS;
window.DentalPro = DentalPro;
window.DermaLaserPro = DermaLaserPro;
window.PhysioRehabPro = PhysioRehabPro;
window.PharmacySuppliersPro = PharmacySuppliersPro;
