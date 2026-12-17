/**
 * بوابة الموارد البشرية المستقلة (HRPortalApp v1.0)
 * صلاحيات مخصصة لقسم الموارد البشرية (HR) مع تكامل كامل مع محرك HRPayroll
 */
const HRPortalApp = {
    profile: null,

    async init() {
        const authData = await Auth.protectRoute(['hr', 'accountant', 'admin', 'superadmin', 'trial']);
        if (!authData) return;
        this.profile = authData.profile;

        const badge = document.getElementById('hr-user-badge');
        if (badge) badge.textContent = `👥 ${this.profile.full_name}`;

        // توجيه تحديثات HRPayroll.openHRModal لتعمل داخل الصفحة مباشرة بدون نافذة منبثقة
        if (typeof HRPayroll !== 'undefined') {
            HRPayroll.openHRModal = (tab = 'staff') => {
                HRPayroll._activeTab = tab;
                this.highlightTab(tab);
                HRPayroll._renderBody();
                this.refreshKPIs();
            };
        }
        this.switchTab('staff');
    },

    highlightTab(tab) {
        document.querySelectorAll('[data-hr-tab]').forEach(btn => {
            const on = btn.getAttribute('data-hr-tab') === tab;
            btn.className = on
                ? 'px-4 py-2 rounded-xl font-black bg-sky-600 text-white shadow-sm'
                : 'px-4 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200';
        });
    },

    switchTab(tab) {
        if (typeof HRPayroll !== 'undefined') {
            HRPayroll._activeTab = tab;
            this.highlightTab(tab);
            HRPayroll._renderBody();
        }
        this.refreshKPIs();
    },

    refreshKPIs() {
        if (typeof HRPayroll === 'undefined') return;
        const staff = HRPayroll.getStaff();
        const att = HRPayroll.getAttendance();
        const payroll = HRPayroll.calculateMonthlyPayroll();
        const netTotal = payroll.reduce((s, r) => s + Number(r.netPay || 0), 0);

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('hr-kpi-staff', `${staff.length} موظف`);
        set('hr-kpi-clinical', `${staff.filter(s => s.track === 'doctor' || s.track === 'nursing').length} طبي`);
        set('hr-kpi-att', `${att.length} حركة`);
        set('hr-kpi-payroll', `${netTotal.toLocaleString()} ج.م`);
    }
};

window.HRPortalApp = HRPortalApp;
document.addEventListener('DOMContentLoaded', () => HRPortalApp.init());
