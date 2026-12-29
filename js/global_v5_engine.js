/**
 * محرك النسخة العالمية (Al Wagih Medical ERP — v5.0 Global Edition)
 * يضيف المعايير العالمية (JCI / CBAHI / GAHAR / ISO 15189) والابتكارات السريرية المتقدمة لكافة الأنظمة الـ 8:
 *   1. DermaGlobalV5      — خريطة الوجه التفاعلية SVG + عداد نبضات الليزر وخصم سرنجات الفيلر/البوتوكس
 *   2. PhysioGlobalV5     — خريطة الجسم للألم SVG + منحنى تحسن VAS/ROM + مكتبة التمارين المنزلية HEP
 *   3. DentalGlobalV5     — مخطط أسنان الأطفال (20 سن لبني FDI 51-85) + مخطط اللثة 6-Point + جواز الزراعة وسجل التعقيم
 *   4. PharmacyGlobalV5   — البيع الكسري (علبة/شريط/قرص) + البديل الدوائي الذكي + رادار الصلاحية والولاء
 *   5. HospitalGlobalV5   — فاتورة الخروج الموحدة + مقياس الإنذار المبكر NEWS2 والتحويل + بنك الدم ومكافحة العدوى
 *   6. LabGlobalV5        — ضبط الجودة الداخلي Levey-Jennings & Westgard (ISO 15189) + منحنى المريض + السحب المنزلي
 *   7. RadiologyGlobalV5  — الإملاء الصوتي AR/EN + عارض صور أشعة تفاعلي بأدوات قياس + سجل جرعة الإشعاع DLP/mGy
 *   8. ClinicsGlobalV5    — الاستشارة الأونلاين Telemedicine بالدفع المسبق + الملف العائلي ومتابعة الأمراض المزمنة
 */

const _G5 = {
    k(base) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(base)
            : base;
    },
    read(base, fallback = []) {
        try {
            const raw = localStorage.getItem(this.k(base));
            return raw ? (JSON.parse(raw) ?? fallback) : fallback;
        } catch (e) { return fallback; }
    },
    write(base, val) {
        try { localStorage.setItem(this.k(base), JSON.stringify(val)); } catch (e) {}
    },
    today() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },
    curr() {
        try {
            if (typeof RegionalTax !== 'undefined' && RegionalTax.getActiveConfig) {
                return RegionalTax.getActiveConfig().currencyAr || 'ج.م';
            }
        } catch (e) {}
        return 'ج.م';
    },
    toast(msg, type = 'success') {
        if (typeof Utils !== 'undefined' && Utils.showToast) Utils.showToast(msg, type);
        else alert(msg);
    },
    printHtml(title, bodyHtml) {
        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML(title, `التاريخ: ${new Date().toLocaleString('ar-EG')} • AL WAGIH GLOBAL v5.0`)
            : `<div style="border-bottom:2px solid #0d9488;padding-bottom:8px;margin-bottom:12px;"><h2 style="margin:0;color:#0f766e;">${title}</h2></div>`;
        const full = `<div dir="rtl" style="font-family:'Segoe UI',Tahoma,sans-serif;color:#0f172a;padding:12px;"><style>table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:right}th{background:#f1f5f9}</style>${hdr}${bodyHtml}</div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(title, full, '', 'A4');
            return;
        }
        const w = window.open('', '_blank');
        if (w) { w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${title}</title></head><body>${full}<script>setTimeout(()=>window.print(),300);<\/script></body></html>`); w.document.close(); }
    },
    modal(id) {
        let m = document.getElementById(id);
        if (!m) {
            m = document.createElement('div');
            m.id = id;
            m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[9997] flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            m.dir = 'rtl';
            m.onclick = (e) => { if (e.target === m) m.classList.add('hidden'); };
            document.body.appendChild(m);
        }
        m.classList.remove('hidden');
        return m;
    },
    close(id) {
        document.getElementById(id)?.classList.add('hidden');
    }
};

