/**
 * المرحلة 4: محرك إدارة المخازن الفرعية وأذون التوريد والصرف والجرد وأوامر الشراء (WarehouseEngine v1.0)
 * - 4 مخازن فرعية معزولة داخل كل فرع: الرئيسي، العيادات والعلاج الطبيعي، الأسنان، المعمل والأشعة
 * - إذن إضافة وتوريد من مورد (GRN) + رقم التشغيلة وتاريخ الصلاحية (FEFO)
 * - إذن صرف داخلي للأقسام + تحويل بين المخازن + طباعة الأذون الرسمية باسم المركز (مركز فيزيو إكسبيرت)
 * - الجرد الفعلي والمطابقة (عجز/زيادة) + أمر شراء تلقائي للنواقص
 */

const WarehouseEngine = {
    LEDGER_KEY: 'alwagih_warehouse_ledger_v1',
    _activeTab: 'stock',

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

    getItems() {
        const list = (typeof CatalogManager !== 'undefined' && CatalogManager.getInventory) ? CatalogManager.getInventory() : [];
        return list.map(it => ({
            ...it,
            store: it.store || 'main',
            batch: it.batch || 'B-2026-01'
        }));
    },

    saveItems(list) {
        if (typeof CatalogManager !== 'undefined' && CatalogManager.saveInventory) {
            // حفظ مع الحفاظ على حقل المخزن الفرعي ورقم التشغيلة
            const key = CatalogManager._invKey ? CatalogManager._invKey() : CatalogManager.KEYS.INVENTORY;
            localStorage.setItem(key, JSON.stringify(list));
        }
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
    recordStockIn({ itemName, store, qty, unitCost, supplier, batch, expiryDate, invoiceNo, postExpense }) {
        const q = Math.max(1, Number(qty || 1));
        const cost = Math.max(0, Number(unitCost || 0));
        const items = this.getItems();
        let target = items.find(i => i.name === itemName && (i.store || 'main') === (store || 'main'));
        if (target) {
            target.quantity = Number(target.quantity || 0) + q;
            if (cost > 0) target.unit_cost = cost;
            if (batch) target.batch = batch;
            if (expiryDate) target.expiry_date = expiryDate;
            if (supplier) target.supplier = supplier;
        } else {
            target = {
                id: 'inv_' + Date.now(),
                code: 'STK-' + String(items.length + 1).padStart(3, '0'),
                name: itemName,
                category: 'مستهلكات طبية',
                store: store || 'main',
                batch: batch || 'B-' + new Date().getFullYear(),
                quantity: q,
                min_qty: 5,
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
            itemName,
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
                description: `توريد مخزن: ${itemName} (×${q}) — ${supplier || ''}`,
                amount: q * cost,
                notes: `إذن إضافة ${mov.refNo}`
            });
        }
        return mov;
    },

    /**
     * إذن صرف داخلي لقسم (Issue / Transfer)
     */
    recordStockOut({ itemId, qty, targetStore, recipient, notes }) {
        const q = Math.max(1, Number(qty || 1));
        const items = this.getItems();
        const src = items.find(i => i.id === itemId);
        if (!src) return { ok: false, error: 'الصنف غير موجود' };
        if (Number(src.quantity || 0) < q) return { ok: false, error: 'الرصيد المتاح بالمخزن غير كافٍ' };

        src.quantity = Number(src.quantity) - q;

        // إذا كان تحويلاً لمخزن فرعي آخر (عيادات/أسنان/معمل)، يُضاف هناك تلقائياً
        if (targetStore && targetStore !== (src.store || 'main')) {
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
        return { ok: true, mov };
    },

    /**
     * تسوية جرد فعلي (Physical Stocktaking)
     */
    applyStocktake(itemId, actualQty) {
        const items = this.getItems();
        const it = items.find(i => i.id === itemId);
        if (!it) return null;
        const oldQty = Number(it.quantity || 0);
        const newQty = Math.max(0, Number(actualQty || 0));
        const diff = newQty - oldQty;
        it.quantity = newQty;
        this.saveItems(items);
        return this._appendLedger({
            type: 'AUDIT',
            store: it.store || 'main',
            itemName: it.name,
            qty: diff,
            unitCost: it.unit_cost || 0,
            totalCost: Math.abs(diff) * Number(it.unit_cost || 0),
            party: 'لجنة الجرد الفعلي',
            refNo: 'AUD-' + String(Date.now()).slice(-5),
            notes: `تعديل من ${oldQty} إلى ${newQty} (${diff >= 0 ? 'زيادة +' + diff : 'عجز ' + diff})`
        });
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
                    <button type="button" onclick="WarehouseEngine.printAutoPurchaseOrder()" class="btn-press px-3.5 py-2 rounded-xl bg-slate-900 text-white font-black">🖨️ طباعة أمر شراء للنواقص (${lowStock.length})</button>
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
            const filtered = filterStore === 'all' ? items : items.filter(i => (i.store || 'main') === filterStore);
            const totalVal = filtered.reduce((s, i) => s + (Number(i.quantity || 0) * Number(i.unit_cost || 0)), 0);

            body.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <select id="wh-store-filter" onchange="WarehouseEngine._renderBody()" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-950 font-bold">
                        <option value="all">🏭 كافة المخازن الفرعية (${items.length} صنف)</option>
                        ${this.SUB_STORES.map(s => `<option value="${s.id}" ${filterStore === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
                    </select>
                    <span class="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 font-mono font-black">قيمة المخزون الحالي: ${totalVal.toLocaleString()} ج.م</span>
                </div>
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">الصنف والتشغيلة</th><th class="py-2.5 px-3">المخزن الفرعي</th><th class="py-2.5 px-3">الرصيد / الحد الأدنى</th><th class="py-2.5 px-3">الصلاحية (FEFO)</th><th class="py-2.5 px-3">التكلفة</th><th class="py-2.5 px-3">جرد سريع</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${filtered.map(i => {
                                const low = Number(i.quantity || 0) <= Number(i.min_qty || 5);
                                return `
                                <tr>
                                    <td class="py-2.5 px-3"><strong>${i.name}</strong><div class="text-[10px] font-mono text-slate-500">${i.code} • Batch: ${i.batch} • ${i.supplier || ''}</div></td>
                                    <td class="py-2.5 px-3 font-bold">${storeName(i.store)}</td>
                                    <td class="py-2.5 px-3 font-mono font-black ${low ? 'text-rose-600' : 'text-emerald-700'}">${i.quantity} <span class="text-[10px] text-slate-400">/ حد ${i.min_qty || 5}</span> ${low ? '⚠️' : ''}</td>
                                    <td class="py-2.5 px-3 font-mono">${i.expiry_date || '—'}</td>
                                    <td class="py-2.5 px-3 font-mono font-bold">${Number(i.unit_cost || 0).toLocaleString()} ج.م</td>
                                    <td class="py-2.5 px-3"><button type="button" onclick="WarehouseEngine._quickAudit('${i.id}',${i.quantity})" class="px-2 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-bold">⚖️ مطابقة</button></td>
                                </tr>`;
                            }).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-400">المخزن فارغ — أضف أول توريد من تبويب «إذن إضافة»</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        } else if (this._activeTab === 'in') {
            body.innerHTML = `
                <form onsubmit="WarehouseEngine._submitIn(event)" class="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 space-y-3">
                    <div class="font-black text-emerald-900 dark:text-emerald-200 text-sm">📥 تسجيل إذن إضافة وتوريد بضاعة للمخزن (GRN):</div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div><label class="block font-bold mb-1">اسم الصنف / المستلزم *</label><input type="text" id="wh-in-name" required placeholder="مثال: جيل ألتراساوند 5 لتر" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"></div>
                        <div><label class="block font-bold mb-1">المخزن المستلم</label><select id="wh-in-store" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${this.SUB_STORES.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></div>
                        <div><label class="block font-bold mb-1">اسم المورد / الشركة</label><input type="text" id="wh-in-sup" value="ميديكال بلس للتوريدات" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900"></div>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div><label class="block font-bold mb-1">الكمية *</label><input type="number" id="wh-in-qty" required min="1" value="10" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                        <div><label class="block font-bold mb-1">سعر الوحدة (ج.م)</label><input type="number" id="wh-in-cost" min="0" value="150" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                        <div><label class="block font-bold mb-1">رقم التشغيلة (Batch)</label><input type="text" id="wh-in-batch" value="B-2026-12" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">تاريخ الصلاحية</label><input type="date" id="wh-in-exp" value="2027-12-31" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">رقم الفاتورة</label><input type="text" id="wh-in-inv" placeholder="INV-101" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label class="inline-flex items-center gap-2 font-bold cursor-pointer"><input type="checkbox" id="wh-in-exp-post" checked class="rounded text-emerald-600"><span>ترحيل قيمة فاتورة التوريد تلقائياً إلى مصروفات الفرع</span></label>
                        <button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">📥 حفظ وطباعة إذن الإضافة</button>
                    </div>
                </form>`;
        } else if (this._activeTab === 'out') {
            body.innerHTML = `
                <form onsubmit="WarehouseEngine._submitOut(event)" class="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200 space-y-3">
                    <div class="font-black text-sky-900 dark:text-sky-200 text-sm">📤 إذن صرف داخلي للأقسام أو تحويل بين المخازن الفرعية:</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div class="lg:col-span-2"><label class="block font-bold mb-1">اختر الصنف والرصيد المتاح *</label><select id="wh-out-item" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${items.map(i => `<option value="${i.id}">${i.name} [${storeName(i.store)}] — متاح: ${i.quantity}</option>`).join('')}</select></div>
                        <div><label class="block font-bold mb-1">الكمية المصروفة *</label><input type="number" id="wh-out-qty" required min="1" value="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                        <div><label class="block font-bold mb-1">جهة الصرف / التحويل</label><select id="wh-out-target" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"><option value="consumption">استهلاك مباشر (خصم نهائي)</option>${this.SUB_STORES.map(s => `<option value="${s.id}">تحويل إلى: ${s.name}</option>`).join('')}</select></div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input type="text" id="wh-out-recip" required placeholder="اسم المستلم (الطبيب / الممرض / فني المعمل) *" class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">
                        <input type="text" id="wh-out-notes" placeholder="ملاحظات الصرف..." class="px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900">
                    </div>
                    <div class="flex justify-end"><button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black shadow-md">📤 اعتماد وطباعة إذن الصرف</button></div>
                </form>`;
        } else {
            const ledger = this.getLedger();
            body.innerHTML = `
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="py-2.5 px-3">التاريخ / المرجع</th><th class="py-2.5 px-3">النوع</th><th class="py-2.5 px-3">الصنف</th><th class="py-2.5 px-3">الكمية</th><th class="py-2.5 px-3">الطرف / المستلم</th><th class="py-2.5 px-3">القيمة</th></tr></thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${ledger.map(m => `
                                <tr>
                                    <td class="py-2 px-3 font-mono">${m.date} • <strong>${m.refNo}</strong></td>
                                    <td class="py-2 px-3 font-black ${m.type === 'IN' ? 'text-emerald-700' : m.type === 'OUT' ? 'text-sky-700' : 'text-amber-700'}">${m.type === 'IN' ? '📥 توريد' : m.type === 'OUT' ? '📤 صرف' : '⚖️ جرد'}</td>
                                    <td class="py-2 px-3 font-bold">${m.itemName}</td>
                                    <td class="py-2 px-3 font-mono font-black">${m.qty}</td>
                                    <td class="py-2 px-3">${m.party} ${m.notes ? `<div class="text-[10px] text-slate-400">${m.notes}</div>` : ''}</td>
                                    <td class="py-2 px-3 font-mono">${Number(m.totalCost || 0).toLocaleString()} ج.م</td>
                                </tr>`).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد حركات مخزنية مسجلة بعد</td></tr>'}
                        </tbody>
                    </table>
                </div>`;
        }
    },

    _submitIn(e) {
        if (e) e.preventDefault();
        const mov = this.recordStockIn({
            itemName: document.getElementById('wh-in-name')?.value?.trim(),
            store: document.getElementById('wh-in-store')?.value,
            supplier: document.getElementById('wh-in-sup')?.value?.trim(),
            qty: document.getElementById('wh-in-qty')?.value,
            unitCost: document.getElementById('wh-in-cost')?.value,
            batch: document.getElementById('wh-in-batch')?.value?.trim(),
            expiryDate: document.getElementById('wh-in-exp')?.value,
            invoiceNo: document.getElementById('wh-in-inv')?.value?.trim(),
            postExpense: document.getElementById('wh-in-exp-post')?.checked
        });
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تسجيل إذن الإضافة (${mov.refNo}) وتحديث رصيد المخزن!`, 'success');
        this.printVoucher(mov);
        this.openWarehouseModal('stock');
    },

    _submitOut(e) {
        if (e) e.preventDefault();
        const res = this.recordStockOut({
            itemId: document.getElementById('wh-out-item')?.value,
            qty: document.getElementById('wh-out-qty')?.value,
            targetStore: document.getElementById('wh-out-target')?.value,
            recipient: document.getElementById('wh-out-recip')?.value?.trim(),
            notes: document.getElementById('wh-out-notes')?.value?.trim()
        });
        if (!res.ok) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ ' + res.error, 'error');
            return;
        }
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم اعتماد إذن الصرف (${res.mov.refNo}) بنجاح!`, 'success');
        this.printVoucher(res.mov);
        this.openWarehouseModal('stock');
    },

    _quickAudit(itemId, currentQty) {
        const val = typeof prompt === 'function' ? prompt('أدخل الرصيد الفعلي الموجود بالجرد:', String(currentQty)) : null;
        if (val === null) return;
        this.applyStocktake(itemId, Number(val));
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تمت تسوية الجرد الفعلي وتوثيق الفرق بسجل المخزن', 'success');
        this._renderBody();
    },

    printVoucher(mov) {
        const title = mov.type === 'IN' ? 'إذن إضافة وتوريد مخزني (GRN)' : 'إذن صرف مخزني داخلي (Issue Voucher)';
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML(title, `رقم الإذن: ${mov.refNo} • ${mov.date}`) : '';
        const html = `<html dir="rtl" lang="ar"><head><title>${title}</title><style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;padding:24px;max-width:680px;margin:0 auto;}table{width:100%;border-collapse:collapse;font-size:13px;margin-top:14px;}th,td{border:1px solid #cbd5e1;padding:9px;text-align:right;}th{background:#f1f5f9;}</style></head><body>
            ${hdr}
            <table>
                <tr><th>الصنف</th><td><strong>${mov.itemName}</strong></td></tr>
                <tr><th>الكمية</th><td><strong>${mov.qty}</strong></td></tr>
                <tr><th>الطرف / المستلم</th><td>${mov.party}</td></tr>
                <tr><th>التكلفة الإجمالية</th><td>${Number(mov.totalCost || 0).toLocaleString()} ج.م</td></tr>
            </table>
            <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;"><div>أمين المخزن: ....................</div><div>توقيع المستلم / المورد: ....................</div></div>
            <script>window.onload=function(){window.print();};</script></body></html>`;
        const w = typeof window !== 'undefined' && window.open ? window.open('', '_blank') : null;
        if (w) { w.document.write(html); w.document.close(); }
        return html;
    },

    printAutoPurchaseOrder() {
        const { lowStock } = this.getAlerts();
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML('أمر شراء نواقص المخازن (Auto PO)', new Date().toLocaleDateString('ar-EG')) : '';
        const html = `<html dir="rtl" lang="ar"><head><title>أمر شراء نواقص</title><style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;padding:24px;max-width:720px;margin:0 auto;}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:14px;}th,td{border:1px solid #cbd5e1;padding:8px;text-align:right;}th{background:#fef3c7;}</style></head><body>
            ${hdr}
            <table><thead><tr><th>الصنف</th><th>الرصيد الحالي</th><th>الحد الأدنى</th><th>الكمية المقترحة للشراء</th><th>المورد</th></tr></thead>
            <tbody>${lowStock.map(i => `<tr><td><strong>${i.name}</strong></td><td>${i.quantity}</td><td>${i.min_qty || 5}</td><td><strong>${Math.max(10, (i.min_qty || 5) * 3 - Number(i.quantity || 0))}</strong></td><td>${i.supplier || '—'}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;">لا توجد نواقص حالياً — كافة الأرصدة آمنة ✅</td></tr>'}</tbody></table>
            <script>window.onload=function(){window.print();};</script></body></html>`;
        const w = typeof window !== 'undefined' && window.open ? window.open('', '_blank') : null;
        if (w) { w.document.write(html); w.document.close(); }
        return html;
    }
};

if (typeof window !== 'undefined') window.WarehouseEngine = WarehouseEngine;
