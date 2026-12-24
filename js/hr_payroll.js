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
            const overtimeHrs = myAtt.reduce((sum, a) => sum + Number(a.overtimeHours || 0), 0);
            const absentDays = myAtt.filter(a => a.status === 'absent').length;
            const overtimePay = Math.round(overtimeHrs * 75);
            const absentDed = Math.round(absentDays * (s.baseSalary > 0 ? s.baseSalary / 30 : 0));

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
            const deductions = advances + penalties + absentDed;
            const netPay = Math.max(0, Math.round(gross - deductions));

            return {
                staff: s,
                month: ym,
                doctorCasesCount,
                doctorRevenue: Math.round(doctorRevenue),
                commissionPay,
                overtimeHrs,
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
                <form onsubmit="HRPayroll._submitAttendance(event)" class="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <div class="sm:col-span-2"><label class="block text-[10px] font-bold mb-1">الموظف / الطبيب / التمريض</label><select id="hr-a-staff" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${staff.map(s => `<option value="${s.id}">${s.name} (${trackLabels[s.track]})</option>`).join('')}</select></div>
                    <div><label class="block text-[10px] font-bold mb-1">التاريخ</label><input type="date" id="hr-a-date" value="${new Date().toISOString().slice(0,10)}" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                    <div><label class="block text-[10px] font-bold mb-1">الحالة</label><select id="hr-a-status" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"><option value="present">✅ حضور منتظم</option><option value="late">⏰ تأخير</option><option value="leave">🌴 إجازة معتمدة</option><option value="absent">❌ غياب</option></select></div>
                    <div><label class="block text-[10px] font-bold mb-1">ساعات إضافية (OT)</label><input type="number" id="hr-a-ot" min="0" value="0" class="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                    <button type="submit" class="btn-press py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">✓ تسجيل الحضور</button>
                </form>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2 px-3">التاريخ</th><th class="py-2 px-3">الاسم</th><th class="py-2 px-3">الحالة</th><th class="py-2 px-3">وقت الدخول</th><th class="py-2 px-3">إضافي (OT)</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${att.slice(0, 40).map(a => `<tr><td class="py-2 px-3 font-mono">${a.date}</td><td class="py-2 px-3 font-bold">${a.staffName}</td><td class="py-2 px-3 font-bold">${a.status === 'present' ? '✅ حضور' : a.status === 'late' ? '⏰ تأخير' : a.status === 'leave' ? '🌴 إجازة' : '❌ غياب'}</td><td class="py-2 px-3 font-mono">${a.checkIn}</td><td class="py-2 px-3 font-mono">${a.overtimeHours} س</td></tr>`).join('') || '<tr><td colspan="5" class="py-6 text-center text-slate-400">لا توجد سجلات حضور بعد</td></tr>'}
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
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="HRPayroll.postPayrollToExpenses('${ym}')" class="btn-press px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">💸 ترحيل الرواتب للمصروفات</button>
                        <button type="button" onclick="HRPayroll.exportPayrollExcel('${ym}')" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">📗 تصدير Excel</button>
                    </div>
                </div>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">الاسم والمسار</th><th class="py-2.5 px-3">أساسي + بدلات</th><th class="py-2.5 px-3">عمولة الأطباء</th><th class="py-2.5 px-3">إضافي / مكافآت</th><th class="py-2.5 px-3">خصومات وسلف</th><th class="py-2.5 px-3">الصافي المستحق</th><th class="py-2.5 px-3 text-center">قسيمة راتب</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${rows.map(r => `
                                <tr>
                                    <td class="py-2.5 px-3"><strong>${r.staff.name}</strong><div class="text-[10px] text-slate-500">${trackLabels[r.staff.track]} • ${r.staff.roleTitle}</div></td>
                                    <td class="py-2.5 px-3 font-mono">${(r.staff.baseSalary + r.staff.allowance).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 font-mono text-purple-700 font-bold">${r.commissionPay.toLocaleString()} ج.م ${r.doctorCasesCount ? `<div class="text-[9px] text-slate-400">(${r.doctorCasesCount} حالة)</div>` : ''}</td>
                                    <td class="py-2.5 px-3 font-mono text-emerald-700">+${(r.overtimePay + r.bonuses).toLocaleString()}</td>
                                    <td class="py-2.5 px-3 font-mono text-rose-600">-${r.deductions.toLocaleString()}</td>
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
    }
};

if (typeof window !== 'undefined') window.HRPayroll = HRPayroll;
