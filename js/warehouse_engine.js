/**
 * المرحلة 4: محرك إدارة المخازن الفرعية وأذون التوريد والصرف والجرد وأوامر الشراء (WarehouseEngine v2.0)
 * - 4 مخازن فرعية معزولة داخل كل فرع: الرئيسي، العيادات والعلاج الطبيعي، الأسنان، المعمل والأشعة
 * - إذن إضافة وتوريد من مورد (GRN) + رقم التشغيلة وتاريخ الصلاحية (FEFO) + ترحيل تلقائي للمصروفات
 * - إذن صرف داخلي للأقسام + تحويل بين المخازن + معاينة وطباعة فورية لا تتأثر بحظر النوافذ
 * - تعديل وحذف الأصناف + الجرد الفعلي والمطابقة بنافذة احترافية + تصدير Excel/CSV
 */

const WarehouseEngine = {
    LEDGER_KEY: 'alwagih_warehouse_ledger_v1',
    _activeTab: 'stock',
    _searchQuery: '',

    SUB_STORES: [
        { id: 'main', name: 'المخزن الرئيسي' },
        { id: 'clinic', name: 'مخزن العيادات والعلاج الطبيعي' },
        { id: 'dental', name: 'مخزن عيادة الأسنان' },
        { id: 'lab', name: 'مخزن المعمل والأشعة' }
    ],

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _notifyPortal() {
        if (typeof WarehousePortalApp !== 'undefined' && typeof WarehousePortalApp.refreshKPIs === 'function') {
            WarehousePortalApp.refreshKPIs();
        }
    },

    getItems() {
        const list = (typeof CatalogManager !== 'undefined' && CatalogManager.getInventory) ? CatalogManager.getInventory() : [];
        return list.map(it => ({
            ...it,
            store: it.store || 'main',
            batch: it.batch || 'B-2026-01'
        }));
    },

    saveItems(list) {
        if (typeof CatalogManager !== 'undefined') {
            const key = CatalogManager._invKey ? CatalogManager._invKey() : CatalogManager.KEYS.INVENTORY;
            localStorage.setItem(key, JSON.stringify(list));
        }
        this._notifyPortal();
        return list;
    },

    getLedger() {
        try { return JSON.parse(localStorage.getItem(this._k(this.LEDGER_KEY)) || '[]'); } catch (e) { return []; }
    },

    _appendLedger(entry) {
        const list = this.getLedger();
        list.unshift({ id: 'MOV-' + Date.now(), date: new Date().toISOString().slice(0, 10), ...entry });
        localStorage.setItem(this._k(this.LEDGER_KEY), JSON.stringify(list.slice(0, 500)));
        return list[0];
    },

    /**
     * إذن إضافة / توريد من مورد (GRN)
     */
    recordStockIn({ itemName, store, qty, unitCost, supplier, batch, expiryDate, invoiceNo, postExpense, minQty }) {
        const cleanName = String(itemName || '').trim();
        if (!cleanName) return null;
        const q = Math.max(1, Number(qty || 1));
        const cost = Math.max(0, Number(unitCost || 0));
        const items = this.getItems();
        let target = items.find(i => i.name === cleanName && (i.store || 'main') === (store || 'main'));
        if (target) {
            target.quantity = Number(target.quantity || 0) + q;
            if (cost > 0) target.unit_cost = cost;
            if (batch) target.batch = batch;
            if (expiryDate) target.expiry_date = expiryDate;
            if (supplier) target.supplier = supplier;
            if (minQty !== undefined && Number(minQty) >= 0) target.min_qty = Number(minQty);
        } else {
            target = {
                id: 'inv_' + Date.now(),
                code: 'STK-' + String(items.length + 1).padStart(3, '0'),
                name: cleanName,
                category: 'مستهلكات طبية',
                store: store || 'main',
                batch: batch || 'B-' + new Date().getFullYear(),
                quantity: q,
                min_qty: Number(minQty || 5),
                unit_cost: cost,
                expiry_date: expiryDate || '2027-12-31',
                supplier: supplier || 'مورد طبي'
            };
            items.unshift(target);
        }
        this.saveItems(items);

        const mov = this._appendLedger({
            type: 'IN',
            store: store || 'main',
            itemName: cleanName,
            qty: q,
            unitCost: cost,
            totalCost: q * cost,
            party: supplier || 'مورد طبي',
            refNo: invoiceNo || ('GRN-' + String(Date.now()).slice(-5)),
            batch: target.batch
        });

        if (postExpense && (q * cost) > 0 && typeof SheetsSync !== 'undefined' && SheetsSync.syncExpenseToSheet) {
            SheetsSync.syncExpenseToSheet({
                date: new Date().toISOString().slice(0, 10),
                description: `توريد مخزن: ${cleanName} (×${q}) — ${supplier || ''}`,
                amount: q * cost,
                notes: `إذن إضافة ${mov.refNo}`
            });
        }
        this._notifyPortal();
        return mov;
    },

    /**
     * إذن صرف داخلي لقسم (Issue / Transfer)
     */
    recordStockOut({ itemId, qty, targetStore, recipient, notes }) {
        const q = Math.max(1, Number(qty || 1));
        const items = this.getItems();
        const src = items.find(i => i.id === itemId);
        if (!src) return { ok: false, error: 'يرجى اختيار صنف متاح من المخزن أولاً' };
        if (Number(src.quantity || 0) < q) return { ok: false, error: `الرصيد المتاح بالمخزن (${src.quantity}) غير كافٍ للصرف المطلوب (${q})` };

        src.quantity = Number(src.quantity) - q;

        // إذا كان تحويلاً لمخزن فرعي آخر (عيادات/أسنان/معمل)، يُضاف هناك تلقائياً
        if (targetStore && targetStore !== 'consumption' && targetStore !== (src.store || 'main')) {
            let dest = items.find(i => i.name === src.name && i.store === targetStore);
            if (dest) dest.quantity = Number(dest.quantity || 0) + q;
            else items.push({ ...src, id: 'inv_' + Date.now(), store: targetStore, quantity: q });
        }

        this.saveItems(items);
        const mov = this._appendLedger({
            type: 'OUT',
            store: src.store || 'main',
            targetStore: targetStore || 'consumption',
            itemName: src.name,
            qty: q,
            unitCost: src.unit_cost || 0,
            totalCost: q * Number(src.unit_cost || 0),
            party: recipient || 'القسم الطبي',
            refNo: 'ISS-' + String(Date.now()).slice(-5),
            notes: notes || ''
        });
        this._notifyPortal();
        return { ok: true, mov };
    },

    /**
     * تعديل بيانات صنف بالمخزن
     */
    updateItem(itemId, updates) {
        const items = this.getItems();
        const it = items.find(i => i.id === itemId);
        if (!it) return null;
        Object.assign(it, updates);
        this.saveItems(items);
        return it;
    },

    /**
     * حذف صنف من المخزن
     */
    deleteItem(itemId) {
        const items = this.getItems();
        const target = items.find(i => i.id === itemId);
        if (!target) return;
        if (typeof confirm === 'function' && !confirm(`تأكيد حذف الصنف «${target.name}» من سجل المخزن؟`)) return;
        this.saveItems(items.filter(i => i.id !== itemId));
        this._appendLedger({
            type: 'AUDIT',
            store: target.store || 'main',
            itemName: target.name,
            qty: -Number(target.quantity || 0),
            unitCost: target.unit_cost || 0,
            totalCost: Number(target.quantity || 0) * Number(target.unit_cost || 0),
            party: 'إدارة المخازن',
            refNo: 'DEL-' + String(Date.now()).slice(-5),
            notes: 'حذف صنف من الرصيد'
        });
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم حذف الصنف (${target.name}) بنجاح`, 'info');
        this._renderBody();
    },

    clearAllItems(skipConfirm = false) {
        const items = this.getItems();
        if (items.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('✅ المخزن فارغ بالفعل (القيمة 0 ج.م)', 'info');
            return;
        }
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح وتصفير جميع أصناف المخزن (${items.length} صنف)؟`)) return;
        this.saveItems([]);
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح وتصفير جميع أصناف المخزن — القيمة الآن 0 ج.م', 'info');
        this._renderBody();
    },

    clearLedger(skipConfirm = false) {
        if (!skipConfirm && typeof confirm === 'function' && !confirm('⚠️ تأكيد مسح سجل حركات التوريد والصرف بالكامل؟')) return;
        localStorage.setItem(this._k(this.LEDGER_KEY), '[]');
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح سجل الحركات المخزنية بالكامل', 'info');
        this._renderBody();
    },

    /**
     * تسوية جرد فعلي (Physical Stocktaking)
     */
    applyStocktake(itemId, actualQty, reason = '') {
        const items = this.getItems();
        const it = items.find(i => i.id === itemId);
        if (!it) return null;
        const oldQty = Number(it.quantity || 0);
        const newQty = Math.max(0, Number(actualQty || 0));
        const diff = newQty - oldQty;
        it.quantity = newQty;
        this.saveItems(items);
        const mov = this._appendLedger({
            type: 'AUDIT',
            store: it.store || 'main',
            itemName: it.name,
            qty: diff,
            unitCost: it.unit_cost || 0,
            totalCost: Math.abs(diff) * Number(it.unit_cost || 0),
            party: 'لجنة الجرد الفعلي',
            refNo: 'AUD-' + String(Date.now()).slice(-5),
            notes: `تعديل من ${oldQty} إلى ${newQty} (${diff >= 0 ? 'زيادة +' + diff : 'عجز ' + diff})${reason ? ' — ' + reason : ''}`
        });
        this._notifyPortal();
        return mov;
    },

    getAlerts() {
        const items = this.getItems();
        const now = Date.now();
        const sixtyDays = 60 * 24 * 60 * 60 * 1000;
        const lowStock = items.filter(i => Number(i.quantity || 0) <= Number(i.min_qty || 5));
        const expiringSoon = items.filter(i => {
            if (!i.expiry_date) return false;
            const t = Date.parse(i.expiry_date);
            return !isNaN(t) && (t - now) <= sixtyDays;
        });
        return { lowStock, expiringSoon };
    },

    exportInventoryExcel() {
        const items = this.getItems();
        const storeName = (id) => (this.SUB_STORES.find(s => s.id === id) || this.SUB_STORES[0]).name;
        const header = ['الكود', 'الصنف', 'المخزن الفرعي', 'التشغيلة', 'الرصيد الحالي', 'الحد الأدنى', 'الصلاحية', 'سعر الوحدة', 'القيمة الإجمالية', 'المورد'];
        const rows = items.map(i => [
            i.code || '', i.name || '', storeName(i.store), i.batch || '',
            Number(i.quantity || 0), Number(i.min_qty || 5), i.expiry_date || '',
            Number(i.unit_cost || 0), Number(i.quantity || 0) * Number(i.unit_cost || 0), i.supplier || ''
        ]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `warehouse-stock-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast(`📗 تم تصدير جرد المخازن (${items.length} صنف) بنجاح!`, 'success');
    },

    // =========================================================================
    // الواجهة الشاملة لإدارة المخازن وأذون الإضافة والصرف والجرد
    // =========================================================================
    openWarehouseModal(tab = 'stock') {
        this._activeTab = tab;
        let modal = document.getElementById('warehouse-engine-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'warehouse-engine-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const { lowStock, expiringSoon } = this.getAlerts();
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center text-xl shadow-md">📦</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">إدارة المخازن والمشتريات وأذون الصرف والجرد (FEFO)</h3>
                            <p class="text-[11px] text-slate-500">4 مخازن فرعية معزولة لكل فرع • نواقص: <strong class="text-rose-600">${lowStock.length}</strong> • قريب الانتهاء: <strong class="text-amber-600">${expiringSoon.length}</strong></p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('warehouse-engine-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0 text-xs">
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${[
                            ['stock', '🏭 أرصدة المخازن والصلاحية'],
                            ['in', '📥 إذن إضافة (توريد مورد)'],
                            ['out', '📤 إذن صرف داخلي / تحويل'],
                            ['audit', '📋 الجرد الفعلي وسجل الحركات']
                        ].map(([k, lbl]) => `
                            <button type="button" onclick="WarehouseEngine.openWarehouseModal('${k}')" class="btn-press px-3.5 py-2 rounded-xl font-black ${this._activeTab === k ? 'bg-amber-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${lbl}</button>
                        `).join('')}
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="WarehouseEngine.exportInventoryExcel()" class="btn-press px-3 py-2 rounded-xl bg-emerald-600 text-white font-black">📗 تصدير Excel</button>
                        <button type="button" onclick="WarehouseEngine.printAutoPurchaseOrder()" class="btn-press px-3.5 py-2 rounded-xl bg-slate-900 text-white font-black">🖨️ أمر شراء للنواقص (${lowStock.length})</button>
                    </div>
                </div>

                <div id="wh-modal-body" class="flex-1 overflow-y-auto pt-4 space-y-4 text-xs"></div>
            </div>
        `;
        modal.classList.remove('hidden');
        this._renderBody();
    },

    _renderBody() {
        const body = document.getElementById('wh-modal-body');
        if (!body) return;
        const items = this.getItems();
        const storeName = (id) => (this.SUB_STORES.find(s => s.id === id) || this.SUB_STORES[0]).name;

        if (this._activeTab === 'stock') {
            const filterStore = document.getElementById('wh-store-filter')?.value || 'all';
            const q = (this._searchQuery || '').trim().toLowerCase();
            const filtered = items.filter(i => {
                if (filterStore !== 'all' && (i.store || 'main') !== filterStore) return false;
                if (q) {
                    const hay = `${i.name || ''} ${i.code || ''} ${i.batch || ''} ${i.supplier || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
            const totalVal = filtered.reduce((s, i) => s + (Number(i.quantity || 0) * Number(i.unit_cost || 0)), 0);

            body.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2 flex-1">
                        <select id="wh-store-filter" onchange="WarehouseEngine._renderBody()" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="all">🏭 كافة المخازن الفرعية (${items.length} صنف)</option>
                            ${this.SUB_STORES.map(s => `<option value="${s.id}" ${filterStore === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
                        </select>
                        <input type="text" id="wh-search-input" value="${this._searchQuery.replace(/"/g, '&quot;')}" oninput="WarehouseEngine._searchQuery=this.value; WarehouseEngine._renderBody();" placeholder="🔍 ابحث باسم الصنف أو الكود أو المورد..." class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 flex-1 min-w-[200px]">
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono font-black">قيمة المخزون: ${totalVal.toLocaleString()} ج.م</span>
                        <button type="button" onclick="WarehouseEngine.openWarehouseModal('in')" class="btn-press px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">➕ إضافة / توريد صنف</button>
                        ${items.length > 0 ? `<button type="button" onclick="WarehouseEngine.clearAllItems()" class="btn-press px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">🗑️ مسح الكل</button>` : ''}
                    </div>
                </div>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">الصنف والتشغيلة</th><th class="py-2.5 px-3">المخزن الفرعي</th><th class="py-2.5 px-3">الرصيد / الحد الأدنى</th><th class="py-2.5 px-3">الصلاحية (FEFO)</th><th class="py-2.5 px-3">التكلفة</th><th class="py-2.5 px-3 text-center">إجراءات</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${filtered.map(i => {
                                const low = Number(i.quantity || 0) <= Number(i.min_qty || 5);
                                return `
                                <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                    <td class="py-2.5 px-3"><strong>${i.name}</strong><div class="text-[10px] font-mono text-slate-500">${i.code} • Batch: ${i.batch} • ${i.supplier || ''}</div></td>
                                    <td class="py-2.5 px-3 font-bold">${storeName(i.store)}</td>
                                    <td class="py-2.5 px-3 font-mono font-black ${low ? 'text-rose-600' : 'text-emerald-700'}">${i.quantity} <span class="text-[10px] text-slate-400">/ حد ${i.min_qty || 5}</span> ${low ? '⚠️' : ''}</td>
                                    <td class="py-2.5 px-3 font-mono">${i.expiry_date || '—'}</td>
                                    <td class="py-2.5 px-3 font-mono font-bold">${Number(i.unit_cost || 0).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3 text-center">
                                        <div class="flex items-center justify-center gap-1 flex-wrap">
                                            <button type="button" onclick="WarehouseEngine._quickAudit('${i.id}',${Number(i.quantity || 0)})" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-bold">⚖️ مطابقة</button>
                                            <button type="button" onclick="WarehouseEngine.openEditItemModal('${i.id}')" class="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold">✏️ تعديل</button>
                                            <button type="button" onclick="WarehouseEngine.deleteItem('${i.id}')" class="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold">🗑️</button>
                                        </div>
                                    </td>
                                </tr>`;
                            }).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد أصناف مطابقة — أضف توريداً جديداً من تبويب «إذن إضافة (GRN)»</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
            const sInput = document.getElementById('wh-search-input');
            if (sInput && this._searchQuery) {
                sInput.focus();
                sInput.setSelectionRange(sInput.value.length, sInput.value.length);
            }
        } else if (this._activeTab === 'in') {
            body.innerHTML = `
                <form onsubmit="WarehouseEngine._submitIn(event)" class="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-3">
                    <div class="font-black text-emerald-900 dark:text-emerald-200 text-sm">📥 تسجيل إذن إضافة وتوريد بضاعة للمخزن (GRN):</div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div><label class="block font-bold mb-1">اسم الصنف / المستلزم *</label><input type="text" id="wh-in-name" required placeholder="مثال: جيل ألتراساوند 5 لتر" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"></div>
                        <div><label class="block font-bold mb-1">المخزن المستلم</label><select id="wh-in-store" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">${this.SUB_STORES.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></div>
                        <div><label class="block font-bold mb-1">اسم المورد / الشركة</label><input type="text" id="wh-in-sup" value="ميديكال بلس للتوريدات" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></div>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                        <div><label class="block font-bold mb-1">الكمية *</label><input type="number" id="wh-in-qty" required min="1" value="10" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black"></div>
                        <div><label class="block font-bold mb-1">سعر الوحدة (ج.م)</label><input type="number" id="wh-in-cost" min="0" value="150" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                        <div><label class="block font-bold mb-1">الحد الأدنى</label><input type="number" id="wh-in-min" min="0" value="5" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">رقم التشغيلة</label><input type="text" id="wh-in-batch" value="B-2026-12" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">تاريخ الصلاحية</label><input type="date" id="wh-in-exp" value="2027-12-31" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">رقم الفاتورة</label><input type="text" id="wh-in-inv" placeholder="INV-101" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"></div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label class="inline-flex items-center gap-2 font-bold cursor-pointer"><input type="checkbox" id="wh-in-exp-post" checked class="rounded text-emerald-600"><span>ترحيل قيمة فاتورة التوريد تلقائياً إلى مصروفات الفرع</span></label>
                        <button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">📥 حفظ وطباعة إذن الإضافة</button>
                    </div>
                </form>`;
        } else if (this._activeTab === 'out') {
            const avail = items.filter(i => Number(i.quantity || 0) > 0);
            if (avail.length === 0) {
                body.innerHTML = `
                    <div class="p-8 text-center rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
                        <div class="text-3xl">📦</div>
                        <div class="font-black text-sm text-amber-900 dark:text-amber-200">لا توجد أصناف برصيد متاح للصرف حالياً في هذا الفرع</div>
                        <button type="button" onclick="WarehouseEngine.openWarehouseModal('in')" class="px-5 py-2 rounded-xl bg-emerald-600 text-white font-black shadow">📥 تسجيل أول إذن توريد (GRN)</button>
                    </div>`;
            } else {
                body.innerHTML = `
                    <form onsubmit="WarehouseEngine._submitOut(event)" class="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800 space-y-3">
                        <div class="font-black text-sky-900 dark:text-sky-200 text-sm">📤 إذن صرف داخلي للأقسام أو تحويل بين المخازن الفرعية:</div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div class="lg:col-span-2"><label class="block font-bold mb-1">اختر الصنف والرصيد المتاح *</label><select id="wh-out-item" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">${avail.map(i => `<option value="${i.id}">${i.name} [${storeName(i.store)}] — متاح: ${i.quantity}</option>`).join('')}</select></div>
                            <div><label class="block font-bold mb-1">الكمية المصروفة *</label><input type="number" id="wh-out-qty" required min="1" value="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black"></div>
                            <div><label class="block font-bold mb-1">جهة الصرف / التحويل</label><select id="wh-out-target" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"><option value="consumption">استهلاك مباشر (خصم نهائي)</option>${this.SUB_STORES.map(s => `<option value="${s.id}">تحويل إلى: ${s.name}</option>`).join('')}</select></div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input type="text" id="wh-out-recip" required placeholder="اسم المستلم (الطبيب / الممرض / فني المعمل) *" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            <input type="text" id="wh-out-notes" placeholder="ملاحظات الصرف..." class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        </div>
                        <div class="flex justify-end"><button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black shadow-md">📤 اعتماد وطباعة إذن الصرف</button></div>
                    </form>`;
            }
        } else {
            const ledger = this.getLedger();
            body.innerHTML = `
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">التاريخ / المرجع</th><th class="py-2.5 px-3">النوع</th><th class="py-2.5 px-3">الصنف</th><th class="py-2.5 px-3">الكمية</th><th class="py-2.5 px-3">الطرف / المستلم</th><th class="py-2.5 px-3">القيمة</th><th class="py-2.5 px-3 text-center">إذن</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${ledger.map(m => `
                                <tr>
                                    <td class="py-2 px-3 font-mono">${m.date} • <strong>${m.refNo}</strong></td>
                                    <td class="py-2 px-3 font-black ${m.type === 'IN' ? 'text-emerald-700' : m.type === 'OUT' ? 'text-sky-700' : 'text-amber-700'}">${m.type === 'IN' ? '📥 توريد' : m.type === 'OUT' ? '📤 صرف' : '⚖️ جرد'}</td>
                                    <td class="py-2 px-3 font-bold">${m.itemName}</td>
                                    <td class="py-2 px-3 font-mono font-black">${m.qty}</td>
                                    <td class="py-2 px-3">${m.party} ${m.notes ? `<div class="text-[10px] text-slate-400">${m.notes}</div>` : ''}</td>
                                    <td class="py-2 px-3 font-mono">${Number(m.totalCost || 0).toLocaleString()} ج.م</td>
                                    <td class="py-2 px-3 text-center"><button type="button" onclick="WarehouseEngine.printLedgerById('${m.id}')" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-100 font-bold text-[10px]">🖨️</button></td>
                                </tr>`).join('') || '<tr><td colspan="7" class="py-6 text-center text-slate-400">لا توجد حركات مخزنية مسجلة بعد</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        }
    },

    openEditItemModal(itemId) {
        const it = this.getItems().find(i => i.id === itemId);
        if (!it) return;
        document.getElementById('wh-edit-item-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'wh-edit-item-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-slate-900 dark:text-white">✏️ تعديل بيانات الصنف (${it.code || it.id})</h3>
                    <button type="button" onclick="document.getElementById('wh-edit-item-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="sm:col-span-2"><label class="block font-bold mb-1">اسم الصنف *</label><input type="text" id="whe-name" value="${(it.name || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></div>
                    <div><label class="block font-bold mb-1">المخزن الفرعي</label><select id="whe-store" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">${this.SUB_STORES.map(s => `<option value="${s.id}" ${s.id === it.store ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div>
                    <div><label class="block font-bold mb-1">المورد</label><input type="text" id="whe-sup" value="${(it.supplier || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"></div>
                    <div><label class="block font-bold mb-1">سعر الوحدة (ج.م)</label><input type="number" id="whe-cost" value="${Number(it.unit_cost || 0)}" min="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"></div>
                    <div><label class="block font-bold mb-1">الحد الأدنى للطلب</label><input type="number" id="whe-min" value="${Number(it.min_qty || 5)}" min="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"></div>
                    <div><label class="block font-bold mb-1">رقم التشغيلة (Batch)</label><input type="text" id="whe-batch" value="${(it.batch || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"></div>
                    <div><label class="block font-bold mb-1">تاريخ الصلاحية</label><input type="date" id="whe-exp" value="${it.expiry_date || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"></div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="WarehouseEngine._saveEditItem('${it.id}')" class="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black">💾 حفظ التعديلات</button>
                    <button type="button" onclick="document.getElementById('wh-edit-item-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _saveEditItem(itemId) {
        const name = document.getElementById('whe-name')?.value.trim();
        if (!name) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الصنف', 'warning');
            return;
        }
        this.updateItem(itemId, {
            name,
            store: document.getElementById('whe-store')?.value || 'main',
            supplier: document.getElementById('whe-sup')?.value.trim() || '',
            unit_cost: Math.max(0, Number(document.getElementById('whe-cost')?.value || 0)),
            min_qty: Math.max(0, Number(document.getElementById('whe-min')?.value || 5)),
            batch: document.getElementById('whe-batch')?.value.trim() || 'B-2026-01',
            expiry_date: document.getElementById('whe-exp')?.value || ''
        });
        document.getElementById('wh-edit-item-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تحديث بيانات الصنف (${name}) بنجاح`, 'success');
        this._renderBody();
    },

    _submitIn(e) {
        if (e) e.preventDefault();
        const itemName = document.getElementById('wh-in-name')?.value?.trim();
        if (!itemName) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم الصنف المورّد أولاً', 'warning');
            document.getElementById('wh-in-name')?.focus();
            return;
        }
        const mov = this.recordStockIn({
            itemName,
            store: document.getElementById('wh-in-store')?.value,
            supplier: document.getElementById('wh-in-sup')?.value?.trim(),
            qty: document.getElementById('wh-in-qty')?.value,
            unitCost: document.getElementById('wh-in-cost')?.value,
            minQty: document.getElementById('wh-in-min')?.value,
            batch: document.getElementById('wh-in-batch')?.value?.trim(),
            expiryDate: document.getElementById('wh-in-exp')?.value,
            invoiceNo: document.getElementById('wh-in-inv')?.value?.trim(),
            postExpense: document.getElementById('wh-in-exp-post')?.checked
        });
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تسجيل إذن الإضافة (${mov.refNo}) وتحديث رصيد المخزن!`, 'success');
        this.openWarehouseModal('stock');
        this.printVoucher(mov);
    },

    _submitOut(e) {
        if (e) e.preventDefault();
        const recipient = document.getElementById('wh-out-recip')?.value?.trim();
        if (!recipient) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم المستلم أولاً', 'warning');
            document.getElementById('wh-out-recip')?.focus();
            return;
        }
        const res = this.recordStockOut({
            itemId: document.getElementById('wh-out-item')?.value,
            qty: document.getElementById('wh-out-qty')?.value,
            targetStore: document.getElementById('wh-out-target')?.value,
            recipient,
            notes: document.getElementById('wh-out-notes')?.value?.trim()
        });
        if (!res.ok) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ ' + res.error, 'error');
            return;
        }
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم اعتماد إذن الصرف (${res.mov.refNo}) بنجاح!`, 'success');
        this.openWarehouseModal('stock');
        this.printVoucher(res.mov);
    },

    _quickAudit(itemId, currentQty) {
        const it = this.getItems().find(i => i.id === itemId);
        if (!it) return;
        document.getElementById('wh-audit-item-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'wh-audit-item-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-slate-900 dark:text-white">⚖️ مطابقة وتسوية جرد فعلي</h3>
                    <button type="button" onclick="document.getElementById('wh-audit-item-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1">
                    <div class="font-black text-slate-900 dark:text-white">${it.name}</div>
                    <div class="text-[11px] text-slate-500">الرصيد الدفتري المسجل حالياً: <strong class="font-mono text-sky-700">${currentQty}</strong></div>
                </div>
                <div>
                    <label class="block font-bold mb-1">الرصيد الفعلي الموجود بالجرد *</label>
                    <input type="number" id="wha-actual-qty" min="0" value="${currentQty}" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-black text-base">
                </div>
                <div>
                    <label class="block font-bold mb-1">سبب الفرق / ملاحظة لجنة الجرد (اختياري)</label>
                    <input type="text" id="wha-reason" placeholder="مثال: جرد شهري دوري / تالف" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="WarehouseEngine._confirmQuickAudit('${it.id}')" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">✅ اعتماد تسوية الجرد</button>
                    <button type="button" onclick="document.getElementById('wh-audit-item-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        setTimeout(() => document.getElementById('wha-actual-qty')?.focus(), 40);
    },

    _confirmQuickAudit(itemId) {
        const val = Number(document.getElementById('wha-actual-qty')?.value);
        const reason = document.getElementById('wha-reason')?.value?.trim() || '';
        if (isNaN(val) || val < 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال رقم صحيح للرصيد الفعلي', 'warning');
            return;
        }
        this.applyStocktake(itemId, val, reason);
        document.getElementById('wh-audit-item-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تمت تسوية الجرد الفعلي وتحديث الأرصدة ومؤشرات المخزن', 'success');
        this._renderBody();
    },

    printLedgerById(movId) {
        const mov = this.getLedger().find(m => m.id === movId);
        if (mov) this.printVoucher(mov);
    },

    printVoucher(mov) {
        const title = mov.type === 'IN' ? 'إذن إضافة وتوريد مخزني (GRN)' : (mov.type === 'OUT' ? 'إذن صرف مخزني داخلي (Issue Voucher)' : 'محضر تسوية جرد فعلي (Stock Audit)');
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML(title, `رقم الإذن: ${mov.refNo} • ${mov.date}`) : `<h2>${title}</h2>`;
        const inner = `
            ${hdr}
            <table>
                <tr><th>الصنف</th><td><strong>${mov.itemName}</strong></td></tr>
                <tr><th>الكمية</th><td><strong>${mov.qty}</strong></td></tr>
                <tr><th>الطرف / المستلم</th><td>${mov.party}</td></tr>
                ${mov.notes ? `<tr><th>ملاحظات</th><td>${mov.notes}</td></tr>` : ''}
                <tr><th>التكلفة الإجمالية</th><td><strong>${Number(mov.totalCost || 0).toLocaleString()} ج.م</strong></td></tr>
            </table>
            <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;"><div>أمين المخزن: ....................</div><div>توقيع المستلم / المورد: ....................</div></div>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            return Utils.openPrintPreview(`${title} — ${mov.refNo}`, inner);
        }
        return inner;
    },

    printAutoPurchaseOrder() {
        const { lowStock } = this.getAlerts();
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML('كشف نواقص المخازن وطلب الشراء (Auto PO)', new Date().toLocaleDateString('ar-EG')) : '<h2>كشف نواقص المخازن</h2>';
        const inner = `
            ${hdr}
            <table><thead><tr><th>الصنف</th><th>الرصيد الحالي</th><th>الحد الأدنى</th><th>الكمية المقترحة للشراء</th><th>المورد</th></tr></thead>
            <tbody>${lowStock.map(i => `<tr><td><strong>${i.name}</strong></td><td>${i.quantity}</td><td>${i.min_qty || 5}</td><td><strong>${Math.max(10, (i.min_qty || 5) * 3 - Number(i.quantity || 0))}</strong></td><td>${i.supplier || '—'}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;">لا توجد نواقص حالياً — كافة الأرصدة آمنة ✅</td></tr>'}</tbody></table>
            <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;"><div>مدير المخازن: ....................</div><div>اعتماد المشتريات والإدارة: ....................</div></div>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            return Utils.openPrintPreview('كشف نواقص المخازن وطلب الشراء', inner);
        }
        return inner;
    }
};

if (typeof window !== 'undefined') window.WarehouseEngine = WarehouseEngine;
