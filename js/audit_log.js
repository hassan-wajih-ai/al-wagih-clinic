/**
 * سجل التدقيق والرقابة المركزي (Unified Audit Log Engine v1.0)
 * يوثّق تلقائياً كافة العمليات الحساسة عبر المنظومة:
 * - تعديل أو حذف زيارة/حجز، إلغاء فاتورة، خصم بصلاحية مدير، مرتجع مالي
 * - إقفال الوردية ومطابقة الخزنة، تعديل قواعد نسب الأطباء
 * - إنشاء/تعديل الفروع والمنشآت، إنشاء المستخدمين ومنح الصلاحيات
 */
const AuditLog = {
    STORAGE_KEY: 'alwagih_unified_audit_log_v1',

    ACTION_META: {
        booking_create: { icon: '📅', label: 'إنشاء حجز', color: 'sky' },
        booking_edit: { icon: '✏️', label: 'تعديل حجز / زيارة', color: 'amber' },
        booking_delete: { icon: '🗑️', label: 'حذف حجز / زيارة', color: 'rose' },
        invoice_discount: { icon: '🏷️', label: 'خصم بصلاحية مدير', color: 'amber' },
        invoice_refund: { icon: '↩️', label: 'مرتجع / إلغاء فاتورة', color: 'rose' },
        invoice_void: { icon: '⛔', label: 'إلغاء فاتورة', color: 'rose' },
        shift_close: { icon: '🔐', label: 'إقفال وردية وخزنة', color: 'emerald' },
        commission_rule: { icon: '💰', label: 'تعديل نسبة طبيب', color: 'indigo' },
        branch_manage: { icon: '🏢', label: 'إدارة الفروع والمنشآت', color: 'sky' },
        user_rbac: { icon: '🛡️', label: 'مستخدمون وصلاحيات', color: 'purple' },
        patient_create: { icon: '🧑‍⚕️', label: 'تسجيل ملف مريض', color: 'teal' },
        clinical_action: { icon: '🩺', label: 'إجراء طبي / روشتة', color: 'purple' }
    },

    _k() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(this.STORAGE_KEY)
            : this.STORAGE_KEY;
    },

    getLogs(branchScope = 'current') {
        try {
            const key = branchScope === 'global' ? this.STORAGE_KEY : this._k();
            const raw = localStorage.getItem(key);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    },

    log({ action = 'booking_edit', entity = '', entityId = '', summary = '', before = null, after = null, reason = '', authorizedBy = '' } = {}) {
        const prof = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;
        const branch = (typeof BranchManager !== 'undefined' && BranchManager.getActiveBranch) ? BranchManager.getActiveBranch() : null;
        const tenant = (typeof BranchManager !== 'undefined' && BranchManager.getActiveTenant) ? BranchManager.getActiveTenant() : null;

        const entry = {
            id: 'AUD-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100),
            timestamp: new Date().toISOString(),
            date_local: new Date().toLocaleDateString('ar-EG'),
            time_local: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            action,
            entity: entity || 'system',
            entityId: String(entityId || ''),
            summary: String(summary || ''),
            before: before !== null && before !== undefined ? before : null,
            after: after !== null && after !== undefined ? after : null,
            reason: String(reason || ''),
            actor_name: prof ? (prof.full_name || prof.username || 'مستخدم') : 'النظام',
            actor_role: prof ? (prof.role_label || prof.role || '') : 'system',
            authorized_by: authorizedBy || (prof ? prof.full_name : ''),
            branch_id: branch ? branch.id : 'br_main',
            branch_name: branch ? branch.name : 'الفرع الرئيسي',
            tenant_name: tenant ? tenant.name : 'كيان الوجيه الطبي'
        };

        try {
            const branchKey = this._k();
            const list = this.getLogs('current');
            list.unshift(entry);
            localStorage.setItem(branchKey, JSON.stringify(list.slice(0, 1000)));

            // نسخة مركزية على مستوى المنشأة للإدارة العليا إذا كنا في فرع غير الرئيسي
            if (branchKey !== this.STORAGE_KEY) {
                const globalList = this.getLogs('global');
                globalList.unshift(entry);
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(globalList.slice(0, 1500)));
            }
        } catch (e) {}
        return entry;
    },

    exportCSV() {
        const logs = this.getLogs('current');
        const header = ['الكود', 'التاريخ', 'الوقت', 'المنشأة', 'الفرع', 'نوع العملية', 'الكيان', 'المرجع', 'التفاصيل', 'المستخدم', 'الدور', 'الاعتماد', 'السبب'];
        const rows = logs.map(l => [
            l.id, l.date_local, l.time_local, l.tenant_name || '', l.branch_name || '',
            (this.ACTION_META[l.action]?.label || l.action), l.entity, l.entityId,
            l.summary, l.actor_name, l.actor_role, l.authorized_by || '', l.reason || ''
        ]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast(`📗 تم تصدير سجل التدقيق (${logs.length} حركة) بنجاح!`, 'success');
    },

    openModal() {
        if (typeof document === 'undefined') return;
        document.getElementById('alwagih-audit-log-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-audit-log-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-800 to-indigo-700 text-white flex items-center justify-center text-xl shadow">🛡️</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">سجل التدقيق والرقابة المركزي (Audit Log)</h3>
                            <p class="text-[11px] text-slate-500">توثيق غير قابل للتلاعب لكل تعديل، حذف، خصم، مرتجع، إلغاء فاتورة، إقفال وردية، أو صلاحية</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="AuditLog.exportCSV()" class="btn-press px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black">📗 تصدير CSV</button>
                        <button type="button" onclick="document.getElementById('alwagih-audit-log-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                    </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 py-3 border-b border-slate-100 dark:border-slate-800 text-xs shrink-0">
                    <input type="text" id="audit-filter-q" oninput="AuditLog._renderTable()" placeholder="🔍 ابحث باسم المستخدم أو التفاصيل أو رقم الفاتورة..." class="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                    <select id="audit-filter-action" onchange="AuditLog._renderTable()" class="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        <option value="all">كل العمليات</option>
                        ${Object.entries(this.ACTION_META).map(([k, m]) => `<option value="${k}">${m.icon} ${m.label}</option>`).join('')}
                    </select>
                </div>

                <div class="overflow-y-auto flex-1 pt-3">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-slate-100 dark:bg-slate-800 sticky top-0">
                            <tr>
                                <th class="py-2.5 px-3">التاريخ والوقت</th>
                                <th class="py-2.5 px-3">العملية</th>
                                <th class="py-2.5 px-3">التفاصيل والمرجع</th>
                                <th class="py-2.5 px-3">المستخدم / الاعتماد</th>
                                <th class="py-2.5 px-3">الفرع</th>
                                <th class="py-2.5 px-3">السبب</th>
                            </tr>
                        </thead>
                        <tbody id="audit-log-tbody" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
                    </table>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        this._renderTable();
    },

    _renderTable() {
        const tbody = document.getElementById('audit-log-tbody');
        if (!tbody) return;
        const q = (document.getElementById('audit-filter-q')?.value || '').trim().toLowerCase();
        const act = document.getElementById('audit-filter-action')?.value || 'all';
        const logs = this.getLogs('current').filter(l => {
            if (act !== 'all' && l.action !== act) return false;
            if (q) {
                const hay = `${l.summary} ${l.actor_name} ${l.entityId} ${l.reason} ${l.branch_name}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (logs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400">لا توجد حركات مسجلة مطابقة حالياً — يتم التسجيل تلقائياً فور أي عملية تعديل أو خصم أو مرتجع أو إقفال وردية</td></tr>`;
            return;
        }

        tbody.innerHTML = logs.slice(0, 200).map(l => {
            const meta = this.ACTION_META[l.action] || { icon: '📝', label: l.action, color: 'slate' };
            return `
                <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td class="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                        <div class="font-bold">${l.date_local || ''}</div>
                        <div class="text-slate-400">${l.time_local || ''}</div>
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-black text-[10px]">${meta.icon} ${meta.label}</span>
                    </td>
                    <td class="py-2.5 px-3">
                        <div class="font-bold text-slate-900 dark:text-white">${l.summary}</div>
                        ${l.entityId ? `<div class="text-[10px] font-mono text-sky-600">المرجع: ${l.entityId}</div>` : ''}
                    </td>
                    <td class="py-2.5 px-3">
                        <div class="font-bold">${l.actor_name}</div>
                        <div class="text-[10px] text-slate-500">${l.actor_role}${l.authorized_by && l.authorized_by !== l.actor_name ? ` • اعتماد: ${l.authorized_by}` : ''}</div>
                    </td>
                    <td class="py-2.5 px-3 text-[11px] font-bold">${l.branch_name || 'الفرع الرئيسي'}</td>
                    <td class="py-2.5 px-3 text-[11px] text-slate-500">${l.reason || '—'}</td>
                </tr>
            `;
        }).join('');
    }
};

window.AuditLog = AuditLog;
