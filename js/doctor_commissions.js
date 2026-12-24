/**
 * محرك نسب ومستحقات الأطباء البسيط والحي (Simple Doctor Commissions Engine v1.0)
 * يدعم حساب مستحقات كل طبيب من كل خدمة كاش/فيزا فعلية مدفوعة:
 * - إما بنسبة مئوية (%) من صافي الخدمة المدفوعة
 * - أو بمبلغ ثابت (ج.م) عن كل زيارة / خدمة
 * مع تقرير مستحقات حي قابل للطباعة والتصدير لمدير العيادة والمحاسب والطبيب نفسه.
 */
const DoctorCommissions = {
    RULES_KEY: 'alwagih_doctor_comm_rules_v1',

    DEFAULT_RULES: [
        { doctor: 'د. مؤمن البحيري', mode: 'percent', value: 40, corpMode: 'percent', corpValue: 30, note: 'كاش 40% • تعاقد 30%' },
        { doctor: 'د. أحمد العوضي', mode: 'fixed', value: 150, corpMode: 'fixed', corpValue: 100, note: 'كاش 150 ج.م ثابت • تعاقد 100 ج.م ثابت' },
        { doctor: 'د. سارة محمود', mode: 'percent', value: 35, corpMode: 'percent', corpValue: 25, note: 'كاش 35% • تعاقد 25%' },
        { doctor: 'د. طارق الشناوي', mode: 'fixed', value: 120, corpMode: 'fixed', corpValue: 90, note: 'كاش 120 ج.م • تعاقد 90 ج.م' }
    ],

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    getRules() {
        try {
            const raw = localStorage.getItem(this._k(this.RULES_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (e) {}
        return JSON.parse(JSON.stringify(this.DEFAULT_RULES));
    },

    saveRules(rules) {
        localStorage.setItem(this._k(this.RULES_KEY), JSON.stringify(rules));
        return rules;
    },

    upsertRule({ doctor, mode = 'percent', value = 35, corpMode = 'percent', corpValue = 25, note = '' }) {
        const cleanDoc = String(doctor || '').trim();
        if (!cleanDoc) return null;
        const rules = this.getRules();
        const rec = {
            doctor: cleanDoc,
            mode: mode === 'fixed' ? 'fixed' : 'percent',
            value: Math.max(0, Number(value || 0)),
            corpMode: corpMode === 'fixed' ? 'fixed' : 'percent',
            corpValue: Math.max(0, Number(corpValue || 0)),
            note: String(note || `كاش: ${mode === 'fixed' ? value + ' ج.م' : value + '%'} • تعاقد: ${corpMode === 'fixed' ? corpValue + ' ج.م' : corpValue + '%'}`).trim()
        };
        const idx = rules.findIndex(r => r.doctor.trim() === cleanDoc);
        if (idx >= 0) rules[idx] = rec;
        else rules.unshift(rec);
        this.saveRules(rules);

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'commission_rule',
                entity: 'doctor_commission',
                entityId: cleanDoc,
                summary: `تحديث قاعدة عمولة ${cleanDoc}: ${rec.mode === 'fixed' ? rec.value + ' ج.م ثابت' : rec.value + '%'}`,
                after: rec
            });
        }
        return rec;
    },

    getRuleForDoctor(doctorName) {
        const clean = String(doctorName || '').trim();
        const rules = this.getRules();
        const exact = rules.find(r => r.doctor.trim() === clean);
        if (exact) return exact;
        const partial = rules.find(r => clean.includes(r.doctor.trim()) || r.doctor.trim().includes(clean));
        return partial || { doctor: clean || 'طبيب العيادة', mode: 'percent', value: 35, note: 'افتراضي 35%' };
    },

    /**
     * حساب مستحقات كل الأطباء لحظياً من الحجوزات الكاش/الفيزا الفعلية المدفوعة
     */
    calculateLiveDues({ doctorFilter = '', dateFrom = '', dateTo = '' } = {}) {
        const apptKey = this._k('alwagih_appointments');
        let appts = [];
        try {
            const raw = localStorage.getItem(apptKey);
            if (raw) appts = JSON.parse(raw) || [];
        } catch (e) {}

        // شمل خدمات الكاش/الفيزا + خدمات التعاقدات والتأمين (غير الملغاة وغير المستردة بالكامل)
        const eligibleVisits = appts.filter(a => {
            if (!a || a.status === 'cancelled' || a.status === 'refunded') return false;
            const d = String(a.date || '').slice(0, 10);
            if (dateFrom && d && d < dateFrom) return false;
            if (dateTo && d && d > dateTo) return false;
            const isCorp = a.payment_type === 'corporate';
            const val = isCorp
                ? (Number(a.company_claim_amount || a.amount || 0) + Number(a.patient_paid_amount || 0))
                : (Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : (a.amount || 0)) - Number(a.refund_amount || 0));
            return val > 0;
        });

        const byDoc = new Map();
        const rules = this.getRules();
        rules.forEach(r => {
            byDoc.set(r.doctor, {
                doctor: r.doctor,
                rule: r,
                visitsCount: 0,
                grossCash: 0,
                cashDue: 0,
                grossCorp: 0,
                corpDue: 0,
                doctorDue: 0,
                clinicShare: 0,
                items: []
            });
        });

        eligibleVisits.forEach(a => {
            const docName = (a.exam_doctor || a.doctor_name || a.supervising_doctor || 'طبيب العيادة').trim();
            if (doctorFilter && !docName.includes(doctorFilter) && !doctorFilter.includes(docName)) return;

            const rule = this.getRuleForDoctor(docName);
            const isCorp = a.payment_type === 'corporate';
            let paid = 0, due = 0;
            if (isCorp) {
                paid = Math.max(0, Number(a.company_claim_amount || a.amount || 0) + Number(a.patient_paid_amount || 0));
                const cMode = rule.corpMode || rule.mode || 'percent';
                const cVal = rule.corpValue !== undefined ? Number(rule.corpValue) : Math.max(0, Number(rule.value || 30) - 5);
                due = cMode === 'fixed' ? Math.min(paid, cVal) : Math.round(paid * (cVal / 100));
            } else {
                paid = Math.max(0, Number(a.patient_paid_amount !== undefined ? a.patient_paid_amount : (a.amount || 0)) - Number(a.refund_amount || 0));
                due = rule.mode === 'fixed' ? Math.min(paid, Number(rule.value || 0)) : Math.round(paid * (Number(rule.value || 0) / 100));
            }
            const clinicNet = Math.max(0, paid - due);

            if (!byDoc.has(docName)) {
                byDoc.set(docName, { doctor: docName, rule, visitsCount: 0, grossCash: 0, cashDue: 0, grossCorp: 0, corpDue: 0, doctorDue: 0, clinicShare: 0, items: [] });
            }
            const bucket = byDoc.get(docName);
            bucket.visitsCount += 1;
            if (isCorp) { bucket.grossCorp += paid; bucket.corpDue += due; }
            else { bucket.grossCash += paid; bucket.cashDue += due; }
            bucket.doctorDue += due;
            bucket.clinicShare += clinicNet;
            bucket.items.push({
                code: a.booking_code || a.id,
                date: a.date || '',
                patient: a.patient_name || a.patient?.full_name || 'مريض',
                procedure: a.procedure_name || a.procedure_notes || 'كشف / جلسة',
                paymentMethod: isCorp ? `🏢 تعاقد (${a.contract_name || 'تأمين'})` : (a.payment_method_label || 'كاش'),
                paid,
                due,
                clinicNet
            });
        });

        let summary = Array.from(byDoc.values());
        if (doctorFilter) {
            summary = summary.filter(s => s.doctor.includes(doctorFilter) || doctorFilter.includes(s.doctor));
        }

        const totals = summary.reduce((acc, s) => {
            acc.visitsCount += s.visitsCount;
            acc.grossCash += s.grossCash;
            acc.cashDue += s.cashDue;
            acc.grossCorp += s.grossCorp;
            acc.corpDue += s.corpDue;
            acc.doctorDue += s.doctorDue;
            acc.clinicShare += s.clinicShare;
            return acc;
        }, { visitsCount: 0, grossCash: 0, cashDue: 0, grossCorp: 0, corpDue: 0, doctorDue: 0, clinicShare: 0 });

        return { summary, totals };
    },

    openModal({ doctorOnly = '' } = {}) {
        if (typeof document === 'undefined') return;
        this._doctorOnly = doctorOnly || '';
        const prof = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        const canEditRules = !this._doctorOnly && prof && ['admin', 'superadmin', 'branch_manager', 'accountant'].includes(prof.role);

        document.getElementById('alwagih-doc-comm-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-doc-comm-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[92vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-600 text-white flex items-center justify-center text-xl shadow">💰</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">${this._doctorOnly ? `تقرير مستحقاتي ونسب الكاش — ${this._doctorOnly}` : 'نسب ومستحقات الأطباء من خدمات الكاش (% أو مبلغ ثابت)'}</h3>
                            <p class="text-[11px] text-slate-500">محسوبة لحظياً من كل خدمة كاش/فيزا مدفوعة بالفرع الحالي مع استبعاد الملغى والمرتجعات</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="DoctorCommissions.printReport()" class="btn-press px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black">🖨️ طباعة كشف المستحقات</button>
                        <button type="button" onclick="DoctorCommissions.exportCSV()" class="btn-press px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black">📗 Excel</button>
                        <button type="button" onclick="document.getElementById('alwagih-doc-comm-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                    </div>
                </div>

                ${canEditRules ? `
                <form onsubmit="DoctorCommissions._submitRule(event)" class="mt-3 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs shrink-0">
                    <div class="sm:col-span-4">
                        <label class="block font-bold mb-1">اسم الطبيب *</label>
                        <input type="text" id="dc-rule-doc" required placeholder="مثال: د. مؤمن البحيري" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">نوع الاحتساب</label>
                        <select id="dc-rule-mode" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="percent">📊 نسبة مئوية (%)</option>
                            <option value="fixed">💵 مبلغ ثابت (ج.م / خدمة)</option>
                        </select>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block font-bold mb-1">القيمة *</label>
                        <input type="number" id="dc-rule-val" required min="0" value="40" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-black">
                    </div>
                    <div class="sm:col-span-3">
                        <button type="submit" class="btn-press w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow">💾 حفظ قاعدة الطبيب</button>
                    </div>
                </form>` : ''}

                <div id="dc-modal-body" class="flex-1 overflow-y-auto pt-4 space-y-4 text-xs"></div>
            </div>
        `;
        document.body.appendChild(modal);
        this._renderBody();
    },

    _submitRule(e) {
        if (e) e.preventDefault();
        const doctor = document.getElementById('dc-rule-doc')?.value?.trim();
        const mode = document.getElementById('dc-rule-mode')?.value || 'percent';
        const value = Number(document.getElementById('dc-rule-val')?.value || 0);
        if (!doctor) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الطبيب', 'warning');
            return;
        }
        this.upsertRule({ doctor, mode, value });
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم حفظ قاعدة مستحقات ${doctor} (${mode === 'fixed' ? value + ' ج.م ثابت' : value + '%'})`, 'success');
        this._renderBody();
    },

    _renderBody() {
        const body = document.getElementById('dc-modal-body');
        if (!body) return;
        const { summary, totals } = this.calculateLiveDues({ doctorFilter: this._doctorOnly });

        body.innerHTML = `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div class="text-[10px] font-bold text-slate-500">إجمالي خدمات الكاش</div>
                    <div class="text-lg font-black font-mono text-slate-900 dark:text-white">${totals.visitsCount} خدمة</div>
                </div>
                <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800">
                    <div class="text-[10px] font-bold text-sky-700 dark:text-sky-300">إجمالي المحصّل كاش/فيزا</div>
                    <div class="text-lg font-black font-mono text-sky-700 dark:text-sky-300">${totals.grossCash.toLocaleString()} ج.م</div>
                </div>
                <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <div class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">إجمالي مستحقات الأطباء</div>
                    <div class="text-lg font-black font-mono text-emerald-700 dark:text-emerald-300">${totals.doctorDue.toLocaleString()} ج.م</div>
                </div>
                <div class="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                    <div class="text-[10px] font-bold text-indigo-700 dark:text-indigo-300">صافي حصة المركز</div>
                    <div class="text-lg font-black font-mono text-indigo-700 dark:text-indigo-300">${totals.clinicShare.toLocaleString()} ج.م</div>
                </div>
            </div>

            <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table class="w-full text-right">
                    <thead class="bg-slate-100 dark:bg-slate-800">
                        <tr>
                            <th class="py-2.5 px-3">الطبيب</th>
                            <th class="py-2.5 px-3">قاعدة الاحتساب (كاش / تعاقد)</th>
                            <th class="py-2.5 px-3">الحالات</th>
                            <th class="py-2.5 px-3">مستحق الكاش</th>
                            <th class="py-2.5 px-3">مستحق التعاقدات</th>
                            <th class="py-2.5 px-3">صافي دخل الطبيب (كاش + تعاقد)</th>
                            <th class="py-2.5 px-3">صافي المركز</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${summary.map(s => `
                            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td class="py-2.5 px-3 font-black text-slate-900 dark:text-white">🩺 ${s.doctor}</td>
                                <td class="py-2.5 px-3">
                                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${s.rule.mode === 'fixed' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'}">
                                        كاش: ${s.rule.mode === 'fixed' ? `${s.rule.value} ج.م` : `${s.rule.value}%`} • تعاقد: ${(s.rule.corpMode || s.rule.mode) === 'fixed' ? `${s.rule.corpValue ?? s.rule.value} ج.م` : `${s.rule.corpValue ?? Math.max(0, s.rule.value - 5)}%`}
                                    </span>
                                </td>
                                <td class="py-2.5 px-3 font-mono font-bold">${s.visitsCount}</td>
                                <td class="py-2.5 px-3 font-mono font-bold text-sky-700">${(s.cashDue || 0).toLocaleString()} ج.م</td>
                                <td class="py-2.5 px-3 font-mono font-bold text-purple-700">${(s.corpDue || 0).toLocaleString()} ج.م</td>
                                <td class="py-2.5 px-3 font-mono font-black text-emerald-700 text-sm">${s.doctorDue.toLocaleString()} ج.م</td>
                                <td class="py-2.5 px-3 font-mono font-bold text-indigo-700">${s.clinicShare.toLocaleString()} ج.م</td>
                            </tr>
                        `).join('') || '<tr><td colspan="7" class="py-6 text-center text-slate-400">لا توجد خدمات كاش أو تعاقدات مسجلة حتى الآن</td></tr>'}
                    </tbody>
                </table>
            </div>

            ${summary.some(s => s.items.length > 0) ? `
            <div class="space-y-2">
                <h4 class="font-black text-slate-700 dark:text-slate-300">📋 تفصيل الخدمات المحسوبة:</h4>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 max-h-60">
                    <table class="w-full text-right text-[11px]">
                        <thead class="bg-slate-50 dark:bg-slate-800 sticky top-0">
                            <tr><th class="py-2 px-3">الكود / التاريخ</th><th class="py-2 px-3">الطبيب</th><th class="py-2 px-3">المريض</th><th class="py-2 px-3">الخدمة</th><th class="py-2 px-3">المدفوع</th><th class="py-2 px-3">مستحق الطبيب</th></tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${summary.flatMap(s => s.items.map(it => `
                                <tr>
                                    <td class="py-1.5 px-3 font-mono">${it.code} • ${it.date}</td>
                                    <td class="py-1.5 px-3 font-bold">${s.doctor}</td>
                                    <td class="py-1.5 px-3">${it.patient}</td>
                                    <td class="py-1.5 px-3">${it.procedure}</td>
                                    <td class="py-1.5 px-3 font-mono">${it.paid.toLocaleString()} ج.م (${it.paymentMethod})</td>
                                    <td class="py-1.5 px-3 font-mono font-black text-emerald-700">${it.due.toLocaleString()} ج.م</td>
                                </tr>
                            `)).join('')}
                        </tbody>
                    </table>
                </div>
            </div>` : ''}
        `;
    },

    printReport() {
        const { summary, totals } = this.calculateLiveDues({ doctorFilter: this._doctorOnly });
        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML('تقرير مستحقات ونسب الأطباء (خدمات الكاش)', new Date().toLocaleDateString('ar-EG'))
            : '<h2>تقرير مستحقات ونسب الأطباء</h2>';
        const inner = `
            ${hdr}
            <div style="margin:12px 0;font-size:13px;">إجمالي الخدمات: <strong>${totals.visitsCount}</strong> | إجمالي الكاش: <strong>${totals.grossCash.toLocaleString()} ج.م</strong> | مستحقات الأطباء: <strong style="color:#047857;">${totals.doctorDue.toLocaleString()} ج.م</strong> | صافي المركز: <strong>${totals.clinicShare.toLocaleString()} ج.م</strong></div>
            <table>
                <thead><tr><th>الطبيب</th><th>قاعدة الاحتساب</th><th>الخدمات</th><th>إجمالي الكاش</th><th>مستحق الطبيب</th><th>صافي المركز</th></tr></thead>
                <tbody>
                    ${summary.map(s => `<tr><td><strong>${s.doctor}</strong></td><td>${s.rule.mode === 'fixed' ? `${s.rule.value} ج.م ثابت` : `${s.rule.value}%`}</td><td>${s.visitsCount}</td><td>${s.grossCash.toLocaleString()} ج.م</td><td><strong>${s.doctorDue.toLocaleString()} ج.م</strong></td><td>${s.clinicShare.toLocaleString()} ج.م</td></tr>`).join('')}
                </tbody>
            </table>
            <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;"><div>إعداد الحسابات: ....................</div><div>اعتماد مدير العيادة: ....................</div></div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview('تقرير مستحقات ونسب الأطباء', inner);
        }
    },

    exportCSV() {
        const { summary } = this.calculateLiveDues({ doctorFilter: this._doctorOnly });
        const header = ['الطبيب', 'نوع القاعدة', 'القيمة', 'عدد الخدمات', 'إجمالي الكاش', 'مستحق الطبيب', 'صافي المركز'];
        const rows = summary.map(s => [s.doctor, s.rule.mode === 'fixed' ? 'مبلغ ثابت' : 'نسبة مئوية %', s.rule.value, s.visitsCount, s.grossCash, s.doctorDue, s.clinicShare]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `doctor-commissions-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast('📗 تم تصدير تقرير مستحقات الأطباء بنجاح!', 'success');
    }
};

window.DoctorCommissions = DoctorCommissions;
