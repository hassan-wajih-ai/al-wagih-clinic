/**
 * محرك هوية النظام والمركز الطبي (Al Wagih System & Editable Center Branding v1.0)
 * - اسم السيستم الرئيسي الثابت: نظام الوجيه الطبي (Al Wagih Medical System)
 * - اسم المركز القابل للتعديل من مدير العيادة: مركز فيزيو إكسبيرت (افتراضياً)
 * - يُطبع تلقائياً في كافة الروشتات، التقارير الطبية، العلاج، طلبات الأشعة، طلبات ونتائج التحاليل، والإيصالات
 */

const CenterBranding = {
    STORAGE_KEY: 'alwagih_center_identity_v1',
    SYSTEM_NAME_AR: 'نظام الوجيه الطبي',
    SYSTEM_NAME_EN: 'Al Wagih Medical System',

    DEFAULT_IDENTITY: {
        centerName: 'مجمع الوجيه الطبي التخصصي',
        centerFullName: 'مجمع الوجيه الطبي التخصصي — عيادات ومعمل وأشعة وأسنان وصيدلية',
        centerNameEn: 'Al Wagih Medical Center',
        address: 'الإسكندرية، سموحة',
        phone: '01000402463 - 034299727',
        subtitle: 'العيادات التخصصية • العلاج الطبيعي والتأهيل • الأسنان • المعمل والأشعة'
    },

    getIdentity() {
        let saved = null;
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (raw) saved = JSON.parse(raw);
        } catch (e) {}

        const base = { ...this.DEFAULT_IDENTITY, ...(saved || {}) };

        // دمج بيانات الفرع النشط (العنوان/الهاتف/اسم الفرع) إن كان فرعاً إضافياً
        if (typeof BranchManager !== 'undefined' && typeof BranchManager.getActiveBranch === 'function') {
            const branch = BranchManager.getActiveBranch();
            if (branch && !branch.isMain) {
                return {
                    ...base,
                    branchName: branch.name,
                    address: branch.address || base.address,
                    phone: branch.phone || base.phone
                };
            }
            if (branch) {
                base.branchName = branch.name;
            }
        }
        return base;
    },

    /**
     * الاسم الرسمي للمركز في كافة المطبوعات (الروشتة، التقرير الطبي، العلاج، الأشعة، التحاليل، الإيصالات)
     * الافتراضي: «مركز فيزيو إكسبيرت» ويتغير لحظياً عند تعديله من مدير العيادة
     */
    getPrintCenterName() {
        const id = this.getIdentity();
        return (id.centerName || this.DEFAULT_IDENTITY.centerName).trim();
    },

    getPrintCenterFullName() {
        const id = this.getIdentity();
        return (id.centerFullName || id.centerName || this.DEFAULT_IDENTITY.centerFullName).trim();
    },

    saveIdentity(updates) {
        const current = this.getIdentity();
        const next = {
            centerName: String(updates.centerName || current.centerName || this.DEFAULT_IDENTITY.centerName).trim(),
            centerFullName: String(updates.centerFullName || updates.centerName || current.centerFullName || this.DEFAULT_IDENTITY.centerFullName).trim(),
            centerNameEn: String(updates.centerNameEn || current.centerNameEn || this.DEFAULT_IDENTITY.centerNameEn).trim(),
            address: String(updates.address || current.address || this.DEFAULT_IDENTITY.address).trim(),
            phone: String(updates.phone || current.phone || this.DEFAULT_IDENTITY.phone).trim(),
            subtitle: String(updates.subtitle || current.subtitle || this.DEFAULT_IDENTITY.subtitle).trim()
        };

        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(next));
        } catch (e) {}

        this.applyToDOM(next);

        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_center_branding_changed', { detail: next }));
        }
        return next;
    },

    applyToDOM(identity = null) {
        if (typeof document === 'undefined') return;
        const data = identity || this.getIdentity();
        const isEn = typeof I18n !== 'undefined' && I18n.currentLang === 'en';

        // 1. اسم النظام الثابت (الوجيه)
        document.querySelectorAll('.system-brand-name').forEach(el => {
            el.textContent = isEn ? this.SYSTEM_NAME_EN : this.SYSTEM_NAME_AR;
        });

        // 2. اسم المركز القابل للتعديل (الافتراضي: مركز فيزيو إكسبيرت)
        const displayCenter = isEn ? (data.centerNameEn || 'Al Wagih Medical Center') : data.centerName;
        const displayFull = isEn ? (data.centerNameEn || 'Al Wagih Medical Center') : (data.centerFullName || data.centerName);

        document.querySelectorAll('.live-center-name').forEach(el => {
            el.textContent = displayCenter;
        });
        document.querySelectorAll('.live-clinic-name').forEach(el => {
            el.textContent = displayFull;
        });
        document.querySelectorAll('.live-clinic-meta').forEach(el => {
            el.textContent = `📍 ${data.address} • 📞 ${data.phone}${data.branchName ? ' • 🏢 ' + data.branchName : ''}`;
        });

        // تحديث خانة تعديل اسم المركز في لوحة مدير العيادة إن وجدت
        const inlineInput = document.getElementById('admin-center-name-inline');
        if (inlineInput && inlineInput !== document.activeElement) {
            inlineInput.value = data.centerName;
        }
    },

    canEditCenterName() {
        const p = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        if (!p) return false;
        return p.role === 'admin' || p.role === 'superadmin';
    },

    quickSaveCenterNameFromAdmin() {
        if (!this.canEditCenterName()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ تعديل اسم المركز متاح لمدير العيادة فقط', 'error');
            return;
        }
        const input = document.getElementById('admin-center-name-inline');
        const val = (input ? input.value : '').trim();
        if (!val) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى كتابة اسم المركز أولاً', 'warning');
            return;
        }
        this.saveIdentity({ centerName: val, centerFullName: val });
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم تحديث اسم المركز إلى «${val}» وتعميمه على السيستم وكافة المطبوعات فوراً!`, 'success');
        }
    },

    openCenterSettingsModal() {
        if (!this.canEditCenterName()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ إعدادات هوية واسم المركز متاحة لمدير العيادة فقط', 'error');
            return;
        }

        let modal = document.getElementById('cb-center-settings-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'cb-center-settings-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const id = this.getIdentity();
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-slate-800 dark:text-slate-100 my-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center text-xl shadow-md">🏥</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">إعدادات اسم وهوية المركز الطبي (نظام الوجيه)</h3>
                            <p class="text-[11px] text-slate-500">يظهر الاسم تلقائياً في كافة الروشتات، التقارير الطبية، العلاج، الأشعة، التحاليل، والإيصالات</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('cb-center-settings-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <form id="cb-center-form" onsubmit="CenterBranding._submitSettingsForm(event)" class="space-y-3 text-xs">
                    <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 flex items-center justify-between">
                        <span class="font-bold text-sky-900 dark:text-sky-200">اسم السيستم الرئيسي:</span>
                        <strong class="text-sm font-black text-sky-700 dark:text-sky-300">نظام الوجيه الطبي (Al Wagih)</strong>
                    </div>

                    <div>
                        <label class="block font-bold mb-1">اسم المركز في الطباعة (الروشتة، التقرير، العلاج، الأشعة، التحاليل) *</label>
                        <input type="text" id="cb-f-name" required value="${id.centerName.replace(/"/g, '&quot;')}" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-black text-sm">
                    </div>

                    <div>
                        <label class="block font-bold mb-1">الاسم الكامل للمركز (في الترويسة الداخلية)</label>
                        <input type="text" id="cb-f-fullname" value="${(id.centerFullName || id.centerName).replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">الاسم بالإنجليزية (English Name)</label>
                            <input type="text" id="cb-f-en" value="${(id.centerNameEn || '').replace(/"/g, '&quot;')}" dir="ltr" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">أرقام الهاتف والواتساب</label>
                            <input type="text" id="cb-f-phone" value="${(id.phone || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                    </div>

                    <div>
                        <label class="block font-bold mb-1">عنوان المركز</label>
                        <input type="text" id="cb-f-address" value="${(id.address || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>

                    <div>
                        <label class="block font-bold mb-1">الوصف / التخصصات أسفل الاسم</label>
                        <input type="text" id="cb-f-subtitle" value="${(id.subtitle || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" onclick="CenterBranding._resetDefault()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-[11px]">↺ استعادة الاسم الافتراضي</button>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="document.getElementById('cb-center-settings-modal').classList.add('hidden')" class="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold">إلغاء</button>
                            <button type="submit" class="btn-press px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">💾 حفظ وتعميم الاسم</button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        modal.classList.remove('hidden');
    },

    _submitSettingsForm(e) {
        if (e) e.preventDefault();
        const centerName = document.getElementById('cb-f-name')?.value?.trim() || this.DEFAULT_IDENTITY.centerName;
        const centerFullName = document.getElementById('cb-f-fullname')?.value?.trim() || centerName;
        const centerNameEn = document.getElementById('cb-f-en')?.value?.trim() || this.DEFAULT_IDENTITY.centerNameEn;
        const phone = document.getElementById('cb-f-phone')?.value?.trim() || this.DEFAULT_IDENTITY.phone;
        const address = document.getElementById('cb-f-address')?.value?.trim() || this.DEFAULT_IDENTITY.address;
        const subtitle = document.getElementById('cb-f-subtitle')?.value?.trim() || this.DEFAULT_IDENTITY.subtitle;

        this.saveIdentity({ centerName, centerFullName, centerNameEn, phone, address, subtitle });
        document.getElementById('cb-center-settings-modal')?.classList.add('hidden');
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم حفظ اسم المركز «${centerName}» وتعميمه على كافة الشاشات والمطبوعات!`, 'success');
        }
    },

    _resetDefault() {
        this.saveIdentity({ ...this.DEFAULT_IDENTITY });
        this.openCenterSettingsModal();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`↺ تمت استعادة الاسم الافتراضي: ${this.DEFAULT_IDENTITY.centerName}`, 'info');
        }
    },

    /**
     * توليد ترويسة الطباعة الرسمية الموحدة باسم المركز (الافتراضي: مركز فيزيو إكسبيرت)
     */
    buildPrintHeaderHTML(docTitle, docSubtitle = '') {
        const id = this.getIdentity();
        return `
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0284c7;padding-bottom:12px;margin-bottom:16px;">
                <div>
                    <div style="font-size:20px;font-weight:900;color:#0f172a;">${id.centerName}</div>
                    <div style="font-size:11px;color:#475569;margin-top:2px;">${id.centerFullName !== id.centerName ? id.centerFullName : id.subtitle}</div>
                    <div style="font-size:11px;color:#64748b;margin-top:2px;">📍 ${id.address} &nbsp;•&nbsp; 📞 ${id.phone}</div>
                </div>
                <div style="text-align:left;">
                    <div style="font-size:14px;font-weight:900;color:#0369a1;">${docTitle}</div>
                    ${docSubtitle ? `<div style="font-size:11px;color:#64748b;">${docSubtitle}</div>` : ''}
                    <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${id.centerNameEn} • ${this.SYSTEM_NAME_AR}</div>
                </div>
            </div>
        `;
    }
};

if (typeof window !== 'undefined') {
    window.CenterBranding = CenterBranding;
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => {
            CenterBranding.applyToDOM();
        });
    }
    if (window.addEventListener) {
        window.addEventListener('alwagih_language_changed', () => CenterBranding.applyToDOM());
        window.addEventListener('alwagih_branch_changed', () => CenterBranding.applyToDOM());
    }
}
