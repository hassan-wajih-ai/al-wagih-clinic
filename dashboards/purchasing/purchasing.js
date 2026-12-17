/**
 * منظومة المشتريات والموردين وأوامر التوريد (PurchasingApp v1.0)
 * مربوطة لحظياً بقسم المخازن (WarehouseEngine): تستقبل نواقص المخازن وترحّل التوريدات المستلمة مباشرة لأرصدة المخازن (GRN).
 */
const PurchasingApp = {
    profile: null,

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
    },

    refreshAll() {
        const sups = this.getSuppliers();
        const supSel = document.getElementById('po-supplier');
        if (supSel) supSel.innerHTML = sups.map(s => `<option value="${s.name}">${s.name}</option>`).join('');

        this.renderOrders();
        this.renderReqs();
        this.renderSuppliers();
        this.renderRFQs();

        const orders = this.getOrders();
        const lowAlerts = (typeof WarehouseEngine !== 'undefined') ? WarehouseEngine.getAlerts().lowStock : [];
        const reqsCount = this.getReqs().filter(r => r.status !== 'ordered').length + lowAlerts.length;
        const totalVal = orders.reduce((s, o) => s + Number(o.total || 0), 0);

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('pur-kpi-reqs', reqsCount);
        set('pur-kpi-suppliers', sups.length);
        set('pur-kpi-pos', orders.length);
        set('pur-kpi-total', `${totalVal.toLocaleString()} ج.م`);
    },

    createPO(prefill = null) {
        const supplier = prefill?.supplier || document.getElementById('po-supplier')?.value || 'مورد معتمد';
        const item = prefill?.item || document.getElementById('po-item')?.value.trim();
        const store = prefill?.store || document.getElementById('po-store')?.value || 'main';
        const qty = Math.max(1, Number(prefill?.qty || document.getElementById('po-qty')?.value || 10));
        const unitCost = Math.max(0, Number(prefill?.unitCost || document.getElementById('po-cost')?.value || 100));
        if (!item) return;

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
        Utils.showToast(`✅ تم إصدار أمر الشراء (${po.id}) بنجاح!`, 'success');
    },

    receivePOIntoWarehouse(poId) {
        const list = this.getOrders();
        const po = list.find(x => x.id === poId);
        if (!po || po.status === 'received') return;
        po.status = 'received';
        this.saveOrders(list);

        if (typeof WarehouseEngine !== 'undefined') {
            WarehouseEngine.recordStockIn({
                itemName: po.item,
                store: po.store || 'main',
                qty: po.qty,
                unitCost: po.unitCost,
                supplier: po.supplier,
                invoiceNo: po.id
            });
        }
        this.refreshAll();
        Utils.showToast(`📦 تم استلام توريد (${po.id}) وإضافته فوراً إلى رصيد المخزن المختص بإذن GRN!`, 'success');
    },

    printPO(poId) {
        const po = this.getOrders().find(x => x.id === poId);
        if (!po) return;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getInfo) ? CenterBranding.getInfo().centerName : 'نظام الوجيه الطبي';
        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(`
            <html dir="rtl" lang="ar"><head><title>أمر شراء رسمي ${po.id}</title>
            <style>body{font-family:'Segoe UI',Tahoma,sans-serif;padding:30px;color:#0f172a}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{border:1px solid #cbd5e1;padding:10px;text-align:right}th{background:#0f766e;color:#fff}</style></head>
            <body>
                <h2>🧾 أمر شراء وتوريد رسمي (${po.id}) — ${center}</h2>
                <p><strong>السادة /</strong> ${po.supplier} &nbsp;|&nbsp; <strong>التاريخ:</strong> ${po.date}</p>
                <table><thead><tr><th>الصنف المطلوب توريده</th><th>المخزن المستلم</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
                <tbody><tr><td><strong>${po.item}</strong></td><td>${po.store}</td><td>${po.qty}</td><td>${po.unitCost.toLocaleString()} ج.م</td><td><strong>${po.total.toLocaleString()} ج.م</strong></td></tr></tbody></table>
                <p style="margin-top:30px">توقيع مسؤول المشتريات: ____________________ &nbsp;&nbsp;&nbsp; اعتماد الإدارة المالية: ____________________</p>
                <script>window.onload=()=>window.print();</script>
            </body></html>
        `);
        win.document.close();
    },

    renderOrders() {
        const tbody = document.getElementById('pur-orders-tbody');
        if (!tbody) return;
        const storeMap = { main: 'المخزن الرئيسي', clinic: 'مخزن العيادات', dental: 'مخزن الأسنان', lab: 'مخزن المعمل والأشعة' };
        tbody.innerHTML = this.getOrders().map(o => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-mono font-black text-indigo-600">${o.id}</td>
                <td class="py-2.5 px-3 font-mono">${o.date}</td>
                <td class="py-2.5 px-3 font-bold">${o.supplier}</td>
                <td class="py-2.5 px-3"><strong>${o.item}</strong><div class="text-[10px] text-slate-500">${storeMap[o.store] || o.store}</div></td>
                <td class="py-2.5 px-3 font-mono">${o.qty} × ${o.unitCost} ج.م</td>
                <td class="py-2.5 px-3 font-mono font-black text-emerald-700">${Number(o.total || 0).toLocaleString()} ج.م</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${o.status === 'received' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${o.status === 'received' ? '✅ تم التوريد للمخزن' : '🚚 قيد التوريد'}</span></td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        ${o.status !== 'received' ? `<button type="button" onclick="PurchasingApp.receivePOIntoWarehouse('${o.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">📦 تأكيد الاستلام بالمخزن</button>` : ''}
                        <button type="button" onclick="PurchasingApp.printPO('${o.id}')" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-[10px]">🖨️ طباعة PO</button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    renderReqs() {
        const tbody = document.getElementById('pur-reqs-tbody');
        if (!tbody) return;
        const lowAlerts = (typeof WarehouseEngine !== 'undefined') ? WarehouseEngine.getAlerts().lowStock : [];
        const manualReqs = this.getReqs().filter(r => r.status !== 'ordered');
        const combined = [
            ...manualReqs.map(r => ({ isManual: true, id: r.id, store: r.store || 'main', name: r.item, curQty: r.curQty || 0, reqQty: r.qty || 15, supplier: r.supplier || 'الشركة المصرية للمستلزمات الطبية', cost: r.unitCost || 100 })),
            ...lowAlerts.map(i => ({ isManual: false, id: i.id, store: i.store || 'main', name: i.name, curQty: i.quantity || 0, reqQty: Math.max(10, (i.min_qty || 5) * 3), supplier: i.supplier || 'الشركة المصرية للمستلزمات الطبية', cost: i.unit_cost || 100 }))
        ];
        if (combined.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-slate-400">✅ لا توجد نواقص أو طلبات شراء معلّقة من المخازن حالياً</td></tr>`;
            return;
        }
        tbody.innerHTML = combined.map(r => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-bold text-amber-700">${r.isManual ? '📤 طلب رسمي من المخازن' : '⚠️ تنبيه حد الطلب بالمخزن'} (${r.store})</td>
                <td class="py-2.5 px-3 font-black">${r.name}</td>
                <td class="py-2.5 px-3 font-mono text-rose-600 font-bold">${r.curQty}</td>
                <td class="py-2.5 px-3 font-mono font-bold">${r.reqQty}</td>
                <td class="py-2.5 px-3">${r.supplier}</td>
                <td class="py-2.5 px-3 text-center">
                    <button type="button" onclick="PurchasingApp.approveReqToPO('${r.id}', ${r.isManual}, '${r.name.replace(/'/g,"\\'")}', '${r.store}', ${r.reqQty}, ${r.cost}, '${r.supplier.replace(/'/g,"\\'")}')" class="px-3 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">🧾 تحويل لأمر شراء PO</button>
                </td>
            </tr>
        `).join('');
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
        if (!name) return;
        const list = this.getSuppliers();
        list.unshift({ id: 'sup_' + Date.now(), name, category, phone, terms });
        this.saveSuppliers(list);
        document.getElementById('sup-name').value = '';
        this.refreshAll();
        Utils.showToast('✅ تم تسجيل المورد الجديد بنجاح', 'success');
    },

    renderSuppliers() {
        const tbody = document.getElementById('pur-suppliers-tbody');
        if (!tbody) return;
        tbody.innerHTML = this.getSuppliers().map(s => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-black">${s.name}</td>
                <td class="py-2.5 px-3">${s.category}</td>
                <td class="py-2.5 px-3 font-mono">${s.phone}</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px]">${s.terms}</span></td>
            </tr>
        `).join('');
    },

    addRFQ() {
        const item = document.getElementById('rfq-item')?.value.trim();
        const p1 = Number(document.getElementById('rfq-p1')?.value || 0);
        const p2 = Number(document.getElementById('rfq-p2')?.value || 0);
        const p3 = Number(document.getElementById('rfq-p3')?.value || 0);
        const valid = [p1, p2, p3].filter(v => v > 0);
        if (!item || valid.length === 0) return;
        const best = Math.min(...valid);
        const list = this.getRFQs();
        list.unshift({ id: 'rfq_' + Date.now(), item, p1, p2, p3, best });
        this.saveRFQs(list);
        document.getElementById('rfq-item').value = '';
        this.renderRFQs();
        Utils.showToast(`⚖️ تمت المفاضلة — أفضل عرض سعر: ${best} ج.م`, 'success');
    },

    renderRFQs() {
        const box = document.getElementById('pur-rfq-list');
        if (!box) return;
        const list = this.getRFQs();
        box.innerHTML = list.length === 0 ? '<div class="text-slate-400">سجل عروض الأسعار للمقارنة والترسية على أفضل مورد</div>' : list.map(r => `
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div><strong>${r.item}</strong> • عرض 1: ${r.p1 || '—'} ج.م | عرض 2: ${r.p2 || '—'} ج.م | عرض 3: ${r.p3 || '—'} ج.م</div>
                <span class="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-black">✅ الترسية الأفضل: ${r.best} ج.م</span>
            </div>
        `).join('');
    }
};

window.PurchasingApp = PurchasingApp;
document.addEventListener('DOMContentLoaded', () => PurchasingApp.init());
