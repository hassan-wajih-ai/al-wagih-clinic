/**
 * بوابة المخازن والإمداد الطبي المستقلة (WarehousePortalApp v1.0)
 * تدير المخازن الفرعية الأربعة وترتبط مباشرة بقسم المشتريات لإرسال طلبات الاحتياج واستلام التوريدات.
 */
const WarehousePortalApp = {
    profile: null,

    _k(key) {
        return (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey(key) : key;
    },

    async init() {
        const authData = await Auth.protectRoute(['warehouse', 'purchasing', 'accountant', 'admin', 'superadmin', 'trial']);
        if (!authData) return;
        this.profile = authData.profile;

        const badge = document.getElementById('wh-user-badge');
        if (badge) badge.textContent = `📦 ${this.profile.full_name}`;

        if (typeof WarehouseEngine !== 'undefined') {
            WarehouseEngine.openWarehouseModal = (tab = 'stock') => {
                WarehouseEngine._activeTab = tab;
                this.highlightTab(tab);
                WarehouseEngine._renderBody();
                this.refreshKPIs();
            };
        }
        this.switchTab('stock');
    },

    highlightTab(tab) {
        document.querySelectorAll('[data-wh-tab]').forEach(btn => {
            const on = btn.getAttribute('data-wh-tab') === tab;
            btn.className = on
                ? 'px-4 py-2 rounded-xl font-black bg-amber-600 text-white shadow-sm'
                : 'px-4 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200';
        });
    },

    switchTab(tab) {
        if (typeof WarehouseEngine !== 'undefined') {
            WarehouseEngine._activeTab = tab;
            this.highlightTab(tab);
            WarehouseEngine._renderBody();
        }
        this.refreshKPIs();
    },

    refreshKPIs() {
        if (typeof WarehouseEngine === 'undefined') return;
        const items = WarehouseEngine.getItems();
        const { lowStock, expiringSoon } = WarehouseEngine.getAlerts();
        const totalVal = items.reduce((s, i) => s + (Number(i.quantity || 0) * Number(i.unit_cost || 0)), 0);

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('wh-kpi-items', `${items.length} صنف`);
        set('wh-kpi-value', `${totalVal.toLocaleString()} ج.م`);
        set('wh-kpi-low', `${lowStock.length} صنف`);
        set('wh-kpi-exp', `${expiringSoon.length} صنف`);
        set('wh-low-btn-count', lowStock.length);
    },

    sendLowStockToPurchasing() {
        if (typeof WarehouseEngine === 'undefined') return;
        const { lowStock } = WarehouseEngine.getAlerts();
        if (lowStock.length === 0) {
            Utils.showToast('✅ جميع أرصدة المخازن الأربعة فوق حد الطلب حالياً', 'info');
            return;
        }
        const reqKey = this._k('alwagih_pur_reqs_v1');
        let reqs = [];
        try { reqs = JSON.parse(localStorage.getItem(reqKey) || '[]') || []; } catch (e) {}
        let added = 0;
        lowStock.forEach(it => {
            if (!reqs.some(r => r.item === it.name && r.status !== 'ordered')) {
                reqs.unshift({
                    id: 'PR-' + Date.now() + '-' + added,
                    item: it.name,
                    store: it.store || 'main',
                    curQty: it.quantity || 0,
                    qty: Math.max(15, (it.min_qty || 5) * 3),
                    unitCost: it.unit_cost || 100,
                    supplier: it.supplier || 'الشركة المصرية للمستلزمات الطبية',
                    status: 'pending'
                });
                added++;
            }
        });
        localStorage.setItem(reqKey, JSON.stringify(reqs));
        Utils.showToast(`📤 تم إرسال (${lowStock.length}) طلب احتياج من المخازن مباشرة إلى قسم المشتريات!`, 'success');
    }
};

window.WarehousePortalApp = WarehousePortalApp;
document.addEventListener('DOMContentLoaded', () => WarehousePortalApp.init());
