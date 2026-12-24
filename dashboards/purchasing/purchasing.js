/**
 * منظومة المشتريات والموردين وأوامر التوريد (PurchasingApp v2.0)
 * مربوطة لحظياً بقسم المخازن (WarehouseEngine) والدفتر المالي (SheetsSync):
 * تستقبل نواقص المخازن، تصدر وتطبع أوامر الشراء PO، وترحّل التوريدات المستلمة مباشرة لأرصدة المخازن (GRN) والمصروفات.
 */
const PurchasingApp = {
    profile: null,
    _combinedReqs: [],

    _k(key) {
        return (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey(key) : key;
    },

    async init() {
        const authData = await Auth.protectRoute(['purchasing', 'warehouse', 'accountant', 'admin', 'superadmin', 'trial']);
        if (!authData) return;
        this.profile = authData.profile;

        const badge = document.getElementById('pur-user-badge');
        if (badge) badge.textContent = `🛒 ${this.profile.full_name}`;

        this.ensureSeed();
        this.refreshAll();
    },

    getSuppliers() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_pur_suppliers_v1')) || '[]'); } catch (e) { return []; }
    },
    saveSuppliers(list) { localStorage.setItem(this._k('alwagih_pur_suppliers_v1'), JSON.stringify(list)); },

    getOrders() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_pur_orders_v1')) || '[]'); } catch (e) { return []; }
    },
    saveOrders(list) { localStorage.setItem(this._k('alwagih_pur_orders_v1'), JSON.stringify(list)); },

    getReqs() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_pur_reqs_v1')) || '[]'); } catch (e) { return []; }
    },
    saveReqs(list) { localStorage.setItem(this._k('alwagih_pur_reqs_v1'), JSON.stringify(list)); },

    getRFQs() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_pur_rfq_v1')) || '[]'); } catch (e) { return []; }
    },
    saveRFQs(list) { localStorage.setItem(this._k('alwagih_pur_rfq_v1'), JSON.stringify(list)); },

    ensureSeed() {
        const isMain = typeof BranchManager === 'undefined' || BranchManager.isMainBranch();
        if (!isMain) return;
        if (!localStorage.getItem(this._k('alwagih_pur_suppliers_v1'))) {
            this.saveSuppliers([
                { id: 'sup_1', name: 'الشركة المصرية للمستلزمات الطبية', category: 'مستهلكات عيادات وجلسات', phone: '01009988776', terms: 'آجل 30 يوم' },
                { id: 'sup_2', name: 'ميديكال لاب كيميكالز (كواشف وأنابيب)', category: 'كواشف معمل LIS وأنابيب سحب', phone: '01223344556', terms: 'آجل 30 يوم' },
                { id: 'sup_3', name: 'دنتال برو لتجهيزات الأسنان والأشعة', category: 'مستلزمات أسنان وصبغات وأفلام أشعة', phone: '01112233445', terms: 'نقدي عند الاستلام' }
            ]);
        }
        if (!localStorage.getItem(this._k('alwagih_pur_orders_v1'))) {
            this.saveOrders([
                { id: 'PO-2026-101', date: new Date().toISOString().slice(0, 10), supplier: 'الشركة المصرية للمستلزمات الطبية', item: 'جل سونار وعلاج طبيعي (جركن 5 لتر)', store: 'clinic', qty: 15, unitCost: 145, total: 2175, status: 'pending' },
                { id: 'PO-2026-102', date: new Date().toISOString().slice(0, 10), supplier: 'ميديكال لاب كيميكالز (كواشف وأنابيب)', item: 'أنابيب سحب EDTA بنفسجي (علبة 100)', store: 'lab', qty: 10, unitCost: 260, total: 2600, status: 'received' }
            ]);
        }
    },

    switchTab(tab) {
        ['orders', 'reqs', 'suppliers', 'rfq'].forEach(t => {
            document.getElementById(`pur-panel-${t}`)?.classList.toggle('hidden', t !== tab);
            const b = document.querySelector(`[data-pur-tab="${t}"]`);
            if (b) {
                b.className = t === tab
                    ? 'px-4 py-2 rounded-xl font-black bg-emerald-600 text-white shadow-sm'
                    : 'px-4 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200';
            }
        });
        this.refreshAll();
        document.getElementById(`pur-panel-${tab}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },

    refreshAll() {
        const sups = this.getSuppliers();
        const supSel = document.getElementById('po-supplier');
        if (supSel) {
            const prev = supSel.value;
            supSel.innerHTML = sups.length > 0
                ? sups.map(s => `<option value="${s.name.replace(/"/g, '&quot;')}">${s.name}</option>`).join('')
                : '<option value="مورد معتمد">مورد معتمد</option>';
            if (prev && Array.from(supSel.options).some(o => o.value === prev)) supSel.value = prev;
        }

        this.renderOrders();
        this.renderReqs();
        this.renderSuppliers();
        this.renderRFQs();

        const orders = this.getOrders();
        const openReqsCount = this._combinedReqs.filter(r => !r.alreadyOrdered).length;
        const totalVal = orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0);

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('pur-kpi-reqs', openReqsCount);
        set('pur-kpi-suppliers', sups.length);
        set('pur-kpi-pos', orders.length);
        set('pur-kpi-total', `${totalVal.toLocaleString()} ج.م`);
    },

    createPO(prefill = null) {
        const supplier = prefill?.supplier || document.getElementById('po-supplier')?.value || 'مورد معتمد';
        const item = prefill?.item || document.getElementById('po-item')?.value.trim();
        const store = prefill?.store || document.getElementById('po-store')?.value || 'main';
        const qty = Math.max(1, Number(prefill?.qty || document.getElementById('po-qty')?.value || 10));
        const unitCost = Math.max(0, Number(prefill?.unitCost ?? document.getElementById('po-cost')?.value ?? 100));
        if (!item) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الصنف أو المستلزم المطلوب أولاً', 'warning');
            document.getElementById('po-item')?.focus();
            return;
        }

        const list = this.getOrders();
        const po = {
            id: `PO-${new Date().getFullYear()}-${101 + list.length}`,
            date: new Date().toISOString().slice(0, 10),
            supplier, item, store, qty, unitCost,
            total: qty * unitCost,
            status: 'pending'
        };
        list.unshift(po);
        this.saveOrders(list);
        if (!prefill && document.getElementById('po-item')) document.getElementById('po-item').value = '';
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم إصدار أمر الشراء (${po.id}) بقيمة ${po.total.toLocaleString()} ج.م بنجاح!`, 'success');
    },

    receivePOIntoWarehouse(poId) {
        const list = this.getOrders();
        const po = list.find(x => x.id === poId);
        if (!po || po.status === 'received') return;
        po.status = 'received';
        po.received_date = new Date().toISOString().slice(0, 10);
        this.saveOrders(list);

        if (typeof WarehouseEngine !== 'undefined') {
            WarehouseEngine.recordStockIn({
                itemName: po.item,
                store: po.store || 'main',
                qty: po.qty,
                unitCost: po.unitCost,
                supplier: po.supplier,
                invoiceNo: po.id,
                postExpense: true
            });
        }
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`📦 تم استلام توريد (${po.id}) وإضافته لرصيد المخزن وترحيل التكلفة للدفتر المالي!`, 'success');
    },

    _removeLinkedPOExpenses(poIds = []) {
        const ids = new Set((poIds || []).map(x => String(x || '').trim()).filter(Boolean));
        if (ids.size === 0) return;
        const expKey = this._k('alwagih_local_expenses');
        try {
            const raw = localStorage.getItem(expKey);
            if (!raw) return;
            const list = JSON.parse(raw) || [];
            const delKey = this._k('alwagih_deleted_expenses_v1');
            const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
            const kept = list.filter(e => {
                const hay = `${e.notes || ''} ${e.description || ''}`;
                const matched = Array.from(ids).some(pid => hay.includes(pid));
                if (matched && e.id) delSet.add(String(e.id));
                return !matched;
            });
            localStorage.setItem(expKey, JSON.stringify(kept));
            localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
            if (typeof SheetsSync !== 'undefined' && typeof SheetsSync._notifyFinancialsChanged === 'function') {
                SheetsSync._notifyFinancialsChanged();
            }
        } catch (e) {}
    },

    deletePO(poId) {
        const list = this.getOrders();
        const po = list.find(x => x.id === poId);
        if (!po) return;
        if (typeof confirm === 'function' && !confirm(`تأكيد حذف أمر الشراء (${po.id}) — ${po.item} ومسح أي مصروف توريد مرتبط به؟`)) return;
        this.saveOrders(list.filter(x => x.id !== poId));
        this._removeLinkedPOExpenses([po.id]);
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم حذف أمر الشراء (${po.id}) وتصفية أي مبالغ مرتبطة به`, 'info');
    },

    clearAllOrders(skipConfirm = false) {
        const list = this.getOrders();
        if (list.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('✅ لا توجد أوامر شراء أو توريدات حالياً (الرصيد 0 ج.م)', 'info');
            return;
        }
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح جميع أوامر الشراء والتوريدات (${list.length} أمر) وتصفير إجمالي المشتريات والمصروفات المرتبطة بها؟`)) return;
        const ids = list.map(o => o.id);
        this.saveOrders([]);
        this._removeLinkedPOExpenses(ids);
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'po_clear_all', entity: 'purchasing', entityId: 'all', summary: `مسح وتصفير جميع أوامر الشراء والتوريدات (${list.length} أمر)` });
        }
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم مسح جميع أوامر الشراء والتوريدات (${list.length}) — الإجمالي الآن 0 ج.م`, 'info');
    },

    clearAllSuppliers(skipConfirm = false) {
        const list = this.getSuppliers();
        if (list.length === 0) return;
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح جميع الموردين (${list.length} مورد)؟`)) return;
        this.saveSuppliers([]);
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح قائمة الموردين بالكامل', 'info');
    },

    printPO(poId) {
        const po = this.getOrders().find(x => x.id === poId);
        if (!po) return;
        const storeMap = { main: 'المخزن الرئيسي', clinic: 'مخزن العيادات والعلاج الطبيعي', dental: 'مخزن عيادة الأسنان', lab: 'مخزن المعمل والأشعة' };
        const centerInfo = (typeof CenterBranding !== 'undefined' && typeof CenterBranding.getIdentity === 'function')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة', phone: '01000402463' };
        const hdr = (typeof CenterBranding !== 'undefined' && typeof CenterBranding.buildPrintHeaderHTML === 'function')
            ? CenterBranding.buildPrintHeaderHTML(`أمر شراء وتوريد رسمي (${po.id})`, `تاريخ الإصدار: ${po.date}`)
            : `<h2>🧾 أمر شراء وتوريد رسمي (${po.id}) — ${centerInfo.centerName}</h2>`;
        const inner = `
            ${hdr}
            <p style="margin:12px 0;font-size:13px;"><strong>السادة المورد /</strong> ${po.supplier} &nbsp;|&nbsp; <strong>الحالة:</strong> ${po.status === 'received' ? '✅ تم التوريد والاستلام بالمخزن' : '🚚 قيد التوريد'}</p>
            <table>
                <thead><tr><th>الصنف المطلوب توريده</th><th>المخزن المستلم</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
                <tbody><tr><td><strong>${po.item}</strong></td><td>${storeMap[po.store] || po.store}</td><td style="font-family:monospace;">${po.qty}</td><td style="font-family:monospace;">${Number(po.unitCost || 0).toLocaleString()} ج.م</td><td style="font-family:monospace;"><strong>${Number(po.total || 0).toLocaleString()} ج.م</strong></td></tr></tbody>
            </table>
            <div style="margin-top:40px;display:flex;justify-content:space-between;font-size:12px;">
                <div>توقيع مسؤول المشتريات: ____________________</div>
                <div>اعتماد الإدارة المالية: ____________________</div>
            </div>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview(`أمر شراء رسمي ${po.id}`, inner);
        }
    },

    exportOrdersExcel() {
        const orders = this.getOrders();
        const header = ['رقم الأمر', 'التاريخ', 'المورد', 'الصنف', 'المخزن', 'الكمية', 'سعر الوحدة', 'الإجمالي', 'الحالة'];
        const rows = orders.map(o => [o.id, o.date, o.supplier, o.item, o.store, o.qty, o.unitCost, o.total, o.status === 'received' ? 'تم التوريد' : 'قيد التوريد']);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `purchase-orders-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast(`📗 تم تصدير سجل أوامر الشراء (${orders.length} أمر) بنجاح!`, 'success');
    },

    renderOrders() {
        const tbody = document.getElementById('pur-orders-tbody');
        if (!tbody) return;
        const storeMap = { main: 'المخزن الرئيسي', clinic: 'مخزن العيادات', dental: 'مخزن الأسنان', lab: 'مخزن المعمل والأشعة' };
        const orders = this.getOrders();
        if (orders.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-6 text-center text-slate-400">لا توجد أوامر شراء مسجلة بعد — أصدر أول أمر شراء من الأعلى</td></tr>`;
            return;
        }
        tbody.innerHTML = orders.map(o => `
            <tr class="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3 font-mono font-black text-indigo-600 dark:text-indigo-400">${o.id}</td>
                <td class="py-2.5 px-3 font-mono">${o.date}</td>
                <td class="py-2.5 px-3 font-bold">${o.supplier}</td>
                <td class="py-2.5 px-3"><strong>${o.item}</strong><div class="text-[10px] text-slate-500">${storeMap[o.store] || o.store}</div></td>
                <td class="py-2.5 px-3 font-mono">${o.qty} × ${o.unitCost} ج.م</td>
                <td class="py-2.5 px-3 font-mono font-black text-emerald-700 dark:text-emerald-400">${Number(o.total || 0).toLocaleString()} ج.م</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${o.status === 'received' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${o.status === 'received' ? '✅ تم التوريد للمخزن' : '🚚 قيد التوريد'}</span></td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        ${o.status !== 'received' ? `<button type="button" onclick="PurchasingApp.receivePOIntoWarehouse('${o.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px]">📦 تأكيد الاستلام بالمخزن</button>` : ''}
                        <button type="button" onclick="PurchasingApp.printPO('${o.id}')" class="btn-press px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-100 font-bold text-[10px]">🖨️ طباعة PO</button>
                        <button type="button" onclick="PurchasingApp.deletePO('${o.id}')" class="btn-press px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold text-[10px]">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    addManualReq() {
        const item = document.getElementById('pr-item')?.value.trim();
        const store = document.getElementById('pr-store')?.value || 'main';
        const qty = Math.max(1, Number(document.getElementById('pr-qty')?.value || 10));
        if (!item) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الصنف المطلوب في طلب الاحتياج', 'warning');
            document.getElementById('pr-item')?.focus();
            return;
        }
        const reqs = this.getReqs();
        reqs.unshift({
            id: 'PR-' + Date.now(),
            item, store, curQty: 0, qty, unitCost: 100,
            supplier: this.getSuppliers()[0]?.name || 'الشركة المصرية للمستلزمات الطبية',
            status: 'pending'
        });
        this.saveReqs(reqs);
        document.getElementById('pr-item').value = '';
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم إضافة طلب الاحتياج (${item}) بنجاح`, 'success');
    },

    renderReqs() {
        const tbody = document.getElementById('pur-reqs-tbody');
        if (!tbody) return;
        const pendingOrders = this.getOrders().filter(o => o.status === 'pending');
        const orderedNames = new Set(pendingOrders.map(o => String(o.item || '').trim()));
        const lowAlerts = (typeof WarehouseEngine !== 'undefined') ? WarehouseEngine.getAlerts().lowStock : [];
        const manualReqs = this.getReqs().filter(r => r.status !== 'ordered');
        const storeMap = { main: 'المخزن الرئيسي', clinic: 'مخزن العيادات', dental: 'مخزن الأسنان', lab: 'مخزن المعمل والأشعة' };

        this._combinedReqs = [
            ...manualReqs.map(r => ({ isManual: true, id: r.id, store: r.store || 'main', name: r.item, curQty: r.curQty || 0, reqQty: r.qty || 15, supplier: r.supplier || 'الشركة المصرية للمستلزمات الطبية', cost: r.unitCost || 100, alreadyOrdered: false })),
            ...lowAlerts.map(i => ({ isManual: false, id: i.id, store: i.store || 'main', name: i.name, curQty: i.quantity || 0, reqQty: Math.max(10, (i.min_qty || 5) * 3), supplier: i.supplier || 'الشركة المصرية للمستلزمات الطبية', cost: i.unit_cost || 100, alreadyOrdered: orderedNames.has(String(i.name || '').trim()) }))
        ];

        if (this._combinedReqs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-slate-400">✅ لا توجد نواقص أو طلبات شراء معلّقة من المخازن حالياً</td></tr>`;
            return;
        }
        tbody.innerHTML = this._combinedReqs.map((r, idx) => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-bold text-amber-700 dark:text-amber-400">${r.isManual ? '📤 طلب احتياج مسجل' : '⚠️ تنبيه حد الطلب'} (${storeMap[r.store] || r.store})</td>
                <td class="py-2.5 px-3 font-black">${r.name}</td>
                <td class="py-2.5 px-3 font-mono text-rose-600 font-bold">${r.curQty}</td>
                <td class="py-2.5 px-3 font-mono font-bold">${r.reqQty}</td>
                <td class="py-2.5 px-3">${r.supplier}</td>
                <td class="py-2.5 px-3 text-center">
                    ${r.alreadyOrdered
                        ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black text-[10px]">✅ صدر أمر شراء PO</span>`
                        : `<button type="button" onclick="PurchasingApp.approveReqByIndex(${idx})" class="btn-press px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px]">🧾 تحويل لأمر شراء PO</button>`}
                </td>
            </tr>
        `).join('');
    },

    approveReqByIndex(idx) {
        const r = this._combinedReqs[idx];
        if (!r) return;
        this.approveReqToPO(r.id, r.isManual, r.name, r.store, r.reqQty, r.cost, r.supplier);
    },

    approveReqToPO(id, isManual, item, store, qty, unitCost, supplier) {
        if (isManual) {
            const reqs = this.getReqs();
            const found = reqs.find(x => x.id === id);
            if (found) found.status = 'ordered';
            this.saveReqs(reqs);
        }
        this.createPO({ item, store, qty, unitCost, supplier });
        this.switchTab('orders');
    },

    addSupplier() {
        const name = document.getElementById('sup-name')?.value.trim();
        const category = document.getElementById('sup-cat')?.value.trim() || 'مستلزمات طبية';
        const phone = document.getElementById('sup-phone')?.value.trim() || '—';
        const terms = document.getElementById('sup-terms')?.value || 'آجل 30 يوم';
        if (!name) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الشركة الموردة أولاً', 'warning');
            document.getElementById('sup-name')?.focus();
            return;
        }
        const list = this.getSuppliers();
        list.unshift({ id: 'sup_' + Date.now(), name, category, phone, terms });
        this.saveSuppliers(list);
        document.getElementById('sup-name').value = '';
        if (document.getElementById('sup-cat')) document.getElementById('sup-cat').value = '';
        if (document.getElementById('sup-phone')) document.getElementById('sup-phone').value = '';
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تسجيل المورد (${name}) بنجاح`, 'success');
    },

    deleteSupplier(supId) {
        const list = this.getSuppliers();
        const sup = list.find(s => s.id === supId);
        if (!sup) return;
        if (typeof confirm === 'function' && !confirm(`حذف المورد «${sup.name}» من القائمة؟`)) return;
        this.saveSuppliers(list.filter(s => s.id !== supId));
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم حذف المورد (${sup.name})`, 'info');
    },

    renderSuppliers() {
        const tbody = document.getElementById('pur-suppliers-tbody');
        if (!tbody) return;
        const list = this.getSuppliers();
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">لا يوجد موردون مسجلون — أضف أول مورد من الأعلى</td></tr>`;
            return;
        }
        tbody.innerHTML = list.map(s => `
            <tr class="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3 font-black">${s.name}</td>
                <td class="py-2.5 px-3">${s.category}</td>
                <td class="py-2.5 px-3 font-mono">${s.phone}</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px]">${s.terms}</span></td>
                <td class="py-2.5 px-3 text-center"><button type="button" onclick="PurchasingApp.deleteSupplier('${s.id}')" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold text-[10px]">🗑️</button></td>
            </tr>
        `).join('');
    },

    addRFQ() {
        const item = document.getElementById('rfq-item')?.value.trim();
        const p1 = Number(document.getElementById('rfq-p1')?.value || 0);
        const p2 = Number(document.getElementById('rfq-p2')?.value || 0);
        const p3 = Number(document.getElementById('rfq-p3')?.value || 0);
        const valid = [p1, p2, p3].filter(v => v > 0);
        if (!item) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الصنف للمفاضلة أولاً', 'warning');
            document.getElementById('rfq-item')?.focus();
            return;
        }
        if (valid.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال سعر مورد واحد على الأقل للمقارنة', 'warning');
            document.getElementById('rfq-p1')?.focus();
            return;
        }
        const best = Math.min(...valid);
        const list = this.getRFQs();
        list.unshift({ id: 'rfq_' + Date.now(), item, p1, p2, p3, best });
        this.saveRFQs(list);
        document.getElementById('rfq-item').value = '';
        if (document.getElementById('rfq-p1')) document.getElementById('rfq-p1').value = '';
        if (document.getElementById('rfq-p2')) document.getElementById('rfq-p2').value = '';
        if (document.getElementById('rfq-p3')) document.getElementById('rfq-p3').value = '';
        this.renderRFQs();
        if (typeof Utils !== 'undefined') Utils.showToast(`⚖️ تمت المفاضلة — أفضل عرض سعر: ${best.toLocaleString()} ج.م`, 'success');
    },

    awardRFQToPO(rfqId) {
        const r = this.getRFQs().find(x => x.id === rfqId);
        if (!r) return;
        const sup = this.getSuppliers()[0]?.name || 'أفضل مورد (ترسية RFQ)';
        this.createPO({ item: r.item, store: 'main', qty: 10, unitCost: r.best, supplier: sup });
        this.switchTab('orders');
    },

    deleteRFQ(rfqId) {
        this.saveRFQs(this.getRFQs().filter(x => x.id !== rfqId));
        this.renderRFQs();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم حذف مقارنة الأسعار', 'info');
    },

    renderRFQs() {
        const box = document.getElementById('pur-rfq-list');
        if (!box) return;
        const list = this.getRFQs();
        box.innerHTML = list.length === 0 ? '<div class="text-slate-400">سجل عروض الأسعار للمقارنة والترسية على أفضل مورد</div>' : list.map(r => `
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div><strong>${r.item}</strong> • عرض 1: ${r.p1 || '—'} ج.م | عرض 2: ${r.p2 || '—'} ج.م | عرض 3: ${r.p3 || '—'} ج.م</div>
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-black">✅ الترسية الأفضل: ${Number(r.best).toLocaleString()} ج.م</span>
                    <button type="button" onclick="PurchasingApp.awardRFQToPO('${r.id}')" class="btn-press px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px]">🧾 إصدار أمر شراء PO</button>
                    <button type="button" onclick="PurchasingApp.deleteRFQ('${r.id}')" class="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold text-[11px]">🗑️</button>
                </div>
            </div>
        `).join('');
    }
};

window.PurchasingApp = PurchasingApp;
document.addEventListener('DOMContentLoaded', () => PurchasingApp.init());
