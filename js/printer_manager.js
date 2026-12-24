/**
 * مدير ربط الطابعات الحرارية والورقية عبر الشبكة والإنترنت (Network & Thermal/A4 Printer Manager v1.0)
 * يدعم:
 * 1. الطابعة الحرارية (Thermal 80mm / 58mm) للإيصالات والباركود
 * 2. الطابعة الورقية (A4 / A5) للروشتات والتقارير وتقفيل الوردية والمطالبات
 * 3. الربط عبر الشبكة المحلية أو الإنترنت (LAN IP + Port 9100 + Print Bridge / Cloud Webhook URL)
 * 4. الطباعة المباشرة عبر المتصفح (Wi-Fi / LAN Shared / AirPrint / USB) مع حفظ المقاس والاتجاه
 */
const PrinterManager = {
    STORAGE_KEY: 'alwagih_printers_config_v1',

    _key() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(this.STORAGE_KEY)
            : this.STORAGE_KEY;
    },

    getDefaults() {
        return {
            defaultTarget: 'thermal', // 'thermal' | 'paper'
            thermal: {
                name: 'طابعة الإيصالات الحرارية (Thermal POS)',
                width: '80mm', // '80mm' | '58mm'
                connection: 'browser', // 'browser' | 'network_bridge' | 'cloud_webhook'
                ip: '192.168.1.200',
                port: '9100',
                bridgeUrl: '', // مثال: http://192.168.1.50:8787/print أو رابط Cloud Print Webhook
                apiKey: '',
                autoCut: true,
                copies: 1
            },
            paper: {
                name: 'طابعة التقارير الورقية (A4 / A5)',
                size: 'A4', // 'A4' | 'A5'
                connection: 'browser', // 'browser' | 'network_bridge' | 'cloud_webhook'
                ip: '192.168.1.201',
                port: '9100',
                bridgeUrl: '',
                apiKey: '',
                copies: 1
            },
            lastUpdated: null
        };
    },

    getConfig() {
        const def = this.getDefaults();
        try {
            const raw = localStorage.getItem(this._key());
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            return {
                ...def,
                ...parsed,
                thermal: { ...def.thermal, ...(parsed.thermal || {}) },
                paper: { ...def.paper, ...(parsed.paper || {}) }
            };
        } catch (e) {
            return def;
        }
    },

    saveConfig(cfg) {
        const merged = {
            ...this.getDefaults(),
            ...cfg,
            thermal: { ...this.getDefaults().thermal, ...(cfg.thermal || {}) },
            paper: { ...this.getDefaults().paper, ...(cfg.paper || {}) },
            lastUpdated: new Date().toISOString()
        };
        try {
            localStorage.setItem(this._key(), JSON.stringify(merged));
        } catch (e) {}
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'printer_config_update',
                entity: 'system',
                entityId: 'printers',
                summary: `تحديث إعدادات الطابعات — حراري: ${merged.thermal.width} (${merged.thermal.connection}) | ورقي: ${merged.paper.size} (${merged.paper.connection})`
            });
        }
        return merged;
    },

    getPageCssForMode(mode) {
        if (mode === '80mm') {
            return `@page { size: 80mm auto; margin: 2mm; } body { width: 76mm; max-width: 76mm; margin: 0 auto; padding: 6px; font-size: 11px; } table { font-size: 10px; } th, td { padding: 4px 5px; }`;
        }
        if (mode === '58mm') {
            return `@page { size: 58mm auto; margin: 1.5mm; } body { width: 54mm; max-width: 54mm; margin: 0 auto; padding: 4px; font-size: 10px; } table { font-size: 9px; } th, td { padding: 3px 4px; }`;
        }
        if (mode === 'A5') {
            return `@page { size: A5 portrait; margin: 8mm; } body { max-width: 148mm; margin: 0 auto; padding: 12px; font-size: 11.5px; }`;
        }
        return `@page { size: A4 portrait; margin: 12mm; } body { max-width: 210mm; margin: 0 auto; padding: 18px; font-size: 12px; }`;
    },

    /**
     * إرسال مستند الطباعة عبر الشبكة أو الإنترنت إلى Print Bridge / Cloud Webhook
     */
    async sendToNetworkPrinter({ title, html, plainText, target = 'thermal' }) {
        const cfg = this.getConfig();
        const prof = target === 'paper' ? cfg.paper : cfg.thermal;
        const url = String(prof.bridgeUrl || '').trim();

        if (!url) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast('⚙️ لم يتم إدخال رابط خادم الطباعة الشبكي (Print Bridge / Cloud URL) بعد — افتح إعدادات الطابعة لإدخاله أو استخدم زر «طباعة / PDF» مباشرة', 'warning');
            }
            this.openSettingsModal(target);
            return { ok: false, reason: 'missing_bridge_url' };
        }

        const payload = {
            printer_type: target,
            printer_name: prof.name,
            printer_ip: prof.ip,
            printer_port: Number(prof.port || 9100),
            paper_size: target === 'paper' ? prof.size : prof.width,
            copies: Number(prof.copies || 1),
            auto_cut: target === 'thermal' ? Boolean(prof.autoCut) : false,
            title: title || 'مستند نظام الوجيه الطبي',
            html: html || '',
            plain_text: plainText || String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
            timestamp: new Date().toISOString()
        };

        try {
            const headers = { 'Content-Type': 'application/json' };
            if (prof.apiKey) headers['Authorization'] = `Bearer ${prof.apiKey}`;
            const resp = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload)
            });
            if (resp.ok) {
                if (typeof Utils !== 'undefined') {
                    Utils.showToast(`📡✅ تم إرسال أمر الطباعة بنجاح إلى (${prof.name} • ${prof.ip}:${prof.port})!`, 'success');
                }
                return { ok: true, status: resp.status };
            }
            throw new Error(`HTTP ${resp.status}`);
        } catch (err) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`⚠️ تعذر الوصول لطابعة الشبكة (${url}): ${err.message} — يمكنك الطباعة فوراً عبر زر «طباعة / PDF» من المتصفح`, 'warning');
            }
            return { ok: false, error: err.message };
        }
    },

    async testNetworkConnection(target = 'thermal') {
        const cfg = this.getConfig();
        const prof = target === 'paper' ? cfg.paper : cfg.thermal;
        const testHtml = `
            <div dir="rtl" style="text-align:center;font-family:Tahoma,Arial,sans-serif;padding:10px;border:2px dashed #0d9488;border-radius:10px;">
                <h3 style="margin:0 0 6px;">🖨️ اختبار اتصال الطابعة — نظام الوجيه</h3>
                <div>الطابعة: <strong>${prof.name}</strong></div>
                <div>المقاس: <strong>${target === 'paper' ? prof.size : prof.width}</strong> • الشبكة: <strong>${prof.ip}:${prof.port}</strong></div>
                <div style="margin-top:6px;font-size:11px;color:#059669;">✅ الاتصال والطباعة يعملان بنجاح — ${new Date().toLocaleString('ar-EG')}</div>
            </div>
        `;
        if (prof.connection !== 'browser' && prof.bridgeUrl) {
            return await this.sendToNetworkPrinter({ title: 'اختبار طابعة الشبكة', html: testHtml, target });
        }
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            const mode = target === 'paper' ? prof.size : prof.width;
            Utils.openPrintPreview(`اختبار طباعة (${prof.name})`, testHtml, '', mode);
        }
        return { ok: true, mode: 'browser_preview' };
    },

    openSettingsModal(initialTab = 'thermal') {
        if (typeof document === 'undefined') return;
        const cfg = this.getConfig();
        document.getElementById('alwagih-printer-settings-modal')?.remove();

        const m = document.createElement('div');
        m.id = 'alwagih-printer-settings-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 text-xs my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center text-xl shadow-md">🖨️</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">ربط وإعداد الطابعات (حراري Thermal + ورقي A4/A5) عبر الشبكة والنت</h3>
                            <p class="text-[11px] text-slate-500">اربط طابعة الإيصالات الحرارية وطابعة الروشتات والتقارير الورقية عبر Wi-Fi / LAN IP أو Cloud Print Bridge</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-printer-settings-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <!-- 1. الطابعة الحرارية -->
                <div class="p-4 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h4 class="text-xs sm:text-sm font-black text-teal-800 dark:text-teal-300">🧾 1) الطابعة الحرارية (Thermal POS — للإيصالات والباركود)</h4>
                        <button type="button" onclick="PrinterManager.testNetworkConnection('thermal')" class="btn-press px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black shadow-sm">🧪 اختبار طباعة حراري</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">اسم الطابعة الحرارية</label>
                            <input type="text" id="pm-th-name" value="${cfg.thermal.name}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">مقاس الورق الحراري</label>
                            <select id="pm-th-width" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                                <option value="80mm" ${cfg.thermal.width === '80mm' ? 'selected' : ''}>80mm (قياسي للعيادات)</option>
                                <option value="58mm" ${cfg.thermal.width === '58mm' ? 'selected' : ''}>58mm (صغير / بلوتوث)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">طريقة الربط والتواصل</label>
                            <select id="pm-th-conn" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                                <option value="browser" ${cfg.thermal.connection === 'browser' ? 'selected' : ''}>🌐 طباعة مباشرة (Wi-Fi / LAN Shared / USB)</option>
                                <option value="network_bridge" ${cfg.thermal.connection === 'network_bridge' ? 'selected' : ''}>📡 طابعة شبكة LAN عبر IP + Print Bridge</option>
                                <option value="cloud_webhook" ${cfg.thermal.connection === 'cloud_webhook' ? 'selected' : ''}>☁️ طابعة إنترنت سحابية (Cloud Webhook)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">عنوان IP الطابعة على الشبكة</label>
                            <input type="text" id="pm-th-ip" value="${cfg.thermal.ip}" placeholder="192.168.1.200" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">المنفذ (Port)</label>
                            <input type="text" id="pm-th-port" value="${cfg.thermal.port}" placeholder="9100" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">عدد النسخ</label>
                            <input type="number" id="pm-th-copies" min="1" max="5" value="${cfg.thermal.copies || 1}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block font-bold mb-1">رابط جسر الطباعة عبر النت/الشبكة (Print Bridge / Cloud Webhook URL — اختياري)</label>
                            <input type="url" id="pm-th-url" value="${cfg.thermal.bridgeUrl || ''}" placeholder="مثال: http://192.168.1.50:8787/print أو https://print.yourdomain.com/escpos" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" dir="ltr">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">مفتاح الأمان (API Key — اختياري)</label>
                            <input type="password" id="pm-th-key" value="${cfg.thermal.apiKey || ''}" placeholder="اختياري" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                    </div>
                </div>

                <!-- 2. الطابعة الورقية A4 / A5 -->
                <div class="p-4 rounded-2xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h4 class="text-xs sm:text-sm font-black text-sky-800 dark:text-sky-300">📄 2) الطابعة الورقية العادية (A4 / A5 — للروشتات والتقارير وتقفيل الوردية)</h4>
                        <button type="button" onclick="PrinterManager.testNetworkConnection('paper')" class="btn-press px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black shadow-sm">🧪 اختبار طباعة ورقي</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">اسم الطابعة الورقية</label>
                            <input type="text" id="pm-pa-name" value="${cfg.paper.name}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">مقاس الورق الافتراضي</label>
                            <select id="pm-pa-size" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                                <option value="A4" ${cfg.paper.size === 'A4' ? 'selected' : ''}>A4 (تقارير، مطالبات، تقفيل يومي)</option>
                                <option value="A5" ${cfg.paper.size === 'A5' ? 'selected' : ''}>A5 (روشتات وإيصالات متوسطة)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">طريقة الربط والتواصل</label>
                            <select id="pm-pa-conn" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                                <option value="browser" ${cfg.paper.connection === 'browser' ? 'selected' : ''}>🌐 طباعة مباشرة (Wi-Fi / LAN Shared / USB)</option>
                                <option value="network_bridge" ${cfg.paper.connection === 'network_bridge' ? 'selected' : ''}>📡 طابعة شبكة LAN عبر IP + Print Bridge</option>
                                <option value="cloud_webhook" ${cfg.paper.connection === 'cloud_webhook' ? 'selected' : ''}>☁️ طابعة إنترنت سحابية (Cloud Webhook)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">عنوان IP الطابعة الورقية</label>
                            <input type="text" id="pm-pa-ip" value="${cfg.paper.ip}" placeholder="192.168.1.201" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block font-bold mb-1">رابط Print Bridge / Cloud Webhook للطابعة الورقية (اختياري)</label>
                            <input type="url" id="pm-pa-url" value="${cfg.paper.bridgeUrl || ''}" placeholder="مثال: http://192.168.1.50:8787/print-a4" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" dir="ltr">
                        </div>
                    </div>
                </div>

                <!-- دليل سريع لربط طابعة الشبكة -->
                <div class="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    <strong>💡 معلومة تشغيلية سريعة:</strong> أي طابعة متصلة بالـ Wi-Fi أو الشبكة المحلية (LAN Shared Printer) على الكمبيوتر أو الموبايل تعمل <strong>مباشرة فوراً</strong> عند اختيار المقاس (80mm / 58mm / A4 / A5) والضغط على «🖨️ طباعة». وللطباعة الصامتة التلقائية عبر الإنترنت من فرع آخر، أدخل رابط الـ <strong>Print Bridge / Cloud Webhook</strong> (مثل PrintNode أو سيرفر طباعة محلي) ثم اضغط «📡 إرسال لطابعة الشبكة» داخل أي معاينة طباعة.
                </div>

                <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onclick="PrinterManager._saveFromModal()" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md">💾 حفظ إعدادات الطابعات</button>
                    <button type="button" onclick="document.getElementById('alwagih-printer-settings-modal')?.remove()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إغلاق</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _saveFromModal() {
        const g = (id) => document.getElementById(id)?.value?.trim() || '';
        this.saveConfig({
            thermal: {
                name: g('pm-th-name') || 'طابعة حرارية POS',
                width: g('pm-th-width') || '80mm',
                connection: g('pm-th-conn') || 'browser',
                ip: g('pm-th-ip') || '192.168.1.200',
                port: g('pm-th-port') || '9100',
                copies: Number(g('pm-th-copies') || 1),
                bridgeUrl: g('pm-th-url'),
                apiKey: g('pm-th-key'),
                autoCut: true
            },
            paper: {
                name: g('pm-pa-name') || 'طابعة ورقية A4/A5',
                size: g('pm-pa-size') || 'A4',
                connection: g('pm-pa-conn') || 'browser',
                ip: g('pm-pa-ip') || '192.168.1.201',
                port: '9100',
                copies: 1,
                bridgeUrl: g('pm-pa-url')
            }
        });
        document.getElementById('alwagih-printer-settings-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ إعدادات الطابعة الحرارية والورقية بنجاح!', 'success');
    }
};

if (typeof window !== 'undefined') window.PrinterManager = PrinterManager;
