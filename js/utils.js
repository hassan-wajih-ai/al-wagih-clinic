/**
 * الدوال المساعدة العامة لنظام «الوجيه» لإدارة العيادات
 * تدعم: التنبيهات المرئية، ثنائية اللغة (عربي / إنجليزي)، الوضع الليلي، وتنسيق الأرقام والتواريخ
 */

const Utils = {
    /**
     * إظهار تنبيه مرئي منبثق (Toast Notification)
     * @param {string} message - نص الرسالة
     * @param {'success'|'error'|'warning'|'info'} type - نوع التنبيه
     */
    showToast(message, type = 'info') {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none';
            document.body.appendChild(container);
        }

        const colors = {
            success: 'bg-emerald-600 dark:bg-emerald-700 text-white shadow-emerald-500/20',
            error: 'bg-rose-600 dark:bg-rose-700 text-white shadow-rose-500/20',
            warning: 'bg-amber-500 dark:bg-amber-600 text-white shadow-amber-500/20',
            info: 'bg-sky-600 dark:bg-sky-700 text-white shadow-sky-500/20'
        };

        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };

        const toast = document.createElement('div');
        toast.className = `pointer-events-auto flex items-center justify-between p-4 rounded-2xl shadow-xl transform transition-all duration-300 translate-y-3 opacity-0 animate-slide-up ${colors[type] || colors.info}`;
        toast.innerHTML = `
            <div class="flex items-center gap-3">
                <span class="font-bold text-lg w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">${icons[type] || '•'}</span>
                <span class="text-xs sm:text-sm font-semibold leading-relaxed">${message}</span>
            </div>
            <button onclick="if(this.parentElement.remove) this.parentElement.remove(); else if(this.parentElement.parentNode) this.parentElement.parentNode.removeChild(this.parentElement);" class="text-white/80 hover:text-white mr-2 text-sm font-bold w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center transition">✕</button>
        `;

        container.appendChild(toast);

        // تشغيل الحركة
        setTimeout(() => {
            toast.classList.remove('translate-y-3', 'opacity-0');
        }, 10);

        // إخفاء تلقائي بعد 4 ثوانٍ
        setTimeout(() => {
            toast.classList.add('opacity-0', 'translate-y-2');
            setTimeout(() => {
                if (toast.remove) toast.remove();
                else if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 300);
        }, 4000);
    },

    /**
     * تنسيق التاريخ بحسب اللغة المختارة
     * @param {string|Date} dateStr 
     * @returns {string}
     */
    formatDate(dateStr) {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        const lang = (typeof I18n !== 'undefined' && I18n.currentLang === 'en') ? 'en-US' : 'ar-EG';
        return d.toLocaleDateString(lang, {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    },

    /**
     * تنسيق الوقت بنظام 12 ساعة بحسب اللغة المختارة
     * @param {string} timeStr 
     * @returns {string}
     */
    formatTime(timeStr) {
        if (!timeStr) return '—';
        const isEnglish = (typeof I18n !== 'undefined' && I18n.currentLang === 'en');
        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours, 10);
        const suffix = isEnglish ? (h >= 12 ? 'PM' : 'AM') : (h >= 12 ? 'م' : 'ص');
        const formattedHour = ((h + 11) % 12 + 1);
        return `${formattedHour}:${minutes} ${suffix}`;
    },

    /**
     * تنسيق المبالغ المالية مع مراعاة اللغة
     * @param {number} amount 
     * @param {string} currency 
     */
    formatCurrency(amount, currency = null) {
        if (typeof RegionalTax !== 'undefined' && typeof RegionalTax.formatCurrency === 'function') {
            return RegionalTax.formatCurrency(amount, currency);
        }
        const val = Number(amount) || 0;
        const isEnglish = (typeof I18n !== 'undefined' && I18n.currentLang === 'en');
        const curr = currency || (isEnglish ? 'EGP' : 'ج.م');
        const locale = isEnglish ? 'en-US' : 'ar-EG';
        return `${val.toLocaleString(locale)} ${curr}`;
    },

    /**
     * تحويل حالة الحجز إلى شارة لونية واضحة
     * @param {'pending'|'confirmed'|'in_progress'|'completed'|'cancelled'} status 
     */
    renderStatusBadge(status) {
        const isEnglish = (typeof I18n !== 'undefined' && I18n.currentLang === 'en');
        const badges = {
            pending: { 
                text: isEnglish ? 'Pending' : 'قيد الانتظار', 
                class: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700' 
            },
            confirmed: { 
                text: isEnglish ? 'Confirmed' : 'مؤكد', 
                class: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border border-sky-300 dark:border-sky-700' 
            },
            in_progress: { 
                text: isEnglish ? 'In Progress' : 'جاري الكشف', 
                class: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700 animate-pulse' 
            },
            completed: { 
                text: isEnglish ? 'Completed' : 'مكتمل', 
                class: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700' 
            },
            cancelled: { 
                text: isEnglish ? 'Cancelled' : 'ملغى', 
                class: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border border-rose-300 dark:border-rose-700' 
            }
        };

        const b = badges[status] || { text: status, class: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' };
        return `<span class="px-2.5 py-1 text-xs font-semibold rounded-full ${b.class}">${b.text}</span>`;
    },

    /**
     * حساب بداية ونهاية الوردية (8 ساعات) بناء على وقت البدء
     * @param {string} startTime 
     */
    calculateShiftHours(startTime) {
        if (!startTime) return { start: '00:00', end: '08:00' };
        const [h, m] = startTime.split(':').map(Number);
        const endHour = (h + 8) % 24;
        const pad = (n) => String(n).padStart(2, '0');
        return {
            start: `${pad(h)}:${pad(m)}`,
            end: `${pad(endHour)}:${pad(m)}`
        };
    },

    /**
     * إدراج أزرار التحكم بالثيم (Dark Mode) واللغة (i18n) تلقائياً في شريط الرأس
     */
    injectHeaderControls() {
        const header = document.querySelector('header');
        if (!header) return;

        // التحقق مما إذا كانت الأزرار مضافة بالفعل
        if (header.querySelector('.lang-toggle-btn') || header.querySelector('.theme-toggle-btn')) {
            return;
        }

        const navRight = header.querySelector('.max-w-7xl > div:last-child, .max-w-5xl > div:last-child, header > div > div:last-child');
        if (!navRight) return;

        const controlsDiv = document.createElement('div');
        controlsDiv.className = 'flex items-center gap-2';
        controlsDiv.innerHTML = `
            <!-- Theme Toggle Button -->
            <button onclick="ThemeManager.toggleTheme()" class="theme-toggle-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition shadow-sm" title="تبديل الثيم / Toggle Dark Mode">
                <span class="text-sm">🌙</span>
            </button>

            <!-- Language Switcher Button -->
            <button onclick="I18n.toggleLanguage()" class="lang-toggle-btn flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition shadow-sm" title="تبديل اللغة / Switch Language">
                <span class="font-bold text-sky-600">EN</span>
                <span class="text-xs">English</span>
            </button>
        `;

        navRight.insertBefore(controlsDiv, navRight.firstChild);

        // تحديث الأزرار بالحالة الحالية
        if (typeof ThemeManager !== 'undefined') ThemeManager.applyTheme(ThemeManager.currentTheme);
        if (typeof I18n !== 'undefined') I18n.applyLanguage(I18n.currentLang);
    },

    /**
     * نافذة معاينة وطباعة داخلية لا تتأثر بحظر النوافذ المنبثقة (Popup Blockers)
     * مدمجة مع مدير الطابعات الحرارية والورقية والشبكية (PrinterManager)
     */
    openPrintPreview(title, innerHtml, styles = '', initialMode = '') {
        if (typeof document === 'undefined') return;
        const pCfg = (typeof PrinterManager !== 'undefined') ? PrinterManager.getConfig() : null;
        const defaultMode = initialMode || (styles && styles.includes('80mm') ? '80mm' : (pCfg ? pCfg.paper.size : 'A4'));

        const buildDoc = (mode) => {
            const pageCss = (typeof PrinterManager !== 'undefined') ? PrinterManager.getPageCssForMode(mode) : '';
            return `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${title || 'طباعة'}</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; padding: 20px; color: #0f172a; background: #fff; margin: 0; }
                table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px; }
                th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: right; }
                th { background: #f1f5f9; font-weight: 800; }
                ${pageCss}
                ${styles}
            </style></head><body>${innerHtml}</body></html>`;
        };

        let activeMode = defaultMode;
        let fullDoc = buildDoc(activeMode);

        document.getElementById('alwagih-print-preview-modal')?.remove();
        const modal = document.createElement('div');
        modal.id = 'alwagih-print-preview-modal';
        modal.dir = 'rtl';
        modal.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[92vh]">
                <div class="px-4 sm:px-5 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div class="flex items-center gap-2">
                        <span class="text-lg">🖨️</span>
                        <h3 class="text-xs sm:text-sm font-black">${title || 'معاينة الطباعة الرسمية'}</h3>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select id="alwagih-print-size-sel" class="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-600 text-white text-[11px] font-bold">
                            <option value="80mm" ${activeMode === '80mm' ? 'selected' : ''}>🧾 حراري 80mm</option>
                            <option value="58mm" ${activeMode === '58mm' ? 'selected' : ''}>🧾 حراري 58mm</option>
                            <option value="A5" ${activeMode === 'A5' ? 'selected' : ''}>📄 ورقي A5</option>
                            <option value="A4" ${activeMode === 'A4' ? 'selected' : ''}>📄 ورقي A4</option>
                        </select>
                        <button type="button" id="alwagih-print-net-go" class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black shadow" title="إرسال مباشر لطابعة الشبكة / الإنترنت">📡 طابعة الشبكة</button>
                        <button type="button" id="alwagih-print-cfg-go" class="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold" title="إعدادات ربط الطابعات">⚙️ الطابعات</button>
                        <button type="button" id="alwagih-print-preview-go" class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow">🖨️ طباعة / PDF</button>
                        <button type="button" onclick="document.getElementById('alwagih-print-preview-modal')?.remove()" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600 text-white text-xs font-bold">✕ إغلاق</button>
                    </div>
                </div>
                <div class="p-4 bg-slate-100 dark:bg-slate-950 overflow-y-auto flex-1 flex justify-center">
                    <iframe id="alwagih-print-preview-frame" class="w-full min-h-[520px] bg-white rounded-2xl shadow border border-slate-200 transition-all"></iframe>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        const frame = document.getElementById('alwagih-print-preview-frame');
        const sizeSel = document.getElementById('alwagih-print-size-sel');
        const applyMode = (m) => {
            activeMode = m;
            fullDoc = buildDoc(m);
            if (frame) {
                frame.style.maxWidth = (m === '80mm') ? '340px' : (m === '58mm' ? '260px' : (m === 'A5' ? '580px' : '100%'));
                frame.srcdoc = fullDoc;
            }
        };
        applyMode(activeMode);

        if (sizeSel) sizeSel.onchange = () => applyMode(sizeSel.value);

        const netBtn = document.getElementById('alwagih-print-net-go');
        if (netBtn) {
            netBtn.onclick = () => {
                if (typeof PrinterManager !== 'undefined') {
                    const target = (activeMode === '80mm' || activeMode === '58mm') ? 'thermal' : 'paper';
                    PrinterManager.sendToNetworkPrinter({ title, html: fullDoc, target });
                }
            };
        }
        const cfgBtn = document.getElementById('alwagih-print-cfg-go');
        if (cfgBtn) {
            cfgBtn.onclick = () => {
                if (typeof PrinterManager !== 'undefined') {
                    const target = (activeMode === '80mm' || activeMode === '58mm') ? 'thermal' : 'paper';
                    PrinterManager.openSettingsModal(target);
                }
            };
        }
        const printBtn = document.getElementById('alwagih-print-preview-go');
        if (printBtn) {
            printBtn.onclick = () => {
                try {
                    frame.contentWindow?.focus();
                    frame.contentWindow?.print();
                } catch (e) {
                    const w = window.open('', '_blank');
                    if (w) { w.document.write(fullDoc); w.document.close(); w.print(); }
                    else window.print();
                }
            };
        }
        return fullDoc;
    },

    /**
     * تنظيف تلقائي لمرة واحدة لجميع السجلات التجريبية القديمة المحفوظة بالمتصفح (بدون المساس ببيانات العميل الحقيقية)
     */
    purgeDemoSeedDataOnce() {
        try {
            if (typeof localStorage === 'undefined') return;
            if (localStorage.getItem('alwagih_demo_purged_v413') === 'done') return;

            const demoIds = new Set([
                'erp_101', 'erp_102', 'erp_103', 'erp_104', 'erp_105',
                '101', '102', '103',
                'exp_init_1', 'exp_init_2',
                'PID-1001', 'PID-1002', 'PID-1003', 'PID-1004',
                'inv_1', 'inv_2', 'inv_3', 'inv_4', 'inv_5', 'inv_6',
                'sup_1', 'sup_2', 'sup_3',
                'PO-2026-101', 'PO-2026-102',
                'cc_1', 'cc_2', 'ld_1', 'ld_2', 'TK-101', 'TK-102',
                'st_doc_1', 'st_doc_2', 'st_doc_3', 'st_nur_1', 'st_nur_2', 'st_adm_1', 'st_adm_2',
                'corp_1', 'corp_2', 'corp_3', 'corp_4', 'c1', 'c2', 'c3', 'c4'
            ]);

            const isDemoRec = (rec) => {
                if (!rec || typeof rec !== 'object') return false;
                const id = String(rec.id || '');
                const code = String(rec.booking_code || '');
                if (demoIds.has(id) || demoIds.has(code)) return true;
                if (/^cl_(ex|ses)_(sat|sun|mon|tue|wed|thu)_[12]$/.test(id)) return true;
                if (/^doc_(ex|ses)_\d+$/.test(id)) return true;
                return false;
            };

            const targetPrefixes = [
                'alwagih_appointments',
                'alwagih_local_expenses',
                'alwagih_unified_patients_registry_v1',
                'alwagih_patient_directory_v1',
                'alwagih_inventory',
                'alwagih_catalog_inventory_v1',
                'alwagih_catalog_contracts_v1',
                'alwagih_pur_orders_v1',
                'alwagih_pur_suppliers_v1',
                'alwagih_pur_reqs_v1',
                'alwagih_pur_rfq_v1',
                'alwagih_cc_calls_v1',
                'alwagih_cc_leads_v1',
                'alwagih_cc_tickets_v1',
                'alwagih_hr_staff_v2',
                'alwagih_weekly_clinics_v1',
                'alwagih_doctors_registry_v1',
                'alwagih_monthly_claims_v1'
            ];

            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k) continue;
                if (!targetPrefixes.some(p => k === p || k.endsWith('_' + p) || k.includes(p))) continue;
                try {
                    const raw = localStorage.getItem(k);
                    if (!raw || !raw.trim().startsWith('[')) continue;
                    const arr = JSON.parse(raw);
                    if (!Array.isArray(arr)) continue;
                    const cleaned = arr.filter(item => !isDemoRec(item));
                    if (cleaned.length !== arr.length) {
                        localStorage.setItem(k, JSON.stringify(cleaned));
                    }
                } catch (e) {}
            }

            localStorage.setItem('alwagih_demo_purged_v413', 'done');
        } catch (e) {}
    },

    /**
     * تصفير شامل ونظيف لجميع البيانات التشغيلية والمالية للفرع الحالي (بداية 0 مع الإبقاء على حسابات الدخول والفروع)
     */
    resetBranchToCleanZero(skipConfirm = false) {
        if (!skipConfirm && typeof confirm === 'function') {
            const ok = confirm('⚠️ تصفير شامل للنظام (بداية نظيفة 0):\nسيتم مسح كافة الحجوزات والإيرادات والمصروفات والمرضى والجرد والتوريدات والمطالبات والموظفين لهذا الفرع مع الإبقاء على حسابات تسجيل الدخول والفروع.\nهل أنت متأكد؟');
            if (!ok) return false;
        }
        const _bk = (k) => (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey(k) : k;
        const arrayKeys = [
            'alwagih_appointments',
            'alwagih_local_expenses',
            'alwagih_unified_patients_registry_v1',
            'alwagih_patient_directory_v1',
            'alwagih_catalog_inventory_v1',
            'alwagih_catalog_contracts_v1',
            'alwagih_warehouse_ledger_v1',
            'alwagih_pur_orders_v1',
            'alwagih_pur_suppliers_v1',
            'alwagih_pur_reqs_v1',
            'alwagih_pur_rfq_v1',
            'alwagih_monthly_claims_v1',
            'alwagih_preauth_v1',
            'alwagih_hr_staff_v2',
            'alwagih_hr_attendance_v2',
            'alwagih_hr_adjustments_v2',
            'alwagih_cc_calls_v1',
            'alwagih_cc_leads_v1',
            'alwagih_cc_tickets_v1',
            'alwagih_lab_orders',
            'alwagih_rad_orders',
            'alwagih_pharmacy_prescriptions',
            'alwagih_pharmacy_dispense_history',
            'alwagih_weekly_clinics_v1',
            'alwagih_doctors_registry_v1',
            'alwagih_financial_audit_logs',
            'alwagih_closed_shifts_v1'
        ];
        arrayKeys.forEach(k => {
            try { localStorage.setItem(_bk(k), '[]'); } catch (e) {}
            try { localStorage.setItem(k, '[]'); } catch (e) {}
        });
        ['alwagih_treasury_opening_v1', 'alwagih_visit_overrides_v1', 'alwagih_gsheet_full_bundle_v3'].forEach(k => {
            try { localStorage.removeItem(_bk(k)); } catch (e) {}
            try { localStorage.removeItem(k); } catch (e) {}
        });
        localStorage.setItem('alwagih_demo_purged_v413', 'done');
        this.showToast('🧹 تم تصفير جميع بيانات الفرع بنجاح (0 ج.م / 0 سجلات) — جاري إعادة تحميل الصفحة...', 'success');
        if (!skipConfirm && typeof window !== 'undefined' && window.location) {
            setTimeout(() => window.location.reload(), 600);
        }
        return true;
    }
};

window.Utils = Utils;

// تنظيف أي بيانات تجريبية قديمة مرة واحدة فوراً قبل تحميل أي شاشة
Utils.purgeDemoSeedDataOnce();

// محاولة إدراج عناصر التحكم باللغة والثيم تلقائياً
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        Utils.injectHeaderControls();
    });
}
