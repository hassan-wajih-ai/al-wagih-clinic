/**
 * منظومة التعاقدات ولوائح الأسعار والموافقات المسبقة والمطالبات والمرفوضات (InsuranceClaimsEngine v1.0 — P2)
 * - تعدد لوائح الأسعار (كاش / شركات تأمين / نقابات / تعاقدات) + حساب التحمل Co-Pay
 * - سجل تتبع الموافقات المسبقة (Pre-Authorization Tracker)
 * - تجميع فواتير شركات التعاقد في مطالبة شهرية رسمية (Monthly Claims) + تسجيل التحصيل وأسباب الرفض (Rejections)
 */
const InsuranceClaims = {
    PRICE_LISTS_KEY: 'alwagih_price_lists_v1',
    PREAUTH_KEY: 'alwagih_preauth_v1',
    CLAIMS_KEY: 'alwagih_monthly_claims_v1',
    _activeTab: 'claims',

    DEFAULT_PRICE_LISTS: [
        { id: 'pl_cash', name: 'لائحة الأسعار النقدية (Cash Standard)', tier: 'cash', discountPct: 0, copayPct: 100, requiresPreAuth: false, note: 'السعر القياسي للعيادات والمعمل والأشعة' },
        { id: 'pl_ins', name: 'لائحة شركات التأمين الطبي (Insurance Tier)', tier: 'insurance', discountPct: 15, copayPct: 20, requiresPreAuth: true, note: 'خصم 15% + تحمل مريض 20% + موافقة مسبقة للفحوصات الكبرى' },
        { id: 'pl_synd', name: 'لائحة النقابات المهنية (Syndicates)', tier: 'syndicate', discountPct: 25, copayPct: 30, requiresPreAuth: false, note: 'خصم 25% للأطباء والمهندسين والمحامين + تحمل 30%' },
        { id: 'pl_corp', name: 'لائحة الشركات والتعاقدات الخاصة (Corporate)', tier: 'corporate', discountPct: 20, copayPct: 10, requiresPreAuth: true, note: 'تحصيل شهري مجمع بمطالبة رسمية' }
    ],

    REJECTION_REASONS: [
        'نقص رقم الموافقة المسبقة (Missing Pre-Auth)',
        'خدمة غير مغطاة بوثيقة التأمين (Non-Covered Service)',
        'نقص التشخيص الطبي أو كود ICD-10',
        'تجاوز الحد السنوي للوثيقة (Limit Exceeded)',
        'تجاوز مهلة تقديم المطالبة (Late Submission)',
        'فروق تسعير عن اللائحة المتفق عليها'
    ],

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey(baseKey) : baseKey;
    },

    getPriceLists() {
        try {
            const raw = localStorage.getItem(this._k(this.PRICE_LISTS_KEY));
            if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length) return p; }
        } catch (e) {}
        return JSON.parse(JSON.stringify(this.DEFAULT_PRICE_LISTS));
    },
    savePriceLists(list) { localStorage.setItem(this._k(this.PRICE_LISTS_KEY), JSON.stringify(list)); },

    getPreAuths() {
        try { return JSON.parse(localStorage.getItem(this._k(this.PREAUTH_KEY)) || '[]') || []; } catch (e) { return []; }
    },
    savePreAuths(list) { localStorage.setItem(this._k(this.PREAUTH_KEY), JSON.stringify(list)); },

    getClaims() {
        try { return JSON.parse(localStorage.getItem(this._k(this.CLAIMS_KEY)) || '[]') || []; } catch (e) { return []; }
    },
    saveClaims(list) { localStorage.setItem(this._k(this.CLAIMS_KEY), JSON.stringify(list)); },

    addPriceList({ name, tier = 'insurance', discountPct = 15, copayPct = 20, requiresPreAuth = true, note = '' }) {
        const clean = String(name || '').trim();
        if (!clean) return null;
        const list = this.getPriceLists();
        const rec = { id: 'pl_' + Date.now(), name: clean, tier, discountPct: Math.max(0, Math.min(100, Number(discountPct || 0))), copayPct: Math.max(0, Math.min(100, Number(copayPct || 0))), requiresPreAuth: Boolean(requiresPreAuth), note };
        list.push(rec);
        this.savePriceLists(list);
        return rec;
    },

    addPreAuth({ patientName, companyName, serviceName, authCode, requestedAmount, status = 'approved' }) {
        const cleanP = String(patientName || '').trim();
        const cleanC = String(companyName || '').trim();
        if (!cleanP || !cleanC) return null;
        const list = this.getPreAuths();
        const rec = {
            id: 'PA-' + String(Date.now()).slice(-6),
            date: new Date().toISOString().slice(0, 10),
            patientName: cleanP,
            companyName: cleanC,
            serviceName: String(serviceName || 'فحص / إجراء طبي').trim(),
            authCode: String(authCode || ('AUTH-' + Math.floor(10000 + Math.random() * 89999))).trim(),
            requestedAmount: Math.max(0, Number(requestedAmount || 0)),
            status
        };
        list.unshift(rec);
        this.savePreAuths(list);
        return rec;
    },

    /**
     * جمع كافة فواتير شركات التعاقد من العيادات والمعمل والأشعة لشهر محدد (مع استبعاد أي سجل محذوف أو ملغي)
     */
    collectCorporateInvoices(ym = '') {
        const items = [];
        let delVis = new Set();
        try { delVis = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_visits_v1')) || '[]')); } catch (e) {}

        try {
            const appts = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]') || [];
            appts.filter(a => a && !delVis.has(String(a.id)) && !delVis.has(String(a.booking_code || '')) && a.status !== 'cancelled' && a.status !== 'voided' && (a.payment_type === 'corporate' || Number(a.company_claim_amount || 0) > 0)).forEach(a => {
                const d = String(a.date || '').slice(0, 10);
                if (ym && d && !d.startsWith(ym)) return;
                const claimAmt = Number(a.company_claim_amount !== undefined ? a.company_claim_amount : (a.amount || 0));
                if (claimAmt <= 0) return;
                items.push({
                    ref: a.booking_code || a.id,
                    date: d,
                    dept: 'العيادات',
                    company: a.contract_name || 'شركة تأمين متعاقدة',
                    patient: a.patient_name || a.patient?.full_name || 'مريض',
                    service: a.procedure_name || a.procedure_notes || 'كشف / جلسة',
                    doctor: a.exam_doctor || a.doctor_name || '',
                    gross: Number(a.amount || claimAmt),
                    copay: Number(a.patient_paid_amount || 0),
                    claimAmount: claimAmt
                });
            });
        } catch (e) {}
        try {
            const labs = JSON.parse(localStorage.getItem(this._k('alwagih_lab_orders')) || '[]') || [];
            labs.filter(o => o && o.status !== 'cancelled' && o.payment_type === 'corporate' && Number(o.net_cost || 0) > Number(o.paid || 0)).forEach(o => {
                const d = String(o.created_at || '').slice(0, 10);
                if (ym && d && !d.startsWith(ym)) return;
                const claimAmt = Math.max(0, Number(o.net_cost || 0) - Number(o.paid || 0));
                if (claimAmt <= 0) return;
                items.push({
                    ref: o.sample_barcode || o.id,
                    date: d,
                    dept: 'المعمل LIS',
                    company: o.contract_name || 'شركة تأمين',
                    patient: o.patient_name || 'مريض',
                    service: o.test_name || 'تحليل طبي',
                    doctor: o.doctor_name || '',
                    gross: Number(o.cost || claimAmt),
                    copay: Number(o.paid || 0),
                    claimAmount: claimAmt
                });
            });
        } catch (e) {}
        try {
            const rads = JSON.parse(localStorage.getItem(this._k('alwagih_rad_orders')) || '[]') || [];
            rads.filter(o => o && o.status !== 'cancelled' && Number(o.net_cost || 0) > Number(o.paid || 0) && String(o.payment_type || '').includes('corp')).forEach(o => {
                const d = String(o.date || '').slice(0, 10);
                if (ym && d && !d.startsWith(ym)) return;
                const claimAmt = Math.max(0, Number(o.net_cost || 0) - Number(o.paid || 0));
                if (claimAmt <= 0) return;
                items.push({
                    ref: o.id,
                    date: d,
                    dept: 'الأشعة RIS',
                    company: o.contract_name || 'شركة تأمين',
                    patient: o.patient_name || 'مريض',
                    service: o.exam_name || 'فحص أشعة',
                    doctor: o.doctor_name || '',
                    gross: Number(o.cost || claimAmt),
                    copay: Number(o.paid || 0),
                    claimAmount: claimAmt
                });
            });
        } catch (e) {}
        return items;
    },

    deleteClaim(claimId, skipConfirm = false) {
        const list = this.getClaims();
        const target = list.find(c => String(c.id) === String(claimId));
        if (!target) return false;
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`تأكيد مسح المطالبة (${target.id} — ${target.company}) بقيمة ${Number(target.totalClaimed || 0).toLocaleString()} ج.م نهائياً؟`)) return false;
        this.saveClaims(list.filter(c => String(c.id) !== String(claimId)));
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'claim_delete', entity: 'insurance_claim', entityId: String(claimId), summary: `مسح مطالبة تأمين نهائياً: ${target.id} (${target.company} — ${target.totalClaimed} ج.م)` });
        }
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync._notifyFinancialsChanged === 'function') SheetsSync._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم مسح المطالبة (${target.id}) نهائياً`, 'info');
        this._renderBody();
        return true;
    },

    clearAllClaims(skipConfirm = false) {
        const claims = this.getClaims();
        const liveInv = this.collectCorporateInvoices('');
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح وتصفير جميع المطالبات الصادرة (${claims.length}) وفواتير التعاقد المعلّقة (${liveInv.length}) لتصبح 0 ج.م؟`)) return false;
        this.saveClaims([]);
        // تصفير أرصدة مطالبات الشركات المعلّقة في العيادات والمعمل والأشعة حتى لا تظهر مبالغ قديمة
        try {
            const apptKey = this._k('alwagih_appointments');
            const appts = JSON.parse(localStorage.getItem(apptKey) || '[]') || [];
            let aChanged = false;
            appts.forEach(a => {
                if (a && Number(a.company_claim_amount || 0) > 0) {
                    a.company_claim_amount = 0;
                    aChanged = true;
                }
            });
            if (aChanged) localStorage.setItem(apptKey, JSON.stringify(appts));
        } catch (e) {}
        try {
            const labKey = this._k('alwagih_lab_orders');
            const labs = JSON.parse(localStorage.getItem(labKey) || '[]') || [];
            let lChanged = false;
            labs.forEach(o => {
                if (o && o.payment_type === 'corporate' && Number(o.net_cost || 0) > Number(o.paid || 0)) {
                    o.net_cost = Number(o.paid || 0);
                    lChanged = true;
                }
            });
            if (lChanged) localStorage.setItem(labKey, JSON.stringify(labs));
        } catch (e) {}
        try {
            const radKey = this._k('alwagih_rad_orders');
            const rads = JSON.parse(localStorage.getItem(radKey) || '[]') || [];
            let rChanged = false;
            rads.forEach(o => {
                if (o && String(o.payment_type || '').includes('corp') && Number(o.net_cost || 0) > Number(o.paid || 0)) {
                    o.net_cost = Number(o.paid || 0);
                    rChanged = true;
                }
            });
            if (rChanged) localStorage.setItem(radKey, JSON.stringify(rads));
        } catch (e) {}

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'claims_clear_all', entity: 'insurance_claim', entityId: 'all', summary: `مسح وتصفير جميع المطالبات الصادرة (${claims.length}) وفواتير التعاقد المعلّقة (${liveInv.length}) إلى 0 ج.م` });
        }
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync._notifyFinancialsChanged === 'function') SheetsSync._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح وتصفير قسم المطالبات بالكامل — الرصيد الآن 0 ج.م!', 'info');
        this._renderBody();
        return true;
    },

    deletePreAuth(id, skipConfirm = false) {
        const list = this.getPreAuths();
        if (!skipConfirm && typeof confirm === 'function' && !confirm('حذف هذه الموافقة المسبقة؟')) return false;
        this.savePreAuths(list.filter(p => String(p.id) !== String(id)));
        this._renderBody();
        return true;
    },

    clearAllPreAuths(skipConfirm = false) {
        if (!skipConfirm && typeof confirm === 'function' && !confirm('تأكيد مسح جميع الموافقات المسبقة؟')) return false;
        this.savePreAuths([]);
        this._renderBody();
        return true;
    },

    generateMonthlyClaimBatch(companyName, ym) {
        const month = ym || new Date().toISOString().slice(0, 7);
        const allCorp = this.collectCorporateInvoices(month);
        const matched = companyName && companyName !== 'ALL'
            ? allCorp.filter(i => i.company.includes(companyName) || companyName.includes(i.company))
            : allCorp;
        const totalClaimed = matched.reduce((s, i) => s + Number(i.claimAmount || 0), 0);
        const batch = {
            id: `CLM-${month.replace('-', '')}-${String(Date.now()).slice(-4)}`,
            month,
            company: companyName && companyName !== 'ALL' ? companyName : (matched[0]?.company || 'مطالبة شركات مجمّعة'),
            createdAt: new Date().toISOString().slice(0, 10),
            itemsCount: matched.length,
            items: matched,
            totalClaimed,
            collectedAmount: 0,
            rejectedAmount: 0,
            rejectionReason: '',
            status: 'submitted'
        };
        const list = this.getClaims();
        list.unshift(batch);
        this.saveClaims(list);
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'invoice_discount',
                entity: 'insurance_claim',
                entityId: batch.id,
                summary: `إصدار مطالبة تأمين شهرية (${batch.id}) لشركة ${batch.company} — ${batch.itemsCount} فاتورة بإجمالي ${totalClaimed.toLocaleString()} ج.م`
            });
        }
        return batch;
    },

    recordClaimSettlement(claimId, { collectedAmount = 0, rejectedAmount = 0, rejectionReason = '' }) {
        const list = this.getClaims();
        const cl = list.find(x => x.id === claimId);
        if (!cl) return null;
        cl.collectedAmount = Math.max(0, Number(collectedAmount || 0));
        cl.rejectedAmount = Math.max(0, Number(rejectedAmount || 0));
        cl.rejectionReason = String(rejectionReason || '').trim();
        const settled = cl.collectedAmount + cl.rejectedAmount;
        if (cl.totalClaimed > 0 && settled >= cl.totalClaimed) cl.status = cl.rejectedAmount > 0 ? 'settled_with_rejection' : 'collected';
        else if (cl.collectedAmount > 0) cl.status = 'partial';
        this.saveClaims(list);
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'invoice_refund',
                entity: 'insurance_claim',
                entityId: cl.id,
                summary: `تسوية مطالبة (${cl.id} — ${cl.company}): محصّل ${cl.collectedAmount} ج.م | مرفوض ${cl.rejectedAmount} ج.م`,
                reason: cl.rejectionReason || 'تسوية مطالبة شهرية'
            });
        }
        return cl;
    },

    openModal(tab = 'claims') {
        this._activeTab = tab;
        document.getElementById('alwagih-insurance-claims-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-insurance-claims-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[92vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-700 text-white flex items-center justify-center text-xl shadow">🏢</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">مركز التعاقدات ولوائح الأسعار والمطالبات والمرفوضات (P2 Claims Engine)</h3>
                            <p class="text-[11px] text-slate-500">تعدد لوائح الأسعار • الموافقات المسبقة Pre-Auth • تجميع المطالبات الشهرية وتسجيل التحصيل وأسباب الرفض</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-insurance-claims-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <div class="flex flex-wrap items-center gap-2 py-3 border-b border-slate-100 dark:border-slate-800 text-xs shrink-0">
                    ${[
                        ['claims', '📑 المطالبات الشهرية والمرفوضات (Claims)'],
                        ['preauth', '📋 الموافقات المسبقة (Pre-Auth)'],
                        ['pricelists', '🏷️ تعدد لوائح الأسعار (Price Lists & Co-Pay)']
                    ].map(([k, lbl]) => `
                        <button type="button" onclick="InsuranceClaims.openModal('${k}')" class="btn-press px-3.5 py-2 rounded-xl font-black ${this._activeTab === k ? 'bg-purple-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${lbl}</button>
                    `).join('')}
                </div>

                <div id="ic-modal-body" class="flex-1 overflow-y-auto pt-4 space-y-4 text-xs"></div>
            </div>
        `;
        document.body.appendChild(modal);
        this._renderBody();
    },

    _renderBody() {
        const body = document.getElementById('ic-modal-body');
        if (!body) return;
        const ym = new Date().toISOString().slice(0, 7);

        if (this._activeTab === 'claims') {
            const liveInv = this.collectCorporateInvoices('');
            const companies = Array.from(new Set(liveInv.map(i => i.company)));
            const claims = this.getClaims();
            const totClaimed = claims.reduce((s, c) => s + Number(c.totalClaimed || 0), 0);
            const totColl = claims.reduce((s, c) => s + Number(c.collectedAmount || 0), 0);
            const totRej = claims.reduce((s, c) => s + Number(c.rejectedAmount || 0), 0);

            body.innerHTML = `
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div class="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200"><div class="text-[10px] font-bold text-purple-700">فواتير شركات جاهزة للمطالبة</div><div class="text-lg font-black font-mono text-purple-800">${liveInv.length} فاتورة</div></div>
                    <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200"><div class="text-[10px] font-bold text-sky-700">إجمالي المطالبات الصادرة</div><div class="text-lg font-black font-mono text-sky-800">${totClaimed.toLocaleString()} ج.م</div></div>
                    <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"><div class="text-[10px] font-bold text-emerald-700">المحصّل الفعلي من الشركات</div><div class="text-lg font-black font-mono text-emerald-800">${totColl.toLocaleString()} ج.م</div></div>
                    <div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200"><div class="text-[10px] font-bold text-rose-700">إجمالي المرفوضات (Rejections)</div><div class="text-lg font-black font-mono text-rose-700">${totRej.toLocaleString()} ج.م</div></div>
                </div>

                <div class="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div class="sm:col-span-5">
                        <label class="block font-bold mb-1">شركة التعاقد / التأمين</label>
                        <select id="ic-gen-comp" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="ALL">🏢 جميع شركات التعاقد (${liveInv.length} فاتورة)</option>
                            ${companies.map(c => `<option value="${c.replace(/"/g, '&quot;')}">${c}</option>`).join('')}
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">شهر المطالبة</label>
                        <input type="month" id="ic-gen-month" value="${ym}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold">
                    </div>
                    <div class="sm:col-span-4 flex items-center gap-1.5">
                        <button type="button" onclick="InsuranceClaims._uiGenerateClaim()" class="btn-press flex-1 py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black shadow">📑 إصدار مطالبة شهرية</button>
                        <button type="button" onclick="InsuranceClaims.clearAllClaims()" class="btn-press py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow" title="مسح وتصفير جميع المطالبات وأرصدة التعاقد إلى 0">🗑️ تصفير الكل</button>
                    </div>
                </div>

                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">رقم المطالبة / الشهر</th><th class="py-2.5 px-3">الشركة</th><th class="py-2.5 px-3">المطالب به</th><th class="py-2.5 px-3">المحصّل</th><th class="py-2.5 px-3">المرفوض والسبب</th><th class="py-2.5 px-3 text-center">إجراءات</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${claims.map(c => `
                                <tr>
                                    <td class="py-2.5 px-3 font-mono"><strong class="text-purple-700">${c.id}</strong><div class="text-[10px] text-slate-500">${c.month} • ${c.itemsCount} فاتورة</div></td>
                                    <td class="py-2.5 px-3 font-bold">${c.company}</td>
                                    <td class="py-2.5 px-3 font-mono font-black">${Number(c.totalClaimed || 0).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 font-mono font-black text-emerald-700">${Number(c.collectedAmount || 0).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3">
                                        <span class="font-mono font-bold ${c.rejectedAmount > 0 ? 'text-rose-600' : 'text-slate-400'}">${Number(c.rejectedAmount || 0).toLocaleString()} ج.م</span>
                                        ${c.rejectionReason ? `<div class="text-[10px] text-rose-600">${c.rejectionReason}</div>` : ''}
                                    </td>
                                    <td class="py-2.5 px-3 text-center">
                                        <div class="flex items-center justify-center gap-1 flex-wrap">
                                            <button type="button" onclick="InsuranceClaims.openSettleModal('${c.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">💰 تحصيل / رفض</button>
                                            <button type="button" onclick="InsuranceClaims.printClaim('${c.id}')" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px]">🖨️ طباعة</button>
                                            <button type="button" onclick="InsuranceClaims.deleteClaim('${c.id}')" class="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px]" title="مسح المطالبة">🗑️ مسح</button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-400">اضغط «تجميع وإصدار مطالبة شهرية» بالأعلى لإنشاء أول مطالبة</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else if (this._activeTab === 'preauth') {
            const list = this.getPreAuths();
            body.innerHTML = `
                <form onsubmit="InsuranceClaims._uiAddPreAuth(event)" class="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <input type="text" id="pa-patient" required placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-bold">
                    <input type="text" id="pa-company" required placeholder="شركة التأمين *" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950">
                    <input type="text" id="pa-service" required placeholder="الخدمة / الفحص *" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950">
                    <input type="text" id="pa-code" placeholder="رقم الموافقة المسبقة" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-mono">
                    <input type="number" id="pa-amt" min="0" value="1200" placeholder="القيمة (ج.م)" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-mono font-bold">
                    <button type="submit" class="btn-press py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black">➕ تسجيل موافقة</button>
                </form>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2 px-3">الكود / التاريخ</th><th class="py-2 px-3">المريض</th><th class="py-2 px-3">شركة التأمين</th><th class="py-2 px-3">الخدمة</th><th class="py-2 px-3">رقم الموافقة</th><th class="py-2 px-3">القيمة</th><th class="py-2 px-3">الحالة</th><th class="py-2 px-3 text-center">${list.length > 0 ? `<button type="button" onclick="InsuranceClaims.clearAllPreAuths()" class="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black">🗑️ الكل</button>` : 'إجراء'}</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${list.map(p => `<tr><td class="py-2 px-3 font-mono">${p.id} • ${p.date}</td><td class="py-2 px-3 font-bold">${p.patientName}</td><td class="py-2 px-3">${p.companyName}</td><td class="py-2 px-3">${p.serviceName}</td><td class="py-2 px-3 font-mono font-black text-indigo-700">${p.authCode}</td><td class="py-2 px-3 font-mono">${Number(p.requestedAmount).toLocaleString()} ج.م</td><td class="py-2 px-3"><span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">✅ معتمدة</span></td><td class="py-2 px-3 text-center"><button type="button" onclick="InsuranceClaims.deletePreAuth('${p.id}')" class="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">🗑️</button></td></tr>`).join('') || '<tr><td colspan="8" class="py-6 text-center text-slate-400">لا توجد موافقات مسبقة مسجلة بعد</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else {
            const lists = this.getPriceLists();
            body.innerHTML = `
                <form onsubmit="InsuranceClaims._uiAddPriceList(event)" class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <input type="text" id="pl-name" required placeholder="اسم لائحة الأسعار (مثال: نقابة المهندسين) *" class="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-bold">
                    <select id="pl-tier" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-bold"><option value="insurance">شركة تأمين</option><option value="syndicate">نقابة مهنية</option><option value="corporate">تعاقد شركة</option><option value="cash">كاش</option></select>
                    <input type="number" id="pl-disc" min="0" max="100" value="20" placeholder="الخصم %" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-mono">
                    <input type="number" id="pl-copay" min="0" max="100" value="20" placeholder="تحمل المريض %" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-mono">
                    <button type="submit" class="btn-press py-2 px-3 rounded-xl bg-emerald-600 text-white font-black">➕ إضافة لائحة</button>
                </form>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${lists.map(pl => `
                        <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                                <strong class="text-sm text-slate-900 dark:text-white">🏷️ ${pl.name}</strong>
                                <span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black">${pl.tier}</span>
                            </div>
                            <div class="text-xs font-mono">خصم اللائحة: <strong class="text-emerald-700">${pl.discountPct}%</strong> • تحمل المريض (Co-Pay): <strong class="text-purple-700">${pl.copayPct}%</strong> • موافقة مسبقة: <strong>${pl.requiresPreAuth ? 'مطلوبة' : 'لا'}</strong></div>
                            ${pl.note ? `<div class="text-[11px] text-slate-500">${pl.note}</div>` : ''}
                        </div>
                    `).join('')}
                </div>`;
        }
    },

    _uiGenerateClaim() {
        const comp = document.getElementById('ic-gen-comp')?.value || 'ALL';
        const month = document.getElementById('ic-gen-month')?.value || new Date().toISOString().slice(0, 7);
        const batch = this.generateMonthlyClaimBatch(comp, month);
        if (typeof Utils !== 'undefined') Utils.showToast(`📑 تم إصدار المطالبة الشهرية (${batch.id}) بإجمالي ${batch.totalClaimed.toLocaleString()} ج.م`, 'success');
        this._renderBody();
    },

    openSettleModal(claimId) {
        const c = this.getClaims().find(x => x.id === claimId);
        if (!c) return;
        document.getElementById('ic-settle-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'ic-settle-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs">
                <div class="flex items-center justify-between border-b pb-2.5"><h3 class="text-sm font-black">💰 تسجيل تحصيل ومرفوضات المطالبة (${c.id})</h3><button type="button" onclick="document.getElementById('ic-settle-modal')?.remove()">✕</button></div>
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">الشركة: <strong>${c.company}</strong> • المطالب به: <strong class="font-mono text-purple-700">${Number(c.totalClaimed).toLocaleString()} ج.م</strong></div>
                <div><label class="block font-bold mb-1">المبلغ المحصّل فعلياً (ج.م)</label><input type="number" id="ics-coll" min="0" value="${c.collectedAmount || c.totalClaimed}" class="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-950 font-mono font-black text-emerald-700"></div>
                <div><label class="block font-bold mb-1">المبلغ المرفوض (ج.م)</label><input type="number" id="ics-rej" min="0" value="${c.rejectedAmount || 0}" class="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-950 font-mono font-black text-rose-700"></div>
                <div><label class="block font-bold mb-1">سبب الرفض (إن وُجد)</label>
                    <select id="ics-reason" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        <option value="">— لا يوجد رفض —</option>
                        ${this.REJECTION_REASONS.map(r => `<option value="${r}" ${c.rejectionReason === r ? 'selected' : ''}>${r}</option>`).join('')}
                    </select>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="InsuranceClaims._confirmSettle('${c.id}')" class="px-5 py-2 rounded-xl bg-emerald-600 text-white font-black">💾 حفظ التسوية</button>
                    <button type="button" onclick="document.getElementById('ic-settle-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 font-bold">إلغاء</button>
                </div>
            </div>`;
        document.body.appendChild(m);
    },

    _confirmSettle(claimId) {
        const collectedAmount = Number(document.getElementById('ics-coll')?.value || 0);
        const rejectedAmount = Number(document.getElementById('ics-rej')?.value || 0);
        const rejectionReason = document.getElementById('ics-reason')?.value || '';
        this.recordClaimSettlement(claimId, { collectedAmount, rejectedAmount, rejectionReason });
        document.getElementById('ic-settle-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تسجيل تسوية المطالبة وأسباب الرفض بنجاح', 'success');
        this._renderBody();
    },

    _uiAddPreAuth(e) {
        if (e) e.preventDefault();
        this.addPreAuth({
            patientName: document.getElementById('pa-patient')?.value,
            companyName: document.getElementById('pa-company')?.value,
            serviceName: document.getElementById('pa-service')?.value,
            authCode: document.getElementById('pa-code')?.value,
            requestedAmount: document.getElementById('pa-amt')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تسجيل الموافقة المسبقة بنجاح', 'success');
        this._renderBody();
    },

    _uiAddPriceList(e) {
        if (e) e.preventDefault();
        this.addPriceList({
            name: document.getElementById('pl-name')?.value,
            tier: document.getElementById('pl-tier')?.value,
            discountPct: document.getElementById('pl-disc')?.value,
            copayPct: document.getElementById('pl-copay')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم إضافة لائحة الأسعار الجديدة بنجاح', 'success');
        this._renderBody();
    },

    printClaim(claimId) {
        const c = this.getClaims().find(x => x.id === claimId);
        if (!c) return;
        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML(`مطالبة تأمين وتعاقد شهرية (${c.id})`, `شركة: ${c.company} • شهر: ${c.month}`)
            : `<h2>مطالبة تأمين شهرية (${c.id})</h2>`;
        const inner = `
            ${hdr}
            <div style="margin:10px 0;font-size:13px;">إجمالي المطالبة: <strong>${Number(c.totalClaimed).toLocaleString()} ج.م</strong> | المحصّل: <strong style="color:#047857;">${Number(c.collectedAmount).toLocaleString()} ج.م</strong> | المرفوض: <strong style="color:#be123c;">${Number(c.rejectedAmount).toLocaleString()} ج.م</strong> ${c.rejectionReason ? '(' + c.rejectionReason + ')' : ''}</div>
            <table><thead><tr><th>المرجع</th><th>التاريخ</th><th>القسم</th><th>المريض</th><th>الخدمة</th><th>الإجمالي</th><th>التحمل</th><th>صافي المطالبة</th></tr></thead>
            <tbody>${(c.items || []).map(i => `<tr><td>${i.ref}</td><td>${i.date}</td><td>${i.dept}</td><td><strong>${i.patient}</strong></td><td>${i.service}</td><td>${i.gross}</td><td>${i.copay}</td><td><strong>${i.claimAmount} ج.م</strong></td></tr>`).join('') || '<tr><td colspan="8" style="text-align:center;">لا توجد بنود تفصيلية</td></tr>'}</tbody></table>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) Utils.openPrintPreview(`مطالبة شهرية ${c.id}`, inner);
    }
};

window.InsuranceClaims = InsuranceClaims;
