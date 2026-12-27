/**
 * محرك التوثيق السريري المتقدم وبوابة الحجز الأونلاين (Clinical Pro Engine v4.19)
 * يشمل:
 * 1. توثيق SOAP Notes القياسي (Subjective / Objective + Auto-BMI & Vitals / Assessment + ICD-10 / Plan) + طباعة تقرير سريري A4 ثنائي اللغة
 * 2. مقارنة صور قبل وبعد العلاج (Before & After Interactive Slider) بضغط تلقائي للصور على Canvas وأرشفة بملف المريض وطباعة A4
 * 3. بوستر QR ورابط الحجز الأونلاين المباشر للمرضى (بديل عمولات Vezeeta / Clinido)
 */

const ClinicalPro = {
    SOAP_KEY: 'alwagih_soap_notes_v1',
    PHOTOS_KEY: 'alwagih_before_after_v1',

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _getActiveDoctorPatientCtx() {
        if (typeof DoctorApp !== 'undefined' && DoctorApp.activeAppointment) {
            const a = DoctorApp.activeAppointment;
            return {
                patientName: a.patient ? a.patient.full_name : (a.patient_name || ''),
                patientId: (DoctorApp.getActivePatientId ? DoctorApp.getActivePatientId(a) : a.patient_id) || a.booking_code || '',
                patientPhone: a.patient ? a.patient.phone : (a.patient_phone || ''),
                doctorName: DoctorApp.currentDoctor?.full_name || a.exam_doctor || a.doctor_name || ''
            };
        }
        if (typeof DentistApp !== 'undefined' && DentistApp.activePatient) {
            const p = DentistApp.activePatient;
            return {
                patientName: p.patient_name || p.name || '',
                patientId: p.patient_id || p.id || '',
                patientPhone: p.patient_phone || p.phone || '',
                doctorName: 'طبيب الأسنان'
            };
        }
        return { patientName: '', patientId: '', patientPhone: '', doctorName: '' };
    },

    // =========================================================================
    // 1. حاسبة BMI والعلامات الحيوية + توثيق SOAP Notes القياسي
    // =========================================================================
    computeBMI(weightKg, heightCm) {
        const w = Number(weightKg);
        const hCm = Number(heightCm);
        if (!w || !hCm || w <= 0 || hCm <= 40) return { bmi: null, labelAr: '—', labelEn: '—', color: 'slate' };
        const hM = hCm / 100;
        const bmi = Math.round((w / (hM * hM)) * 10) / 10;
        if (bmi < 18.5) return { bmi, labelAr: 'نحافة', labelEn: 'Underweight', color: 'sky' };
        if (bmi < 25) return { bmi, labelAr: 'وزن طبيعي مثالي', labelEn: 'Normal', color: 'emerald' };
        if (bmi < 30) return { bmi, labelAr: 'زيادة وزن', labelEn: 'Overweight', color: 'amber' };
        return { bmi, labelAr: 'سمنة (تحتاج متابعة)', labelEn: 'Obese', color: 'rose' };
    },

    getSoapNotes() {
        try {
            const raw = localStorage.getItem(this._k(this.SOAP_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        return [];
    },

    saveSoapNotes(list) {
        try { localStorage.setItem(this._k(this.SOAP_KEY), JSON.stringify(list)); } catch (e) {}
        return list;
    },

    addSoapNote(payload) {
        const pName = String(payload.patientName || '').trim();
        if (!pName) return null;
        const bmiInfo = this.computeBMI(payload.weightKg, payload.heightCm);
        const now = new Date();
        const rec = {
            id: 'soap_' + Date.now(),
            date: now.toISOString().split('T')[0],
            time: now.toTimeString().slice(0, 5),
            patientName: pName,
            patientId: String(payload.patientId || '').trim() || '—',
            doctorName: String(payload.doctorName || '').trim() || 'الطبيب المعالج',
            vitals: {
                bp: String(payload.bp || '').trim(),
                hr: String(payload.hr || '').trim(),
                temp: String(payload.temp || '').trim(),
                spo2: String(payload.spo2 || '').trim(),
                sugar: String(payload.sugar || '').trim(),
                weightKg: payload.weightKg ? Number(payload.weightKg) : null,
                heightCm: payload.heightCm ? Number(payload.heightCm) : null,
                bmi: bmiInfo.bmi,
                bmiLabelAr: bmiInfo.labelAr,
                bmiLabelEn: bmiInfo.labelEn
            },
            subjective: String(payload.subjective || '').trim(),
            objective: String(payload.objective || '').trim(),
            assessment: String(payload.assessment || '').trim(),
            plan: String(payload.plan || '').trim()
        };
        const list = this.getSoapNotes();
        list.unshift(rec);
        this.saveSoapNotes(list);
        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'soap_note_created',
                entity: 'emr',
                entityId: rec.id,
                summary: `توثيق سريري SOAP للمريض ${rec.patientName} (BMI: ${rec.vitals.bmi || '—'})`
            });
        }
        return rec;
    },

    deleteSoapNote(id) {
        const next = this.getSoapNotes().filter(x => x.id !== id);
        this.saveSoapNotes(next);
        this._renderSoapHistory();
        return next;
    },

    openSoapModal(ctxInput = null) {
        const ctx = ctxInput || this._getActiveDoctorPatientCtx();
        document.getElementById('alwagih-soap-modal')?.remove();

        const m = document.createElement('div');
        m.id = 'alwagih-soap-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 border-2 border-indigo-300 dark:border-indigo-800 shadow-2xl flex flex-col max-h-[94vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center text-xl shadow">📋</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">التوثيق السريري القياسي (SOAP Notes) + حاسبة BMI والعلامات الحيوية</h3>
                            <p class="text-[11px] text-slate-500">المعيار المعتمد في مستشفيات ومراكز الخليج — مع ربط أكواد ICD-10 وطباعة تقرير طبي ثنائي اللغة A4</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-soap-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div class="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <form onsubmit="ClinicalPro._submitSoapForm(event)" class="lg:col-span-7 space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                                <label class="block font-bold mb-1">اسم المريض *</label>
                                <input type="text" id="soap-p-name" required value="${String(ctx.patientName || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">رقم الملف (ID)</label>
                                <input type="text" id="soap-p-id" value="${String(ctx.patientId || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">الطبيب المعالج</label>
                                <input type="text" id="soap-doc" value="${String(ctx.doctorName || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            </div>
                        </div>

                        <!-- العلامات الحيوية + حاسبة BMI التلقائية -->
                        <div class="p-3 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="font-black text-sky-900 dark:text-sky-200">💓 العلامات الحيوية (Vitals) وحاسبة BMI التلقائية:</span>
                                <span id="soap-bmi-badge" class="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-sky-300 font-mono font-black text-[11px] text-sky-800">BMI: —</span>
                            </div>
                            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <input type="text" id="soap-bp" placeholder="الضغط (120/80)" class="px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center">
                                <input type="number" id="soap-hr" placeholder="النبض (bpm)" class="px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center">
                                <input type="number" step="0.1" id="soap-temp" placeholder="الحرارة (°C)" class="px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center">
                                <input type="number" id="soap-spo2" placeholder="الأكسجين %" class="px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center">
                                <input type="number" id="soap-sugar" placeholder="السكر (mg/dL)" class="px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center">
                                <input type="number" step="0.5" id="soap-weight" oninput="ClinicalPro._updateSoapBmiPreview()" placeholder="الوزن (كجم)" class="px-2.5 py-1.5 rounded-xl border border-teal-400 bg-white dark:bg-slate-900 font-mono font-bold text-center">
                                <input type="number" step="0.5" id="soap-height" oninput="ClinicalPro._updateSoapBmiPreview()" placeholder="الطول (سم)" class="px-2.5 py-1.5 rounded-xl border border-teal-400 bg-white dark:bg-slate-900 font-mono font-bold text-center">
                            </div>
                        </div>

                        <div class="space-y-2">
                            <div>
                                <label class="block font-black text-indigo-800 dark:text-indigo-300 mb-1">S — الشكوى الرئيسية والتاريخ المرضي (Subjective):</label>
                                <textarea id="soap-s" rows="2" placeholder="ما يشتكي منه المريض ومدته..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></textarea>
                            </div>
                            <div>
                                <label class="block font-black text-sky-800 dark:text-sky-300 mb-1">O — نتائج الفحص السريري (Objective):</label>
                                <textarea id="soap-o" rows="2" placeholder="نتائج الفحص البدني والملاحظات السريرية..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></textarea>
                            </div>
                            <div>
                                <div class="flex items-center justify-between mb-1">
                                    <label class="font-black text-purple-800 dark:text-purple-300">A — التقييم والتشخيص القياسي (Assessment + ICD-10):</label>
                                    <button type="button" onclick="if(typeof ClinicalStandards!=='undefined') ClinicalStandards.openIcd10Modal(function(it){ var el=document.getElementById('soap-a'); if(el) el.value=(el.value?el.value+'\\n':'')+'['+it.code+'] '+it.ar+' ('+it.en+')'; })" class="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 font-black text-[10px]">🧬 إدراج كود ICD-10</button>
                                </div>
                                <textarea id="soap-a" rows="2" placeholder="التشخيص المبدئي والنهائي مع كود ICD-10..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></textarea>
                            </div>
                            <div>
                                <label class="block font-black text-emerald-800 dark:text-emerald-300 mb-1">P — خطة العلاج والمتابعة (Plan):</label>
                                <textarea id="soap-p" rows="2" placeholder="الأدوية، الجلسات، التحاليل المطلوبة، وموعد المتابعة..." class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"></textarea>
                            </div>
                        </div>

                        <button type="submit" class="btn-press w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow">💾 حفظ توثيق SOAP في ملف المريض</button>
                    </form>

                    <!-- أرشيف توثيقات SOAP السابقة -->
                    <div class="lg:col-span-5 flex flex-col space-y-2">
                        <div class="font-black text-slate-700 dark:text-slate-200">📂 سجل توثيقات SOAP المحفوظة:</div>
                        <div id="soap-history-box" class="flex-1 overflow-y-auto space-y-2 max-h-[540px]"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderSoapHistory();
    },

    _updateSoapBmiPreview() {
        const w = document.getElementById('soap-weight')?.value;
        const h = document.getElementById('soap-height')?.value;
        const res = this.computeBMI(w, h);
        const badge = document.getElementById('soap-bmi-badge');
        if (badge) {
            badge.textContent = res.bmi ? `BMI: ${res.bmi} — ${res.labelAr} (${res.labelEn})` : 'BMI: —';
        }
    },

    _submitSoapForm(e) {
        if (e) e.preventDefault();
        const rec = this.addSoapNote({
            patientName: document.getElementById('soap-p-name')?.value,
            patientId: document.getElementById('soap-p-id')?.value,
            doctorName: document.getElementById('soap-doc')?.value,
            bp: document.getElementById('soap-bp')?.value,
            hr: document.getElementById('soap-hr')?.value,
            temp: document.getElementById('soap-temp')?.value,
            spo2: document.getElementById('soap-spo2')?.value,
            sugar: document.getElementById('soap-sugar')?.value,
            weightKg: document.getElementById('soap-weight')?.value,
            heightCm: document.getElementById('soap-height')?.value,
            subjective: document.getElementById('soap-s')?.value,
            objective: document.getElementById('soap-o')?.value,
            assessment: document.getElementById('soap-a')?.value,
            plan: document.getElementById('soap-p')?.value
        });
        if (rec) {
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم حفظ التوثيق السريري SOAP للمريض (${rec.patientName}) بنجاح!`, 'success');
            this._renderSoapHistory();
        }
    },

    _renderSoapHistory() {
        const box = document.getElementById('soap-history-box');
        if (!box) return;
        const list = this.getSoapNotes();
        if (list.length === 0) {
            box.innerHTML = `<div class="p-6 text-center text-slate-400 rounded-2xl border border-dashed">لا توجد توثيقات SOAP محفوظة بعد</div>`;
            return;
        }
        box.innerHTML = list.map(s => `
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <strong class="text-slate-900 dark:text-white">${s.patientName} <span class="text-[10px] font-mono text-indigo-600">(${s.date})</span></strong>
                    <div class="flex items-center gap-1">
                        <button type="button" onclick="ClinicalPro.printSoapReport('${s.id}')" class="px-2 py-1 rounded-lg bg-slate-900 text-white font-black text-[10px]">🖨️ تقرير A4</button>
                        <button type="button" onclick="ClinicalPro.deleteSoapNote('${s.id}')" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold text-[10px]">🗑️</button>
                    </div>
                </div>
                <div class="text-[10px] font-mono text-sky-700">BP: ${s.vitals.bp || '—'} • HR: ${s.vitals.hr || '—'} • BMI: ${s.vitals.bmi || '—'} ${s.vitals.bmi ? '(' + s.vitals.bmiLabelAr + ')' : ''}</div>
                ${s.assessment ? `<div class="text-[11px] font-bold text-purple-800 dark:text-purple-300">A: ${s.assessment}</div>` : ''}
                ${s.plan ? `<div class="text-[11px] text-emerald-800 dark:text-emerald-300">P: ${s.plan}</div>` : ''}
            </div>
        `).join('');
    },

    printSoapReport(id) {
        const s = this.getSoapNotes().find(x => x.id === id);
        if (!s) return;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي', centerNameEn: 'Al Wagih Medical Center', address: '—', phone: '—' };
        const html = `
        <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;background:#fff;color:#0f172a;border:2px solid #4f46e5;border-radius:14px;font-family:'Segoe UI',Tahoma,sans-serif;font-size:12.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #4f46e5;padding-bottom:10px;margin-bottom:12px;">
                <div>
                    <div style="font-size:18px;font-weight:900;color:#3730a3;">${center.centerName}</div>
                    <div style="font-size:12px;font-weight:700;color:#475569;">${center.centerNameEn || ''} • 📞 ${center.phone}</div>
                </div>
                <div style="text-align:left;">
                    <div style="padding:4px 12px;background:#eef2ff;border:1.5px solid #c7d2fe;border-radius:8px;font-weight:900;color:#3730a3;">تقرير سريري قياسي / Clinical SOAP Note</div>
                    <div style="font-family:monospace;font-size:11px;margin-top:4px;">${s.date} ${s.time}</div>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;margin-bottom:12px;">
                <div><strong>المريض / Patient:</strong> ${s.patientName} (${s.patientId})</div>
                <div><strong>الطبيب / Physician:</strong> ${s.doctorName}</div>
                <div style="grid-column:1 / -1;font-family:monospace;font-size:11.5px;">
                    <strong>Vitals:</strong> BP: ${s.vitals.bp || '—'} | HR: ${s.vitals.hr || '—'} | Temp: ${s.vitals.temp || '—'} | SpO2: ${s.vitals.spo2 || '—'}% | Weight: ${s.vitals.weightKg || '—'}kg | Height: ${s.vitals.heightCm || '—'}cm | <strong>BMI: ${s.vitals.bmi || '—'} (${s.vitals.bmiLabelEn})</strong>
                </div>
            </div>
            <div style="space-y:10px;line-height:1.85;">
                <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;"><strong>S — Subjective / الشكوى:</strong><br>${s.subjective || '—'}</div>
                <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;"><strong>O — Objective / الفحص السريري:</strong><br>${s.objective || '—'}</div>
                <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;background:#faf5ff;"><strong>A — Assessment (ICD-10) / التشخيص:</strong><br>${s.assessment || '—'}</div>
                <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;background:#f0fdf4;"><strong>P — Plan / خطة العلاج:</strong><br>${s.plan || '—'}</div>
            </div>
        </div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`تقرير SOAP — ${s.patientName}`, html, '', 'A4');
        }
    },

    // =========================================================================
    // 2. مقارنة صور قبل وبعد العلاج (Before & After Photo Comparator)
    // =========================================================================
    getBeforeAfterPairs() {
        try {
            const raw = localStorage.getItem(this._k(this.PHOTOS_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        return [];
    },

    saveBeforeAfterPairs(list) {
        try { localStorage.setItem(this._k(this.PHOTOS_KEY), JSON.stringify(list)); } catch (e) {}
        return list;
    },

    _compressImageFile(file, maxW = 760) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const scale = Math.min(1, maxW / (img.width || maxW));
                    const w = Math.round(img.width * scale);
                    const h = Math.round(img.height * scale);
                    const c = document.createElement('canvas');
                    c.width = w; c.height = h;
                    c.getContext('2d').drawImage(img, 0, 0, w, h);
                    resolve(c.toDataURL('image/jpeg', 0.78));
                };
                img.onerror = reject;
                img.src = ev.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    addBeforeAfterPair({ patientName, procedure, beforeDate, afterDate, beforeDataUrl, afterDataUrl, notes = '' }) {
        if (!patientName || !beforeDataUrl || !afterDataUrl) return null;
        const rec = {
            id: 'ba_' + Date.now(),
            patientName: String(patientName).trim(),
            procedure: String(procedure || 'متابعة حالة').trim(),
            beforeDate: beforeDate || new Date().toISOString().split('T')[0],
            afterDate: afterDate || new Date().toISOString().split('T')[0],
            beforeDataUrl,
            afterDataUrl,
            notes: String(notes || '').trim(),
            createdAt: new Date().toISOString()
        };
        const list = this.getBeforeAfterPairs();
        list.unshift(rec);
        this.saveBeforeAfterPairs(list);
        return rec;
    },

    deleteBeforeAfterPair(id) {
        const next = this.getBeforeAfterPairs().filter(x => x.id !== id);
        this.saveBeforeAfterPairs(next);
        this._renderBeforeAfterGallery();
        return next;
    },

    _baBeforeTemp: '',
    _baAfterTemp: '',

    openBeforeAfterModal(ctxInput = null) {
        const ctx = ctxInput || this._getActiveDoctorPatientCtx();
        this._baBeforeTemp = '';
        this._baAfterTemp = '';
        document.getElementById('alwagih-before-after-modal')?.remove();

        const today = new Date().toISOString().split('T')[0];
        const m = document.createElement('div');
        m.id = 'alwagih-before-after-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 border-2 border-teal-300 dark:border-teal-800 shadow-2xl flex flex-col max-h-[94vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center text-xl shadow">📸</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">مقارنة صور قبل وبعد العلاج (Before & After Interactive Slider)</h3>
                            <p class="text-[11px] text-slate-500">مثالي لعيادات التجميل والجلدية والليزر والأسنان والعلاج الطبيعي — مع شريط سحب تفاعلي وطباعة A4</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-before-after-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <form onsubmit="ClinicalPro._submitBeforeAfterForm(event)" class="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end shrink-0">
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">اسم المريض *</label>
                        <input type="text" id="ba-p-name" required value="${String(ctx.patientName || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">الإجراء / الجلسة *</label>
                        <input type="text" id="ba-proc" required placeholder="مثال: تبييض أسنان / ليزر / تأهيل" class="w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-bold">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">📷 صورة قبل العلاج (Before) *</label>
                        <input type="file" id="ba-before-file" accept="image/*" onchange="ClinicalPro._onPickBaPhoto('before', this)" class="w-full text-[11px] bg-white dark:bg-slate-900 p-1.5 rounded-xl border">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">✨ صورة بعد العلاج (After) *</label>
                        <input type="file" id="ba-after-file" accept="image/*" onchange="ClinicalPro._onPickBaPhoto('after', this)" class="w-full text-[11px] bg-white dark:bg-slate-900 p-1.5 rounded-xl border">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">تاريخ قبل</label>
                        <input type="date" id="ba-before-date" value="${today}" class="w-full px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">تاريخ بعد</label>
                        <input type="date" id="ba-after-date" value="${today}" class="w-full px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900 font-mono">
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block font-bold mb-1">ملاحظات الطبيب</label>
                        <input type="text" id="ba-notes" placeholder="تقييم التحسن..." class="w-full px-2.5 py-1.5 rounded-xl border bg-white dark:bg-slate-900">
                    </div>
                    <div class="sm:col-span-3">
                        <button type="submit" class="btn-press w-full py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">💾 حفظ وعرض المقارنة</button>
                    </div>
                </form>

                <div id="ba-gallery-box" class="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderBeforeAfterGallery();
    },

    async _onPickBaPhoto(side, input) {
        const file = input?.files?.[0];
        if (!file) return;
        try {
            const url = await this._compressImageFile(file);
            if (side === 'before') this._baBeforeTemp = url;
            else this._baAfterTemp = url;
        } catch (e) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ تعذر قراءة الصورة المختارة', 'error');
        }
    },

    _submitBeforeAfterForm(e) {
        if (e) e.preventDefault();
        if (!this._baBeforeTemp || !this._baAfterTemp) {
            if (typeof Utils !== 'undefined') Utils.showToast('📸 يرجى اختيار صورتي قبل العلاج وبعد العلاج أولاً', 'warning');
            return;
        }
        const rec = this.addBeforeAfterPair({
            patientName: document.getElementById('ba-p-name')?.value,
            procedure: document.getElementById('ba-proc')?.value,
            beforeDate: document.getElementById('ba-before-date')?.value,
            afterDate: document.getElementById('ba-after-date')?.value,
            beforeDataUrl: this._baBeforeTemp,
            afterDataUrl: this._baAfterTemp,
            notes: document.getElementById('ba-notes')?.value
        });
        if (rec) {
            this._baBeforeTemp = '';
            this._baAfterTemp = '';
            if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ مقارنة قبل وبعد بنجاح — اسحب الشريط للمقارنة التفاعلية!', 'success');
            this._renderBeforeAfterGallery();
        }
    },

    _renderBeforeAfterGallery() {
        const box = document.getElementById('ba-gallery-box');
        if (!box) return;
        const list = this.getBeforeAfterPairs();
        if (list.length === 0) {
            box.innerHTML = `<div class="md:col-span-2 p-8 text-center text-slate-400 rounded-2xl border border-dashed">لا توجد صور مقارنة قبل/بعد محفوظة بعد — ارفع صورتين من النموذج بالأعلى لتجربة شريط المقارنة التفاعلي</div>`;
            return;
        }
        box.innerHTML = list.map(item => `
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <div>
                        <strong class="text-slate-900 dark:text-white">${item.patientName} — ${item.procedure}</strong>
                        <div class="text-[10px] font-mono text-slate-500">قبل: ${item.beforeDate} • بعد: ${item.afterDate}</div>
                    </div>
                    <div class="flex items-center gap-1">
                        <button type="button" onclick="ClinicalPro.printBeforeAfter('${item.id}')" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-black text-[10px]">🖨️ A4</button>
                        <button type="button" onclick="ClinicalPro.deleteBeforeAfterPair('${item.id}')" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 font-bold text-[10px]">🗑️</button>
                    </div>
                </div>
                <!-- Interactive Before/After Slider -->
                <div class="relative w-full h-56 rounded-2xl overflow-hidden border border-teal-300 bg-slate-900 select-none" dir="ltr">
                    <img src="${item.afterDataUrl}" alt="After" class="absolute inset-0 w-full h-full object-cover">
                    <div id="ba-clip-${item.id}" class="absolute inset-0 overflow-hidden" style="width:50%;border-right:3px solid #14b8a6;">
                        <img src="${item.beforeDataUrl}" alt="Before" class="w-full h-full object-cover max-w-none" style="width:200%;">
                    </div>
                    <span class="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[10px] font-black">قبل / Before</span>
                    <span class="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-teal-600/85 text-white text-[10px] font-black">بعد / After</span>
                </div>
                <div class="flex items-center gap-2" dir="ltr">
                    <span class="text-[10px] font-bold text-slate-500">Before</span>
                    <input type="range" min="0" max="100" value="50" oninput="var c=document.getElementById('ba-clip-${item.id}'); if(c){ c.style.width=this.value+'%'; var im=c.querySelector('img'); if(im) im.style.width=(this.value>0?(10000/this.value):100)+'%'; }" class="flex-1 accent-teal-600 cursor-pointer">
                    <span class="text-[10px] font-bold text-teal-700">After</span>
                </div>
                ${item.notes ? `<div class="text-[11px] text-slate-600 dark:text-slate-300">📝 ${item.notes}</div>` : ''}
            </div>
        `).join('');
    },

    printBeforeAfter(id) {
        const item = this.getBeforeAfterPairs().find(x => x.id === id);
        if (!item) return;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي', phone: '—' };
        const html = `
        <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;border:2px solid #0d9488;border-radius:16px;font-family:'Segoe UI',Tahoma,sans-serif;">
            <h2 style="margin:0 0 6px;color:#0f766e;">${center.centerName} — مقارنة قبل وبعد العلاج (Before & After)</h2>
            <div style="font-size:12px;color:#475569;margin-bottom:14px;">المريض: <strong>${item.patientName}</strong> • الإجراء: <strong>${item.procedure}</strong></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                <div style="text-align:center;"><img src="${item.beforeDataUrl}" style="width:100%;max-height:320px;object-fit:cover;border-radius:12px;border:1.5px solid #cbd5e1;"><div style="margin-top:6px;font-weight:900;">قبل العلاج / Before (${item.beforeDate})</div></div>
                <div style="text-align:center;"><img src="${item.afterDataUrl}" style="width:100%;max-height:320px;object-fit:cover;border-radius:12px;border:1.5px solid #0d9488;"><div style="margin-top:6px;font-weight:900;color:#0f766e;">بعد العلاج / After (${item.afterDate})</div></div>
            </div>
            ${item.notes ? `<div style="margin-top:14px;padding:10px;background:#f8fafc;border-radius:10px;font-size:12px;"><strong>ملاحظات الطبيب:</strong> ${item.notes}</div>` : ''}
        </div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`مقارنة قبل وبعد — ${item.patientName}`, html, '', 'A4');
        }
    },

    // =========================================================================
    // 3. بوستر QR ورابط الحجز الأونلاين المباشر للمرضى (Zero Vezeeta Commissions)
    // =========================================================================
    getOnlineBookingUrl() {
        const origin = (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.origin))
            ? window.location.origin
            : 'https://al-wagih-clinic.vercel.app';
        return `${origin}/book.html`;
    },

    openOnlineBookingPosterModal() {
        document.getElementById('alwagih-online-booking-poster-modal')?.remove();
        const url = this.getOnlineBookingUrl();
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي', centerNameEn: 'Al Wagih Medical Center', address: '—', phone: '—' };
        const qrSvg = (typeof RegionalTax !== 'undefined' && RegionalTax.renderQrSvg) ? RegionalTax.renderQrSvg(url, 180) : '';

        const m = document.createElement('div');
        m.id = 'alwagih-online-booking-poster-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-5 sm:p-6 border-2 border-sky-300 dark:border-sky-800 shadow-2xl space-y-4 text-xs text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-teal-500 text-white flex items-center justify-center text-xl shadow">🌐</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">رابط وبوستر الحجز الأونلاين المباشر لمرضى المركز (QR)</h3>
                            <p class="text-[11px] text-slate-500">ضعه في إنستغرام وواتساب وجوجل ماب ومكتب الاستقبال — بدون أي عمولات منصات وسيطة!</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-online-booking-poster-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div id="ob-poster-preview" class="p-5 rounded-3xl bg-gradient-to-b from-teal-50 to-white dark:from-slate-800 dark:to-slate-950 border-2 border-teal-300 text-center space-y-3">
                    <div class="text-base font-black text-teal-800 dark:text-teal-300">${center.centerName}</div>
                    <div class="text-xs font-bold text-slate-500">${center.centerNameEn || ''}</div>
                    <div class="inline-block px-3.5 py-1 rounded-full bg-sky-600 text-white font-black text-xs">📱 امسح الكود واحجز موعدك أونلاين فوراً</div>
                    <div class="py-1">${qrSvg}</div>
                    <div class="font-mono text-xs font-black text-sky-700 dark:text-sky-300 break-all" dir="ltr">${url}</div>
                    <div class="text-[11px] text-slate-500">📍 ${center.address} • 📞 ${center.phone}</div>
                </div>

                <div class="flex flex-wrap justify-center gap-2">
                    <button type="button" onclick="navigator.clipboard?.writeText('${url}'); if(typeof Utils!=='undefined') Utils.showToast('📋 تم نسخ رابط الحجز الأونلاين!', 'success');" class="btn-press px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black shadow">📋 نسخ الرابط (لإنستغرام/واتساب)</button>
                    <a href="${url}" target="_blank" class="btn-press px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">🌐 فتح صفحة الحجز الآن</a>
                    <button type="button" onclick="ClinicalPro.printOnlineBookingPoster()" class="btn-press px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow">🖨️ طباعة بوستر QR (A4)</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    printOnlineBookingPoster() {
        const inner = document.getElementById('ob-poster-preview')?.innerHTML || '';
        if (inner && typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            const html = `<div dir="rtl" style="max-width:600px;margin:30px auto;padding:36px;border:3px solid #0d9488;border-radius:24px;text-align:center;font-family:'Segoe UI',Tahoma,sans-serif;line-height:1.9;">${inner}</div>`;
            Utils.openPrintPreview('بوستر الحجز الأونلاين بالـ QR', html, '', 'A4');
        }
    }
};

if (typeof window !== 'undefined') {
    window.ClinicalPro = ClinicalPro;
}
