/**
 * منطق سيستم المعمل والتحاليل الطبية المستقل بالكامل (Standalone LIS System v1.0)
 * - استقبال وحجز حالات المعمل المباشرة + استلام تلقائي لكل طلبات أطباء العيادات وطبيب الأسنان
 * - سحب العينات وطباعة ملصقات باركود الأنابيب
 * - إدخال النتائج بالقيم المرجعية التلقائية واكتشاف القيم غير الطبيعية والحرجة
 * - طباعة التقارير والإيصالات الرسمية باسم المركز (الافتراضي: مركز فيزيو إكسبيرت)
 * - حسابات وإيرادات المعمل معزولة بالكامل لكل فرع + تصدير Excel UTF-8 BOM
 */

const LabApp = {
    currentUser: null,
    selectedBookingTests: new Set(),
    activeResultOrderId: null,

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _center() {
        return (typeof CenterBranding !== 'undefined')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي', centerNameEn: 'Al Wagih Medical Center', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
    },

    _getCatalog() {
        if (typeof CatalogManager !== 'undefined' && CatalogManager.getLabTests) {
            return CatalogManager.getLabTests();
        }
        return (window.MedicalCatalog && MedicalCatalog.labTests) ? MedicalCatalog.labTests : [];
    },

    getOrders() {
        try {
            const raw = localStorage.getItem(this._k('alwagih_lab_orders'));
            if (raw) return JSON.parse(raw) || [];
        } catch (e) {}
        return [];
    },

    saveOrders(list) {
        try { localStorage.setItem(this._k('alwagih_lab_orders'), JSON.stringify(list)); } catch (e) {}
    },

    async init() {
        const authData = await Auth.protectRoute(['lab', 'admin', 'superadmin', 'accountant']);
        if (!authData) return;

        this.currentUser = authData.profile;
        const uEl = document.getElementById('user-display-name');
        if (uEl) uEl.textContent = this.currentUser.full_name || 'مدير المعمل';
        if (this.currentUser.role === 'admin' || this.currentUser.role === 'superadmin') {
            document.getElementById('lab-admin-back-btn')?.classList.remove('hidden');
        }

        this.populatePaymentContracts();
        this.renderBookingTestsPicker();
        this.refreshAllViews();
    },

    refreshAllViews() {
        this.updateKPIs();
        this.renderOrdersTable();
        this.renderSamplingCards();
        this.renderResultsQueue();
        this.renderCatalogTable();
        this.renderFinanceView();
    },

    switchTab(tab) {
        const tabs = ['reception', 'sampling', 'results', 'catalog', 'finance'];
        tabs.forEach(t => {
            document.getElementById(`lab-tab-${t}`)?.classList.toggle('hidden', t !== tab);
            const btn = document.getElementById(`lab-tab-btn-${t}`);
            if (btn) {
                btn.className = t === tab
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-indigo-600 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200';
            }
        });
        this.refreshAllViews();
    },

    populatePaymentContracts() {
        const sel = document.getElementById('lab-f-payment');
        if (!sel) return;
        const contracts = (typeof CatalogManager !== 'undefined' && CatalogManager.getContracts)
            ? CatalogManager.getContracts().filter(c => c.status !== 'inactive')
            : [];
        sel.innerHTML = `<option value="cash">💵 نقدي (كاش)</option>` + contracts.map(c =>
            `<option value="corp:${c.id}" data-disc="${c.discount_percentage}" data-copay="${c.patient_copay_percentage}" data-name="${c.name}">🏢 تعاقد — ${c.name} (خصم ${c.discount_percentage}%)</option>`
        ).join('');
    },

    updateKPIs() {
        const orders = this.getOrders();
        const pending = orders.filter(o => o.status === 'pending_sampling').length;
        const processing = orders.filter(o => o.status === 'sampled').length;
        const completed = orders.filter(o => o.status === 'completed').length;
        const rev = orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0);

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('lab-kpi-total', orders.length);
        set('lab-kpi-pending', pending);
        set('lab-kpi-processing', processing);
        set('lab-kpi-completed', completed);
        set('lab-kpi-revenue', `${Math.round(rev).toLocaleString()} ج.م`);
    },

    // =========================================================================
    // 1. استقبال وحجز التحاليل المباشرة
    // =========================================================================
    renderBookingTestsPicker() {
        const grid = document.getElementById('lab-picker-grid');
        if (!grid) return;
        const cat = document.getElementById('lab-picker-cat')?.value || 'all';
        const q = (document.getElementById('lab-picker-search')?.value || '').toLowerCase().trim();
        let list = this._getCatalog();
        if (cat !== 'all') list = list.filter(t => t.category === cat);
        if (q) {
            list = list.filter(t =>
                String(t.name_ar || t.name || '').toLowerCase().includes(q) ||
                String(t.name_en || '').toLowerCase().includes(q) ||
                String(t.code || '').toLowerCase().includes(q)
            );
        }

        grid.innerHTML = list.slice(0, 60).map(t => {
            const k = t.key || t.id || t.code;
            const checked = this.selectedBookingTests.has(k);
            return `
                <label class="flex items-start justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition ${checked ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}">
                    <div class="flex items-start gap-2">
                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="LabApp.toggleBookingTest('${String(k).replace(/'/g, "\\'")}')" class="mt-0.5 rounded text-indigo-600">
                        <div class="text-[11px] leading-snug">
                            <div class="font-bold text-slate-900 dark:text-white">${t.name_ar || t.name}</div>
                            <div class="text-[10px] text-slate-500">${t.tube_name_ar || t.tube || 'أنبوبة فحص'}</div>
                        </div>
                    </div>
                    <span class="font-mono font-black text-[11px] text-emerald-700 shrink-0">${Number(t.cost || 150)} ج.م</span>
                </label>
            `;
        }).join('') || '<div class="col-span-3 p-4 text-center text-slate-400">لا توجد تحاليل مطابقة للبحث</div>';

        this.recalcBookingTotal();
    },

    toggleBookingTest(key) {
        if (this.selectedBookingTests.has(key)) this.selectedBookingTests.delete(key);
        else this.selectedBookingTests.add(key);
        this.renderBookingTestsPicker();
    },

    clearBookingSelection() {
        this.selectedBookingTests.clear();
        this.renderBookingTestsPicker();
    },

    recalcBookingTotal() {
        const cat = this._getCatalog();
        let gross = 0;
        this.selectedBookingTests.forEach(k => {
            const t = cat.find(x => (x.key || x.id || x.code) === k);
            if (t) gross += Number(t.cost || 150);
        });

        const paySel = document.getElementById('lab-f-payment');
        const opt = paySel && paySel.options[paySel.selectedIndex];
        let net = gross, patientPay = gross, discInfo = '';
        if (opt && opt.value && opt.value.startsWith('corp:')) {
            const discPct = Number(opt.dataset.disc || 0);
            const copayPct = Number(opt.dataset.copay || 20);
            const disc = Math.round((gross * discPct) / 100);
            net = Math.max(0, gross - disc);
            patientPay = Math.round((net * copayPct) / 100);
            discInfo = `خصم التعاقد ${discPct}% (-${disc} ج.م) | حصة المريض: ${patientPay} ج.م | مطالبة الشركة: ${net - patientPay} ج.م`;
        }

        const pill = document.getElementById('lab-booking-total-pill');
        const paidInput = document.getElementById('lab-f-paid');
        const infoEl = document.getElementById('lab-f-discount-info');
        if (pill) pill.textContent = `المحدد: ${this.selectedBookingTests.size} تحليل • الصافي: ${net.toLocaleString()} ج.م`;
        if (paidInput) paidInput.value = patientPay;
        if (infoEl) infoEl.textContent = discInfo;
    },

    submitNewLabBooking(e) {
        if (e) e.preventDefault();
        if (this.selectedBookingTests.size === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ اختر تحليلاً واحداً على الأقل من الاختيارات المتاحة', 'warning');
            return;
        }
        const name = document.getElementById('lab-f-name')?.value?.trim() || '';
        const phone = document.getElementById('lab-f-phone')?.value?.trim() || '—';
        const age = document.getElementById('lab-f-age')?.value?.trim() || '—';
        const doc = document.getElementById('lab-f-doc')?.value?.trim() || 'حجز مباشر بالمعمل';
        const paidTotal = Math.max(0, Number(document.getElementById('lab-f-paid')?.value || 0));

        const paySel = document.getElementById('lab-f-payment');
        const opt = paySel && paySel.options[paySel.selectedIndex];
        const isCorp = Boolean(opt && opt.value && opt.value.startsWith('corp:'));
        const discPct = isCorp ? Number(opt.dataset.disc || 0) : 0;
        const contractName = isCorp ? (opt.dataset.name || 'تعاقد شركة') : '';

        const pid = (typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId)
            ? ClinicLists.getOrCreatePatientId(name, phone)
            : ('PID-' + Math.floor(3000 + Math.random() * 6999));

        const cat = this._getCatalog();
        const tests = Array.from(this.selectedBookingTests).map(k => cat.find(t => (t.key || t.id || t.code) === k)).filter(Boolean);
        const orders = this.getOrders();
        const createdBatch = [];
        let remainingPaidPool = paidTotal;

        tests.forEach(t => {
            const gross = Number(t.cost || 150);
            const net = Math.max(0, gross - Math.round((gross * discPct) / 100));
            const paidShare = Math.min(net, remainingPaidPool);
            remainingPaidPool = Math.max(0, remainingPaidPool - paidShare);

            const rec = {
                id: 'LAB-' + Date.now() + '-' + Math.floor(Math.random() * 999),
                patient_id: pid,
                patient_name: name,
                patient_phone: phone,
                patient_age: age,
                doctor_name: doc,
                source: 'حجز معمل مباشر',
                test_key: t.key || t.id,
                test_name: t.name_ar || t.name,
                test_name_en: t.name_en || '',
                test_code: t.code || 'LAB',
                tube: t.tube || 'أنبوبة فحص',
                tube_name_ar: t.tube_name_ar || t.tube || 'أنبوبة فحص',
                fasting_hours: t.fasting_hours || 0,
                cost: gross,
                net_cost: net,
                paid: paidShare,
                remaining: Math.max(0, net - paidShare),
                payment_type: isCorp ? 'corporate' : 'cash',
                contract_name: contractName,
                status: 'pending_sampling',
                sample_barcode: 'SMP-' + Math.floor(100000 + Math.random() * 900000),
                results: null,
                created_at: new Date().toISOString()
            };
            orders.unshift(rec);
            createdBatch.push(rec);
        });

        this.saveOrders(orders);
        this.selectedBookingTests.clear();
        document.getElementById('lab-new-order-form')?.reset();
        this.renderBookingTestsPicker();
        this.refreshAllViews();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تسجيل ${createdBatch.length} تحليل للمريض ${name} (${pid})`, 'success');
        this.printLabReceipt(createdBatch);
    },

    renderOrdersTable() {
        const tbody = document.getElementById('lab-orders-tbody');
        if (!tbody) return;
        const q = (document.getElementById('lab-orders-search')?.value || '').toLowerCase().trim();
        const st = document.getElementById('lab-orders-status-filter')?.value || 'all';

        let list = this.getOrders();
        if (st !== 'all') list = list.filter(o => o.status === st);
        if (q) {
            list = list.filter(o =>
                String(o.patient_name || '').toLowerCase().includes(q) ||
                String(o.test_name || '').toLowerCase().includes(q) ||
                String(o.sample_barcode || '').toLowerCase().includes(q) ||
                String(o.patient_id || '').toLowerCase().includes(q)
            );
        }

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400">لا توجد حالات معملية مسجلة حالياً — سجل حالة جديدة بالأعلى أو استقبل طلبات أطباء العيادات والأسنان</td></tr>`;
            return;
        }

        const badge = (s, tatLbl) => {
            if (s === 'completed') return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">✅ معتمد</span>${tatLbl ? `<div class="text-[9px] font-mono text-indigo-600 mt-0.5">⏱️ TAT: ${tatLbl}</div>` : ''}`;
            if (s === 'analyzing') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800">🔬 قيد التحليل</span>';
            if (s === 'sampled') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-800">🧪 تم السحب</span>';
            return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">🩸 بانتظار السحب</span>';
        };

        tbody.innerHTML = list.map(o => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3">
                    <div class="font-mono font-black text-indigo-700 dark:text-indigo-300">${o.sample_barcode || o.id}</div>
                    <div class="text-[10px] text-slate-500">${o.source || 'تحويل عيادة'} • ${String(o.created_at || '').slice(0, 10)}</div>
                </td>
                <td class="py-2.5 px-3">
                    <div class="font-bold text-slate-900 dark:text-white">${o.patient_name} <span class="font-mono text-[10px] text-purple-600">${o.patient_id || ''}</span></div>
                    <div class="text-[10px] text-slate-500">📞 ${o.patient_phone || '—'} • ${o.doctor_name || ''}</div>
                </td>
                <td class="py-2.5 px-3">
                    <div class="font-bold text-slate-900 dark:text-white">${o.test_name}</div>
                    <div class="text-[10px] text-slate-500">${o.tube_name_ar || o.tube || 'أنبوبة فحص'}</div>
                </td>
                <td class="py-2.5 px-3 font-mono">
                    <div class="font-black text-emerald-700">${Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)).toLocaleString()} ج.م</div>
                    <div class="text-[10px] text-slate-500">مدفوع: ${Number(o.paid || 0).toLocaleString()}</div>
                </td>
                <td class="py-2.5 px-3">${badge(o.status, o.tat_label)}</td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        ${o.status === 'pending_sampling' ? `<button type="button" onclick="LabApp.markSampleCollected('${o.id}')" class="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black">🩸 سحب</button>` : ''}
                        ${o.status === 'sampled' ? `<button type="button" onclick="LabApp.markAnalyzing('${o.id}')" class="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black">🔬 بدء التحليل</button>` : ''}
                        <button type="button" onclick="LabApp.openResultEditor('${o.id}')" class="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black">🧪 النتيجة</button>
                        ${o.status === 'completed' ? `<button type="button" onclick="LabApp.printLabResultReport('${o.id}')" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black">🖨️ تقرير</button>` : ''}
                        ${o.status === 'completed' ? `<button type="button" onclick="LabApp.openResultShareModal('${o.id}')" class="px-2 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black" title="رابط وQR النتيجة + إشعار واتساب">📲 QR / واتساب</button>` : ''}
                        ${o.status === 'completed' ? `<button type="button" onclick="LabApp.printUnifiedPatientLabReport('${String(o.patient_id || o.patient_name).replace(/'/g, "\\'")}')" class="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-black" title="تقرير مجمّع لكل تحاليل المريض في ملف واحد">📑 مجمّع</button>` : ''}
                        <button type="button" onclick="LabApp.printSingleReceipt('${o.id}')" class="px-2 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-bold">🧾 إيصال</button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    // =========================================================================
    // 2. سحب العينات وطباعة الباركود
    // =========================================================================
    renderSamplingCards() {
        const box = document.getElementById('lab-sampling-cards');
        if (!box) return;
        const pending = this.getOrders().filter(o => o.status === 'pending_sampling');
        if (pending.length === 0) {
            box.innerHTML = `<div class="col-span-3 p-8 text-center text-xs text-slate-400">✅ لا توجد عينات منتظرة للسحب حالياً</div>`;
            return;
        }
        box.innerHTML = pending.map(o => `
            <div class="p-4 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                    <strong class="text-slate-900 dark:text-white">${o.patient_name}</strong>
                    <span class="font-mono font-black text-indigo-700">${o.sample_barcode}</span>
                </div>
                <div class="font-bold text-indigo-900 dark:text-indigo-200">${o.test_name}</div>
                <div class="text-[11px] text-slate-600 dark:text-slate-300">🧪 ${o.tube_name_ar || o.tube || 'أنبوبة فحص'} • ${o.fasting_hours > 0 ? 'صيام ' + o.fasting_hours + ' س' : 'بدون صيام'}</div>
                <div class="flex items-center gap-2 pt-2">
                    <button type="button" onclick="LabApp.markSampleCollected('${o.id}')" class="flex-1 btn-press py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">✅ تأكيد السحب</button>
                    <button type="button" onclick="LabApp.printBarcodeLabel('${o.id}')" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold">🏷️ باركود</button>
                </div>
            </div>
        `).join('');
    },

    markSampleCollected(id) {
        const orders = this.getOrders();
        const item = orders.find(o => o.id === id);
        if (!item) return;
        item.status = 'sampled';
        item.sampled_at = new Date().toISOString();
        this.saveOrders(orders);
        this.refreshAllViews();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم سحب العينة (${item.sample_barcode}) للمريض ${item.patient_name}`, 'success');
    },

    markAnalyzing(id) {
        const orders = this.getOrders();
        const item = orders.find(o => o.id === id);
        if (!item) return;
        item.status = 'analyzing';
        item.analyzing_at = new Date().toISOString();
        this.saveOrders(orders);
        this.refreshAllViews();
        if (typeof Utils !== 'undefined') Utils.showToast(`🔬 العينة (${item.sample_barcode}) الآن قيد التحليل على الجهاز`, 'info');
    },

    /**
     * تعديل المعدلات المرجعية تلقائياً حسب السن والنوع (Age & Gender Reference Ranges)
     */
    AGE_GENDER_REFS: {
        hemoglobin: { male_adult: [13.5, 17.5], female_adult: [12.0, 15.5], male_child: [11.5, 14.0], female_child: [11.5, 14.0], male_senior: [12.5, 16.5], female_senior: [11.5, 15.0] },
        rbc: { male_adult: [4.5, 5.9], female_adult: [4.1, 5.1], male_child: [4.0, 5.2], female_child: [4.0, 5.2], male_senior: [4.2, 5.5], female_senior: [3.9, 5.0] },
        creatinine: { male_adult: [0.7, 1.3], female_adult: [0.6, 1.1], male_child: [0.3, 0.7], female_child: [0.3, 0.7], male_senior: [0.7, 1.4], female_senior: [0.6, 1.2] },
        uric: { male_adult: [3.5, 7.2], female_adult: [2.6, 6.0], male_child: [2.0, 5.5], female_child: [2.0, 5.5], male_senior: [3.5, 7.5], female_senior: [2.6, 6.5] },
        ferritin: { male_adult: [30, 400], female_adult: [15, 150], male_child: [15, 140], female_child: [15, 140], male_senior: [30, 400], female_senior: [20, 200] },
        hematocrit: { male_adult: [41, 50], female_adult: [36, 44], male_child: [34, 42], female_child: [34, 42], male_senior: [38, 48], female_senior: [35, 43] }
    },

    applyAgeGenderRefRanges() {
        const gender = document.getElementById('lab-res-gender')?.value || 'male';
        const ageGrp = document.getElementById('lab-res-age-group')?.value || 'adult';
        const key = `${gender}_${ageGrp}`;
        const inputs = document.querySelectorAll('.lab-param-input');
        let adjusted = 0;
        inputs.forEach(inp => {
            const pName = String(inp.dataset.name || '').toLowerCase();
            for (const [kw, ranges] of Object.entries(this.AGE_GENDER_REFS)) {
                if (pName.includes(kw) || (kw === 'hemoglobin' && (pName.includes('hb') || pName.includes('هيموجلوبين'))) || (kw === 'creatinine' && pName.includes('كرياتينين'))) {
                    const pair = ranges[key];
                    if (pair) {
                        inp.dataset.min = String(pair[0]);
                        inp.dataset.max = String(pair[1]);
                        inp.dataset.ref = `${pair[0]} - ${pair[1]}`;
                        const cells = inp.closest('tr')?.querySelectorAll('td');
                        if (cells && cells[3]) cells[3].textContent = `${pair[0]} - ${pair[1]} (${gender === 'female' ? 'أنثى' : 'ذكر'}/${ageGrp === 'child' ? 'طفل' : ageGrp === 'senior' ? 'مسن' : 'بالغ'})`;
                        this._evaluateRowFlag(inp);
                        adjusted++;
                    }
                }
            }
        });
        if (adjusted > 0 && typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم تحديث ${adjusted} معدل مرجعي تلقائياً حسب (${gender === 'female' ? 'أنثى' : 'ذكر'} — ${ageGrp === 'child' ? 'طفل' : ageGrp === 'senior' ? 'مسن' : 'بالغ'})`, 'info');
        }
    },

    _computeTAT(order) {
        const startMs = Date.parse(order.sampled_at || order.created_at || '');
        const endMs = Date.parse(order.completed_at || new Date().toISOString());
        if (isNaN(startMs) || isNaN(endMs)) return { mins: 15, label: '15 دقيقة' };
        const mins = Math.max(1, Math.round((endMs - startMs) / 60000));
        const label = mins >= 60 ? `${Math.floor(mins / 60)} س ${mins % 60} د` : `${mins} دقيقة`;
        return { mins, label };
    },

    buildPatientResultUrl(orderId) {
        const base = window.location.href.split('?')[0].replace(/\/dashboards\/lab(?:\/.*)?$/i, '/dashboards/patient/index.html');
        return `${base}?result_type=lab&result_id=${encodeURIComponent(orderId)}`;
    },

    openResultShareModal(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const url = this.buildPatientResultUrl(o.id);
        document.getElementById('lab-share-qr-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'lab-share-qr-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs text-center">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 text-right">
                    <h3 class="text-sm font-black text-slate-900 dark:text-white">📲 رابط وQR النتيجة المعتمدة وإشعار المريض</h3>
                    <button type="button" onclick="document.getElementById('lab-share-qr-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-1">
                    <div class="font-black text-indigo-900 dark:text-indigo-200">${o.patient_name} — ${o.test_name}</div>
                    <div class="font-mono text-[11px] text-slate-500">${o.sample_barcode} • ⏱️ TAT: ${o.tat_label || 'جاهز'}</div>
                </div>
                <div class="mx-auto w-36 h-36 p-2 bg-white rounded-2xl border-2 border-slate-900 flex flex-col items-center justify-center font-mono text-[10px] text-slate-900">
                    <svg viewBox="0 0 64 64" class="w-24 h-24"><rect width="64" height="64" fill="#fff"/><rect x="4" y="4" width="18" height="18" fill="#0f172a"/><rect x="8" y="8" width="10" height="10" fill="#fff"/><rect x="10" y="10" width="6" height="6" fill="#0f172a"/><rect x="42" y="4" width="18" height="18" fill="#0f172a"/><rect x="46" y="8" width="10" height="10" fill="#fff"/><rect x="48" y="10" width="6" height="6" fill="#0f172a"/><rect x="4" y="42" width="18" height="18" fill="#0f172a"/><rect x="8" y="46" width="10" height="10" fill="#fff"/><rect x="10" y="48" width="6" height="6" fill="#0f172a"/><rect x="26" y="8" width="4" height="4" fill="#0f172a"/><rect x="34" y="12" width="4" height="8" fill="#0f172a"/><rect x="26" y="26" width="12" height="12" fill="#0f172a"/><rect x="42" y="28" width="8" height="4" fill="#0f172a"/><rect x="28" y="44" width="6" height="14" fill="#0f172a"/><rect x="42" y="44" width="14" height="6" fill="#0f172a"/><rect x="48" y="52" width="8" height="8" fill="#0f172a"/></svg>
                    <span class="font-black tracking-widest mt-1">${o.sample_barcode || o.id}</span>
                </div>
                <input type="text" readonly value="${url}" dir="ltr" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[10px]">
                <div class="flex flex-wrap justify-center gap-2 pt-1">
                    <button type="button" onclick="LabApp.notifyPatientWhatsApp('${o.id}')" class="btn-press px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow">💬 إرسال إشعار واتساب للمريض</button>
                    <a href="../patient/index.html?result_type=lab&result_id=${encodeURIComponent(o.id)}" target="_blank" class="btn-press px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow">🔗 فتح ببوابة المريض ↗</a>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    notifyPatientWhatsApp(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const phone = String(o.patient_phone || '').replace(/[^\d]/g, '');
        const intl = phone ? (phone.startsWith('20') ? phone : (phone.startsWith('0') ? '2' + phone : '20' + phone)) : '';
        const url = this.buildPatientResultUrl(o.id);
        const msg = `🏥 ${this._center().centerName}\n✅ مرحباً أ/ ${o.patient_name}\nنتيجة تحليل (${o.test_name}) أصبحت جاهزة ومعتمدة الآن.\nرقم العينة: ${o.sample_barcode}\n🔗 رابط عرض النتيجة الرسمي:\n${url}\nمع تمنياتنا بدوام الصحة والعافية 🌸`;
        if (intl) window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank');
        if (typeof Utils !== 'undefined') Utils.showToast(`💬 تم تجهيز إشعار جاهزية التحليل للمريض (${o.patient_name})!`, 'success');
    },

    printBarcodeLabel(id) {
        const o = this.getOrders().find(x => x.id === id);
        if (!o) return;
        const c = this._center();
        const html = `
            <div dir="rtl" style="width:260px;margin:0 auto;padding:10px;border:2px solid #000;border-radius:8px;font-family:monospace;text-align:center;">
                <div style="font-size:12px;font-weight:900;">${c.centerName}</div>
                <div style="font-size:11px;font-weight:bold;margin:4px 0;">${o.patient_name} (${o.patient_id || ''})</div>
                <div style="font-size:10px;">${o.test_name}</div>
                <div style="font-size:18px;letter-spacing:3px;font-weight:900;margin:6px 0;">||| || |||| |||</div>
                <div style="font-size:12px;font-weight:900;">${o.sample_barcode}</div>
                <div style="font-size:9px;">${o.tube_name_ar || ''} • ${new Date().toLocaleDateString('ar-EG')}</div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 3. إدخال النتائج بالقيم المرجعية التلقائية وطباعة التقرير الرسمي
    // =========================================================================
    renderResultsQueue() {
        const box = document.getElementById('lab-results-queue');
        if (!box) return;
        const orders = this.getOrders();
        if (orders.length === 0) {
            box.innerHTML = `<div class="col-span-2 p-6 text-center text-xs text-slate-400">لا توجد حالات متاحة لإدخال النتائج</div>`;
            return;
        }
        box.innerHTML = orders.slice(0, 20).map(o => `
            <div class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2 text-xs">
                <div>
                    <div class="font-bold text-slate-900 dark:text-white">${o.patient_name} — <span class="text-indigo-700 dark:text-indigo-300">${o.test_name}</span></div>
                    <div class="text-[10px] text-slate-500 font-mono">${o.sample_barcode} • ${o.status === 'completed' ? '✅ معتمد' : '⏳ بانتظار النتيجة'}</div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="LabApp.openResultEditor('${o.id}')" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-[11px]">✍️ إدخال</button>
                    ${o.status === 'completed' ? `<button type="button" onclick="LabApp.printLabResultReport('${o.id}')" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-[11px]">🖨️ طباعة</button>` : ''}
                </div>
            </div>
        `).join('');
    },

    openResultEditor(orderId) {
        this.switchTab('results');
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        this.activeResultOrderId = orderId;

        const card = document.getElementById('lab-result-editor-card');
        const title = document.getElementById('lab-res-editor-title');
        const sub = document.getElementById('lab-res-editor-sub');
        const tbody = document.getElementById('lab-res-params-tbody');
        const commentEl = document.getElementById('lab-res-comment');

        if (title) title.textContent = `🧪 إدخال نتيجة: ${o.test_name}`;
        if (sub) sub.textContent = `المريض: ${o.patient_name} (${o.patient_id || ''}) • الباركود: ${o.sample_barcode}`;
        if (commentEl) commentEl.value = o.lab_comment || '';

        const outCb = document.getElementById('lab-res-outsource');
        const outLab = document.getElementById('lab-res-outsource-lab');
        const outCost = document.getElementById('lab-res-outsource-cost');
        if (outCb) outCb.checked = Boolean(o.is_outsourced);
        if (outLab) outLab.value = o.outsource_lab_name || '';
        if (outCost) outCost.value = o.outsource_cost || 0;

        // البحث عن آخر نتيجة سابقة لنفس المريض ونفس التحليل (Delta Check)
        const prevOrder = this.getOrders().find(x =>
            x.id !== o.id && x.status === 'completed' && Array.isArray(x.results) &&
            (x.patient_id === o.patient_id || x.patient_name === o.patient_name) &&
            (x.test_key === o.test_key || x.test_name === o.test_name)
        );

        const catItem = this._getCatalog().find(t => t.key === o.test_key || t.code === o.test_code || t.name_ar === o.test_name);
        const params = (o.results && Array.isArray(o.results) && o.results.length > 0)
            ? o.results
            : (catItem && Array.isArray(catItem.parameters) && catItem.parameters.length > 0
                ? catItem.parameters.map(p => ({ ...p, value: '' }))
                : [{ name: o.test_name_en || o.test_name, unit: '—', ref: 'Negative / Normal', min: null, max: null, value: '' }]);

        if (tbody) {
            tbody.innerHTML = params.map((p, idx) => {
                const prevParam = prevOrder && prevOrder.results ? prevOrder.results.find(pr => pr.name === p.name) : null;
                return `
                <tr>
                    <td class="py-2 px-3 font-bold">${p.name}</td>
                    <td class="py-2 px-3">
                        <input type="text" data-pidx="${idx}" data-min="${p.min ?? ''}" data-max="${p.max ?? ''}" data-panic-low="${p.panic_low ?? ''}" data-panic-high="${p.panic_high ?? ''}" data-name="${String(p.name || '').replace(/"/g, '&quot;')}" data-unit="${String(p.unit || '').replace(/"/g, '&quot;')}" data-ref="${String(p.ref || '').replace(/"/g, '&quot;')}" value="${String(p.value || '').replace(/"/g, '&quot;')}" oninput="LabApp._evaluateRowFlag(this)" placeholder="أدخل القيمة..." class="lab-param-input w-36 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-black">
                    </td>
                    <td class="py-2 px-3 font-mono text-slate-500">${p.unit || '—'}</td>
                    <td class="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">${p.ref || '—'}</td>
                    <td class="py-2 px-3 font-mono text-[11px] text-indigo-600">${prevParam ? `${prevParam.value} <span class="text-[9px] text-slate-400">(${String(prevOrder.completed_at||'').slice(0,10)})</span>` : '—'}</td>
                    <td class="py-2 px-3 lab-param-flag font-bold text-slate-500">—</td>
                </tr>`;
            }).join('');
            tbody.querySelectorAll('.lab-param-input').forEach(inp => this._evaluateRowFlag(inp));
        }

        if (card) card.classList.remove('hidden');
    },

    _evaluateRowFlag(inp) {
        const flagCell = inp.closest('tr')?.querySelector('.lab-param-flag');
        if (!flagCell) return;
        const valStr = inp.value.trim();
        if (!valStr) { flagCell.innerHTML = '—'; return; }
        const num = parseFloat(valStr);
        const min = inp.dataset.min !== '' ? parseFloat(inp.dataset.min) : NaN;
        const max = inp.dataset.max !== '' ? parseFloat(inp.dataset.max) : NaN;
        const pLow = inp.dataset.panicLow !== '' ? parseFloat(inp.dataset.panicLow) : NaN;
        const pHigh = inp.dataset.panicHigh !== '' ? parseFloat(inp.dataset.panicHigh) : NaN;
        if (isNaN(num) || (isNaN(min) && isNaN(max))) {
            flagCell.innerHTML = '<span class="text-sky-600">مُسجّل</span>';
            return;
        }
        if ((!isNaN(pHigh) && num >= pHigh) || (!isNaN(pLow) && num <= pLow)) {
            flagCell.innerHTML = '<span class="px-2 py-0.5 rounded bg-rose-600 text-white font-black animate-pulse">🚨 قيمة حرجة (PANIC)</span>';
        } else if (!isNaN(max) && num > max) {
            flagCell.innerHTML = '<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-black">⬆ مرتفع (High)</span>';
        } else if (!isNaN(min) && num < min) {
            flagCell.innerHTML = '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-black">⬇ منخفض (Low)</span>';
        } else {
            flagCell.innerHTML = '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-black">✓ طبيعي (Normal)</span>';
        }
    },

    saveLabResult(shouldPrint = true) {
        if (!this.activeResultOrderId) return;
        const orders = this.getOrders();
        const o = orders.find(x => x.id === this.activeResultOrderId);
        if (!o) return;

        const inputs = document.querySelectorAll('.lab-param-input');
        let hasPanic = false;
        const results = Array.from(inputs).map(inp => {
            const val = inp.value.trim();
            const num = parseFloat(val);
            const min = inp.dataset.min !== '' ? parseFloat(inp.dataset.min) : null;
            const max = inp.dataset.max !== '' ? parseFloat(inp.dataset.max) : null;
            const pLow = inp.dataset.panicLow !== '' ? parseFloat(inp.dataset.panicLow) : null;
            const pHigh = inp.dataset.panicHigh !== '' ? parseFloat(inp.dataset.panicHigh) : null;
            let flag = 'Normal';
            if (!isNaN(num)) {
                if ((pHigh !== null && num >= pHigh) || (pLow !== null && num <= pLow)) { flag = '🚨 PANIC CRITICAL'; hasPanic = true; }
                else if (max !== null && num > max) flag = 'HIGH ⬆';
                else if (min !== null && num < min) flag = 'LOW ⬇';
            }
            return {
                name: inp.dataset.name,
                value: val || '—',
                unit: inp.dataset.unit || '—',
                ref: inp.dataset.ref || '—',
                min, max, flag
            };
        });

        o.results = results;
        o.has_panic = hasPanic;
        o.is_outsourced = Boolean(document.getElementById('lab-res-outsource')?.checked);
        o.outsource_lab_name = document.getElementById('lab-res-outsource-lab')?.value?.trim() || '';
        o.outsource_cost = Math.max(0, Number(document.getElementById('lab-res-outsource-cost')?.value || 0));
        o.lab_comment = document.getElementById('lab-res-comment')?.value?.trim() || '';
        o.status = 'completed';
        o.completed_at = new Date().toISOString();
        const tat = this._computeTAT(o);
        o.tat_minutes = tat.mins;
        o.tat_label = tat.label;
        o.ref_gender = document.getElementById('lab-res-gender')?.value || 'male';
        o.ref_age_group = document.getElementById('lab-res-age-group')?.value || 'adult';
        o.patient_result_url = this.buildPatientResultUrl(o.id);
        this.saveOrders(orders);
        this.refreshAllViews();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(hasPanic ? `🚨 تنبيه قيمة حرجة (PANIC)! تم اعتماد نتيجة (${o.test_name}) — TAT: ${tat.label}` : `✅ تم اعتماد نتيجة (${o.test_name}) — زمن النتيجة TAT: ${tat.label} (متاحة الآن ببوابة المريض!)`, hasPanic ? 'warning' : 'success');
        }
        if (shouldPrint) this.printLabResultReport(o.id);
    },

    /**
     * طباعة تقرير تحاليل مجمّع في ملف A4 واحد لكل تحاليل المريض المكتملة (Unified Multi-Test Report)
     */
    printUnifiedPatientLabReport(patientKey) {
        const completed = this.getOrders().filter(o =>
            o.status === 'completed' && (o.patient_id === patientKey || o.patient_name === patientKey)
        );
        if (!completed.length) return;
        const first = completed[0];
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('تقرير التحاليل الطبية الشامل المجمّع (Unified Lab Report)', `عدد الفحوصات: ${completed.length} • ${new Date().toLocaleDateString('ar-EG')}`)
            : '';
        const sections = completed.map(o => `
            <div style="margin-bottom:16px;page-break-inside:avoid;">
                <div style="background:#0f172a;color:#fff;padding:7px 12px;border-radius:8px;font-weight:900;font-size:13px;margin-bottom:6px;display:flex;justify-content:space-between;">
                    <span>🔬 ${o.test_name} ${o.test_name_en ? '(' + o.test_name_en + ')' : ''}</span>
                    <span style="font-family:monospace;font-size:11px;">${o.sample_barcode}</span>
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:11px;">
                    <thead><tr style="background:#e0e7ff;"><th style="border:1px solid #cbd5e1;padding:6px;">المؤشر</th><th style="border:1px solid #cbd5e1;padding:6px;">النتيجة</th><th style="border:1px solid #cbd5e1;padding:6px;">الوحدة</th><th style="border:1px solid #cbd5e1;padding:6px;">المعدل الطبيعي</th><th style="border:1px solid #cbd5e1;padding:6px;">التقييم</th></tr></thead>
                    <tbody>${(o.results || []).map(r => `<tr><td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;">${r.name}</td><td style="border:1px solid #cbd5e1;padding:6px;font-family:monospace;font-weight:900;color:${r.flag !== 'Normal' ? '#be123c' : '#0f172a'};">${r.value}</td><td style="border:1px solid #cbd5e1;padding:6px;">${r.unit}</td><td style="border:1px solid #cbd5e1;padding:6px;font-family:monospace;">${r.ref}</td><td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;color:${r.flag !== 'Normal' ? '#be123c' : '#047857'};">${r.flag}</td></tr>`).join('')}</tbody>
                </table>
            </div>`).join('');

        const html = `
            <div dir="rtl" style="max-width:760px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:10px;font-size:12px;margin-bottom:16px;">
                    <div><strong>المريض:</strong> ${first.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;font-weight:bold;">${first.patient_id || '—'}</span></div>
                    <div><strong>الطبيب المحوِّل:</strong> ${first.doctor_name || '—'}</div>
                    <div><strong>التحقق:</strong> <span style="font-family:monospace;color:#0369a1;">QR-VERIFIED ✓</span></div>
                </div>
                ${sections}
                <div style="margin-top:28px;display:flex;justify-content:space-between;font-size:12px;border-top:1px dashed #cbd5e1;padding-top:12px;">
                    <div>اعتماد استشاري التحاليل الطبية: .............................</div>
                    <div>خاتم ${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    printLabResultReport(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('تقرير نتيجة تحاليل طبية رسمي (Lab Report)', `باركود: ${o.sample_barcode} • ${new Date().toLocaleDateString('ar-EG')}`)
            : '';
        const rows = (o.results || []).map(r => `
            <tr>
                <td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${r.name}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace;font-weight:900;color:${r.flag && r.flag !== 'Normal' ? '#be123c' : '#0f172a'};">${r.value}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;">${r.unit || '—'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace;">${r.ref || '—'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;color:${r.flag && r.flag !== 'Normal' ? '#be123c' : '#047857'};">${r.flag || 'Normal'}</td>
            </tr>`).join('');

        const html = `
            <div dir="rtl" style="max-width:760px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:10px;font-size:12px;margin-bottom:16px;">
                    <div><strong>المريض:</strong> ${o.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;">${o.patient_id || '—'}</span></div>
                    <div><strong>الطبيب المحوِّل:</strong> ${o.doctor_name || '—'}</div>
                    <div><strong>التاريخ:</strong> ${String(o.completed_at || o.created_at || '').slice(0, 10)}</div>
                </div>
                <div style="background:#0f172a;color:#fff;padding:8px 14px;border-radius:8px;font-weight:900;font-size:14px;margin-bottom:12px;">🔬 ${o.test_name} ${o.test_name_en ? '(' + o.test_name_en + ')' : ''}</div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="background:#e0e7ff;"><th style="border:1px solid #cbd5e1;padding:8px;">المؤشر</th><th style="border:1px solid #cbd5e1;padding:8px;">النتيجة</th><th style="border:1px solid #cbd5e1;padding:8px;">الوحدة</th><th style="border:1px solid #cbd5e1;padding:8px;">المعدل الطبيعي</th><th style="border:1px solid #cbd5e1;padding:8px;">التقييم</th></tr></thead>
                    <tbody>${rows || '<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:12px;text-align:center;">لم يتم إدخال قيم بعد</td></tr>'}</tbody>
                </table>
                ${o.lab_comment ? `<div style="margin-top:12px;padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;"><strong>تعليق المعمل:</strong> ${o.lab_comment}</div>` : ''}
                <div style="margin-top:32px;display:flex;justify-content:space-between;font-size:12px;">
                    <div>استشاري التحاليل الطبية: .............................</div>
                    <div>خاتم ${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    printSingleReceipt(id) {
        const o = this.getOrders().find(x => x.id === id);
        if (o) this.printLabReceipt([o]);
    },

    printLabReceipt(orders) {
        if (!orders || !orders.length) return;
        const first = orders[0];
        const total = orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0);
        const paid = orders.reduce((s, o) => s + Number(o.paid || 0), 0);
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('إيصال تحصيل تحاليل معملية', new Date().toLocaleDateString('ar-EG'))
            : '';
        const html = `
            <div dir="rtl" style="max-width:680px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:10px;font-size:12px;margin-bottom:14px;">
                    <div><strong>المريض:</strong> ${first.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;">${first.patient_id || '—'}</span></div>
                    <div><strong>الهاتف:</strong> ${first.patient_phone || '—'}</div>
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:8px;">التحليل</th><th style="border:1px solid #cbd5e1;padding:8px;">باركود</th><th style="border:1px solid #cbd5e1;padding:8px;">القيمة</th></tr></thead>
                    <tbody>${orders.map(o => `<tr><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${o.test_name}</td><td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace;">${o.sample_barcode}</td><td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace;font-weight:bold;">${Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)).toLocaleString()} ج.م</td></tr>`).join('')}</tbody>
                </table>
                <div style="margin-top:14px;display:flex;justify-content:space-between;background:#ecfdf5;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:900;">
                    <span>الإجمالي: ${total.toLocaleString()} ج.م</span>
                    <span>المدفوع: ${paid.toLocaleString()} ج.م</span>
                    <span>المتبقي: ${Math.max(0, total - paid).toLocaleString()} ج.م</span>
                </div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 4 & 5. دليل التحاليل وحسابات المعمل
    // =========================================================================
    renderCatalogTable() {
        const tbody = document.getElementById('lab-catalog-tbody');
        if (!tbody) return;
        const q = (document.getElementById('lab-cat-search')?.value || '').toLowerCase().trim();
        let list = this._getCatalog();
        if (q) {
            list = list.filter(t =>
                String(t.name_ar || t.name || '').toLowerCase().includes(q) ||
                String(t.name_en || '').toLowerCase().includes(q) ||
                String(t.code || '').toLowerCase().includes(q)
            );
        }
        tbody.innerHTML = list.map(t => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2 px-3 font-mono font-bold text-indigo-700">${t.code || 'LAB'}</td>
                <td class="py-2 px-3"><strong class="text-slate-900 dark:text-white">${t.name_ar || t.name}</strong><div class="text-[10px] text-slate-500">${t.name_en || ''}</div></td>
                <td class="py-2 px-3">${t.tube_name_ar || t.tube || 'أنبوبة فحص'} • ${t.fasting_hours > 0 ? 'صيام ' + t.fasting_hours + ' س' : 'بدون صيام'}</td>
                <td class="py-2 px-3">${t.tat || 'نفس اليوم'}</td>
                <td class="py-2 px-3 font-mono font-black text-emerald-700">${Number(t.cost || 150).toLocaleString()} ج.م</td>
            </tr>
        `).join('');
    },

    renderFinanceView() {
        const sumEl = document.getElementById('lab-finance-summary');
        const tbody = document.getElementById('lab-finance-daily-tbody');
        const orders = this.getOrders();
        const total = orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0);
        const paid = orders.reduce((s, o) => s + Number(o.paid || 0), 0);
        const rem = Math.max(0, total - paid);

        if (sumEl) {
            sumEl.innerHTML = `
                <div class="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200"><div class="text-xs font-bold text-indigo-700">إجمالي إيراد المعمل</div><div class="text-2xl font-black font-mono text-indigo-800 mt-1">${total.toLocaleString()} ج.م</div></div>
                <div class="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200"><div class="text-xs font-bold text-emerald-700">المحصل النقدي</div><div class="text-2xl font-black font-mono text-emerald-800 mt-1">${paid.toLocaleString()} ج.م</div></div>
                <div class="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200"><div class="text-xs font-bold text-purple-700">متبقي / مطالبات شركات</div><div class="text-2xl font-black font-mono text-purple-800 mt-1">${rem.toLocaleString()} ج.م</div></div>
            `;
        }

        if (tbody) {
            const byDay = {};
            orders.forEach(o => {
                const d = String(o.created_at || new Date().toISOString()).slice(0, 10);
                if (!byDay[d]) byDay[d] = { date: d, count: 0, total: 0, paid: 0 };
                byDay[d].count++;
                byDay[d].total += Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0));
                byDay[d].paid += Number(o.paid || 0);
            });
            const rows = Object.values(byDay).sort((a, b) => b.date.localeCompare(a.date));
            tbody.innerHTML = rows.length ? rows.map(r => `
                <tr>
                    <td class="py-2.5 px-3 font-mono font-bold">${r.date}</td>
                    <td class="py-2.5 px-3 font-mono font-bold">${r.count}</td>
                    <td class="py-2.5 px-3 font-mono font-black text-indigo-700">${r.total.toLocaleString()} ج.م</td>
                    <td class="py-2.5 px-3 font-mono font-bold text-emerald-700">${r.paid.toLocaleString()} ج.م</td>
                    <td class="py-2.5 px-3 font-mono text-purple-700">${Math.max(0, r.total - r.paid).toLocaleString()} ج.م</td>
                </tr>
            `).join('') : '<tr><td colspan="5" class="py-6 text-center text-slate-400">لا توجد حركات مالية بالمعمل بعد</td></tr>';
        }
    },

    printLabDailyFinanceReport() {
        const orders = this.getOrders();
        const total = orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0);
        const paid = orders.reduce((s, o) => s + Number(o.paid || 0), 0);
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('تقرير إيرادات وحسابات المعمل', new Date().toLocaleDateString('ar-EG'))
            : '';
        const html = `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:flex;justify-content:space-between;background:#eef2ff;padding:12px;border-radius:10px;font-weight:900;margin-bottom:14px;">
                    <span>عدد التحاليل: ${orders.length}</span>
                    <span>الإجمالي: ${total.toLocaleString()} ج.م</span>
                    <span>المحصل: ${paid.toLocaleString()} ج.م</span>
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:11px;">
                    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:6px;">التاريخ</th><th style="border:1px solid #cbd5e1;padding:6px;">المريض</th><th style="border:1px solid #cbd5e1;padding:6px;">التحليل</th><th style="border:1px solid #cbd5e1;padding:6px;">القيمة</th><th style="border:1px solid #cbd5e1;padding:6px;">المدفوع</th></tr></thead>
                    <tbody>${orders.map(o => `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${String(o.created_at || '').slice(0, 10)}</td><td style="border:1px solid #cbd5e1;padding:6px;">${o.patient_name}</td><td style="border:1px solid #cbd5e1;padding:6px;">${o.test_name}</td><td style="border:1px solid #cbd5e1;padding:6px;">${Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0))}</td><td style="border:1px solid #cbd5e1;padding:6px;">${Number(o.paid || 0)}</td></tr>`).join('')}</tbody>
                </table>
            </div>`;
        this._printHTML(html);
    },

    exportLabExcel() {
        const orders = this.getOrders();
        const header = ['التاريخ', 'الباركود', 'المريض', 'ID', 'الهاتف', 'التحليل', 'المصدر', 'القيمة', 'المدفوع', 'الحالة'];
        const rows = orders.map(o => [
            String(o.created_at || '').slice(0, 10),
            o.sample_barcode || '',
            o.patient_name || '',
            o.patient_id || '',
            o.patient_phone || '',
            o.test_name || '',
            o.source || '',
            Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)),
            Number(o.paid || 0),
            o.status || ''
        ]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lab-orders-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    _printHTML(html) {
        const area = document.getElementById('lab-print-area');
        if (area) {
            area.innerHTML = html;
            if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
        }
    }
};

window.LabApp = LabApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => LabApp.init());
    else LabApp.init();
}
