/**
 * المرحلة 2: نظام الموارد البشرية الشامل والرواتب ونسب الأطباء (HR & Payroll Engine v1.0)
 * - 3 مسارات منظمة: الأطباء (نسب كشف وجلسات) + التمريض والفنيين (شيفتات) + الموظفين والإداريين
 * - حضور وانصراف يومي + إجازات + سلف ومكافآت وجزاءات (معزول لكل فرع)
 * - حساب مسيّر الرواتب الشهري التلقائي من واقع حالات الفرع + طباعة قسيمة راتب (Payslip) باسم المركز
 * - ترحيل إجمالي الرواتب إلى المصروفات الشهرية بضغطة زر + تصدير Excel UTF-8 BOM
 */

const HRPayroll = {
    STAFF_KEY: 'alwagih_hr_staff_v2',
    ATTENDANCE_KEY: 'alwagih_hr_attendance_v2',
    ADJUSTMENTS_KEY: 'alwagih_hr_adjustments_v2',
    _activeTab: 'staff',

    DEFAULT_STAFF: [
        { id: 'st_doc_1', code: 'DOC-01', name: 'د. مؤمن البحيري', track: 'doctor', roleTitle: 'استشاري علاج طبيعي وتأهيل', phone: '01001112233', baseSalary: 0, commissionPct: 35, allowance: 0, shift: 'صباحي + مسائي', active: true },
        { id: 'st_doc_2', code: 'DOC-02', name: 'د. معتز علاء', track: 'doctor', roleTitle: 'أخصائي علاج طبيعي وإصابات ملاعب', phone: '01002223344', baseSalary: 3500, commissionPct: 25, allowance: 500, shift: 'مسائي', active: true },
        { id: 'st_doc_3', code: 'DOC-03', name: 'د. محمد جمال', track: 'doctor', roleTitle: 'أخصائي علاج طبيعي', phone: '01003334455', baseSalary: 3000, commissionPct: 25, allowance: 0, shift: 'صباحي', active: true },
        { id: 'st_nur_1', code: 'NUR-01', name: 'أ. سارة محمود', track: 'nursing', roleTitle: 'ممرضة وفنية أجهزة علاج طبيعي', phone: '01114445566', baseSalary: 5200, commissionPct: 0, allowance: 600, shift: 'صباحي (10ص - 6م)', active: true },
        { id: 'st_nur_2', code: 'NUR-02', name: 'أ. محمود حسن', track: 'nursing', roleTitle: 'فني سحب عينات ومعمل', phone: '01115556677', baseSalary: 5800, commissionPct: 0, allowance: 700, shift: 'مسائي (2م - 10م)', active: true },
        { id: 'st_adm_1', code: 'ADM-01', name: 'أ. نهى علي', track: 'staff', roleTitle: 'مسؤولة الاستقبال والريسبشن', phone: '01226667788', baseSalary: 4800, commissionPct: 0, allowance: 400, shift: 'صباحي', active: true },
        { id: 'st_adm_2', code: 'ADM-02', name: 'أ. طارق سمير', track: 'staff', roleTitle: 'محاسب ومدير حسابات', phone: '01227778899', baseSalary: 7500, commissionPct: 0, allowance: 500, shift: 'إداري كامل', active: true }
    ],

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    getStaff() {
        try {
            const raw = localStorage.getItem(this._k(this.STAFF_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        if (typeof BranchManager !== 'undefined' && !BranchManager.isMainBranch()) return [];
        this.saveStaff(this.DEFAULT_STAFF);
        return JSON.parse(JSON.stringify(this.DEFAULT_STAFF));
    },

    saveStaff(list) {
        try { localStorage.setItem(this._k(this.STAFF_KEY), JSON.stringify(list)); } catch (e) {}
        return list;
    },

    upsertStaff(item) {
        const list = this.getStaff();
        const idx = item.id ? list.findIndex(x => x.id === item.id) : -1;
        const rec = {
            id: item.id || ('st_' + Date.now()),
            code: String(item.code || ((item.track === 'doctor' ? 'DOC-' : item.track === 'nursing' ? 'NUR-' : 'ADM-') + String(list.length + 1).padStart(2, '0'))).trim(),
            name: String(item.name || '').trim(),
            track: item.track || 'staff',
            roleTitle: String(item.roleTitle || '').trim(),
            phone: String(item.phone || '—').trim(),
            baseSalary: Math.max(0, Number(item.baseSalary || 0)),
            commissionPct: Math.min(100, Math.max(0, Number(item.commissionPct || 0))),
            allowance: Math.max(0, Number(item.allowance || 0)),
            shift: String(item.shift || 'صباحي').trim(),
            active: item.active !== false
        };
        if (idx >= 0) list[idx] = rec;
        else list.unshift(rec);
        return this.saveStaff(list);
    },

    deleteStaff(id) {
        return this.saveStaff(this.getStaff().filter(x => x.id !== id));
    },

    // الحضور والانصراف
    getAttendance() {
        try { return JSON.parse(localStorage.getItem(this._k(this.ATTENDANCE_KEY)) || '[]'); } catch (e) { return []; }
    },

    recordAttendance({ staffId, date, status, checkIn, checkOut, overtimeHours }) {
        const list = this.getAttendance();
        const staff = this.getStaff().find(s => s.id === staffId);
        if (!staff) return null;
        const d = date || new Date().toISOString().slice(0, 10);
        const rec = {
            id: 'att_' + Date.now(),
            staffId,
            staffName: staff.name,
            track: staff.track,
            date: d,
            status: status || 'present', // present | late | absent | leave
            checkIn: checkIn || new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
            checkOut: checkOut || '—',
            overtimeHours: Math.max(0, Number(overtimeHours || 0))
        };
        const filtered = list.filter(x => !(x.staffId === staffId && x.date === d));
        filtered.unshift(rec);
        localStorage.setItem(this._k(this.ATTENDANCE_KEY), JSON.stringify(filtered.slice(0, 1000)));
        return rec;
    },

    // السلف والمكافآت والجزاءات
    getAdjustments() {
        try { return JSON.parse(localStorage.getItem(this._k(this.ADJUSTMENTS_KEY)) || '[]'); } catch (e) { return []; }
    },

    addAdjustment({ staffId, month, type, amount, reason }) {
        const staff = this.getStaff().find(s => s.id === staffId);
        if (!staff) return null;
        const list = this.getAdjustments();
        const rec = {
            id: 'adj_' + Date.now(),
            staffId,
            staffName: staff.name,
            month: month || new Date().toISOString().slice(0, 7),
            type: type || 'bonus', // bonus | advance | penalty
            amount: Math.max(0, Number(amount || 0)),
            reason: String(reason || '').trim(),
            date: new Date().toISOString().slice(0, 10)
        };
        list.unshift(rec);
        localStorage.setItem(this._k(this.ADJUSTMENTS_KEY), JSON.stringify(list));
        return rec;
    },

    /**
     * حساب مسيّر الرواتب الشهري + نسب الأطباء الفعلية من حالات الفرع النشط
     */
    calculateMonthlyPayroll(yearMonth) {
        const ym = yearMonth || new Date().toISOString().slice(0, 7);
        const staff = this.getStaff().filter(s => s.active !== false);
        const att = this.getAttendance().filter(a => String(a.date || '').startsWith(ym));
        const adjs = this.getAdjustments().filter(a => a.month === ym);

        let branchCases = [];
        try { branchCases = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]'); } catch (e) {}
        const monthCases = branchCases.filter(c => String(c.date || '').startsWith(ym) && c.status !== 'cancelled' && c.status !== 'voided');

        return staff.map(s => {
            const myAtt = att.filter(a => a.staffId === s.id);
            const presentDays = myAtt.filter(a => a.status === 'present' || a.status === 'late').length;
            const absentDays = myAtt.filter(a => a.status === 'absent').length;
            const lateMinutes = myAtt.reduce((sum, a) => sum + Number(a.lateMinutes || 0), 0);
            const overtimeHrs = myAtt.reduce((sum, a) => sum + Number(a.overtimeHours || 0), 0);
            const hourlyRate = s.baseSalary > 0 ? (s.baseSalary / 240) : 50;
            const overtimePay = Math.round(overtimeHrs * Math.max(hourlyRate * 1.5, 50));
            const absentDed = Math.round(absentDays * (s.baseSalary > 0 ? s.baseSalary / 30 : 0));
            const lateDed = Math.round((lateMinutes / 60) * hourlyRate);

            // حساب عمولة الطبيب الفعلية من حالات الشهر
            let doctorCasesCount = 0;
            let doctorRevenue = 0;
            if (s.track === 'doctor' && s.commissionPct > 0) {
                const firstToken = s.name.replace(/^د\.\s*/, '').split(' ')[0];
                const myCases = monthCases.filter(c =>
                    String(c.exam_doctor || '').includes(firstToken) ||
                    String(c.supervising_doctor || '').includes(firstToken) ||
                    String(c.doctor_name || '').includes(firstToken)
                );
                doctorCasesCount = myCases.length;
                doctorRevenue = myCases.reduce((sum, c) => sum + Number(c.amount || c.gross_amount || 0), 0);
            }
            const commissionPay = Math.round((doctorRevenue * Number(s.commissionPct || 0)) / 100);

            const myAdjs = adjs.filter(a => a.staffId === s.id);
            const bonuses = myAdjs.filter(a => a.type === 'bonus').reduce((sum, a) => sum + a.amount, 0);
            const advances = myAdjs.filter(a => a.type === 'advance').reduce((sum, a) => sum + a.amount, 0);
            const penalties = myAdjs.filter(a => a.type === 'penalty').reduce((sum, a) => sum + a.amount, 0);

            const gross = s.baseSalary + s.allowance + commissionPay + overtimePay + bonuses;
            const deductions = advances + penalties + absentDed + lateDed;
            const netPay = Math.max(0, Math.round(gross - deductions));

            return {
                staff: s,
                month: ym,
                presentDays,
                absentDays,
                lateMinutes,
                lateDed,
                doctorCasesCount,
                doctorRevenue: Math.round(doctorRevenue),
                commissionPay,
                overtimeHrs: Math.round(overtimeHrs * 10) / 10,
                overtimePay,
                bonuses,
                advances,
                penalties,
                absentDed,
                gross: Math.round(gross),
                deductions: Math.round(deductions),
                netPay
            };
        });
    },

    // =========================================================================
    // الواجهة التفاعلية الشاملة لإدارة الموارد البشرية والرواتب
    // =========================================================================
    openHRModal(tab = 'staff') {
        this._activeTab = tab;
        let modal = document.getElementById('hr-payroll-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'hr-payroll-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md">👥</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">نظام الموارد البشرية الشامل (HR) — الأطباء والتمريض والموظفين والرواتب</h3>
                            <p class="text-[11px] text-slate-500">ملفات العاملين، الحضور والشيفتات، السلف والجزاءات، وحساب مسيّر الرواتب وعمولات الأطباء تلقائياً لكل فرع</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('hr-payroll-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <!-- Sub-Tabs -->
                <div class="flex flex-wrap items-center gap-1.5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0 text-xs">
                    ${[
                        ['staff', '👨‍⚕️ ملفات الأطباء والتمريض والموظفين'],
                        ['attendance', '⏱️ الحضور والانصراف والشيفتات'],
                        ['adjustments', '⚖️ السلف والمكافآت والجزاءات'],
                        ['payroll', '💵 مسيّر الرواتب الشهري والعمولات']
                    ].map(([k, lbl]) => `
                        <button type="button" onclick="HRPayroll.openHRModal('${k}')" class="btn-press px-3.5 py-2 rounded-xl font-black ${this._activeTab === k ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${lbl}</button>
                    `).join('')}
                </div>

                <div id="hr-modal-body" class="flex-1 overflow-y-auto pt-4 space-y-4 text-xs"></div>
            </div>
        `;
        modal.classList.remove('hidden');
        this._renderBody();
    },

    _renderBody() {
        const body = document.getElementById('hr-modal-body');
        if (!body) return;
        const staff = this.getStaff();
        const trackLabels = { doctor: '🩺 طبيب', nursing: '💉 تمريض / فني', staff: '💼 إداري / موظف' };

        if (this._activeTab === 'staff') {
            body.innerHTML = `
                <form onsubmit="HRPayroll._submitStaff(event)" class="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2.5">
                    <div class="font-black text-sky-900 dark:text-sky-200">➕ إضافة طبيب أو ممرض أو موظف جديد للفرع النشط:</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        <input type="text" id="hr-s-name" required placeholder="الاسم الكامل *" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                        <select id="hr-s-track" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            <option value="doctor">🩺 الأطباء والاستشاريون</option>
                            <option value="nursing">💉 التمريض والفنيون</option>
                            <option value="staff">💼 الموظفون والريسبشن والإدارة</option>
                        </select>
                        <input type="text" id="hr-s-role" required placeholder="المسمى الوظيفي / التخصص *" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <input type="tel" id="hr-s-phone" placeholder="رقم الهاتف" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                        <input type="number" id="hr-s-base" min="0" value="4500" placeholder="الراتب الأساسي (ج.م)" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        <input type="number" id="hr-s-comm" min="0" max="100" value="0" placeholder="نسبة الطبيب % (للأطباء)" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        <input type="number" id="hr-s-allow" min="0" value="500" placeholder="البدلات الشهرية" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                        <input type="text" id="hr-s-shift" value="صباحي (10ص - 6م)" placeholder="الشيفت / الوردية" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <button type="submit" class="btn-press py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-sm">💾 إضافة للطاقم</button>
                    </div>
                </form>

                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800">
                            <tr><th class="py-2.5 px-3">الكود / الاسم</th><th class="py-2.5 px-3">المسار والوظيفة</th><th class="py-2.5 px-3">الشيفت</th><th class="py-2.5 px-3">الأساسي / البدلات</th><th class="py-2.5 px-3">نسبة الطبيب</th><th class="py-2.5 px-3 text-center">إجراء</th></tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${staff.map(s => `
                                <tr>
                                    <td class="py-2.5 px-3"><strong class="text-slate-900 dark:text-white">${s.name}</strong><div class="text-[10px] font-mono text-slate-500">${s.code} • 📞 ${s.phone}</div></td>
                                    <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">${trackLabels[s.track] || s.track}</span><div class="text-[11px] text-slate-500 mt-0.5">${s.roleTitle}</div></td>
                                    <td class="py-2.5 px-3">${s.shift}</td>
                                    <td class="py-2.5 px-3 font-mono font-bold text-emerald-700">${s.baseSalary.toLocaleString()} + ${s.allowance.toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 font-mono font-black text-purple-700">${s.commissionPct}%</td>
                                    <td class="py-2.5 px-3 text-center"><button type="button" onclick="HRPayroll._delStaff('${s.id}')" class="text-rose-600 font-bold hover:underline">حذف</button></td>
                                </tr>
                            `).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-400">لا يوجد طاقم مسجل بهذا الفرع بعد — أضف أول موظف/طبيب بالأعلى</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else if (this._activeTab === 'attendance') {
            const att = this.getAttendance();
            body.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                    <div>
                        <div class="font-black text-indigo-900 dark:text-indigo-200 text-xs">👆 استيراد شيت جهاز البصمة (ZKTeco / Hikvision / Excel) واحتساب المرتبات تلقائياً</div>
                        <div class="text-[11px] text-slate-500">ارفع ملف البصمة (.xlsx / .csv) ليقوم النظام تلقائياً بحساب الحضور، الغياب، دقائق التأخير، الإضافي، وصافي المرتبات</div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="HRPayroll.downloadBiometricTemplate()" class="btn-press px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-300 text-indigo-700 dark:text-indigo-300 font-bold text-xs">📄 تحميل قالب شيت البصمة</button>
                        <button type="button" onclick="HRPayroll.openBiometricImportModal()" class="btn-press px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md">👆📥 رفع شيت البصمة واحتساب المرتبات</button>
                    </div>
                </div>
                <form onsubmit="HRPayroll._submitAttendance(event)" class="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <div class="sm:col-span-2"><label class="block text-[10px] font-bold mb-1">الموظف / الطبيب / التمريض</label><select id="hr-a-staff" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${staff.map(s => `<option value="${s.id}">${s.name} (${trackLabels[s.track]})</option>`).join('')}</select></div>
                    <div><label class="block text-[10px] font-bold mb-1">التاريخ</label><input type="date" id="hr-a-date" value="${new Date().toISOString().slice(0,10)}" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                    <div><label class="block text-[10px] font-bold mb-1">الحالة</label><select id="hr-a-status" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"><option value="present">✅ حضور منتظم</option><option value="late">⏰ تأخير</option><option value="leave">🌴 إجازة معتمدة</option><option value="absent">❌ غياب</option></select></div>
                    <div><label class="block text-[10px] font-bold mb-1">ساعات إضافية (OT)</label><input type="number" id="hr-a-ot" min="0" value="0" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                    <button type="submit" class="btn-press py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">✓ تسجيل الحضور</button>
                </form>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2 px-3">التاريخ</th><th class="py-2 px-3">الاسم</th><th class="py-2 px-3">الحالة</th><th class="py-2 px-3">الحضور / الانصراف</th><th class="py-2 px-3">تأخير / إضافي</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${att.slice(0, 60).map(a => `<tr><td class="py-2 px-3 font-mono">${a.date}</td><td class="py-2 px-3 font-bold">${a.staffName}</td><td class="py-2 px-3 font-bold">${a.status === 'present' ? '✅ حضور' : a.status === 'late' ? '⏰ تأخير' : a.status === 'leave' ? '🌴 إجازة' : '❌ غياب'}</td><td class="py-2 px-3 font-mono">${a.checkIn || '—'} ← ${a.checkOut || '—'}</td><td class="py-2 px-3 font-mono">${a.lateMinutes ? `<span class="text-rose-600 font-bold">تأخير ${a.lateMinutes} د</span>` : ''} ${a.overtimeHours ? `<span class="text-emerald-700 font-bold">إضافي ${a.overtimeHours} س</span>` : (!a.lateMinutes ? '—' : '')}</td></tr>`).join('') || '<tr><td colspan="5" class="py-6 text-center text-slate-400">لا توجد سجلات حضور بعد — سجل يدوياً أو ارفع شيت البصمة بالأعلى</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else if (this._activeTab === 'adjustments') {
            const adjs = this.getAdjustments();
            body.innerHTML = `
                <form onsubmit="HRPayroll._submitAdjustment(event)" class="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <div class="sm:col-span-2"><label class="block text-[10px] font-bold mb-1">الموظف / الطبيب</label><select id="hr-j-staff" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${staff.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></div>
                    <div><label class="block text-[10px] font-bold mb-1">النوع</label><select id="hr-j-type" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"><option value="bonus">🎁 مكافأة / حافز (+)</option><option value="advance">💵 سلفة (-)</option><option value="penalty">⚖️ جزاء / خصم (-)</option></select></div>
                    <div><label class="block text-[10px] font-bold mb-1">المبلغ (ج.م)</label><input type="number" id="hr-j-amt" required min="1" placeholder="500" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                    <div><label class="block text-[10px] font-bold mb-1">السبب</label><input type="text" id="hr-j-reason" required placeholder="مثال: تميز أو سلفة شهرية" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900"></div>
                    <button type="submit" class="btn-press py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">💾 حفظ الحركة</button>
                </form>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2 px-3">الشهر / التاريخ</th><th class="py-2 px-3">الاسم</th><th class="py-2 px-3">النوع</th><th class="py-2 px-3">المبلغ</th><th class="py-2 px-3">السبب</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${adjs.map(a => `<tr><td class="py-2 px-3 font-mono">${a.month} (${a.date})</td><td class="py-2 px-3 font-bold">${a.staffName}</td><td class="py-2 px-3 font-bold">${a.type === 'bonus' ? '🎁 مكافأة' : a.type === 'advance' ? '💵 سلفة' : '⚖️ خصم'}</td><td class="py-2 px-3 font-mono font-black ${a.type === 'bonus' ? 'text-emerald-700' : 'text-rose-600'}">${a.type === 'bonus' ? '+' : '-'}${a.amount.toLocaleString()} ج.م</td><td class="py-2 px-3">${a.reason}</td></tr>`).join('') || '<tr><td colspan="5" class="py-6 text-center text-slate-400">لا توجد سلف أو مكافآت مسجلة</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else {
            const ym = document.getElementById('hr-payroll-month')?.value || new Date().toISOString().slice(0, 7);
            const rows = this.calculateMonthlyPayroll(ym);
            const totNet = rows.reduce((s, r) => s + r.netPay, 0);
            const totComm = rows.reduce((s, r) => s + r.commissionPay, 0);

            body.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                    <div class="flex items-center gap-2">
                        <label class="font-black">شهر المسيّر:</label>
                        <input type="month" id="hr-payroll-month" value="${ym}" onchange="HRPayroll._renderBody()" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold">
                        <span class="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-mono font-black">إجمالي الصافي: ${totNet.toLocaleString()} ج.م (منها عمولات أطباء: ${totComm.toLocaleString()} ج.م)</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="HRPayroll.openBiometricImportModal()" class="btn-press px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black">👆📥 رفع شيت البصمة</button>
                        <button type="button" onclick="HRPayroll.postPayrollToExpenses('${ym}')" class="btn-press px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">💸 ترحيل الرواتب للمصروفات</button>
                        <button type="button" onclick="HRPayroll.exportPayrollExcel('${ym}')" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">📗 تصدير Excel</button>
                    </div>
                </div>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">الاسم والمسار</th><th class="py-2.5 px-3">البصمة (حضور/غياب/تأخير)</th><th class="py-2.5 px-3">أساسي + بدلات</th><th class="py-2.5 px-3">عمولة الأطباء</th><th class="py-2.5 px-3">إضافي / مكافآت</th><th class="py-2.5 px-3">خصومات (غياب/تأخير/سلف)</th><th class="py-2.5 px-3">الصافي المستحق</th><th class="py-2.5 px-3 text-center">قسيمة راتب</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${rows.map(r => `
                                <tr>
                                    <td class="py-2.5 px-3"><strong>${r.staff.name}</strong><div class="text-[10px] text-slate-500">${r.staff.code} • ${trackLabels[r.staff.track]}</div></td>
                                    <td class="py-2.5 px-3 font-mono text-[11px]">
                                        <span class="text-emerald-700 font-bold">✅ ${r.presentDays} يوم</span>
                                        ${r.absentDays ? `<span class="text-rose-600 font-bold mr-1">❌ ${r.absentDays}</span>` : ''}
                                        ${r.lateMinutes ? `<div class="text-[10px] text-amber-700">⏰ تأخير ${r.lateMinutes} د</div>` : ''}
                                        ${r.overtimeHrs ? `<div class="text-[10px] text-indigo-700">⚡ إضافي ${r.overtimeHrs} س</div>` : ''}
                                    </td>
                                    <td class="py-2.5 px-3 font-mono">${(r.staff.baseSalary + r.staff.allowance).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 font-mono text-purple-700 font-bold">${r.commissionPay.toLocaleString()} ج.م ${r.doctorCasesCount ? `<div class="text-[9px] text-slate-400">(${r.doctorCasesCount} حالة)</div>` : ''}</td>
                                    <td class="py-2.5 px-3 font-mono text-emerald-700">+${(r.overtimePay + r.bonuses).toLocaleString()}</td>
                                    <td class="py-2.5 px-3 font-mono text-rose-600">-${r.deductions.toLocaleString()}${r.absentDed || r.lateDed ? `<div class="text-[9px] text-slate-400">غياب ${r.absentDed} + تأخير ${r.lateDed}</div>` : ''}</td>
                                    <td class="py-2.5 px-3 font-mono font-black text-sky-800 dark:text-sky-300 text-sm">${r.netPay.toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 text-center"><button type="button" onclick="HRPayroll.printPayslip('${r.staff.id}','${ym}')" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px]">🖨️ Payslip</button></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>`;
        }
    },

    _submitStaff(e) {
        if (e) e.preventDefault();
        const name = document.getElementById('hr-s-name')?.value?.trim();
        if (!name) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة الاسم الكامل أولاً', 'warning');
            return;
        }
        this.upsertStaff({
            name,
            track: document.getElementById('hr-s-track')?.value,
            roleTitle: document.getElementById('hr-s-role')?.value,
            phone: document.getElementById('hr-s-phone')?.value,
            baseSalary: document.getElementById('hr-s-base')?.value,
            commissionPct: document.getElementById('hr-s-comm')?.value,
            allowance: document.getElementById('hr-s-allow')?.value,
            shift: document.getElementById('hr-s-shift')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تسجيل الفرد الجديد في طاقم الفرع بنجاح!', 'success');
        this._renderBody();
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
    },

    _delStaff(id) {
        this.deleteStaff(id);
        this._renderBody();
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
    },

    _submitAttendance(e) {
        if (e) e.preventDefault();
        this.recordAttendance({
            staffId: document.getElementById('hr-a-staff')?.value,
            date: document.getElementById('hr-a-date')?.value,
            status: document.getElementById('hr-a-status')?.value,
            overtimeHours: document.getElementById('hr-a-ot')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تسجيل حركة الحضور والانصراف بنجاح', 'success');
        this._renderBody();
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
    },

    _submitAdjustment(e) {
        if (e) e.preventDefault();
        const amt = Number(document.getElementById('hr-j-amt')?.value || 0);
        if (amt <= 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال مبلغ صحيح أكبر من صفر', 'warning');
            return;
        }
        this.addAdjustment({
            staffId: document.getElementById('hr-j-staff')?.value,
            type: document.getElementById('hr-j-type')?.value,
            amount: amt,
            reason: document.getElementById('hr-j-reason')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ حركة السلفة / المكافأة / الخصم', 'success');
        this._renderBody();
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
    },

    async postPayrollToExpenses(ym) {
        const rows = this.calculateMonthlyPayroll(ym);
        const total = rows.reduce((s, r) => s + r.netPay, 0);
        if (total <= 0) return;
        if (typeof SheetsSync !== 'undefined' && SheetsSync.syncExpenseToSheet) {
            await SheetsSync.syncExpenseToSheet({
                date: new Date().toISOString().slice(0, 10),
                description: `رواتب ومستحقات الطاقم والأطباء عن شهر ${ym}`,
                amount: total,
                notes: `مسيّر رواتب (${rows.length} فرد)`
            });
        }
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم ترحيل إجمالي الرواتب (${total.toLocaleString()} ج.م) إلى مصروفات الفرع!`, 'success');
    },

    printPayslip(staffId, ym) {
        const row = this.calculateMonthlyPayroll(ym).find(r => r.staff.id === staffId);
        if (!row) return;
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML(`قسيمة راتب شهرية (Payslip) — ${ym}`, `${row.staff.name} (${row.staff.code})`)
            : '';
        const inner = `
            ${hdr}
            <table>
                <tr><th>الاسم والوظيفة</th><td><strong>${row.staff.name}</strong> — ${row.staff.roleTitle}</td></tr>
                <tr><th>الراتب الأساسي + البدلات</th><td>${row.staff.baseSalary.toLocaleString()} + ${row.staff.allowance.toLocaleString()} ج.م</td></tr>
                <tr><th>عمولات ونسب الطبيب (${row.staff.commissionPct}%)</th><td>${row.commissionPay.toLocaleString()} ج.م (${row.doctorCasesCount} حالة)</td></tr>
                <tr><th>ساعات إضافية ومكافآت</th><td>+${(row.overtimePay + row.bonuses).toLocaleString()} ج.م</td></tr>
                <tr><th>السلف والجزاءات والغياب</th><td style="color:#be123c;">-${row.deductions.toLocaleString()} ج.م</td></tr>
                <tr style="background:#ecfdf5;font-size:15px;"><th>صافي الراتب المستحق</th><td><strong>${row.netPay.toLocaleString()} ج.م</strong></td></tr>
            </table>
            <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;"><div>توقيع المستلم: ........................</div><div>اعتماد الإدارة المالية</div></div>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            return Utils.openPrintPreview(`قسيمة راتب ${row.staff.name} (${ym})`, inner);
        }
        return inner;
    },

    exportPayrollExcel(ym) {
        const rows = this.calculateMonthlyPayroll(ym);
        const header = ['الكود', 'الاسم', 'المسار', 'الوظيفة', 'الأساسي', 'البدلات', 'عمولة الأطباء', 'الإضافي والمكافآت', 'الخصومات', 'الصافي'];
        const csv = '\uFEFF' + [header, ...rows.map(r => [r.staff.code, r.staff.name, r.staff.track, r.staff.roleTitle, r.staff.baseSalary, r.staff.allowance, r.commissionPay, r.overtimePay + r.bonuses, r.deductions, r.netPay])].map(x => x.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `payroll-${ym}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast(`📗 تم تصدير مسيّر الرواتب (${rows.length} فرد) بنجاح!`, 'success');
    },

    // =========================================================================
    // محرك رفع شيت البصمة (ZKTeco / Hikvision / Excel) واحتساب المرتبات تلقائياً
    // =========================================================================
    _bioRawRows: [],
    _bioComputed: null,

    downloadBiometricTemplate() {
        const ym = new Date().toISOString().slice(0, 7);
        const rows = [
            ['كود البصمة', 'اسم الموظف', 'التاريخ', 'وقت الحضور', 'وقت الانصراف', 'الحالة', 'ساعات إضافي'],
            ['ADM-01', 'أ. نهى علي', `${ym}-01`, '09:00', '17:30', 'حضور', '0.5'],
            ['ADM-01', 'أ. نهى علي', `${ym}-02`, '09:45', '17:00', 'تأخير', '0'],
            ['ADM-01', 'أ. نهى علي', `${ym}-03`, '', '', 'غياب', '0'],
            ['NUR-01', 'أ. سارة محمود', `${ym}-01`, '08:55', '19:00', 'حضور', '2'],
            ['ADM-02', 'أ. طارق سمير', `${ym}-01`, '09:05', '17:00', 'حضور', '0']
        ];
        const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `biometric-attendance-template-${ym}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast('📄 تم تحميل قالب شيت البصمة الجاهز بنجاح!', 'success');
    },

    _parseTimeToMinutes(t) {
        const m = String(t || '').trim().match(/(\d{1,2}):(\d{2})/);
        if (!m) return null;
        let h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        if (String(t).includes('م') || String(t).toLowerCase().includes('pm')) {
            if (h < 12) h += 12;
        }
        return h * 60 + min;
    },

    openBiometricImportModal() {
        if (typeof document === 'undefined') return;
        this._bioRawRows = [];
        this._bioComputed = null;
        const curYm = new Date().toISOString().slice(0, 7);

        document.getElementById('hr-biometric-import-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'hr-biometric-import-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 border-2 border-indigo-400 shadow-2xl space-y-4 my-auto text-xs text-slate-800 dark:text-slate-100 max-h-[93vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl shadow">👆</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">رفع شيت جهاز البصمة (Excel / CSV) واحتساب المرتبات تلقائياً</h3>
                            <p class="text-[11px] text-slate-500">يدعم شيتات الحضور اليومي وسجلات أجهزة ZKTeco / Hikvision ويحسب الحضور والغياب والتأخير والإضافي وصافي المرتب فوراً</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('hr-biometric-import-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <!-- قواعد احتساب البصمة والمرتبات -->
                <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2.5 shrink-0">
                    <div>
                        <label class="block text-[10px] font-bold mb-1">شهر المرتبات</label>
                        <input type="month" id="bio-month" value="${curYm}" onchange="HRPayroll._recalcBiometricPreview()" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold mb-1">بداية الشيفت</label>
                        <input type="time" id="bio-shift-start" value="09:00" onchange="HRPayroll._recalcBiometricPreview()" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold mb-1">نهاية الشيفت</label>
                        <input type="time" id="bio-shift-end" value="17:00" onchange="HRPayroll._recalcBiometricPreview()" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold mb-1">سماح التأخير (دقيقة)</label>
                        <input type="number" id="bio-grace-min" min="0" value="15" onchange="HRPayroll._recalcBiometricPreview()" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div class="flex items-end">
                        <label class="flex items-center gap-1.5 font-bold cursor-pointer pb-1.5">
                            <input type="checkbox" id="bio-auto-add-staff" checked onchange="HRPayroll._recalcBiometricPreview()" class="w-4 h-4 rounded">
                            <span class="text-[11px]">إضافة موظف جديد تلقائياً</span>
                        </label>
                    </div>
                </div>

                <!-- رفع الملف أو اللصق -->
                <div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border-2 border-dashed border-indigo-400 space-y-2.5 shrink-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <input type="file" id="bio-file-input" accept=".xlsx,.xls,.csv,.txt" onchange="HRPayroll._handleBiometricFile(this)" class="block flex-1 text-xs file:ml-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-indigo-600 file:text-white file:font-black hover:file:bg-indigo-700 cursor-pointer">
                        <button type="button" onclick="HRPayroll.downloadBiometricTemplate()" class="btn-press px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-300 text-indigo-800 dark:text-indigo-200 font-black">📄 تحميل قالب شيت البصمة</button>
                    </div>
                    <details class="text-[11px]">
                        <summary class="cursor-pointer font-bold text-sky-700 dark:text-sky-300">📋 أو الصق جدول البصمة المنسوخ من إكسل مباشرة</summary>
                        <div class="mt-2 space-y-2">
                            <textarea id="bio-paste-area" rows="3" placeholder="كود البصمة، اسم الموظف، التاريخ، وقت الحضور، وقت الانصراف، الحالة..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"></textarea>
                            <button type="button" onclick="HRPayroll._parseBiometricPasted()" class="btn-press px-4 py-1.5 rounded-xl bg-sky-600 text-white font-black">🔍 تحليل واحتساب المرتبات</button>
                        </div>
                    </details>
                </div>

                <!-- معاينة احتساب المرتبات من شيت البصمة -->
                <div id="bio-preview-box" class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 p-3 text-center text-slate-400">
                    ارفع ملف شيت البصمة بالأعلى لمعاينة الحضور والغياب والتأخير واحتساب صافي المرتبات لكل موظف قبل الحفظ
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 shrink-0">
                    <span id="bio-status-text" class="font-bold text-slate-500">جاهز لاستقبال شيت البصمة</span>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="document.getElementById('hr-biometric-import-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                        <button type="button" id="bio-confirm-btn" disabled onclick="HRPayroll.confirmBiometricImportAndCalcPayroll()" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-600 disabled:opacity-40 hover:bg-emerald-700 text-white font-black shadow-md">💾 حفظ شيت البصمة واعتماد المرتبات</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _parseBiometricPasted() {
        const txt = document.getElementById('bio-paste-area')?.value || '';
        const objs = (typeof PatientRegistry !== 'undefined' && PatientRegistry._parseDelimitedText)
            ? PatientRegistry._parseDelimitedText(txt)
            : [];
        this._bioRawRows = objs;
        this._recalcBiometricPreview();
    },

    _handleBiometricFile(input) {
        const file = input && input.files && input.files[0];
        if (!file) return;
        const st = document.getElementById('bio-status-text');
        const box = document.getElementById('bio-preview-box');
        if (st) st.textContent = `⏳ جاري تحليل شيت البصمة (${file.name})...`;
        if (box) box.innerHTML = '<div class="py-6 text-indigo-600 font-black animate-pulse">⏳ جاري قراءة حركات البصمة وحساب المرتبات...</div>';

        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if (ext === 'csv' || ext === 'txt') {
            const reader = new FileReader();
            reader.onload = () => {
                const txt = String(reader.result || '');
                const runParse = (t) => {
                    this._bioRawRows = (typeof PatientRegistry !== 'undefined') ? PatientRegistry._parseDelimitedText(t) : [];
                    this._recalcBiometricPreview();
                };
                if (txt.includes('\uFFFD')) {
                    const r2 = new FileReader();
                    r2.onload = () => runParse(String(r2.result || ''));
                    r2.readAsText(file, 'windows-1256');
                } else {
                    runParse(txt);
                }
            };
            reader.readAsText(file, 'UTF-8');
            return;
        }

        const parseXlsx = () => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                setTimeout(() => {
                    try {
                        const wb = window.XLSX.read(new Uint8Array(ev.target.result), { type: 'array', cellDates: true, cellNF: false, cellStyles: false, sheetRows: 10000 });
                        const sheet = wb.Sheets[wb.SheetNames[0]];
                        const matrix = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });
                        this._bioRawRows = (typeof PatientRegistry !== 'undefined') ? PatientRegistry._matrixToObjects(matrix) : [];
                        this._recalcBiometricPreview();
                    } catch (err) {
                        if (box) box.innerHTML = `<div class="py-6 text-rose-600 font-bold">⚠️ تعذر قراءة ملف إكسل (${err.message}) — احفظه كـ CSV أو الصقه بالأسفل</div>`;
                    }
                }, 30);
            };
            reader.readAsArrayBuffer(file);
        };

        if (typeof window.XLSX !== 'undefined' && typeof window.XLSX.read === 'function') parseXlsx();
        else {
            const sc = document.createElement('script');
            sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
            sc.onload = parseXlsx;
            sc.onerror = () => { if (box) box.innerHTML = '<div class="py-6 text-amber-700 font-bold">⚠️ احفظ ملف البصمة بصيغة CSV أو انسخه والصقه بالأسفل</div>'; };
            document.head.appendChild(sc);
        }
    },

    _recalcBiometricPreview() {
        const rows = this._bioRawRows || [];
        const box = document.getElementById('bio-preview-box');
        const st = document.getElementById('bio-status-text');
        const btn = document.getElementById('bio-confirm-btn');
        if (!rows.length) {
            if (box) box.innerHTML = '<div class="py-6 text-rose-600 font-bold">⚠️ لا توجد صفوف بصمة صالحة في الملف</div>';
            if (btn) btn.disabled = true;
            return;
        }

        const pick = (r, keys) => (typeof PatientRegistry !== 'undefined') ? PatientRegistry._pickCol(r, keys) : '';
        const norm = (s) => (typeof PatientRegistry !== 'undefined') ? PatientRegistry._normAr(s) : String(s || '').toLowerCase().trim();

        const shiftStartMin = this._parseTimeToMinutes(document.getElementById('bio-shift-start')?.value || '09:00') ?? 540;
        const shiftEndMin = this._parseTimeToMinutes(document.getElementById('bio-shift-end')?.value || '17:00') ?? 1020;
        const graceMin = Math.max(0, Number(document.getElementById('bio-grace-min')?.value || 15));
        const autoAdd = Boolean(document.getElementById('bio-auto-add-staff')?.checked);
        let ym = document.getElementById('bio-month')?.value || new Date().toISOString().slice(0, 7);

        const staffList = this.getStaff();
        // تجميع السجلات حسب (الموظف + التاريخ) لدعم الشيت اليومي وسجلات ZKTeco الخام متعددة البصمات
        const grouped = new Map();
        let detectedYm = '';

        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const code = pick(r, ['كود البصمه', 'رقم البصمه', 'كود', 'ac-no', 'emp', 'code', 'id']);
            const name = pick(r, ['اسم الموظف', 'الاسم', 'الموظف', 'name', 'employee']);
            if (!name && !code) continue;

            let dateRaw = pick(r, ['التاريخ', 'اليوم', 'تاريخ', 'date', 'day']);
            let checkIn = pick(r, ['وقت الحضور', 'الحضور', 'دخول', 'clock in', 'check in', 'in']);
            let checkOut = pick(r, ['وقت الانصراف', 'الانصراف', 'خروج', 'clock out', 'check out', 'out']);
            const timePunch = pick(r, ['الوقت', 'البصمه', 'time', 'datetime', 'timestamp']);
            const statusRaw = pick(r, ['الحاله', 'حاله', 'status', 'state']);
            const otRaw = pick(r, ['اضافي', 'ساعات اضافي', 'overtime', 'ot']);

            // دعم عمود DateTime واحد من أجهزة ZKTeco
            if (timePunch && !dateRaw) {
                const dm = timePunch.match(/(\d{4}[-\/]\d{1,2}[-\/]\d{1,2})/);
                if (dm) dateRaw = dm[1];
            }
            if (dateRaw) {
                const parts = dateRaw.replace(/\//g, '-').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
                if (parts) dateRaw = `${parts[1]}-${parts[2].padStart(2, '0')}-${parts[3].padStart(2, '0')}`;
            }
            if (!dateRaw) dateRaw = `${ym}-01`;
            if (!detectedYm && /^\d{4}-\d{2}/.test(dateRaw)) detectedYm = dateRaw.slice(0, 7);

            const empKey = (code ? norm(code) : '') || norm(name);
            const gKey = `${empKey}__${dateRaw}`;
            if (!grouped.has(gKey)) {
                grouped.set(gKey, { code, name: name || code, date: dateRaw, punches: [], checkIn: '', checkOut: '', statusRaw: '', otManual: 0 });
            }
            const g = grouped.get(gKey);
            if (checkIn) g.checkIn = checkIn;
            if (checkOut) g.checkOut = checkOut;
            if (timePunch) {
                const tm = timePunch.match(/(\d{1,2}:\d{2})/);
                if (tm) g.punches.push(tm[1]);
            }
            if (statusRaw) g.statusRaw = statusRaw;
            if (otRaw) g.otManual = Math.max(g.otManual, Number(otRaw) || 0);
        }

        if (detectedYm) {
            ym = detectedYm;
            const mEl = document.getElementById('bio-month');
            if (mEl) mEl.value = ym;
        }

        const parsedRecords = [];
        const empSummary = new Map();

        grouped.forEach(g => {
            if (!g.checkIn && g.punches.length > 0) {
                g.punches.sort((a, b) => (this._parseTimeToMinutes(a) || 0) - (this._parseTimeToMinutes(b) || 0));
                g.checkIn = g.punches[0];
                if (g.punches.length > 1) g.checkOut = g.punches[g.punches.length - 1];
            }

            // مطابقة الموظف بالكود أو الاسم
            let matched = staffList.find(s =>
                (g.code && norm(s.code) === norm(g.code)) ||
                (g.name && (norm(s.name) === norm(g.name) || norm(s.name).includes(norm(g.name)) || norm(g.name).includes(norm(s.name))))
            );

            const stNorm = norm(g.statusRaw);
            let status = 'present';
            let lateMinutes = 0;
            let overtimeHours = g.otManual || 0;

            if (stNorm.includes('غياب') || stNorm.includes('absent')) {
                status = 'absent';
            } else if (stNorm.includes('اجاز') || stNorm.includes('leave')) {
                status = 'leave';
            } else {
                const inMin = this._parseTimeToMinutes(g.checkIn);
                const outMin = this._parseTimeToMinutes(g.checkOut);
                if (inMin === null && outMin === null && !stNorm.includes('حضور')) {
                    status = 'absent';
                } else {
                    if (inMin !== null && inMin > (shiftStartMin + graceMin)) {
                        lateMinutes = inMin - shiftStartMin;
                        status = 'late';
                    } else if (stNorm.includes('تاخير') || stNorm.includes('late')) {
                        status = 'late';
                        lateMinutes = Math.max(lateMinutes, 30);
                    }
                    if (!overtimeHours && outMin !== null && outMin > shiftEndMin + 15) {
                        overtimeHours = Math.round(((outMin - shiftEndMin) / 60) * 10) / 10;
                    }
                }
            }

            const empId = matched ? matched.id : ('NEW_' + norm(g.code || g.name));
            const empName = matched ? matched.name : g.name;
            const empCode = matched ? matched.code : (g.code || 'BIO-NEW');
            const baseSalary = matched ? Number(matched.baseSalary || 0) : 4500;
            const allowance = matched ? Number(matched.allowance || 0) : 0;

            if (!matched && !autoAdd) return;

            parsedRecords.push({
                empId, empName, empCode, isNewStaff: !matched,
                date: g.date, status, checkIn: g.checkIn || '—', checkOut: g.checkOut || '—',
                lateMinutes, overtimeHours
            });

            if (!empSummary.has(empId)) {
                empSummary.set(empId, { empId, empName, empCode, isNewStaff: !matched, baseSalary, allowance, present: 0, absent: 0, leave: 0, lateMin: 0, otHrs: 0 });
            }
            const es = empSummary.get(empId);
            if (status === 'absent') es.absent++;
            else if (status === 'leave') es.leave++;
            else es.present++;
            es.lateMin += lateMinutes;
            es.otHrs = Math.round((es.otHrs + overtimeHours) * 10) / 10;
        });

        const summaryArr = Array.from(empSummary.values()).map(es => {
            const hourly = es.baseSalary > 0 ? (es.baseSalary / 240) : 50;
            const absentDed = Math.round(es.absent * (es.baseSalary > 0 ? es.baseSalary / 30 : 0));
            const lateDed = Math.round((es.lateMin / 60) * hourly);
            const otPay = Math.round(es.otHrs * Math.max(hourly * 1.5, 50));
            const estNet = Math.max(0, Math.round(es.baseSalary + es.allowance + otPay - absentDed - lateDed));
            return { ...es, absentDed, lateDed, otPay, estNet };
        });

        this._bioComputed = { ym, parsedRecords, summaryArr };

        if (summaryArr.length === 0) {
            if (box) box.innerHTML = '<div class="py-6 text-rose-600 font-bold">⚠️ لم يتم مطابقة أي موظف — فعّل «إضافة موظف جديد تلقائياً» أو تأكد من أسماء وأكواد الموظفين</div>';
            if (btn) btn.disabled = true;
            return;
        }

        const totalNet = summaryArr.reduce((s, x) => s + x.estNet, 0);
        if (box) {
            box.innerHTML = `
                <table class="w-full text-right text-[11px]">
                    <thead class="bg-indigo-50 dark:bg-indigo-950 sticky top-0">
                        <tr>
                            <th class="p-2">الموظف / الكود</th>
                            <th class="p-2">حضور</th>
                            <th class="p-2">غياب</th>
                            <th class="p-2">تأخير (د)</th>
                            <th class="p-2">إضافي (س)</th>
                            <th class="p-2">خصم غياب+تأخير</th>
                            <th class="p-2">بدل إضافي</th>
                            <th class="p-2">صافي الراتب المحسوب</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${summaryArr.map(es => `
                            <tr>
                                <td class="p-2 font-bold">${es.empName} <span class="font-mono text-[10px] text-slate-400">(${es.empCode})</span> ${es.isNewStaff ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px]">جديد</span>' : ''}</td>
                                <td class="p-2 font-mono font-bold text-emerald-700">${es.present} يوم</td>
                                <td class="p-2 font-mono font-bold text-rose-600">${es.absent} يوم</td>
                                <td class="p-2 font-mono text-amber-700">${es.lateMin} د</td>
                                <td class="p-2 font-mono text-indigo-700">${es.otHrs} س</td>
                                <td class="p-2 font-mono text-rose-600">-${(es.absentDed + es.lateDed).toLocaleString()} ج.م</td>
                                <td class="p-2 font-mono text-emerald-700">+${es.otPay.toLocaleString()} ج.م</td>
                                <td class="p-2 font-mono font-black text-sky-700 dark:text-sky-300">${es.estNet.toLocaleString()} ج.م</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        }
        if (st) st.textContent = `✅ تم تحليل (${parsedRecords.length}) حركة بصمة لعدد (${summaryArr.length}) موظف عن شهر ${ym} — إجمالي صافي المرتبات: ${totalNet.toLocaleString()} ج.م`;
        if (btn) btn.disabled = false;
    },

    confirmBiometricImportAndCalcPayroll() {
        const comp = this._bioComputed;
        if (!comp || !comp.parsedRecords || comp.parsedRecords.length === 0) return { ok: false, count: 0 };

        // 1. إضافة الموظفين الجدد دفعة واحدة إذا لزم الأمر
        const staff = this.getStaff();
        const idRemap = new Map();
        let newStaffCount = 0;
        comp.summaryArr.forEach((es, idx) => {
            if (es.isNewStaff) {
                const newId = 'st_bio_' + Date.now() + '_' + idx;
                staff.unshift({
                    id: newId,
                    code: es.empCode !== 'BIO-NEW' ? es.empCode : ('BIO-' + String(staff.length + 1).padStart(2, '0')),
                    name: es.empName,
                    track: 'staff',
                    roleTitle: 'موظف (مضاف من شيت البصمة)',
                    phone: '—',
                    baseSalary: es.baseSalary || 4500,
                    commissionPct: 0,
                    allowance: 0,
                    shift: 'صباحي',
                    active: true
                });
                idRemap.set(es.empId, newId);
                newStaffCount++;
            }
        });
        if (newStaffCount > 0) this.saveStaff(staff);

        // 2. حفظ حركات البصمة دفعة واحدة (Batch Save) بدون تعليق مع التحقق الفعلي من الحفظ
        const existingAtt = this.getAttendance();
        const attMap = new Map();
        existingAtt.forEach(a => attMap.set(`${a.staffId}__${a.date}`, a));

        comp.parsedRecords.forEach((r, idx) => {
            const finalStaffId = idRemap.get(r.empId) || r.empId;
            const stObj = staff.find(s => s.id === finalStaffId);
            attMap.set(`${finalStaffId}__${r.date}`, {
                id: 'att_bio_' + Date.now() + '_' + idx,
                staffId: finalStaffId,
                staffName: stObj ? stObj.name : r.empName,
                track: stObj ? stObj.track : 'staff',
                date: r.date,
                status: r.status,
                checkIn: r.checkIn,
                checkOut: r.checkOut,
                lateMinutes: Number(r.lateMinutes || 0),
                overtimeHours: Number(r.overtimeHours || 0),
                source: 'biometric_excel'
            });
        });

        const mergedAtt = Array.from(attMap.values()).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3000);
        try {
            localStorage.setItem(this._k(this.ATTENDANCE_KEY), JSON.stringify(mergedAtt));
        } catch (e) {
            if (typeof Utils !== 'undefined') Utils.showToast('❌ تعذر حفظ شيت البصمة في المتصفح: ' + e.message, 'error');
            return { ok: false, error: e.message };
        }

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'hr_biometric_import',
                entity: 'payroll',
                entityId: comp.ym,
                summary: `رفع وحفظ شيت البصمة (${comp.parsedRecords.length} حركة • ${comp.summaryArr.length} موظف) واحتساب مرتبات شهر ${comp.ym}`
            });
        }

        document.getElementById('hr-biometric-import-modal')?.remove();
        // الانتقال تلقائياً لتبويب مسير الرواتب مع شهر الشيت لعرض المرتبات المحسوبة فوراً
        this._activeTab = 'payroll';
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.highlightTab) HRPortalApp.highlightTab('payroll');
        this._renderBody();
        const mInput = document.getElementById('hr-payroll-month');
        if (mInput && mInput.value !== comp.ym) {
            mInput.value = comp.ym;
            this._renderBody();
        }
        if (typeof HRPortalApp !== 'undefined' && HRPortalApp.refreshKPIs) HRPortalApp.refreshKPIs();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`🎉 تم حفظ شيت البصمة (${comp.parsedRecords.length} حركة) واحتساب مسيّر مرتبات شهر ${comp.ym} بنجاح!`, 'success');
        }
        return { ok: true, count: comp.parsedRecords.length, staffCount: comp.summaryArr.length, month: comp.ym };
    }
};

if (typeof window !== 'undefined') window.HRPayroll = HRPayroll;