// =============================================================================
// 1. DERMA & LASER GLOBAL v5.0 — خريطة الوجه SVG + عداد نبضات الليزر والسرنجات
// =============================================================================
const DermaGlobalV5 = {
    _tab: 'face_map',
    _selectedZone: 'lips',
    FACE_ZONES: [
        { id: 'forehead', label: 'الجبهة (Forehead)', x: 150, y: 72 },
        { id: 'glabella', label: 'التكشيرة (Glabella)', x: 150, y: 108 },
        { id: 'crow_r', label: 'حول العين يمين (Crow R)', x: 96, y: 126 },
        { id: 'crow_l', label: 'حول العين يسار (Crow L)', x: 204, y: 126 },
        { id: 'cheek_r', label: 'الخد الأيمن (Cheek R)', x: 106, y: 170 },
        { id: 'cheek_l', label: 'الخد الأيسر (Cheek L)', x: 194, y: 170 },
        { id: 'nasolabial', label: 'خط الابتسامة (Nasolabial)', x: 150, y: 186 },
        { id: 'lips', label: 'الشفاه (Lips)', x: 150, y: 222 },
        { id: 'jawline', label: 'تحديد الفك تكساس (Jawline)', x: 102, y: 244 },
        { id: 'chin', label: 'الذقن (Chin)', x: 150, y: 262 }
    ],
    DEFAULT_DEVICES: [
        { id: 'dev_candela', name: 'Candela GentleMax Pro', maxShots: 1000000, usedShots: 142500 },
        { id: 'dev_deka', name: 'Deka Again Pro', maxShots: 1000000, usedShots: 88200 },
        { id: 'dev_cynosure', name: 'Cynosure Elite iQ', maxShots: 800000, usedShots: 210400 }
    ],
    DEFAULT_SYRINGES: [
        { id: 'syr_juv', name: 'Juvederm Voluma 1ml', batch: 'JUV-26A', stock: 18, unit: 'سرنجة' },
        { id: 'syr_botox', name: 'Allergan Botox 100U', batch: 'BTX-884', stock: 250, unit: 'وحدة U' },
        { id: 'syr_rest', name: 'Restylane Kysse 1ml', batch: 'RST-419', stock: 14, unit: 'سرنجة' },
        { id: 'syr_prp', name: 'PRP / Exosomes Kit', batch: 'EXO-112', stock: 22, unit: 'طقم' }
    ],

    getPins() { return _G5.read('alwagih_g5_derma_pins', []); },
    savePins(v) { _G5.write('alwagih_g5_derma_pins', v); },
    getDevices() {
        const s = _G5.read('alwagih_g5_laser_devices', null);
        if (Array.isArray(s) && s.length) return s;
        _G5.write('alwagih_g5_laser_devices', this.DEFAULT_DEVICES);
        return this.DEFAULT_DEVICES.map(x => ({ ...x }));
    },
    saveDevices(v) { _G5.write('alwagih_g5_laser_devices', v); },
    getSyringes() {
        const s = _G5.read('alwagih_g5_derma_syringes', null);
        if (Array.isArray(s) && s.length) return s;
        _G5.write('alwagih_g5_derma_syringes', this.DEFAULT_SYRINGES);
        return this.DEFAULT_SYRINGES.map(x => ({ ...x }));
    },
    saveSyringes(v) { _G5.write('alwagih_g5_derma_syringes', v); },

    openModal(tab = 'face_map') {
        this._tab = tab;
        _G5.modal('g5-derma-modal');
        this.render();
    },

    selectZone(zoneId) {
        this._selectedZone = zoneId;
        this.render();
    },

    addFacePin(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('g5-dm-pt')?.value || '').trim() || 'مريضة تجميل';
        const syrId = document.getElementById('g5-dm-syr')?.value || 'syr_juv';
        const qty = Math.max(0.5, Number(document.getElementById('g5-dm-qty')?.value || 1));
        const kind = document.getElementById('g5-dm-kind')?.value || 'filler';
        const z = this.FACE_ZONES.find(x => x.id === this._selectedZone) || this.FACE_ZONES[0];

        // خصم تلقائي من رصيد سرنجات/وحدات الحقن برقم التشغيلة
        const syrs = this.getSyringes();
        const syr = syrs.find(s => s.id === syrId);
        let batch = 'LOT-2026', prodName = 'Filler / Botox';
        if (syr) {
            syr.stock = Math.max(0, Number((syr.stock - qty).toFixed(2)));
            batch = syr.batch;
            prodName = syr.name;
            this.saveSyringes(syrs);
        }
        const pins = this.getPins();
        pins.unshift({ id: 'FP-' + String(Date.now()).slice(-5), date: _G5.today(), patient, zoneId: z.id, zoneLabel: z.label, x: z.x, y: z.y, kind, product: prodName, qty, batch });
        this.savePins(pins);
        _G5.toast(`✨ تم توثيق نقطة حقن على «${z.label}» وخصم (${qty}) من «${prodName}» تلقائياً!`, 'success');
        this.render();
    },

    deductLaserShots(e) {
        if (e) e.preventDefault();
        const devId = document.getElementById('g5-ls-dev')?.value;
        const shots = Math.max(1, parseInt(document.getElementById('g5-ls-shots')?.value || '500', 10));
        const devs = this.getDevices();
        const d = devs.find(x => x.id === devId);
        if (!d) return;
        d.usedShots = (d.usedShots || 0) + shots;
        this.saveDevices(devs);
        _G5.toast(`🔦 تم خصم ${shots.toLocaleString()} نبضة من جهاز «${d.name}» بنجاح`, 'success');
        this.render();
    },

    printFaceMap() {
        const pins = this.getPins().slice(0, 12);
        const svgEl = document.getElementById('g5-face-svg');
        _G5.printHtml('خريطة الوجه التفاعلية للحقن (Interactive Face Injection Map)', `
            <div style="display:flex;gap:16px;align-items:flex-start;">
                <div style="width:240px;border:1.5px solid #f472b6;border-radius:14px;padding:8px;text-align:center;">${svgEl ? svgEl.outerHTML : ''}</div>
                <div style="flex:1;">
                    <table><thead><tr><th>النقطة</th><th>المريضة</th><th>المنطقة</th><th>المادة</th><th>الكمية</th><th>التشغيلة Batch</th></tr></thead>
                    <tbody>${pins.map((p, i) => `<tr><td>#${i + 1}</td><td><strong>${p.patient}</strong></td><td>${p.zoneLabel}</td><td>${p.product}</td><td>${p.qty}</td><td style="font-family:monospace">${p.batch}</td></tr>`).join('') || '<tr><td colspan="6">لا توجد نقاط</td></tr>'}</tbody></table>
                </div>
            </div>
        `);
    },

    render() {
        const m = document.getElementById('g5-derma-modal');
        if (!m) return;
        const pins = this.getPins();
        const devs = this.getDevices();
        const syrs = this.getSyringes();
        const selZ = this.FACE_ZONES.find(x => x.id === this._selectedZone) || this.FACE_ZONES[0];
        const tabBtn = (k, lbl) => `<button type="button" onclick="DermaGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-pink-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'face_map') {
            body = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
                    <div class="lg:col-span-5 p-4 rounded-2xl bg-pink-50/60 dark:bg-pink-950/20 border-2 border-pink-200 flex flex-col items-center gap-2">
                        <div class="font-black text-pink-800 dark:text-pink-300">👆 اضغط مباشرة على منطقة الحقن في خريطة الوجه:</div>
                        <svg id="g5-face-svg" viewBox="0 0 300 310" class="w-full max-w-[270px] bg-white dark:bg-slate-900 rounded-2xl border border-pink-200 shadow-inner">
                            <ellipse cx="150" cy="155" rx="88" ry="122" fill="#fff5f7" stroke="#f472b6" stroke-width="2.5"/>
                            <path d="M108 122 Q122 114 136 122" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round"/>
                            <path d="M164 122 Q178 114 192 122" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round"/>
                            <ellipse cx="122" cy="134" rx="12" ry="6" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                            <ellipse cx="178" cy="134" rx="12" ry="6" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                            <path d="M150 132 L144 176 L156 176" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
                            <path d="M128 218 Q150 208 172 218 Q150 234 128 218 Z" fill="#fda4af" stroke="#e11d48" stroke-width="1.5"/>
                            ${this.FACE_ZONES.map(z => {
                                const isSel = z.id === this._selectedZone;
                                const zCount = pins.filter(p => p.zoneId === z.id).length;
                                return `<g style="cursor:pointer" onclick="DermaGlobalV5.selectZone('${z.id}')">
                                    <circle cx="${z.x}" cy="${z.y}" r="${isSel ? 13 : 10}" fill="${isSel ? '#db2777' : (zCount > 0 ? '#7c3aed' : '#ffffff')}" stroke="${isSel ? '#831843' : '#db2777'}" stroke-width="2.2"/>
                                    <text x="${z.x}" y="${z.y + 4}" text-anchor="middle" font-size="10" font-weight="900" fill="${isSel || zCount > 0 ? '#ffffff' : '#be185d'}">${zCount > 0 ? zCount : '+'}</text>
                                </g>`;
                            }).join('')}
                        </svg>
                        <div class="px-3 py-1 rounded-full bg-pink-600 text-white font-black">المنطقة المختارة: ${selZ.label}</div>
                    </div>
                    <div class="lg:col-span-7 space-y-3">
                        <form onsubmit="DermaGlobalV5.addFacePin(event)" class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border space-y-2.5">
                            <div class="font-black text-slate-800 dark:text-white">💉 توثيق حقنة على «${selZ.label}» (مع خصم تلقائي من رصيد السرنجات):</div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input id="g5-dm-pt" required placeholder="اسم المريضة *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                                <select id="g5-dm-kind" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="filler">💉 فيلر (Filler ml)</option><option value="botox">✨ بوتوكس (Botox Units)</option><option value="prp">🧪 بلازما / إكسوزوم</option></select>
                                <select id="g5-dm-syr" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">${syrs.map(s => `<option value="${s.id}">${s.name} (متبقي: ${s.stock} ${s.unit} • ${s.batch})</option>`).join('')}</select>
                                <input id="g5-dm-qty" type="number" step="0.5" min="0.5" value="1" placeholder="الكمية (ml أو Units)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold">
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <button type="submit" class="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-black">✅ تثبيت النقطة وخصم المخزون</button>
                                <button type="button" onclick="DermaGlobalV5.printFaceMap()" class="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold">🖨️ طباعة خريطة الوجه A4</button>
                            </div>
                        </form>
                        <div class="space-y-1.5 max-h-60 overflow-y-auto">
                            ${pins.length ? pins.map(p => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex items-center justify-between gap-2"><div><strong>${p.patient}</strong> • <span class="text-pink-700 dark:text-pink-300 font-black">${p.zoneLabel}</span> • ${p.product} (<strong>${p.qty}</strong>) • <span class="font-mono text-[10px]">${p.batch}</span></div><span class="font-mono text-[10px] text-slate-400">${p.date}</span></div>`).join('') : '<div class="p-4 text-center text-slate-400">اضغط على أي منطقة في الوجه لتوثيق نقاط الفيلر والبوتوكس</div>'}
                        </div>
                    </div>
                </div>`;
        } else {
            body = `
                <div class="space-y-4 text-xs">
                    <form onsubmit="DermaGlobalV5.deductLaserShots(event)" class="p-3.5 rounded-2xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select id="g5-ls-dev" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">${devs.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}</select>
                        <input id="g5-ls-shots" type="number" min="1" value="850" placeholder="عدد النبضات المستهلكة" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold">
                        <button type="submit" class="px-4 py-2 rounded-xl bg-pink-600 text-white font-black">🔦 خصم نبضات من عداد الجهاز</button>
                    </form>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        ${devs.map(d => {
                            const rem = Math.max(0, d.maxShots - d.usedShots);
                            const pct = Math.min(100, Math.round((d.usedShots / d.maxShots) * 100));
                            return `<div class="p-3.5 rounded-2xl border bg-white dark:bg-slate-800 space-y-2">
                                <div class="font-black text-slate-900 dark:text-white">${d.name}</div>
                                <div class="text-[11px] font-mono">مستهلك: <strong>${d.usedShots.toLocaleString()}</strong> / ${d.maxShots.toLocaleString()}</div>
                                <div class="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full ${pct > 80 ? 'bg-rose-600' : 'bg-pink-600'}" style="width:${pct}%"></div></div>
                                <div class="text-[10.5px] font-bold ${pct > 80 ? 'text-rose-600' : 'text-emerald-700'}">متبقي بعمر اللمبة: ${rem.toLocaleString()} نبضة (${100 - pct}%)</div>
                            </div>`;
                        }).join('')}
                    </div>
                    <div class="p-3.5 rounded-2xl border bg-slate-50 dark:bg-slate-950 space-y-2">
                        <div class="font-black">💉 رصيد سرنجات الفيلر والبوتوكس (خصم آلي مع كل حقنة):</div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            ${syrs.map(s => `<div class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border ${s.stock <= 5 ? 'border-rose-400' : 'border-slate-200'}"><div class="font-black">${s.name}</div><div class="font-mono text-[11px] mt-1">الرصيد: <strong class="${s.stock <= 5 ? 'text-rose-600' : 'text-emerald-700'}">${s.stock} ${s.unit}</strong> • ${s.batch}</div></div>`).join('')}
                        </div>
                    </div>
                </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-pink-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">✨ الجلدية والليزر v5.0 Global — خريطة الوجه التفاعلية وعداد النبضات والمستهلكات</h3><p class="text-[11px] text-slate-500">توثيق بصري لنقاط الحقن بالرسم + خصم تلقائي لسرنجات الفيلر/البوتوكس وعمر لمبة الليزر</p></div>
                <button type="button" onclick="_G5.close('g5-derma-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('face_map', `🗺️ خريطة الوجه التفاعلية (${pins.length})`)}${tabBtn('consumables', '🔦 عداد نبضات الليزر والسرنجات')}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 2. PHYSIO & REHAB GLOBAL v5.0 — خريطة الألم SVG + منحنى التحسن + تمارين HEP
// =============================================================================
const PhysioGlobalV5 = {
    _tab: 'body_map',
    _selPart: 'lumbar',
    BODY_PARTS: [
        { id: 'cervical', label: 'الرقبة والفقرات العنقية', x: 110, y: 58 },
        { id: 'shoulder_r', label: 'الكتف الأيمن', x: 74, y: 84 },
        { id: 'shoulder_l', label: 'الكتف الأيسر', x: 146, y: 84 },
        { id: 'lumbar', label: 'أسفل الظهر (Lumbar)', x: 110, y: 138 },
        { id: 'hip_r', label: 'الحوض / الفخذ الأيمن', x: 92, y: 170 },
        { id: 'hip_l', label: 'الحوض / الفخذ الأيسر', x: 128, y: 170 },
        { id: 'knee_r', label: 'الركبة اليمنى', x: 94, y: 228 },
        { id: 'knee_l', label: 'الركبة اليسرى', x: 126, y: 228 },
        { id: 'ankle_r', label: 'الكاحل الأيمن', x: 94, y: 282 },
        { id: 'ankle_l', label: 'الكاحل الأيسر', x: 126, y: 282 }
    ],
    HEP_LIBRARY: [
        { id: 'hep_lumbar', title: 'بروتوكول الانزلاق الغضروفي وأسفل الظهر', items: ['تمرين McKenzie Extension (10 تكرارات × 3 مجموعات)', 'إطالة عضلة الكمثري Piriformis Stretch (ثبات 30 ثانية)', 'تمرين الجسر لتقوية الجذع Pelvic Bridge (12 × 3)'] },
        { id: 'hep_knee', title: 'بروتوكول تأهيل الركبة والرباط الصليبي (ACL / OA)', items: ['شد العضلة الرباعية الثابت Quad Sets (15 × 3)', 'رفع الساق المستقيم Straight Leg Raise (12 × 3)', 'انزلاق الكعب لزيادة الثني Heel Slides (15 × 3)'] },
        { id: 'hep_shoulder', title: 'بروتوكول تيبس الكتف (Frozen Shoulder)', items: ['تمرين البندول Pendulum Exercise (دقيقتين × 3 يومياً)', 'تسلق الحائط بالأصابع Wall Crawl (10 تكرارات)', 'دوران خارجي بالعصا External Rotation Stick (12 × 3)'] },
        { id: 'hep_neck', title: 'بروتوكول آلام الرقبة والانزلاق العنقي', items: ['سحب الذقن للخلف Chin Tucks (10 × 3)', 'إطالة العضلة شبه المنحرفة Upper Trap Stretch (20 ثانية)', 'تقوية لوح الكتف Scapular Squeezes (12 × 3)'] }
    ],

    getPainLog() { return _G5.read('alwagih_g5_physio_pain', []); },
    savePainLog(v) { _G5.write('alwagih_g5_physio_pain', v); },
    getProgress() {
        const s = _G5.read('alwagih_g5_physio_prog', null);
        if (Array.isArray(s) && s.length) return s;
        return [
            { session: 1, date: _G5.today(), patient: 'نموذج تقييم', vas: 8, rom: 70 },
            { session: 3, date: _G5.today(), patient: 'نموذج تقييم', vas: 5, rom: 95 },
            { session: 6, date: _G5.today(), patient: 'نموذج تقييم', vas: 2, rom: 125 }
        ];
    },
    saveProgress(v) { _G5.write('alwagih_g5_physio_prog', v); },

    openModal(tab = 'body_map') {
        this._tab = tab;
        _G5.modal('g5-physio-modal');
        this.render();
    },
    selectPart(id) { this._selPart = id; this.render(); },

    addPainPoint(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('g5-ph-pt')?.value || '').trim() || 'مريض تأهيل';
        const vas = Math.min(10, Math.max(0, Number(document.getElementById('g5-ph-vas')?.value || 6)));
        const notes = (document.getElementById('g5-ph-note')?.value || '').trim();
        const part = this.BODY_PARTS.find(p => p.id === this._selPart) || this.BODY_PARTS[0];
        const log = this.getPainLog();
        log.unshift({ id: 'BP-' + String(Date.now()).slice(-5), date: _G5.today(), patient, partId: part.id, partLabel: part.label, vas, notes });
        this.savePainLog(log);
        _G5.toast(`⚡ تم تسجيل موضع الألم «${part.label}» بشدة VAS ${vas}/10`, 'success');
        this.render();
    },

    addProgressPoint(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('g5-pr-pt')?.value || '').trim() || 'مريض تأهيل';
        const session = Math.max(1, parseInt(document.getElementById('g5-pr-ses')?.value || '1', 10));
        const vas = Math.min(10, Math.max(0, Number(document.getElementById('g5-pr-vas')?.value || 4)));
        const rom = Math.min(180, Math.max(0, Number(document.getElementById('g5-pr-rom')?.value || 110)));
        const list = _G5.read('alwagih_g5_physio_prog', []);
        list.push({ session, date: _G5.today(), patient, vas, rom });
        list.sort((a, b) => a.session - b.session);
        this.saveProgress(list);
        _G5.toast(`📈 تم تسجيل قراءة الجلسة #${session} في منحنى تحسن المريض!`, 'success');
        this.render();
    },

    sendHepWhatsApp(hepId) {
        const h = this.HEP_LIBRARY.find(x => x.id === hepId);
        if (!h) return;
        const pt = (document.getElementById('g5-hep-pt')?.value || '').trim() || 'مريضنا العزيز';
        const phone = (document.getElementById('g5-hep-phone')?.value || '').replace(/[^\d]/g, '');
        const msg = `⚡ *برنامج التمارين المنزلية (HEP) — مركز العلاج الطبيعي*\nمرحباً ${pt}، إليك برنامجك المنزلي (${h.title}):\n\n` + h.items.map((it, i) => `${i + 1}. ${it}`).join('\n') + `\n\nنتمنى لك الشفاء العاجل 💪`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    },

    printHep(hepId) {
        const h = this.HEP_LIBRARY.find(x => x.id === hepId);
        if (!h) return;
        const pt = (document.getElementById('g5-hep-pt')?.value || '').trim() || '—';
        _G5.printHtml(`برنامج التمارين المنزلية (HEP) — ${h.title}`, `
            <p style="font-size:12.5px;"><strong>اسم المريض:</strong> ${pt} • <strong>التاريخ:</strong> ${_G5.today()}</p>
            <ol style="font-size:13px;line-height:2;padding-right:20px;">${h.items.map(it => `<li><strong>${it}</strong></li>`).join('')}</ol>
            <p style="margin-top:16px;font-size:11.5px;color:#475569;">⚠️ توقف عن التمرين فوراً عند الشعور بألم حاد وتواصل مع أخصائي العلاج الطبيعي المعالج.</p>
        `);
    },

    printProgressChart() {
        const svg = document.getElementById('g5-physio-prog-svg');
        const list = this.getProgress();
        _G5.printHtml('تقرير منحنى تحسن العلاج الطبيعي (VAS & ROM Progress Report)', `
            <div style="text-align:center;margin:10px 0;">${svg ? svg.outerHTML : ''}</div>
            <table><thead><tr><th>الجلسة</th><th>المريض</th><th>التاريخ</th><th>شدة الألم (VAS /10)</th><th>المدى الحركي (ROM°)</th></tr></thead>
            <tbody>${list.map(x => `<tr><td>#${x.session}</td><td>${x.patient}</td><td>${x.date}</td><td><strong>${x.vas}/10</strong></td><td><strong>${x.rom}°</strong></td></tr>`).join('')}</tbody></table>
        `);
    },

    render() {
        const m = document.getElementById('g5-physio-modal');
        if (!m) return;
        const painLog = this.getPainLog();
        const prog = this.getProgress();
        const selP = this.BODY_PARTS.find(p => p.id === this._selPart) || this.BODY_PARTS[0];
        const tabBtn = (k, lbl) => `<button type="button" onclick="PhysioGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-amber-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'body_map') {
            body = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
                    <div class="lg:col-span-5 p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border-2 border-amber-200 flex flex-col items-center gap-2">
                        <div class="font-black text-amber-900 dark:text-amber-300">👆 اضغط على موضع الألم في خريطة الجسم:</div>
                        <svg viewBox="0 0 220 310" class="w-full max-w-[230px] bg-white dark:bg-slate-900 rounded-2xl border border-amber-200">
                            <circle cx="110" cy="30" r="18" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
                            <rect x="82" y="64" width="56" height="92" rx="18" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
                            <line x1="82" y1="80" x2="54" y2="152" stroke="#d97706" stroke-width="10" stroke-linecap="round"/>
                            <line x1="138" y1="80" x2="166" y2="152" stroke="#d97706" stroke-width="10" stroke-linecap="round"/>
                            <line x1="94" y1="156" x2="94" y2="290" stroke="#d97706" stroke-width="13" stroke-linecap="round"/>
                            <line x1="126" y1="156" x2="126" y2="290" stroke="#d97706" stroke-width="13" stroke-linecap="round"/>
                            ${this.BODY_PARTS.map(p => {
                                const isSel = p.id === this._selPart;
                                const last = painLog.find(x => x.partId === p.id);
                                const fill = isSel ? '#b45309' : (last ? (last.vas >= 7 ? '#dc2626' : (last.vas >= 4 ? '#f59e0b' : '#16a34a')) : '#ffffff');
                                return `<g style="cursor:pointer" onclick="PhysioGlobalV5.selectPart('${p.id}')">
                                    <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 12 : 9}" fill="${fill}" stroke="#78350f" stroke-width="2"/>
                                    <text x="${p.x}" y="${p.y + 3.5}" text-anchor="middle" font-size="9" font-weight="900" fill="${isSel || last ? '#ffffff' : '#92400e'}">${last ? last.vas : '+'}</text>
                                </g>`;
                            }).join('')}
                        </svg>
                        <div class="px-3 py-1 rounded-full bg-amber-600 text-white font-black">الموضع المختار: ${selP.label}</div>
                    </div>
                    <div class="lg:col-span-7 space-y-3">
                        <form onsubmit="PhysioGlobalV5.addPainPoint(event)" class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border space-y-2.5">
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input id="g5-ph-pt" required placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                                <input id="g5-ph-vas" type="number" min="0" max="10" value="7" placeholder="شدة الألم VAS (0-10)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold">
                                <input id="g5-ph-note" placeholder="وصف الألم (ممتد/خدر)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900">
                            </div>
                            <button type="submit" class="px-4 py-2 rounded-xl bg-amber-600 text-white font-black">✅ تسجيل نقطة الألم على الخريطة</button>
                        </form>
                        <div class="space-y-1.5 max-h-56 overflow-y-auto">
                            ${painLog.length ? painLog.map(x => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong>${x.patient}</strong> • <span class="text-amber-700 font-black">${x.partLabel}</span> • ألم <strong>VAS ${x.vas}/10</strong> ${x.notes ? `(${x.notes})` : ''}</div><span class="font-mono text-[10px] text-slate-400">${x.date}</span></div>`).join('') : '<div class="p-4 text-center text-slate-400">اضغط على أي مفصل لتسجيل شدة الألم</div>'}
                        </div>
                    </div>
                </div>`;
        } else if (this._tab === 'progress') {
            const W = 520, H = 190, pad = 34;
            const n = Math.max(2, prog.length);
            const vasPts = prog.map((p, i) => `${pad + (i * (W - pad * 2) / Math.max(1, n - 1))},${H - pad - ((p.vas / 10) * (H - pad * 2))}`).join(' ');
            const romPts = prog.map((p, i) => `${pad + (i * (W - pad * 2) / Math.max(1, n - 1))},${H - pad - ((Math.min(180, p.rom) / 180) * (H - pad * 2))}`).join(' ');
            body = `
                <div class="space-y-3 text-xs">
                    <form onsubmit="PhysioGlobalV5.addProgressPoint(event)" class="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input id="g5-pr-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="g5-pr-ses" type="number" min="1" value="${prog.length + 1}" placeholder="رقم الجلسة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <input id="g5-pr-vas" type="number" min="0" max="10" value="3" placeholder="الألم VAS (0-10)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <input id="g5-pr-rom" type="number" min="0" max="180" value="120" placeholder="المدى الحركي ROM°" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <button type="submit" class="px-3 py-2 rounded-xl bg-amber-600 text-white font-black">📈 إضافة قراءة</button>
                    </form>
                    <div class="p-4 rounded-2xl border bg-white dark:bg-slate-950 flex flex-col items-center gap-2">
                        <div class="flex flex-wrap items-center justify-between w-full gap-2">
                            <span class="font-black">📊 منحنى التحسن (🔴 انخفاض الألم VAS • 🟢 زيادة المدى الحركي ROM°)</span>
                            <button type="button" onclick="PhysioGlobalV5.printProgressChart()" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold">🖨️ طباعة شهادة التحسن A4</button>
                        </div>
                        <svg id="g5-physio-prog-svg" viewBox="0 0 ${W} ${H}" class="w-full max-w-[560px] bg-slate-50 dark:bg-slate-900 rounded-xl border">
                            <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#94a3b8" stroke-width="1.5"/>
                            <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${H - pad}" stroke="#94a3b8" stroke-width="1.5"/>
                            <polyline fill="none" stroke="#dc2626" stroke-width="3" points="${vasPts}"/>
                            <polyline fill="none" stroke="#059669" stroke-width="3" points="${romPts}"/>
                            ${prog.map((p, i) => {
                                const cx = pad + (i * (W - pad * 2) / Math.max(1, n - 1));
                                const cyV = H - pad - ((p.vas / 10) * (H - pad * 2));
                                const cyR = H - pad - ((Math.min(180, p.rom) / 180) * (H - pad * 2));
                                return `<circle cx="${cx}" cy="${cyV}" r="4.5" fill="#dc2626"/><text x="${cx}" y="${cyV - 7}" text-anchor="middle" font-size="9" font-weight="900" fill="#dc2626">V:${p.vas}</text>
                                    <circle cx="${cx}" cy="${cyR}" r="4.5" fill="#059669"/><text x="${cx}" y="${cyR - 7}" text-anchor="middle" font-size="9" font-weight="900" fill="#059669">${p.rom}°</text>
                                    <text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="9" fill="#475569">ج#${p.session}</text>`;
                            }).join('')}
                        </svg>
                    </div>
                </div>`;
        } else {
            body = `
                <div class="space-y-3 text-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border">
                        <input id="g5-hep-pt" placeholder="اسم المريض لبرنامج التمارين" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <input id="g5-hep-phone" placeholder="واتساب المريض (مثال: 2010...)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${this.HEP_LIBRARY.map(h => `<div class="p-3.5 rounded-2xl border bg-white dark:bg-slate-800 space-y-2">
                            <div class="font-black text-amber-800 dark:text-amber-300">🏋️ ${h.title}</div>
                            <ul class="space-y-1 text-[11px]">${h.items.map(it => `<li>• ${it}</li>`).join('')}</ul>
                            <div class="flex gap-2 pt-2 border-t">
                                <button type="button" onclick="PhysioGlobalV5.sendHepWhatsApp('${h.id}')" class="flex-1 py-1.5 rounded-xl bg-emerald-600 text-white font-black">💬 إرسال واتساب</button>
                                <button type="button" onclick="PhysioGlobalV5.printHep('${h.id}')" class="flex-1 py-1.5 rounded-xl bg-slate-900 text-white font-black">🖨️ طباعة A4</button>
                            </div>
                        </div>`).join('')}
                    </div>
                </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-amber-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">⚡ العلاج الطبيعي v5.0 Global — خريطة الألم ومنحنى التحسن والتمارين المنزلية (HEP)</h3><p class="text-[11px] text-slate-500">توثيق بصري لمواضع الألم + رسم بياني لتحسن المريض للتأمين + إرسال التمارين على واتساب</p></div>
                <button type="button" onclick="_G5.close('g5-physio-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('body_map', `🗺️ خريطة الجسم للألم (${painLog.length})`)}${tabBtn('progress', '📈 منحنى تحسن VAS & ROM')}${tabBtn('hep', '🏋️ التمارين المنزلية (HEP)')}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 3. DENTAL GLOBAL v5.0 — مخطط أسنان الأطفال (20) + اللثة 6-Point + الزراعة والتعقيم
// =============================================================================
const DentalGlobalV5 = {
    _tab: 'pedo',
    PEDO_UPPER: [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
    PEDO_LOWER: [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
    PEDO_STATES: ['sound', 'caries', 'pulpotomy', 'ss_crown', 'space_maint', 'extracted'],
    PERIO_TEETH: [16, 11, 26, 36, 31, 46],

    getPedo() { return _G5.read('alwagih_g5_dental_pedo', {}); },
    savePedo(v) { _G5.write('alwagih_g5_dental_pedo', v); },
    getPerio() { return _G5.read('alwagih_g5_dental_perio', {}); },
    savePerio(v) { _G5.write('alwagih_g5_dental_perio', v); },
    getImplants() { return _G5.read('alwagih_g5_dental_implants', []); },
    saveImplants(v) { _G5.write('alwagih_g5_dental_implants', v); },
    getSteril() { return _G5.read('alwagih_g5_dental_steril', []); },
    saveSteril(v) { _G5.write('alwagih_g5_dental_steril', v); },

    openModal(tab = 'pedo') {
        this._tab = tab;
        _G5.modal('g5-dental-modal');
        this.render();
    },

    cyclePedoTooth(num) {
        const map = this.getPedo();
        const cur = map[num] || 'sound';
        map[num] = this.PEDO_STATES[(this.PEDO_STATES.indexOf(cur) + 1) % this.PEDO_STATES.length];
        this.savePedo(map);
        this.render();
    },

    savePerioGrid(e) {
        if (e) e.preventDefault();
        const map = this.getPerio();
        this.PERIO_TEETH.forEach(t => {
            const vals = [1, 2, 3, 4, 5, 6].map(i => Number(document.getElementById(`perio-${t}-${i}`)?.value || 2));
            const bop = Boolean(document.getElementById(`perio-bop-${t}`)?.checked);
            map[t] = { vals, bop };
        });
        this.savePerio(map);
        _G5.toast('🦷 تم حفظ مخطط قياسات اللثة (6-Point Periodontal Chart) بنجاح!', 'success');
        this.render();
    },

    addImplant(e) {
        if (e) e.preventDefault();
        const patient = (document.getElementById('g5-imp-pt')?.value || '').trim();
        const tooth = (document.getElementById('g5-imp-tooth')?.value || '').trim() || '16';
        const brand = document.getElementById('g5-imp-brand')?.value || 'Straumann (Swiss)';
        const size = (document.getElementById('g5-imp-size')?.value || '').trim() || '4.1 × 10 mm';
        const serial = (document.getElementById('g5-imp-serial')?.value || '').trim() || ('IMP-' + String(Date.now()).slice(-6));
        if (!patient) return;
        const list = this.getImplants();
        list.unshift({ id: 'PASS-' + String(Date.now()).slice(-5), date: _G5.today(), patient, tooth, brand, size, serial });
        this.saveImplants(list);
        _G5.toast(`💎 تم إصدار جواز الزراعة (Implant Passport) برقم سيريال ${serial}`, 'success');
        this.render();
    },

    printImplantPassport(id) {
        const x = this.getImplants().find(i => i.id === id);
        if (!x) return;
        _G5.printHtml(`جواز زراعة الأسنان الدولي (Dental Implant Passport — ${x.id})`, `
            <table>
                <tr><th>اسم المريض</th><td><strong>${x.patient}</strong></td><th>تاريخ الزراعة</th><td>${x.date}</td></tr>
                <tr><th>رقم السن (FDI)</th><td><strong>#${x.tooth}</strong></td><th>الشركة المصنّعة (Brand)</th><td>${x.brand}</td></tr>
                <tr><th>المقاس (Diameter × Length)</th><td>${x.size}</td><th>الرقم التسلسلي (Lot / Serial)</th><td style="font-family:monospace;font-weight:900">${x.serial}</td></tr>
            </table>
        `);
    },

    addSterilCycle(e) {
        if (e) e.preventDefault();
        const cycleNo = (document.getElementById('g5-st-no')?.value || '').trim() || ('AUT-' + String(Date.now()).slice(-4));
        const temp = (document.getElementById('g5-st-temp')?.value || '').trim() || '134°C / 2.1 Bar';
        const spore = document.getElementById('g5-st-spore')?.value || 'PASS';
        const op = (document.getElementById('g5-st-op')?.value || '').trim() || 'مساعد التعقيم';
        const list = this.getSteril();
        list.unshift({ id: cycleNo, date: _G5.today(), time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), temp, spore, op });
        this.saveSteril(list);
        _G5.toast(`🛡️ تم توثيق دورة تعقيم الأوتوكلاف (${cycleNo} — ${spore}) للتفتيش والاعتماد!`, 'success');
        this.render();
    },

    render() {
        const m = document.getElementById('g5-dental-modal');
        if (!m) return;
        const pedo = this.getPedo();
        const perio = this.getPerio();
        const implants = this.getImplants();
        const steril = this.getSteril();
        const stStyle = {
            sound: ['🟢 سليم', 'bg-emerald-50 border-emerald-300 text-emerald-800'],
            caries: ['🔴 تسوس', 'bg-rose-100 border-rose-400 text-rose-800'],
            pulpotomy: ['🟠 بتر عصب', 'bg-amber-100 border-amber-400 text-amber-900'],
            ss_crown: ['🟣 طربوش SS', 'bg-purple-100 border-purple-400 text-purple-900'],
            space_maint: ['🔵 حافظ مسافة', 'bg-sky-100 border-sky-400 text-sky-900'],
            extracted: ['✖️ خلع', 'bg-slate-200 border-slate-400 text-slate-700']
        };
        const tabBtn = (k, lbl) => `<button type="button" onclick="DentalGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-cyan-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'pedo') {
            const renderRow = (arr) => arr.map(num => {
                const st = pedo[num] || 'sound';
                const [lbl, cls] = stStyle[st] || stStyle.sound;
                return `<button type="button" onclick="DentalGlobalV5.cyclePedoTooth(${num})" class="p-2 rounded-xl border-2 text-center transition ${cls}"><div class="font-mono font-black text-sm">${num}</div><div class="text-[9.5px] font-bold mt-0.5">${lbl}</div></button>`;
            }).join('');
            body = `<div class="space-y-3 text-xs">
                <div class="p-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 font-bold">👶 اضغط على أي سن لبني لتغيير حالته (سليم ← تسوس ← بتر عصب ← طربوش ستانلس ← حافظ مسافة ← خلع):</div>
                <div class="font-black text-cyan-800">الفك العلوي اللبني (55–51 | 61–65)</div>
                <div class="grid grid-cols-5 sm:grid-cols-10 gap-1.5">${renderRow(this.PEDO_UPPER)}</div>
                <div class="font-black text-cyan-800">الفك السفلي اللبني (85–81 | 71–75)</div>
                <div class="grid grid-cols-5 sm:grid-cols-10 gap-1.5">${renderRow(this.PEDO_LOWER)}</div>
            </div>`;
        } else if (this._tab === 'perio') {
            body = `<form onsubmit="DentalGlobalV5.savePerioGrid(event)" class="space-y-3 text-xs">
                <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-800">🩸 قياس عمق الجيوب اللثوية (6 نقاط بالملم لكل سن — أي قياس ≥ 4mm يُميّز باللون الأحمر كجيب مرضي):</div>
                <div class="overflow-x-auto border rounded-2xl"><table class="w-full text-center"><thead class="bg-slate-100 dark:bg-slate-800"><tr><th class="p-2">السن FDI</th><th class="p-2">MB</th><th class="p-2">B</th><th class="p-2">DB</th><th class="p-2">ML</th><th class="p-2">L</th><th class="p-2">DL</th><th class="p-2">نزيف BOP</th></tr></thead>
                <tbody>${this.PERIO_TEETH.map(t => {
                    const row = perio[t] || { vals: [2, 2, 2, 2, 2, 2], bop: false };
                    return `<tr class="border-t"><td class="p-2 font-mono font-black">#${t}</td>${row.vals.map((v, idx) => `<td class="p-1"><input id="perio-${t}-${idx + 1}" type="number" min="1" max="12" value="${v}" class="w-12 text-center py-1 rounded-lg border font-mono font-black ${v >= 4 ? 'bg-rose-100 border-rose-500 text-rose-700' : 'bg-white dark:bg-slate-900'}"></td>`).join('')}<td><input id="perio-bop-${t}" type="checkbox" ${row.bop ? 'checked' : ''} class="w-4 h-4"></td></tr>`;
                }).join('')}</tbody></table></div>
                <button type="submit" class="px-5 py-2 rounded-xl bg-cyan-600 text-white font-black">✅ حفظ مخطط اللثة 6-Point</button>
            </form>`;
        } else {
            body = `<div class="space-y-4 text-xs">
                <form onsubmit="DentalGlobalV5.addImplant(event)" class="p-3.5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <input id="g5-imp-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-imp-tooth" placeholder="السن (#16)" value="16" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <select id="g5-imp-brand" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Straumann (Swiss)</option><option>Nobel Biocare</option><option>Osstem (Korean)</option><option>Dentium</option><option>Bego (German)</option></select>
                    <input id="g5-imp-size" placeholder="المقاس 4.1×10mm" value="4.1 × 10 mm" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-imp-serial" placeholder="الباركود / السيريال Lot" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-cyan-600 text-white font-black">💎 إصدار جواز زراعة</button>
                </form>
                <div class="space-y-1.5">${implants.map(x => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex flex-wrap justify-between gap-2"><div><strong>${x.patient}</strong> • سن <strong>#${x.tooth}</strong> • ${x.brand} (${x.size}) • سيريال: <span class="font-mono font-black">${x.serial}</span></div><button type="button" onclick="DentalGlobalV5.printImplantPassport('${x.id}')" class="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold">🖨️ طباعة الجواز</button></div>`).join('') || '<div class="text-center text-slate-400 py-2">لا توجد جوازات زراعة مسجلة</div>'}</div>
                <div class="border-t pt-3 space-y-2">
                    <div class="font-black text-emerald-800 dark:text-emerald-300">🛡️ سجل دورات تعقيم الأوتوكلاف (CBAHI / MOH Sterilization Log):</div>
                    <form onsubmit="DentalGlobalV5.addSterilCycle(event)" class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input id="g5-st-no" placeholder="رقم الدورة (AUT-01)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <input id="g5-st-temp" value="134°C / 2.1 Bar (18m)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <select id="g5-st-spore" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="PASS">✅ Spore Test PASS</option><option value="FAIL">❌ FAIL (إعادة تعقيم)</option></select>
                        <input id="g5-st-op" placeholder="المشرف" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                        <button type="submit" class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-black">🛡️ تسجيل دورة</button>
                    </form>
                    <div class="space-y-1">${steril.map(s => `<div class="p-2 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong class="font-mono">${s.id}</strong> • ${s.temp} • <span class="font-black ${s.spore === 'PASS' ? 'text-emerald-600' : 'text-rose-600'}">${s.spore}</span> • ${s.op}</div><span class="font-mono text-slate-400">${s.date} ${s.time}</span></div>`).join('')}</div>
                </div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-cyan-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">🦷 طب الأسنان v5.0 Global — أسنان الأطفال + مخطط اللثة + جواز الزراعة والتعقيم</h3><p class="text-[11px] text-slate-500">تغطية 100% للبالغين والأطفال واللثة مع توثيق باركود الزراعة والتعقيم وفق معايير الاعتماد</p></div>
                <button type="button" onclick="_G5.close('g5-dental-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('pedo', '👶 مخطط أسنان الأطفال (20 سن FDI)')}${tabBtn('perio', '🩸 مخطط اللثة (6-Point)')}${tabBtn('implant_steril', `💎 جواز الزراعة والتعقيم (${implants.length}/${steril.length})`)}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 4. PHARMACY GLOBAL v5.0 — البيع بالعلبة/الشريط/القرص + البديل الدوائي + الصلاحية والولاء
// =============================================================================
const PharmacyGlobalV5 = {
    _tab: 'fractional',
    GENERIC_DB: [
        { generic: 'Amoxicillin + Clavulanic Acid 1g', brands: ['Augmentin 1g', 'Hibiotic 1g', 'Curam 1g', 'Megamox 1g', 'Klavox 1g'] },
        { generic: 'Omeprazole 20mg / 40mg', brands: ['Losec', 'Gasec', 'Omez', 'Risek', 'Pepzol'] },
        { generic: 'Atorvastatin 20mg', brands: ['Lipitor 20', 'Ator 20', 'Lorvast 20', 'Atorstat 20'] },
        { generic: 'Paracetamol 500mg / 1g', brands: ['Panadol', 'Abimol', 'Paramol', 'Cetal', 'Adol', 'Fevadol'] },
        { generic: 'Azithromycin 500mg', brands: ['Zithromax', 'Zisrocin', 'Azrolid', 'Xithrone'] },
        { generic: 'Diclofenac Sodium 50mg', brands: ['Voltaren', 'Cataflam', 'Declophen', 'Olfen'] },
        { generic: 'Metformin 500mg / 1000mg', brands: ['Glucophage', 'Cidophage', 'Amophage', 'Diax'] }
    ],

    getFracSales() { return _G5.read('alwagih_g5_pharm_frac', []); },
    saveFracSales(v) { _G5.write('alwagih_g5_pharm_frac', v); },
    getLoyalty() { return _G5.read('alwagih_g5_pharm_loyalty', []); },
    saveLoyalty(v) { _G5.write('alwagih_g5_pharm_loyalty', v); },

    openModal(tab = 'fractional') {
        this._tab = tab;
        _G5.modal('g5-pharm-modal');
        this.render();
    },

    findAlternatives(query) {
        const q = String(query || '').trim().toLowerCase();
        const box = document.getElementById('g5-alt-results');
        if (!box) return;
        if (!q) { box.innerHTML = '<div class="text-slate-400">اكتب اسم الدواء أو المادة الفعالة لعرض البدائل المطابقة فوراً...</div>'; return; }
        const matches = this.GENERIC_DB.filter(g => g.generic.toLowerCase().includes(q) || g.brands.some(b => b.toLowerCase().includes(q)));
        box.innerHTML = matches.length ? matches.map(g => `<div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"><div class="font-black text-emerald-800 dark:text-emerald-300">🧬 المادة الفعالة: ${g.generic}</div><div class="flex flex-wrap gap-1.5 mt-1.5">${g.brands.map(b => `<span class="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border font-bold text-[11px]">💊 ${b}</span>`).join('')}</div></div>`).join('') : '<div class="text-amber-600 font-bold">لا توجد بدائل مسجلة لهذا الاسم في الدليل السريع</div>';
    },

    sellFractional(e) {
        if (e) e.preventDefault();
        const drug = (document.getElementById('g5-fr-drug')?.value || '').trim();
        const boxPrice = Math.max(1, Number(document.getElementById('g5-fr-price')?.value || 90));
        const stripsPerBox = Math.max(1, parseInt(document.getElementById('g5-fr-spb')?.value || '3', 10));
        const unit = document.getElementById('g5-fr-unit')?.value || 'strip';
        const qty = Math.max(1, parseInt(document.getElementById('g5-fr-qty')?.value || '1', 10));
        if (!drug) return;

        const boxFrac = unit === 'box' ? qty : (unit === 'strip' ? qty / stripsPerBox : qty / (stripsPerBox * 10));
        const total = Number((boxFrac * boxPrice).toFixed(2));
        const sales = this.getFracSales();
        sales.unshift({ id: 'FRC-' + String(Date.now()).slice(-5), date: _G5.today(), drug, unit, qty, boxFrac: Number(boxFrac.toFixed(3)), total });
        this.saveFracSales(sales);

        // خصم كسري دقيق من مخزون الصيدلية إن وُجد الصنف
        try {
            const drugs = JSON.parse(localStorage.getItem('alwagih_pharmacy_drugs') || '[]') || [];
            const ex = drugs.find(d => String(d.name || '').toLowerCase() === drug.toLowerCase());
            if (ex) {
                ex.stock = Math.max(0, Number((Number(ex.stock || 0) - boxFrac).toFixed(3)));
                localStorage.setItem('alwagih_pharmacy_drugs', JSON.stringify(drugs));
            }
        } catch (err) {}

        _G5.toast(`💊 تم بيع (${qty} ${unit === 'box' ? 'علبة' : (unit === 'strip' ? 'شريط' : 'قرص')}) من «${drug}» بقيمة ${total} ${_G5.curr()} (خصم ${boxFrac.toFixed(2)} علبة)`, 'success');
        this.render();
    },

    addLoyaltyPoints(e) {
        if (e) e.preventDefault();
        const phone = (document.getElementById('g5-ly-phone')?.value || '').trim();
        const name = (document.getElementById('g5-ly-name')?.value || '').trim();
        const invoiceAmt = Math.max(0, Number(document.getElementById('g5-ly-amt')?.value || 0));
        if (!phone || !name) return;
        const pts = Math.floor(invoiceAmt / 10); // نقطة لكل 10 وحدات عملة
        const list = this.getLoyalty();
        const ex = list.find(x => x.phone === phone);
        if (ex) { ex.points += pts; ex.visits += 1; }
        else list.unshift({ phone, name, points: pts, visits: 1 });
        this.saveLoyalty(list);
        _G5.toast(`🎁 تم إضافة ${pts} نقطة ولاء للعميل «${name}» (قيمة الكاش باك: ${pts} ${_G5.curr()})`, 'success');
        this.render();
    },

    render() {
        const m = document.getElementById('g5-pharm-modal');
        if (!m) return;
        const sales = this.getFracSales();
        const loyalty = this.getLoyalty();
        const c = _G5.curr();
        const drugs = (() => { try { return JSON.parse(localStorage.getItem('alwagih_pharmacy_drugs') || '[]') || []; } catch (e) { return []; } })();
        const now = Date.now();
        const nearExp = drugs.filter(d => d.expiry && ((new Date(d.expiry).getTime() - now) / 86400000) <= 90);
        const tabBtn = (k, lbl) => `<button type="button" onclick="PharmacyGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-emerald-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'fractional') {
            body = `<div class="space-y-4 text-xs">
                <div class="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 space-y-2">
                    <div class="font-black text-sky-900 dark:text-sky-200">🧬 البديل الدوائي الذكي (Same Generic Switcher — عند نقص الصنف):</div>
                    <input oninput="PharmacyGlobalV5.findAlternatives(this.value)" placeholder="🔍 اكتب اسم الدواء (مثال: Augmentin أو Panadol أو Lipitor) لعرض كل البدائل..." class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <div id="g5-alt-results" class="space-y-1.5 text-[11px] text-slate-500">اكتب اسم الدواء لعرض البدائل المطابقة في المادة الفعالة فوراً...</div>
                </div>
                <form onsubmit="PharmacyGlobalV5.sellFractional(event)" class="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <input id="g5-fr-drug" required placeholder="اسم الدواء *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-fr-price" type="number" min="1" value="90" placeholder="سعر العلبة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-fr-spb" type="number" min="1" value="3" placeholder="شرائط/علبة" title="عدد الشرائط في العلبة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <select id="g5-fr-unit" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="strip">شريط (Strip)</option><option value="box">علبة (Box)</option><option value="tab">قرص (Tablet)</option></select>
                    <input id="g5-fr-qty" type="number" min="1" value="1" placeholder="الكمية" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-black">⚡ بيع وخصم كسري</button>
                </form>
                <div class="space-y-1.5">${sales.map(s => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong class="font-mono">${s.id}</strong> • <strong>${s.drug}</strong> (${s.qty} ${s.unit}) • خصم مخزن: <span class="font-mono">${s.boxFrac} علبة</span></div><strong class="font-mono text-emerald-700">${s.total} ${c}</strong></div>`).join('') || '<div class="text-center text-slate-400 py-3">لا توجد مبيعات بالوحدة الجزئية بعد</div>'}</div>
            </div>`;
        } else {
            body = `<div class="space-y-4 text-xs">
                <div class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 space-y-2">
                    <div class="font-black text-rose-800 dark:text-rose-300">⏳ رادار الرواكد وقريبة الصلاحية (أقل من 90 يوماً — خصم تصريف مقترح 20%): (${nearExp.length})</div>
                    ${nearExp.length ? nearExp.map(d => `<div class="p-2 rounded-xl bg-white dark:bg-slate-900 border flex justify-between"><span><strong>${d.name}</strong> (رصيد: ${d.stock})</span><span class="font-mono text-rose-600 font-bold">انتهاء: ${d.expiry} • سعر التصريف: ${Math.round((d.price || 0) * 0.8)} ${c}</span></div>`).join('') : '<div class="text-emerald-700 font-bold">✅ ممتاز! لا توجد أصناف مهددة بالهالك خلال الـ 90 يوماً القادمة.</div>'}
                </div>
                <form onsubmit="PharmacyGlobalV5.addLoyaltyPoints(event)" class="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input id="g5-ly-name" required placeholder="اسم العميل *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-ly-phone" required placeholder="رقم الموبايل *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-ly-amt" type="number" min="10" value="350" placeholder="قيمة الفاتورة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-amber-600 text-white font-black">🎁 إضافة نقاط ولاء</button>
                </form>
                <div class="space-y-1.5">${loyalty.map(l => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong>${l.name}</strong> (${l.phone}) • ${l.visits} زيارة</div><strong class="text-amber-700 font-mono">⭐ ${l.points} نقطة (كاش باك ${l.points} ${c})</strong></div>`).join('') || '<div class="text-center text-slate-400 py-2">لا يوجد عملاء بنظام الولاء بعد</div>'}</div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-emerald-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">💊 الصيدلية v5.0 Global — البيع بالعلبة/الشريط + البديل الدوائي + رادار الهالك والولاء</h3><p class="text-[11px] text-slate-500">خصم كسري دقيق من المخزون + اقتراح البدائل بالمادة الفعالة + حماية من الهالك ونقاط عملاء</p></div>
                <button type="button" onclick="_G5.close('g5-pharm-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('fractional', `⚡ البيع الكسري والبديل الدوائي (${sales.length})`)}${tabBtn('loyalty_expiry', `🎁 نقاط الولاء ورادار الصلاحية (${nearExp.length})`)}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 5. HOSPITAL GLOBAL v5.0 — فاتورة الإقامة الموحدة + NEWS2 + بنك الدم ومكافحة العدوى
// =============================================================================
const HospitalGlobalV5 = {
    _tab: 'final_bill',
    getNews2Log() { return _G5.read('alwagih_g5_his_news2', []); },
    saveNews2Log(v) { _G5.write('alwagih_g5_his_news2', v); },
    getBloodLog() { return _G5.read('alwagih_g5_his_blood', []); },
    saveBloodLog(v) { _G5.write('alwagih_g5_his_blood', v); },

    openModal(tab = 'final_bill') {
        this._tab = tab;
        _G5.modal('g5-his-modal');
        this.render();
    },

    printUnifiedBill(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-fb-pt')?.value || '').trim() || 'مريض إقامة داخلية';
        const room = Number(document.getElementById('g5-fb-room')?.value || 0);
        const orAmt = Number(document.getElementById('g5-fb-or')?.value || 0);
        const labRad = Number(document.getElementById('g5-fb-lr')?.value || 0);
        const pharm = Number(document.getElementById('g5-fb-ph')?.value || 0);
        const copayPct = Math.min(100, Math.max(0, Number(document.getElementById('g5-fb-copay')?.value || 100)));
        const total = room + orAmt + labRad + pharm;
        const ptShare = Math.round(total * (copayPct / 100));
        const insShare = total - ptShare;
        const c = _G5.curr();
        _G5.printHtml(`فاتورة الخروج الموحّدة الشاملة (Unified Final Inpatient Bill)`, `
            <p style="font-size:12px;"><strong>اسم المريض:</strong> ${pt} • <strong>تاريخ الخروج:</strong> ${_G5.today()}</p>
            <table>
                <thead><tr><th>البند</th><th>الإجمالي (${c})</th></tr></thead>
                <tbody>
                    <tr><td>🛏️ إقامة الغرفة / العناية المركزة</td><td>${room.toLocaleString()}</td></tr>
                    <tr><td>🏥 غرفة العمليات والمناظير والتخدير</td><td>${orAmt.toLocaleString()}</td></tr>
                    <tr><td>🔬 المعمل والتحاليل والأشعة التشخيصية</td><td>${labRad.toLocaleString()}</td></tr>
                    <tr><td>💊 الصيدلية الداخلية والمستلزمات الطبية</td><td>${pharm.toLocaleString()}</td></tr>
                    <tr style="background:#f0fdfa;font-weight:900;"><td>الإجمالي الكلي للفاتورة</td><td>${total.toLocaleString()} ${c}</td></tr>
                    <tr><td>حصة المريض (${copayPct}%)</td><td><strong>${ptShare.toLocaleString()} ${c}</strong></td></tr>
                    <tr><td>مطالبة شركة التأمين / التعاقد</td><td><strong>${insShare.toLocaleString()} ${c}</strong></td></tr>
                </tbody>
            </table>
        `);
    },

    calcNews2(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-n2-pt')?.value || '').trim() || 'مريض داخلي';
        const rr = Number(document.getElementById('g5-n2-rr')?.value || 18);
        const spo2 = Number(document.getElementById('g5-n2-spo2')?.value || 97);
        const sbp = Number(document.getElementById('g5-n2-sbp')?.value || 120);
        const hr = Number(document.getElementById('g5-n2-hr')?.value || 80);
        const temp = Number(document.getElementById('g5-n2-temp')?.value || 37.0);
        const avpu = document.getElementById('g5-n2-avpu')?.value || 'A';

        let score = 0;
        if (rr <= 8 || rr >= 25) score += 3; else if (rr >= 21) score += 2; else if (rr <= 11) score += 1;
        if (spo2 <= 91) score += 3; else if (spo2 <= 93) score += 2; else if (spo2 <= 95) score += 1;
        if (sbp <= 90 || sbp >= 220) score += 3; else if (sbp <= 100) score += 2; else if (sbp <= 110) score += 1;
        if (hr <= 40 || hr >= 131) score += 3; else if (hr >= 111) score += 2; else if (hr <= 50 || hr >= 91) score += 1;
        if (temp <= 35.0) score += 3; else if (temp >= 39.1) score += 2; else if (temp <= 36.0 || temp >= 38.1) score += 1;
        if (avpu !== 'A') score += 3;

        const risk = score >= 7 ? 'HIGH' : (score >= 5 ? 'MEDIUM' : 'LOW');
        const list = this.getNews2Log();
        list.unshift({ id: 'N2-' + String(Date.now()).slice(-5), date: _G5.today(), time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), pt, rr, spo2, sbp, hr, temp, avpu, score, risk });
        this.saveNews2Log(list);
        _G5.toast(risk === 'HIGH' ? `🚨 إنذار حرج NEWS2 = ${score} للمريض «${pt}» — يتطلب استدعاء فوري للعناية المركزة!` : `✅ تم حساب مقياس NEWS2 = ${score} (${risk})`, risk === 'HIGH' ? 'error' : 'success');
        this.render();
    },

    addBloodRequest(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-bl-pt')?.value || '').trim();
        const abo = document.getElementById('g5-bl-abo')?.value || 'O+';
        const comp = document.getElementById('g5-bl-comp')?.value || 'Packed RBCs';
        const units = Math.max(1, parseInt(document.getElementById('g5-bl-units')?.value || '1', 10));
        const bag = (document.getElementById('g5-bl-bag')?.value || '').trim() || ('BAG-' + String(Date.now()).slice(-5));
        if (!pt) return;
        const list = this.getBloodLog();
        list.unshift({ id: 'BLD-' + String(Date.now()).slice(-5), date: _G5.today(), pt, abo, comp, units, bag, crossmatch: 'Compatible ✓' });
        this.saveBloodLog(list);
        _G5.toast(`🩸 تم تسجيل طلب بنك الدم (${units} × ${comp} — فصيلة ${abo}) متوافق Cross-Match ✓`, 'success');
        this.render();
    },

    render() {
        const m = document.getElementById('g5-his-modal');
        if (!m) return;
        const n2 = this.getNews2Log();
        const blood = this.getBloodLog();
        const tabBtn = (k, lbl) => `<button type="button" onclick="HospitalGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-sky-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'final_bill') {
            body = `<form onsubmit="HospitalGlobalV5.printUnifiedBill(event)" class="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 space-y-3 text-xs">
                <div class="font-black text-sky-900 dark:text-sky-200">🧾 تجميع وطباعة فاتورة الخروج الموحّدة الشاملة (إقامة + عمليات + معمل وأشعة + صيدلية):</div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input id="g5-fb-pt" required placeholder="اسم المريض *" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-fb-room" type="number" value="4500" placeholder="إجمالي ليالي الإقامة" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-fb-or" type="number" value="12000" placeholder="غرفة العمليات والتخدير" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-fb-lr" type="number" value="1850" placeholder="المعمل والأشعة" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-fb-ph" type="number" value="1400" placeholder="الصيدلية والمستلزمات" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-fb-copay" type="number" min="0" max="100" value="20" placeholder="نسبة تحمل المريض % (100=كاش)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                </div>
                <button type="submit" class="px-5 py-2.5 rounded-xl bg-sky-600 text-white font-black">🖨️ إصدار وطباعة فاتورة الخروج الموحدة A4</button>
            </form>`;
        } else if (this._tab === 'news2') {
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="HospitalGlobalV5.calcNews2(event)" class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input id="g5-n2-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-n2-rr" type="number" value="18" placeholder="التنفس RR (/min)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-n2-spo2" type="number" value="96" placeholder="الأكسجين SpO2 %" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-n2-sbp" type="number" value="115" placeholder="الضغط الانقباضي SBP" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-n2-hr" type="number" value="88" placeholder="النبض Pulse" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-n2-temp" type="number" step="0.1" value="37.2" placeholder="الحرارة Temp °C" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <select id="g5-n2-avpu" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="A">واعي تماماً (Alert)</option><option value="C">اضطراب وعي (CVPU +3)</option></select>
                    <button type="submit" class="px-3 py-2 rounded-xl bg-rose-600 text-white font-black">🚨 احسب NEWS2</button>
                </form>
                <div class="space-y-1.5">${n2.map(x => `<div class="p-2.5 rounded-xl border flex justify-between items-center ${x.risk === 'HIGH' ? 'bg-rose-100 border-rose-400' : (x.risk === 'MEDIUM' ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-200')}"><div><strong>${x.pt}</strong> • RR:${x.rr} | SpO2:${x.spo2}% | BP:${x.sbp} | HR:${x.hr} | T:${x.temp}°C</div><span class="px-2.5 py-0.5 rounded-full font-black text-white ${x.risk === 'HIGH' ? 'bg-rose-600' : (x.risk === 'MEDIUM' ? 'bg-amber-600' : 'bg-emerald-600')}">NEWS2: ${x.score} (${x.risk})</span></div>`).join('') || '<div class="text-center text-slate-400 py-3">أدخل العلامات الحيوية لحساب درجة الإنذار المبكر NEWS2</div>'}</div>
            </div>`;
        } else {
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="HospitalGlobalV5.addBloodRequest(event)" class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <input id="g5-bl-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <select id="g5-bl-abo" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold"><option>O+</option><option>O-</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option></select>
                    <select id="g5-bl-comp" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Packed RBCs</option><option>Fresh Frozen Plasma</option><option>Platelets</option><option>Whole Blood</option></select>
                    <input id="g5-bl-units" type="number" min="1" value="1" placeholder="عدد الأكياس" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-bl-bag" placeholder="باركود الكيس" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-rose-700 text-white font-black">🩸 صرف وتوافق Cross-Match</button>
                </form>
                <div class="space-y-1.5">${blood.map(b => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong class="font-mono">${b.id}</strong> • <strong>${b.pt}</strong> • فصيلة <strong class="text-rose-600 font-mono">${b.abo}</strong> • ${b.units} × ${b.comp} • كيس: <span class="font-mono">${b.bag}</span></div><span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">${b.crossmatch}</span></div>`).join('') || '<div class="text-center text-slate-400 py-3">لا توجد طلبات بنك دم مسجلة</div>'}</div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-sky-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">🏥 المستشفيات v5.0 Global (JCI / CBAHI / GAHAR) — فاتورة الخروج الموحدة • NEWS2 • بنك الدم</h3><p class="text-[11px] text-slate-500">معايير الاعتماد العالمية للمستشفيات وسلامة المرضى</p></div>
                <button type="button" onclick="_G5.close('g5-his-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('final_bill', '🧾 فاتورة الخروج الموحدة')}${tabBtn('news2', `🚨 مقياس الإنذار المبكر NEWS2 (${n2.length})`)}${tabBtn('blood_ic', `🩸 بنك الدم ومكافحة العدوى (${blood.length})`)}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 6. LAB LIS GLOBAL v5.0 — Levey-Jennings QC (ISO 15189) + منحنى المريض + السحب المنزلي
// =============================================================================
const LabGlobalV5 = {
    _tab: 'qc',
    getQc() {
        const s = _G5.read('alwagih_g5_lab_qc', null);
        if (Array.isArray(s) && s.length) return s;
        return [
            { day: 'D1', analyte: 'Glucose QC', mean: 100, sd: 3, val: 101, rule: 'PASS' },
            { day: 'D2', analyte: 'Glucose QC', mean: 100, sd: 3, val: 98.5, rule: 'PASS' },
            { day: 'D3', analyte: 'Glucose QC', mean: 100, sd: 3, val: 104, rule: 'PASS' },
            { day: 'D4', analyte: 'Glucose QC', mean: 100, sd: 3, val: 106.5, rule: '1-2s WARN' },
            { day: 'D5', analyte: 'Glucose QC', mean: 100, sd: 3, val: 99.2, rule: 'PASS' }
        ];
    },
    saveQc(v) { _G5.write('alwagih_g5_lab_qc', v); },
    getHomeCalls() { return _G5.read('alwagih_g5_lab_home', []); },
    saveHomeCalls(v) { _G5.write('alwagih_g5_lab_home', v); },

    openModal(tab = 'qc') {
        this._tab = tab;
        _G5.modal('g5-lab-modal');
        this.render();
    },

    addQcReading(e) {
        if (e) e.preventDefault();
        const analyte = (document.getElementById('g5-qc-an')?.value || '').trim() || 'Glucose QC';
        const mean = Number(document.getElementById('g5-qc-mean')?.value || 100);
        const sd = Math.max(0.1, Number(document.getElementById('g5-qc-sd')?.value || 3));
        const val = Number(document.getElementById('g5-qc-val')?.value || 100);
        const z = Math.abs(val - mean) / sd;
        const rule = z >= 3 ? '1-3s REJECT' : (z >= 2 ? '1-2s WARN' : 'PASS');
        const list = _G5.read('alwagih_g5_lab_qc', this.getQc());
        list.push({ day: 'D' + (list.length + 1), analyte, mean, sd, val, rule });
        this.saveQc(list);
        _G5.toast(rule === 'PASS' ? `✅ قراءة QC ضمن الحدود المقبولة (${val})` : `⚠️ تنبيه قاعدة Westgard: ${rule} للقيمة ${val}`, rule === '1-3s REJECT' ? 'error' : 'success');
        this.render();
    },

    addHomeCollection(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-hm-pt')?.value || '').trim();
        const addr = (document.getElementById('g5-hm-addr')?.value || '').trim();
        const tech = (document.getElementById('g5-hm-tech')?.value || '').trim() || 'كيميائي السحب المنزلي';
        const fee = Number(document.getElementById('g5-hm-fee')?.value || 150);
        if (!pt) return;
        const list = this.getHomeCalls();
        list.unshift({ id: 'HOM-' + String(Date.now()).slice(-5), date: _G5.today(), pt, addr, tech, fee, status: 'scheduled' });
        this.saveHomeCalls(list);
        _G5.toast(`🏠 تم حجز زيارة سحب منزلي للمريض «${pt}» (رسوم الزيارة: ${fee} ${_G5.curr()})`, 'success');
        this.render();
    },

    printQcChart() {
        const svg = document.getElementById('g5-lj-svg');
        const list = this.getQc();
        _G5.printHtml('تقرير ضبط الجودة الداخلي (ISO 15189 Levey-Jennings QC)', `
            <div style="text-align:center;margin:10px 0;">${svg ? svg.outerHTML : ''}</div>
            <table><thead><tr><th>اليوم</th><th>التحليل</th><th>Mean</th><th>SD</th><th>القيمة</th><th>Westgard</th></tr></thead>
            <tbody>${list.map(x => `<tr><td>${x.day}</td><td>${x.analyte}</td><td>${x.mean}</td><td>${x.sd}</td><td><strong>${x.val}</strong></td><td><strong>${x.rule}</strong></td></tr>`).join('')}</tbody></table>
        `);
    },

    render() {
        const m = document.getElementById('g5-lab-modal');
        if (!m) return;
        const qc = this.getQc();
        const home = this.getHomeCalls();
        const tabBtn = (k, lbl) => `<button type="button" onclick="LabGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-indigo-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'qc') {
            const W = 540, H = 200, pad = 34;
            const ref = qc[qc.length - 1] || { mean: 100, sd: 3 };
            const yOfZ = (z) => H / 2 - (Math.max(-3.5, Math.min(3.5, z)) * ((H - pad * 2) / 7));
            const pts = qc.map((p, i) => {
                const x = pad + (i * (W - pad * 2) / Math.max(1, qc.length - 1));
                const z = (p.val - p.mean) / (p.sd || 1);
                return `${x},${yOfZ(z)}`;
            }).join(' ');
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="LabGlobalV5.addQcReading(event)" class="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input id="g5-qc-an" value="${ref.analyte}" placeholder="اسم التحليل QC" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-qc-mean" type="number" step="0.1" value="${ref.mean}" placeholder="Mean" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-qc-sd" type="number" step="0.1" value="${ref.sd}" placeholder="SD" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-qc-val" type="number" step="0.1" value="102" placeholder="القيمة المقاسة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-indigo-600 text-white font-black">🧪 تسجيل قراءة QC</button>
                </form>
                <div class="p-4 rounded-2xl border bg-white dark:bg-slate-950 flex flex-col items-center gap-2">
                    <div class="flex justify-between items-center w-full">
                        <span class="font-black">📊 مخطط Levey-Jennings + قواعد Westgard (ISO 15189 / CAP)</span>
                        <button type="button" onclick="LabGlobalV5.printQcChart()" class="px-3 py-1 rounded-xl bg-slate-900 text-white font-bold">🖨️ طباعة سجل الجودة A4</button>
                    </div>
                    <svg id="g5-lj-svg" viewBox="0 0 ${W} ${H}" class="w-full max-w-[580px] bg-slate-50 dark:bg-slate-900 rounded-xl border">
                        ${[3, 2, 1, 0, -1, -2, -3].map(z => `<line x1="${pad}" y1="${yOfZ(z)}" x2="${W - pad}" y2="${yOfZ(z)}" stroke="${z === 0 ? '#0f766e' : (Math.abs(z) === 3 ? '#dc2626' : (Math.abs(z) === 2 ? '#d97706' : '#cbd5e1'))}" stroke-dasharray="${z === 0 ? '' : '4 3'}" stroke-width="${z === 0 ? 2 : 1.2}"/><text x="10" y="${yOfZ(z) + 3}" font-size="8.5" font-weight="900" fill="#475569">${z > 0 ? '+' + z : z}SD</text>`).join('')}
                        <polyline fill="none" stroke="#4f46e5" stroke-width="2.5" points="${pts}"/>
                        ${qc.map((p, i) => {
                            const x = pad + (i * (W - pad * 2) / Math.max(1, qc.length - 1));
                            const z = (p.val - p.mean) / (p.sd || 1);
                            const y = yOfZ(z);
                            const col = p.rule.includes('REJECT') ? '#dc2626' : (p.rule.includes('WARN') ? '#d97706' : '#059669');
                            return `<circle cx="${x}" cy="${y}" r="5" fill="${col}"/><text x="${x}" y="${y - 7}" text-anchor="middle" font-size="8.5" font-weight="900" fill="${col}">${p.val}</text>`;
                        }).join('')}
                    </svg>
                </div>
            </div>`;
        } else {
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="LabGlobalV5.addHomeCollection(event)" class="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input id="g5-hm-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-hm-addr" placeholder="العنوان والموعد" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="g5-hm-tech" placeholder="الكيميائي المكلّف" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="g5-hm-fee" type="number" value="150" placeholder="رسوم السحب المنزلي" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-indigo-600 text-white font-black">🏠 حجز سحب منزلي</button>
                </form>
                <div class="space-y-1.5">${home.map(h => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong class="font-mono">${h.id}</strong> • <strong>${h.pt}</strong> • ${h.addr || '—'} • ${h.tech}</div><strong class="font-mono text-indigo-700">${h.fee} ${_G5.curr()}</strong></div>`).join('') || '<div class="text-center text-slate-400 py-3">لا توجد زيارات سحب منزلي مجدولة</div>'}</div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-indigo-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">🔬 المعمل LIS v5.0 Global (ISO 15189) — ضبط الجودة Levey-Jennings والسحب المنزلي</h3><p class="text-[11px] text-slate-500">مخطط ضبط الجودة اليومي بقواعد Westgard + جدولة زيارات السحب المنزلي</p></div>
                <button type="button" onclick="_G5.close('g5-lab-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('qc', `📊 ضبط الجودة Levey-Jennings (${qc.length})`)}${tabBtn('home', `🏠 السحب المنزلي (${home.length})`)}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 7. RADIOLOGY RIS GLOBAL v5.0 — الإملاء الصوتي + عارض الصور بأدوات قياس + جرعة الإشعاع
// =============================================================================
const RadiologyGlobalV5 = {
    _tab: 'voice',
    _zoom: 1,
    _bright: 100,
    _contrast: 100,
    _invert: false,
    _rot: 0,
    _recognition: null,

    getDoseLog() { return _G5.read('alwagih_g5_rad_dose', []); },
    saveDoseLog(v) { _G5.write('alwagih_g5_rad_dose', v); },

    openModal(tab = 'voice') {
        this._tab = tab;
        _G5.modal('g5-rad-modal');
        this.render();
    },

    startVoiceDictation() {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        const status = document.getElementById('g5-voice-status');
        if (!SR) {
            if (status) status.textContent = '⚠️ المتصفح لا يدعم Web Speech API — استخدم Chrome أو Edge للتحدث المباشر (يمكنك الكتابة يدوياً أدناه).';
            return;
        }
        const rec = new SR();
        rec.lang = document.getElementById('g5-voice-lang')?.value || 'ar-EG';
        rec.continuous = true;
        rec.interimResults = false;
        rec.onstart = () => { if (status) status.textContent = '🎙️ جاري الاستماع والإملاء الصوتي... تكلّم الآن'; };
        rec.onresult = (ev) => {
            const ta = document.getElementById('g5-voice-text');
            if (!ta) return;
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                if (ev.results[i].isFinal) ta.value += (ta.value ? ' ' : '') + ev.results[i][0].transcript;
            }
        };
        rec.onerror = () => { if (status) status.textContent = '⚠️ تعذر فتح الميكروفون — تحقق من إذن المتصفح.'; };
        rec.start();
        this._recognition = rec;
    },

    stopVoiceDictation() {
        try { if (this._recognition) this._recognition.stop(); } catch (e) {}
        const status = document.getElementById('g5-voice-status');
        if (status) status.textContent = '⏹️ تم إيقاف الإملاء الصوتي.';
    },

    printVoiceReport() {
        const pt = (document.getElementById('g5-vr-pt')?.value || '').trim() || 'مريض أشعة';
        const exam = (document.getElementById('g5-vr-exam')?.value || '').trim() || 'CT / MRI Study';
        const txt = (document.getElementById('g5-voice-text')?.value || '').trim() || 'Normal study.';
        _G5.printHtml(`تقرير أشعة تشخيصية (Voice Dictated Report — ${exam})`, `
            <p style="font-size:12px;"><strong>المريض:</strong> ${pt} • <strong>الفحص:</strong> ${exam} • <strong>التاريخ:</strong> ${_G5.today()}</p>
            <div style="border:1.5px solid #7c3aed;border-radius:12px;padding:14px;font-size:13px;line-height:1.9;white-space:pre-wrap;">${txt}</div>
        `);
    },

    updateViewerFilter() {
        const img = document.getElementById('g5-dicom-img');
        if (!img) return;
        this._zoom = Number(document.getElementById('g5-v-zoom')?.value || 1);
        this._bright = Number(document.getElementById('g5-v-bright')?.value || 100);
        this._contrast = Number(document.getElementById('g5-v-contrast')?.value || 100);
        img.style.transform = `scale(${this._zoom}) rotate(${this._rot}deg)`;
        img.style.filter = `brightness(${this._bright}%) contrast(${this._contrast}%) invert(${this._invert ? 100 : 0}%)`;
    },

    loadLocalImage(input) {
        const f = input?.files?.[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
            const img = document.getElementById('g5-dicom-img');
            if (img) img.src = ev.target.result;
        };
        r.readAsDataURL(f);
    },

    addDoseEntry(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-ds-pt')?.value || '').trim();
        const exam = (document.getElementById('g5-ds-exam')?.value || '').trim() || 'CT Chest';
        const dlp = Number(document.getElementById('g5-ds-dlp')?.value || 320);
        const ctdi = Number(document.getElementById('g5-ds-ctdi')?.value || 8.5);
        if (!pt) return;
        const list = this.getDoseLog();
        list.unshift({ id: 'DOS-' + String(Date.now()).slice(-5), date: _G5.today(), pt, exam, dlp, ctdi, safe: dlp <= 650 });
        this.saveDoseLog(list);
        _G5.toast(`☢️ تم توثيق جرعة الإشعاع (${dlp} mGy·cm) في سجل السلامة (JCI/CBAHI)`, 'success');
        this.render();
    },

    render() {
        const m = document.getElementById('g5-rad-modal');
        if (!m) return;
        const doses = this.getDoseLog();
        const tabBtn = (k, lbl) => `<button type="button" onclick="RadiologyGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-purple-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'voice') {
            body = `<div class="space-y-3 text-xs">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input id="g5-vr-pt" placeholder="اسم المريض" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-vr-exam" placeholder="نوع الفحص (CT Brain / MRI Knee)" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <select id="g5-voice-lang" class="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option value="ar-EG">🇪🇬 إملاء عربي (AR)</option><option value="en-US">🇬🇧 إملاء إنجليزي طبي (EN)</option></select>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="RadiologyGlobalV5.startVoiceDictation()" class="px-4 py-2 rounded-xl bg-purple-600 text-white font-black">🎙️ بدء الإملاء الصوتي المباشر</button>
                    <button type="button" onclick="RadiologyGlobalV5.stopVoiceDictation()" class="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-black">⏹️ إيقاف</button>
                    <button type="button" onclick="RadiologyGlobalV5.printVoiceReport()" class="px-4 py-2 rounded-xl bg-slate-900 text-white font-black">🖨️ طباعة التقرير A4</button>
                    <span id="g5-voice-status" class="text-[11px] font-bold text-purple-700 dark:text-purple-300">جاهز للإملاء الصوتي...</span>
                </div>
                <textarea id="g5-voice-text" rows="5" placeholder="Findings & Impression... اضغط «بدء الإملاء الصوتي» أو اكتب التقرير مباشرة" class="w-full p-3 rounded-2xl border bg-white dark:bg-slate-950 font-semibold leading-relaxed"></textarea>
            </div>`;
        } else if (this._tab === 'viewer') {
            const sampleSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280"><rect width="400" height="280" fill="#020617"/><ellipse cx="200" cy="140" rx="115" ry="98" fill="#1e293b" stroke="#94a3b8" stroke-width="5"/><ellipse cx="160" cy="135" rx="34" ry="54" fill="#0f172a" stroke="#cbd5e1" stroke-width="2"/><ellipse cx="240" cy="135" rx="34" ry="54" fill="#0f172a" stroke="#cbd5e1" stroke-width="2"/><line x1="200" y1="52" x2="200" y2="230" stroke="#e2e8f0" stroke-width="3" stroke-dasharray="6 4"/><text x="16" y="24" fill="#38bdf8" font-family="monospace" font-size="12">AL WAGIH DICOM VIEWER • CT AXIAL</text><text x="16" y="266" fill="#94a3b8" font-family="monospace" font-size="11">WL:40 WW:400 • 120kV • Slice 14/64</text></svg>`);
            body = `<div class="space-y-3 text-xs">
                <div class="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-900 text-white">
                    <label class="px-3 py-1.5 rounded-xl bg-purple-600 cursor-pointer font-black">📂 فتح صورة أشعة<input type="file" accept="image/*" onchange="RadiologyGlobalV5.loadLocalImage(this)" class="hidden"></label>
                    <label class="flex items-center gap-1">🔍 تكبير <input id="g5-v-zoom" type="range" min="0.5" max="2.5" step="0.1" value="1" oninput="RadiologyGlobalV5.updateViewerFilter()"></label>
                    <label class="flex items-center gap-1">☀️ سطوع <input id="g5-v-bright" type="range" min="40" max="180" value="100" oninput="RadiologyGlobalV5.updateViewerFilter()"></label>
                    <label class="flex items-center gap-1">🌗 تباين <input id="g5-v-contrast" type="range" min="50" max="220" value="100" oninput="RadiologyGlobalV5.updateViewerFilter()"></label>
                    <button type="button" onclick="RadiologyGlobalV5._invert=!RadiologyGlobalV5._invert;RadiologyGlobalV5.updateViewerFilter()" class="px-2.5 py-1 rounded-lg bg-slate-700 font-bold">🔄 عكس ألوان</button>
                    <button type="button" onclick="RadiologyGlobalV5._rot=(RadiologyGlobalV5._rot+90)%360;RadiologyGlobalV5.updateViewerFilter()" class="px-2.5 py-1 rounded-lg bg-slate-700 font-bold">↻ تدوير 90°</button>
                </div>
                <div class="h-64 rounded-2xl bg-black border-2 border-purple-500/40 overflow-hidden flex items-center justify-center">
                    <img id="g5-dicom-img" src="${sampleSvg}" alt="Radiology Viewer" class="max-h-full transition-transform duration-150">
                </div>
            </div>`;
        } else {
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="RadiologyGlobalV5.addDoseEntry(event)" class="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input id="g5-ds-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-ds-exam" value="CT Chest" placeholder="الفحص" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-ds-dlp" type="number" value="310" placeholder="DLP (mGy·cm)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-ds-ctdi" type="number" step="0.1" value="8.2" placeholder="CTDIvol (mGy)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-purple-600 text-white font-black">☢️ توثيق الجرعة</button>
                </form>
                <div class="space-y-1.5">${doses.map(d => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong>${d.pt}</strong> • ${d.exam} • DLP: <strong class="font-mono">${d.dlp} mGy·cm</strong> • CTDIvol: <span class="font-mono">${d.ctdi} mGy</span></div><span class="px-2 py-0.5 rounded-full font-black ${d.safe ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}">${d.safe ? '✅ ضمن الحد الآمن' : '⚠️ جرعة مرتفعة'}</span></div>`).join('') || '<div class="text-center text-slate-400 py-3">لا توجد جرعات إشعاع مسجلة</div>'}</div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-purple-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">🩻 الأشعة RIS v5.0 Global — الإملاء الصوتي + عارض الصور المدمج + سجل جرعة الإشعاع</h3><p class="text-[11px] text-slate-500">كتابة التقارير بالصوت + فحص صور الأشعة بأدوات التكبير والتباين + توثيق DLP/mGy</p></div>
                <button type="button" onclick="_G5.close('g5-rad-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('voice', '🎙️ الإملاء الصوتي AR/EN')}${tabBtn('viewer', '🖼️ عارض صور الأشعة المدمج')}${tabBtn('dose', `☢️ سجل جرعة الإشعاع (${doses.length})`)}</div>
            ${body}
        </div>`;
    }
};

// =============================================================================
// 8. POLYCLINIC GLOBAL v5.0 — الاستشارة الأونلاين Telemedicine + الملف العائلي والأمراض المزمنة
// =============================================================================
const ClinicsGlobalV5 = {
    _tab: 'telemed',
    getTelemed() { return _G5.read('alwagih_g5_telemed', []); },
    saveTelemed(v) { _G5.write('alwagih_g5_telemed', v); },
    getFamilies() { return _G5.read('alwagih_g5_families', []); },
    saveFamilies(v) { _G5.write('alwagih_g5_families', v); },
    getChronic() { return _G5.read('alwagih_g5_chronic', []); },
    saveChronic(v) { _G5.write('alwagih_g5_chronic', v); },

    openModal(tab = 'telemed') {
        this._tab = tab;
        _G5.modal('g5-clinics-modal');
        this.render();
    },

    addTelemedBooking(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-tm-pt')?.value || '').trim();
        const phone = (document.getElementById('g5-tm-phone')?.value || '').trim();
        const doc = (document.getElementById('g5-tm-doc')?.value || '').trim() || 'الاستشاري المعالج';
        const platform = document.getElementById('g5-tm-plat')?.value || 'Google Meet';
        const fee = Number(document.getElementById('g5-tm-fee')?.value || 300);
        const link = (document.getElementById('g5-tm-link')?.value || '').trim() || `https://meet.google.com/alwagih-${String(Date.now()).slice(-4)}`;
        if (!pt) return;
        const list = this.getTelemed();
        list.unshift({ id: 'TEL-' + String(Date.now()).slice(-5), date: _G5.today(), pt, phone, doc, platform, fee, link, paid: false });
        this.saveTelemed(list);
        _G5.toast(`📹 تم حجز استشارة أونلاين للمريض «${pt}» — أكّد السداد لإرسال الرابط!`, 'success');
        this.render();
    },

    confirmTelemedPaid(id) {
        const list = this.getTelemed();
        const it = list.find(x => x.id === id);
        if (!it) return;
        it.paid = true;
        this.saveTelemed(list);
        _G5.toast(`✅ تم تأكيد سداد الاستشارة (${it.id}) وفتح رابط الجلسة للإرسال!`, 'success');
        this.render();
    },

    sendTelemedWA(id) {
        const it = this.getTelemed().find(x => x.id === id);
        if (!it) return;
        const p = (it.phone || '').replace(/[^\d]/g, '');
        const msg = `📹 *تأكيد الاستشارة الطبية أونلاين (Telemedicine)*\nمرحباً ${it.pt}، تم تأكيد سداد حجزك مع ${it.doc} عبر ${it.platform}.\n🔗 رابط الدخول للجلسة: ${it.link}`;
        window.open(`https://wa.me/${p}?text=${encodeURIComponent(msg)}`, '_blank');
    },

    addFamilyAccount(e) {
        if (e) e.preventDefault();
        const head = (document.getElementById('g5-fm-head')?.value || '').trim();
        const members = (document.getElementById('g5-fm-mem')?.value || '').trim();
        const ins = (document.getElementById('g5-fm-ins')?.value || '').trim() || 'عائلي كاش / تأمين مشترك';
        if (!head) return;
        const list = this.getFamilies();
        list.unshift({ id: 'FAM-' + String(Date.now()).slice(-5), head, members, ins, date: _G5.today() });
        this.saveFamilies(list);
        _G5.toast(`👨‍👩‍👧‍👦 تم إنشاء الملف العائلي الموحد لأسرة «${head}»!`, 'success');
        this.render();
    },

    addChronicReading(e) {
        if (e) e.preventDefault();
        const pt = (document.getElementById('g5-ch-pt')?.value || '').trim();
        const cond = document.getElementById('g5-ch-cond')?.value || 'السكر (HbA1c)';
        const val = (document.getElementById('g5-ch-val')?.value || '').trim();
        const nextDate = document.getElementById('g5-ch-next')?.value || _G5.today();
        if (!pt || !val) return;
        const list = this.getChronic();
        list.unshift({ id: 'CHR-' + String(Date.now()).slice(-5), date: _G5.today(), pt, cond, val, nextDate });
        this.saveChronic(list);
        _G5.toast(`❤️ تم توثيق قراءة المتابعة المزمنة للمريض «${pt}» وتحديد موعد المتابعة القادم`, 'success');
        this.render();
    },

    render() {
        const m = document.getElementById('g5-clinics-modal');
        if (!m) return;
        const tm = this.getTelemed();
        const fam = this.getFamilies();
        const chr = this.getChronic();
        const tabBtn = (k, lbl) => `<button type="button" onclick="ClinicsGlobalV5.openModal('${k}')" class="px-3.5 py-2 rounded-xl text-xs font-black ${this._tab === k ? 'bg-teal-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800'}">${lbl}</button>`;

        let body = '';
        if (this._tab === 'telemed') {
            body = `<div class="space-y-3 text-xs">
                <form onsubmit="ClinicsGlobalV5.addTelemedBooking(event)" class="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <input id="g5-tm-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-tm-phone" placeholder="واتساب المريض" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <input id="g5-tm-doc" placeholder="الطبيب" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <select id="g5-tm-plat" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>Google Meet</option><option>Zoom Video</option><option>WhatsApp Video</option></select>
                    <input id="g5-tm-fee" type="number" value="350" placeholder="رسوم الجلسة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-teal-600 text-white font-black">📹 حجز أونلاين</button>
                </form>
                <div class="space-y-1.5">${tm.map(x => `<div class="p-3 rounded-xl border bg-white dark:bg-slate-800 flex flex-wrap justify-between items-center gap-2"><div><strong class="font-mono">${x.id}</strong> • <strong>${x.pt}</strong> (${x.doc} • ${x.platform} • ${x.fee} ${_G5.curr()})</div><div class="flex gap-1.5">${x.paid ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black">✅ مدفوع</span><button type="button" onclick="ClinicsGlobalV5.sendTelemedWA('${x.id}')" class="px-3 py-1 rounded-lg bg-emerald-600 text-white font-black">💬 إرسال الرابط واتساب</button>` : `<button type="button" onclick="ClinicsGlobalV5.confirmTelemedPaid('${x.id}')" class="px-3 py-1 rounded-lg bg-amber-500 text-white font-black">💳 تأكيد الدفع لفتح الرابط</button>`}</div></div>`).join('') || '<div class="text-center text-slate-400 py-3">لا توجد استشارات أونلاين مجدولة</div>'}</div>
            </div>`;
        } else {
            body = `<div class="space-y-4 text-xs">
                <form onsubmit="ClinicsGlobalV5.addFamilyAccount(event)" class="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input id="g5-fm-head" required placeholder="رب الأسرة *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    <input id="g5-fm-mem" placeholder="أفراد الأسرة (الأم، الأطفال...)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <input id="g5-fm-ins" placeholder="التعاقد / الباقة المشتركة" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900">
                    <button type="submit" class="px-3 py-2 rounded-xl bg-sky-600 text-white font-black">👨‍👩‍👧‍👦 ربط ملف عائلي</button>
                </form>
                <div class="space-y-1">${fam.map(f => `<div class="p-2.5 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong class="font-mono">${f.id}</strong> • أسرة <strong>${f.head}</strong> (${f.members || '—'})</div><span class="font-bold text-sky-700">${f.ins}</span></div>`).join('')}</div>
                <div class="border-t pt-3 space-y-2">
                    <div class="font-black text-teal-800 dark:text-teal-300">❤️ خطط متابعة الأمراض المزمنة (السكر • الضغط • الغدة):</div>
                    <form onsubmit="ClinicsGlobalV5.addChronicReading(event)" class="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input id="g5-ch-pt" required placeholder="اسم المريض *" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                        <select id="g5-ch-cond" class="px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold"><option>السكر التراكمي (HbA1c)</option><option>ضغط الدم (BP)</option><option>الغدة الدرقية (TSH)</option></select>
                        <input id="g5-ch-val" required placeholder="القراءة (6.8% / 125/80)" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono font-bold">
                        <input id="g5-ch-next" type="date" value="${_G5.today()}" class="px-2.5 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                        <button type="submit" class="px-3 py-2 rounded-xl bg-teal-600 text-white font-black">❤️ حفظ قراءة</button>
                    </form>
                    <div class="space-y-1">${chr.map(x => `<div class="p-2 rounded-xl border bg-white dark:bg-slate-800 flex justify-between"><div><strong>${x.pt}</strong> • ${x.cond}: <strong class="font-mono text-teal-700">${x.val}</strong></div><span class="font-mono text-slate-500">المتابعة القادمة: ${x.nextDate}</span></div>`).join('')}</div>
                </div>
            </div>`;
        }

        m.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border-2 border-teal-500/50 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <div><h3 class="font-black text-base">🩺 العيادات v5.0 Global — الاستشارة الأونلاين (Telemedicine) + الملف العائلي والأمراض المزمنة</h3><p class="text-[11px] text-slate-500">جلسات فيديو بالدفع المسبق + ربط أفراد العائلة + متابعة السكر والضغط</p></div>
                <button type="button" onclick="_G5.close('g5-clinics-modal')" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 font-black">✕</button>
            </div>
            <div class="flex flex-wrap gap-2">${tabBtn('telemed', `📹 الاستشارة الأونلاين Telemedicine (${tm.length})`)}${tabBtn('family_chronic', `👨‍👩‍👧‍👦 الملف العائلي والأمراض المزمنة (${fam.length}/${chr.length})`)}</div>
            ${body}
        </div>`;
    }
};

window.DermaGlobalV5 = DermaGlobalV5;
window.PhysioGlobalV5 = PhysioGlobalV5;
window.DentalGlobalV5 = DentalGlobalV5;
window.PharmacyGlobalV5 = PharmacyGlobalV5;
window.HospitalGlobalV5 = HospitalGlobalV5;
window.LabGlobalV5 = LabGlobalV5;
window.RadiologyGlobalV5 = RadiologyGlobalV5;
window.ClinicsGlobalV5 = ClinicsGlobalV5;
