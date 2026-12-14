/**
 * نظام إدارة الفروع المعزولة بالكامل (Isolated Multi-Branch Engine v1.0)
 * يبدأ بالفرع الرئيسي فقط (سموحة — الإسكندرية) مع إلغاء كافة الفروع الوهمية
 * ويتيح لمدير العيادة والمحاسب المالي إضافة وتفعيل أي فرع جديد بضغطة زر
 * مع عزل كامل 100% لبيانات كل فرع:
 * - الحجوزات وقوائم العيادات الأسبوعية والكشوفات والجلسات والمتابعات
 * - التحصيل والإيرادات والمصروفات وفواتير الشركات وتفصيل أشهر السنة
 * - شيت جوجل (اختياري لكل فرع) واسم وعنوان وهاتف الفرع في الإيصالات والتقارير
 */

const BranchManager = {
    BRANCHES_KEY: 'alwagih_branches_v1',
    ACTIVE_BRANCH_KEY: 'alwagih_active_branch_id',

    MAIN_BRANCH: {
        id: 'br_main',
        code: 'BR-MAIN-01',
        name: 'الفرع الرئيسي — سموحة',
        short_name: 'الفرع الرئيسي',
        clinicName: 'مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي',
        clinicNameEn: 'Physio Expert Center — Main Branch (Smouha)',
        address: 'الإسكندرية، سموحة',
        phone: '01000402463 - 034299727',
        manager: 'مدير العيادة',
        capacity: '18 غرفة فردية + صالة تأهيل رياضي',
        spreadsheetId: '1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0',
        webAppUrl: 'https://script.google.com/macros/s/AKfycbz1vYS0DjoYZur_0b_cXWCR1W7GEnc66mykskoQos8w_ix1kohPHBkRc9oyGzpfVG8Q/exec',
        isMain: true,
        active: true,
        status: 'active',
        createdAt: '2026-01-01'
    },

    getBranches() {
        try {
            const raw = localStorage.getItem(this.BRANCHES_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    // التأكد دائماً من وجود الفرع الرئيسي
                    if (!parsed.some(b => b.id === 'br_main')) {
                        parsed.unshift({ ...this.MAIN_BRANCH });
                    }
                    return parsed;
                }
            }
        } catch (e) {}
        const initList = [{ ...this.MAIN_BRANCH }];
        this.saveBranches(initList);
        return initList;
    },

    saveBranches(list) {
        try {
            localStorage.setItem(this.BRANCHES_KEY, JSON.stringify(list));
        } catch (e) {}
        return list;
    },

    getActiveBranches() {
        return this.getBranches().filter(b => b.active !== false && b.status !== 'inactive');
    },

    getActiveBranchId() {
        try {
            const saved = localStorage.getItem(this.ACTIVE_BRANCH_KEY);
            if (saved && this.getBranches().some(b => b.id === saved && b.active !== false)) {
                return saved;
            }
        } catch (e) {}
        return 'br_main';
    },

    getActiveBranch() {
        const id = this.getActiveBranchId();
        return this.getBranches().find(b => b.id === id) || { ...this.MAIN_BRANCH };
    },

    isMainBranch(branchId) {
        const id = branchId || this.getActiveBranchId();
        return id === 'br_main';
    },

    /**
     * توليد مفتاح تخزين معزول تماماً لكل فرع:
     * - الفرع الرئيسي (br_main) يحتفظ بالمفاتيح الأصلية بدون فقدان أي بيانات
     * - أي فرع جديد يحصل على مساحة بيانات معزولة 100% (`baseKey__br_xxxx`)
     */
    storageKey(baseKey, branchId = null) {
        const id = branchId || this.getActiveBranchId();
        if (!id || id === 'br_main') return baseKey;
        return `${baseKey}__${id}`;
    },

    setActiveBranch(branchId, reloadPage = true) {
        const branch = this.getBranches().find(b => b.id === branchId);
        if (!branch) return null;
        if (branch.active === false) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ هذا الفرع موقوف حالياً — قم بتفعيله أولاً من إدارة الفروع', 'warning');
            return null;
        }
        try {
            localStorage.setItem(this.ACTIVE_BRANCH_KEY, branch.id);
        } catch (e) {}

        if (typeof Utils !== 'undefined') {
            Utils.showToast(`🏢 تم التبديل إلى: ${branch.name} (بيانات وحسابات منفصلة تماماً)`, 'success');
        }
        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_branch_changed', { detail: { branch } }));
        }
        if (reloadPage && typeof window !== 'undefined' && window.location && window.location.reload) {
            setTimeout(() => window.location.reload(), 350);
        }
        return branch;
    },

    canManageBranches() {
        const p = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        if (!p) return false;
        return p.role === 'admin' || p.role === 'superadmin' || p.role === 'accountant';
    },

    addBranch({ name, code, address, phone, manager, clinicName, spreadsheetId, webAppUrl, active = true }) {
        const list = this.getBranches();
        const cleanName = String(name || '').trim();
        if (!cleanName) return null;

        const cleanSheetId = this._extractSpreadsheetId(spreadsheetId || '');
        const rec = {
            id: 'br_' + Date.now(),
            code: String(code || ('BR-' + String(list.length + 1).padStart(2, '0'))).trim(),
            name: cleanName,
            short_name: cleanName,
            clinicName: String(clinicName || `مركز فيزيو إكسبيرت — ${cleanName}`).trim(),
            clinicNameEn: `Physio Expert Center — ${cleanName}`,
            address: String(address || 'الإسكندرية').trim(),
            phone: String(phone || '01000402463').trim(),
            manager: String(manager || 'مدير الفرع').trim(),
            capacity: 'عيادة مستقلة كاملة',
            spreadsheetId: cleanSheetId,
            webAppUrl: String(webAppUrl || '').trim(),
            isMain: false,
            active: Boolean(active),
            status: active ? 'active' : 'inactive',
            createdAt: new Date().toISOString().slice(0, 10)
        };
        list.push(rec);
        this.saveBranches(list);
        this.populateAllBranchSwitchers();
        return rec;
    },

    updateBranch(branchId, updates) {
        const list = this.getBranches();
        const idx = list.findIndex(b => b.id === branchId);
        if (idx === -1) return null;
        if (updates.spreadsheetId !== undefined) {
            updates.spreadsheetId = this._extractSpreadsheetId(updates.spreadsheetId);
        }
        list[idx] = { ...list[idx], ...updates };
        if (list[idx].isMain) {
            list[idx].active = true;
            list[idx].status = 'active';
        }
        this.saveBranches(list);
        this.populateAllBranchSwitchers();
        return list[idx];
    },

    toggleBranchActive(branchId) {
        const list = this.getBranches();
        const b = list.find(x => x.id === branchId);
        if (!b || b.isMain) return null;
        const nextActive = !b.active;
        this.updateBranch(branchId, { active: nextActive, status: nextActive ? 'active' : 'inactive' });
        if (!nextActive && this.getActiveBranchId() === branchId) {
            localStorage.setItem(this.ACTIVE_BRANCH_KEY, 'br_main');
        }
        return nextActive;
    },

    deleteBranch(branchId) {
        const list = this.getBranches();
        const target = list.find(b => b.id === branchId);
        if (!target || target.isMain) return false;
        const next = list.filter(b => b.id !== branchId);
        this.saveBranches(next);
        if (this.getActiveBranchId() === branchId) {
            localStorage.setItem(this.ACTIVE_BRANCH_KEY, 'br_main');
        }
        this.populateAllBranchSwitchers();
        return true;
    },

    _extractSpreadsheetId(input) {
        const s = String(input || '').trim();
        if (!s) return '';
        const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        return m ? m[1] : s;
    },

    /**
     * حساب إحصائيات حقيقية معزولة لكل فرع من واقع بياناته المخزنة
     */
    getBranchLiveStats(branchId) {
        let cases = [];
        let expenses = [];
        try {
            const rawC = localStorage.getItem(this.storageKey('alwagih_appointments', branchId));
            if (rawC) cases = JSON.parse(rawC) || [];
        } catch (e) {}
        try {
            const rawE = localStorage.getItem(this.storageKey('alwagih_local_expenses', branchId));
            if (rawE) expenses = JSON.parse(rawE) || [];
        } catch (e) {}

        // في حالة الفرع الرئيسي، نقرأ أيضاً كاش مؤشرات الشيت لو متاح
        let sheetKpis = null;
        if (branchId === 'br_main') {
            try {
                const rawB = localStorage.getItem('alwagih_gsheet_full_bundle_v3');
                if (rawB) {
                    const parsed = JSON.parse(rawB);
                    if (parsed && parsed.kpis) sheetKpis = parsed.kpis;
                }
            } catch (e) {}
        }

        const activeCases = cases.filter(c => c.status !== 'cancelled' && c.status !== 'voided');
        const revLocal = activeCases.reduce((s, c) => s + Number(c.amount || c.gross_amount || 0), 0);
        const expLocal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

        const revenue = (sheetKpis && sheetKpis.totalRevenue > 0) ? sheetKpis.totalRevenue : revLocal;
        const totalExpenses = (sheetKpis && sheetKpis.totalExpenses > 0) ? sheetKpis.totalExpenses : expLocal;
        const totalBookings = (sheetKpis && sheetKpis.totalBookings > 0) ? sheetKpis.totalBookings : activeCases.length;

        let sessions = 0, exams = 0, followups = 0;
        activeCases.forEach(c => {
            const p = String(c.procedure_name || c.procedure_notes || '');
            if (p.includes('جلس')) sessions++;
            if (p.includes('كشف') || p.includes('استشار')) exams++;
            if (p.includes('متابع')) followups++;
        });

        return {
            bookingsCount: totalBookings,
            revenue,
            expenses: totalExpenses,
            net: revenue - totalExpenses,
            sessions,
            exams,
            followups
        };
    },

    /**
     * تعبئة كل قوائم اختيار الفرع في الهيدر تلقائياً بالفروع المفعّلة فقط
     */
    populateAllBranchSwitchers() {
        if (typeof document === 'undefined') return;
        const activeBranches = this.getActiveBranches();
        const curId = this.getActiveBranchId();

        document.querySelectorAll('.global-branch-switcher, #admin-branch-filter-select').forEach(sel => {
            sel.innerHTML = activeBranches.map(b =>
                `<option value="${b.id}" class="text-slate-900 bg-white" ${b.id === curId ? 'selected' : ''}>${b.isMain ? '🏥 ' : '🏢 '}${b.name}</option>`
            ).join('');
            sel.value = curId;
        });

        // تحديث شارة اسم الفرع النشط
        const active = this.getActiveBranch();
        document.querySelectorAll('.live-branch-badge').forEach(el => {
            el.textContent = active.name;
        });
    },

    // =========================================================================
    // نافذة إدارة الفروع وإضافة وتفعيل فرع جديد معزول (لمدير العيادة والمحاسب فقط)
    // =========================================================================
    openBranchesModal() {
        if (!this.canManageBranches()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ إضافة وتفعيل الفروع متاحة فقط لمدير العيادة والمحاسب المالي', 'error');
            return;
        }

        let modal = document.getElementById('bm-branches-manager-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'bm-branches-manager-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const branches = this.getBranches();
        const activeId = this.getActiveBranchId();

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md">🏢</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">إدارة الفروع المعزولة وإضافة فرع جديد (مدير العيادة والمحاسب)</h3>
                            <p class="text-[11px] text-slate-500">كل فرع منفصل 100% ببياناته، حجوزاته، تحصيله، إيراداته، مصروفاته، جلساته، كشوفاته، ومتابعاته</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('bm-branches-manager-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <!-- Add New Branch Form -->
                <form id="bm-add-branch-form" onsubmit="BranchManager._submitAddBranch(event)" class="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3 text-xs">
                    <div class="font-black text-sky-900 dark:text-sky-200">➕ إضافة وتفعيل فرع جديد ببيانات وحسابات منفصلة تماماً:</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                            <label class="block text-[10px] font-bold mb-1">اسم الفرع الجديد *</label>
                            <input type="text" id="bm-f-name" required placeholder="مثال: فرع لوران / فرع سيدي جابر..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">العنوان *</label>
                            <input type="text" id="bm-f-address" required placeholder="الإسكندرية، لوران..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">هاتف الفرع</label>
                            <input type="tel" id="bm-f-phone" placeholder="010..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">مدير الفرع</label>
                            <input type="text" id="bm-f-manager" placeholder="اسم المدير المسؤول" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[10px] font-bold mb-1">رابط أو ID شيت جوجل منفصل للفرع (اختياري — اتركه فارغاً للتخزين المحلي المنفصل)</label>
                            <input type="text" id="bm-f-sheet" placeholder="https://docs.google.com/spreadsheets/d/..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]" dir="ltr">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold mb-1">رابط Apps Script للفرع (اختياري)</label>
                            <input type="url" id="bm-f-webapp" placeholder="https://script.google.com/macros/s/.../exec" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]" dir="ltr">
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label class="flex items-center gap-2 font-bold cursor-pointer">
                            <input type="checkbox" id="bm-f-switch-now" checked class="w-4 h-4 rounded text-emerald-600">
                            <span>تفعيل الفرع والدخول إليه مباشرة بعد الإضافة</span>
                        </label>
                        <button type="submit" class="btn-press px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md">➕ إضافة وتفعيل الفرع الآن</button>
                    </div>
                </form>

                <!-- Registered Branches Cards -->
                <div class="space-y-2.5">
                    <h4 class="text-xs font-black text-slate-800 dark:text-slate-200">الفروع المسجلة حالياً (${branches.length}):</h4>
                    ${branches.map(b => {
                        const stats = this.getBranchLiveStats(b.id);
                        const isCurrent = b.id === activeId;
                        return `
                        <div class="p-4 rounded-2xl border-2 ${isCurrent ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'} space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div class="flex items-center gap-2 flex-wrap">
                                        <strong class="text-sm text-slate-900 dark:text-white">${b.isMain ? '🏥' : '🏢'} ${b.name}</strong>
                                        <span class="px-2 py-0.5 rounded-md font-mono text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${b.code}</span>
                                        ${isCurrent ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white">● الفرع النشط حالياً</span>' : ''}
                                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${b.active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}">${b.active !== false ? '✅ مفعّل' : '⛔ موقوف'}</span>
                                    </div>
                                    <div class="text-[11px] text-slate-500 mt-0.5">📍 ${b.address} • 📞 ${b.phone} • 👤 ${b.manager} ${b.spreadsheetId ? '• 📗 مربوط بشيت جوجل' : '• 💾 تخزين محلي مستقل'}</div>
                                </div>
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    ${!isCurrent && b.active !== false ? `<button type="button" onclick="BranchManager.setActiveBranch('${b.id}', true)" class="btn-press px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-sm">🔀 الدخول لهذا الفرع</button>` : ''}
                                    ${!b.isMain ? `<button type="button" onclick="BranchManager._toggleAndRefresh('${b.id}')" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[11px] font-bold">${b.active !== false ? '⛔ إيقاف' : '✅ تفعيل'}</button>` : ''}
                                    ${!b.isMain ? `<button type="button" onclick="BranchManager._deleteAndRefresh('${b.id}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold">🗑️ حذف</button>` : ''}
                                </div>
                            </div>
                            <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-[11px] pt-1">
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-slate-400 block text-[9px]">الحالات</span><strong class="font-mono font-black">${stats.bookingsCount}</strong></div>
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-emerald-600 block text-[9px]">الإيرادات</span><strong class="font-mono font-black text-emerald-700">${stats.revenue.toLocaleString()} ج.م</strong></div>
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-rose-600 block text-[9px]">المصروفات</span><strong class="font-mono font-black text-rose-600">${stats.expenses.toLocaleString()} ج.م</strong></div>
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-sky-600 block text-[9px]">الصافي</span><strong class="font-mono font-black text-sky-700">${stats.net.toLocaleString()} ج.م</strong></div>
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-teal-600 block text-[9px]">جلسات</span><strong class="font-mono font-black">${stats.sessions}</strong></div>
                                <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><span class="text-purple-600 block text-[9px]">كشوفات/متابعة</span><strong class="font-mono font-black">${stats.exams} / ${stats.followups}</strong></div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
    },

    _submitAddBranch(e) {
        if (e) e.preventDefault();
        const name = document.getElementById('bm-f-name')?.value?.trim() || '';
        const address = document.getElementById('bm-f-address')?.value?.trim() || '';
        const phone = document.getElementById('bm-f-phone')?.value?.trim() || '';
        const manager = document.getElementById('bm-f-manager')?.value?.trim() || '';
        const sheet = document.getElementById('bm-f-sheet')?.value?.trim() || '';
        const webapp = document.getElementById('bm-f-webapp')?.value?.trim() || '';
        const switchNow = document.getElementById('bm-f-switch-now')?.checked ?? true;

        if (!name) return;
        const created = this.addBranch({ name, address, phone, manager, spreadsheetId: sheet, webAppUrl: webapp, active: true });
        if (created) {
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم إضافة وتفعيل «${created.name}» بمساحة بيانات وحسابات منفصلة 100%!`, 'success');
            if (switchNow) {
                this.setActiveBranch(created.id, true);
            } else {
                this.openBranchesModal();
            }
        }
    },

    _toggleAndRefresh(branchId) {
        this.toggleBranchActive(branchId);
        this.openBranchesModal();
    },

    _deleteAndRefresh(branchId) {
        if (typeof confirm === 'function' && !confirm('هل تريد حذف هذا الفرع من القائمة؟')) return;
        this.deleteBranch(branchId);
        this.openBranchesModal();
    }
};

if (typeof window !== 'undefined') {
    window.BranchManager = BranchManager;
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => {
            BranchManager.populateAllBranchSwitchers();
        });
    }
}
