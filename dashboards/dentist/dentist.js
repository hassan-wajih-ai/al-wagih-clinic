/**
 * منطق سيستم طبيب الأسنان المستقل بالكامل (Standalone Dentist Workstation v1.0)
 * - مخطط الأسنان التفاعلي 32 سن (FDI 11-48) والخطة العلاجية
 * - طلب أشعة (أسنان بانوراما/CBCT/ذروية + كافة أجهزة الأشعة)
 * - طلب علاج وروشتة دوائية (124+ دواء + اختصارات سريعة للأسنان)
 * - طلب معمل وتحاليل (200+ تحليل — يرسل تلقائياً لسيستم المعمل المستقل)
 * - طباعة كافة المطبوعات باسم المركز القابل للتعديل (الافتراضي: مركز فيزيو إكسبيرت)
 */

const DentistApp = {
    currentUser: null,
    activePatient: null,
    selectedTooth: null,
    selectedRadKeys: new Set(),
    selectedLabKeys: new Set(),
    rxItems: [],

    UPPER_TEETH: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
    LOWER_TEETH: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],

    TOOTH_STATUS_META: {
        sound: { label: 'سليم', badge: '🟢', cls: 'bg-emerald-50 border-emerald-300 text-emerald-800' },
        caries: { label: 'تسوس', badge: '🔴', cls: 'bg-rose-50 border-rose-400 text-rose-800' },
        composite: { label: 'حشو تجميلي', badge: '🔵', cls: 'bg-sky-50 border-sky-400 text-sky-800' },
        endo: { label: 'علاج عصب', badge: '🟠', cls: 'bg-amber-50 border-amber-400 text-amber-800' },
        crown: { label: 'تركيبة/طربوش', badge: '🟣', cls: 'bg-purple-50 border-purple-400 text-purple-800' },
        implant: { label: 'زراعة أسنان', badge: '💎', cls: 'bg-teal-50 border-teal-400 text-teal-800' },
        extracted: { label: 'خلع', badge: '✖️', cls: 'bg-slate-200 border-slate-400 text-slate-700 line-through' }
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _center() {
        return (typeof CenterBranding !== 'undefined')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي', centerNameEn: 'Al Wagih Medical Center', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
    },

    async init() {
        const authData = await Auth.protectRoute(['dentist', 'doctor', 'admin', 'superadmin']);
        if (!authData) return;

        this.currentUser = authData.profile;
        const nameEl = document.getElementById('user-display-name');
        if (nameEl) nameEl.textContent = this.currentUser.full_name || 'طبيب الأسنان';

        if (this.currentUser.role === 'admin' || this.currentUser.role === 'superadmin') {
            document.getElementById('dent-admin-back-btn')?.classList.remove('hidden');
        }

        this.populateDentalProceduresSelect();
        this.populateDrugsSelect();
        this.renderPatientsList();
        this.renderDentalChart();
        this.renderRadOptions();
        this.renderLabOptions();
        this.renderRadHistory();
        this.renderLabHistory();
        this.renderRxList();

        // اختيار أول مريض تلقائياً إن وجد
        const pts = this.getDentalPatients();
        if (pts.length > 0 && !this.activePatient) {
            this.selectPatient(pts[0].patient_id);
        }
    },

    switchTab(tab) {
        const tabs = ['chart', 'rad', 'rx', 'lab', 'report'];
        const colors = {
            chart: 'bg-cyan-600 text-white',
            rad: 'bg-indigo-600 text-white',
            rx: 'bg-purple-600 text-white',
            lab: 'bg-teal-600 text-white',
            report: 'bg-emerald-600 text-white'
        };
        tabs.forEach(t => {
            const el = document.getElementById(`dent-tab-${t}`);
            const btn = document.getElementById(`dent-tab-btn-${t}`);
            const active = t === tab;
            if (el) el.classList.toggle('hidden', !active);
            if (btn) {
                btn.className = active
                    ? `btn-press px-3.5 py-2 rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 ${colors[t]}`
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 flex items-center gap-1.5';
            }
        });
    },

    // =========================================================================
    // مرضى عيادة الأسنان (معزولون لكل فرع + قراءة من دليل المرضى للفرع)
    // =========================================================================
    getDentalPatients() {
        let localPts = [];
        try {
            const raw = localStorage.getItem(this._k('alwagih_dental_patients_v1'));
            if (raw) localPts = JSON.parse(raw) || [];
        } catch (e) {}

        // دمج مرضى دليل الفرع النشط
        const merged = new Map();
        localPts.forEach(p => merged.set(p.patient_id, p));
        if (typeof ClinicLists !== 'undefined' && ClinicLists.getPatientDirectory) {
            ClinicLists.getPatientDirectory().slice(0, 60).forEach(p => {
                if (!merged.has(p.patient_id)) {
                    merged.set(p.patient_id, {
                        patient_id: p.patient_id,
                        name: p.name,
                        phone: p.phone || '—',
                        age: '—',
                        created_at: new Date().toISOString().slice(0, 10)
                    });
                }
            });
        }
        return Array.from(merged.values());
    },

    addDentalPatient(e) {
        if (e) e.preventDefault();
        const name = document.getElementById('dent-new-pt-name')?.value?.trim() || '';
        const phone = document.getElementById('dent-new-pt-phone')?.value?.trim() || '—';
        const age = document.getElementById('dent-new-pt-age')?.value?.trim() || '—';
        if (!name) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال اسم المريض أولاً', 'warning');
            document.getElementById('dent-new-pt-name')?.focus();
            return;
        }

        const pid = (typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId)
            ? ClinicLists.getOrCreatePatientId(name, phone)
            : ('PID-' + Math.floor(2000 + Math.random() * 7999));

        const rec = { patient_id: pid, name, phone, age, created_at: new Date().toISOString().slice(0, 10) };
        let list = [];
        try {
            const raw = localStorage.getItem(this._k('alwagih_dental_patients_v1'));
            if (raw) list = JSON.parse(raw) || [];
        } catch (err) {}
        list = [rec, ...list.filter(p => p.patient_id !== pid)];
        localStorage.setItem(this._k('alwagih_dental_patients_v1'), JSON.stringify(list));

        document.getElementById('dent-quick-patient-form')?.reset();
        this.renderPatientsList();
        this.selectPatient(pid);
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم فتح ملف الأسنان للمريض ${name} (${pid})`, 'success');
    },

    renderPatientsList() {
        const box = document.getElementById('dent-patients-list');
        const badge = document.getElementById('dent-queue-count');
        if (!box) return;
        const q = (document.getElementById('dent-patient-search')?.value || '').toLowerCase().trim();
        let pts = this.getDentalPatients();
        if (q) {
            pts = pts.filter(p =>
                String(p.name || '').toLowerCase().includes(q) ||
                String(p.patient_id || '').toLowerCase().includes(q) ||
                String(p.phone || '').toLowerCase().includes(q)
            );
        }
        if (badge) badge.textContent = `${pts.length} مريض`;

        if (pts.length === 0) {
            box.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">لا يوجد مرضى مطابقون — سجّل مريض أسنان جديد من النموذج أعلاه</div>`;
            return;
        }

        box.innerHTML = pts.slice(0, 40).map(p => {
            const isSel = this.activePatient && this.activePatient.patient_id === p.patient_id;
            return `
                <button type="button" onclick="DentistApp.selectPatient('${p.patient_id}')" class="w-full text-right p-3 rounded-2xl border transition ${isSel ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/40 shadow-sm' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-cyan-300'}">
                    <div class="flex items-center justify-between gap-2">
                        <strong class="text-xs text-slate-900 dark:text-white">${p.name}</strong>
                        <span class="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-200">${p.patient_id}</span>
                    </div>
                    <div class="text-[10px] text-slate-500 mt-0.5 font-mono">📞 ${p.phone || '—'} ${p.age && p.age !== '—' ? '• السن: ' + p.age : ''}</div>
                </button>
            `;
        }).join('');
    },

    selectPatient(pid) {
        const pt = this.getDentalPatients().find(p => p.patient_id === pid);
        if (!pt) return;
        this.activePatient = pt;
        const n = document.getElementById('dent-active-pt-name');
        const idEl = document.getElementById('dent-active-pt-pid');
        const m = document.getElementById('dent-active-pt-meta');
        if (n) n.textContent = pt.name;
        if (idEl) idEl.textContent = pt.patient_id;
        if (m) m.textContent = `📞 ${pt.phone || '—'} • جاهز لتسجيل مخطط الأسنان وطلبات الأشعة والعلاج والمعمل`;
        this.renderPatientsList();
        this.renderDentalChart();
        this.renderPlanTable();
    },

    _requirePatient() {
        if (this.activePatient) return true;
        if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى اختيار مريض أو تسجيل مريض أسنان جديد أولاً', 'warning');
        return false;
    },

    // =========================================================================
    // 1. مخطط الأسنان التفاعلي (32 سن) والخطة العلاجية
    // =========================================================================
    _getDentalRecords() {
        try {
            const raw = localStorage.getItem(this._k('alwagih_dental_procedures'));
            if (raw) return JSON.parse(raw) || [];
        } catch (e) {}
        return [];
    },

    _saveDentalRecords(list) {
        try { localStorage.setItem(this._k('alwagih_dental_procedures'), JSON.stringify(list)); } catch (e) {}
    },

    populateDentalProceduresSelect() {
        const sel = document.getElementById('dent-tooth-proc');
        if (!sel) return;
        let procs = [];
        if (typeof CatalogManager !== 'undefined' && CatalogManager.getClinicProcedures) {
            procs = CatalogManager.getClinicProcedures().filter(p => p.specialty === 'dental' || String(p.name_ar || '').includes('سن') || String(p.name_ar || '').includes('حشو') || String(p.name_ar || '').includes('عصب') || String(p.name_ar || '').includes('خلع'));
        }
        if (procs.length === 0) {
            procs = [
                { name_ar: 'حشو تجميلي ضوئي (Composite Filling)', price: 600 },
                { name_ar: 'علاج عصب وحشو جذور (Endodontic Root Canal)', price: 1800 },
                { name_ar: 'تركيبة زيركون / طربوش (Zirconia Crown)', price: 3200 },
                { name_ar: 'خلع عادي / جراحي لضرس العقل', price: 700 },
                { name_ar: 'تنظيف جير وتلميع (Scaling & Polishing)', price: 500 },
                { name_ar: 'زراعة سن تيتانيوم كاملة (Dental Implant)', price: 11000 },
                { name_ar: 'تبييض أسنان بالليزر (Laser Whitening)', price: 2500 }
            ];
        }
        sel.innerHTML = procs.map(p => `<option value="${p.name_ar || p.name}" data-price="${p.price || 500}">${p.name_ar || p.name}</option>`).join('');
    },

    renderDentalChart() {
        const upperEl = document.getElementById('dent-arch-upper');
        const lowerEl = document.getElementById('dent-arch-lower');
        if (!upperEl || !lowerEl) return;

        const ptRecords = this.activePatient
            ? this._getDentalRecords().filter(r => r.patient_id === this.activePatient.patient_id)
            : [];

        const renderTooth = (num) => {
            const rec = ptRecords.find(r => Number(r.tooth_number) === num);
            const meta = this.TOOTH_STATUS_META[rec ? rec.status_key : 'sound'] || this.TOOTH_STATUS_META.sound;
            const isSel = this.selectedTooth === num;
            return `
                <button type="button" onclick="DentistApp.openToothEditor(${num})" class="p-1.5 rounded-xl border text-center transition hover:scale-105 ${meta.cls} ${isSel ? 'ring-2 ring-cyan-600' : ''}">
                    <div class="text-[10px]">${meta.badge}</div>
                    <div class="font-mono font-black text-[11px]">${num}</div>
                </button>
            `;
        };

        upperEl.innerHTML = this.UPPER_TEETH.map(renderTooth).join('');
        lowerEl.innerHTML = this.LOWER_TEETH.map(renderTooth).join('');
        this.renderPlanTable();
    },

    openToothEditor(toothNum) {
        if (!this._requirePatient()) return;
        this.selectedTooth = toothNum;
        const editor = document.getElementById('dent-tooth-editor');
        const title = document.getElementById('dent-tooth-editor-title');
        if (title) title.textContent = `🦷 تحديد حالة وإجراء السن رقم #${toothNum} — المريض: ${this.activePatient.name}`;
        if (editor) editor.classList.remove('hidden');
        this.renderDentalChart();
    },

    saveToothProcedure() {
        if (!this._requirePatient() || !this.selectedTooth) return;
        const statusKey = document.getElementById('dent-tooth-status')?.value || 'caries';
        const procSel = document.getElementById('dent-tooth-proc');
        const procName = procSel ? procSel.value : 'إجراء أسنان';
        const price = Number(procSel && procSel.options[procSel.selectedIndex]?.dataset?.price || 600);
        const notes = document.getElementById('dent-tooth-notes')?.value?.trim() || '';

        const list = this._getDentalRecords();
        const rec = {
            id: 'dnt_' + Date.now(),
            patient_id: this.activePatient.patient_id,
            patient_name: this.activePatient.name,
            tooth_number: this.selectedTooth,
            tooth_name: `سن #${this.selectedTooth}`,
            status_key: statusKey,
            status_label: (this.TOOTH_STATUS_META[statusKey] || {}).label || statusKey,
            procedure_name: procName,
            notes,
            cost: price,
            doctor_name: this.currentUser?.full_name || 'طبيب الأسنان',
            procedure_date: new Date().toISOString().slice(0, 10),
            status: 'completed'
        };
        const filtered = list.filter(x => !(x.patient_id === rec.patient_id && Number(x.tooth_number) === Number(rec.tooth_number)));
        filtered.unshift(rec);
        this._saveDentalRecords(filtered);

        document.getElementById('dent-tooth-editor')?.classList.add('hidden');
        if (document.getElementById('dent-tooth-notes')) document.getElementById('dent-tooth-notes').value = '';
        this.renderDentalChart();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم حفظ إجراء السن #${rec.tooth_number} (${procName})`, 'success');
    },

    deleteToothRecord(id) {
        this._saveDentalRecords(this._getDentalRecords().filter(x => x.id !== id));
        this.renderDentalChart();
    },

    renderPlanTable() {
        const tbody = document.getElementById('dent-plan-tbody');
        if (!tbody) return;
        const recs = this.activePatient
            ? this._getDentalRecords().filter(r => r.patient_id === this.activePatient.patient_id)
            : [];
        if (recs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">اضغط على أي سن في المخطط أعلاه لتسجيل التشخيص والخطة العلاجية</td></tr>`;
            return;
        }
        tbody.innerHTML = recs.map(r => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3 font-mono font-black text-cyan-700">#${r.tooth_number}</td>
                <td class="py-2.5 px-3"><strong class="text-slate-900 dark:text-white">${r.procedure_name}</strong><div class="text-[10px] text-slate-500">${r.status_label}</div></td>
                <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">${r.notes || '—'}</td>
                <td class="py-2.5 px-3 font-mono text-slate-500">${r.procedure_date}</td>
                <td class="py-2.5 px-3 text-center"><button type="button" onclick="DentistApp.deleteToothRecord('${r.id}')" class="text-rose-600 font-bold hover:underline">حذف</button></td>
            </tr>
        `).join('');
    },

    printDentalPlan() {
        if (!this._requirePatient()) return;
        const recs = this._getDentalRecords().filter(r => r.patient_id === this.activePatient.patient_id);
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML('خطة علاج طب وجراحة الأسنان', `المريض: ${this.activePatient.name} (${this.activePatient.patient_id})`) : '';
        const html = `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px;">
                    <thead><tr style="background:#ecfeff;"><th style="border:1px solid #cbd5e1;padding:8px;">رقم السن</th><th style="border:1px solid #cbd5e1;padding:8px;">الحالة</th><th style="border:1px solid #cbd5e1;padding:8px;">الإجراء العلاجي</th><th style="border:1px solid #cbd5e1;padding:8px;">ملاحظات</th></tr></thead>
                    <tbody>${recs.length ? recs.map(r => `<tr><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">#${r.tooth_number}</td><td style="border:1px solid #cbd5e1;padding:8px;">${r.status_label}</td><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${r.procedure_name}</td><td style="border:1px solid #cbd5e1;padding:8px;">${r.notes || '—'}</td></tr>`).join('') : '<tr><td colspan="4" style="border:1px solid #cbd5e1;padding:12px;text-align:center;">فحص أسنان عام — لا توجد إجراءات مسجلة</td></tr>'}</tbody>
                </table>
                <div style="margin-top:32px;display:flex;justify-content:space-between;font-size:12px;">
                    <div><strong>طبيب الأسنان المعالج:</strong> ${this.currentUser?.full_name || 'طبيب الأسنان'}</div>
                    <div><strong>التاريخ:</strong> ${new Date().toLocaleDateString('ar-EG')}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 2. طلب أشعة (Radiology Picker — أسنان + كل الأجهزة)
    // =========================================================================
    _getRadCatalog() {
        return (typeof CatalogManager !== 'undefined' && CatalogManager.getRadExams)
            ? CatalogManager.getRadExams()
            : ((window.MedicalCatalog && MedicalCatalog.radiologyExams) ? MedicalCatalog.radiologyExams : []);
    },

    renderRadOptions() {
        const grid = document.getElementById('dent-rad-options-grid');
        if (!grid) return;
        const mod = document.getElementById('dent-rad-mod')?.value || 'Dental X-Ray';
        const contrast = document.getElementById('dent-rad-contrast')?.value || 'all';
        const q = (document.getElementById('dent-rad-search')?.value || '').toLowerCase().trim();

        let list = this._getRadCatalog();
        if (mod !== 'all') list = list.filter(e => e.modality === mod || e.category === mod);
        if (contrast === 'plain') list = list.filter(e => !e.contrast);
        if (contrast === 'contrast') list = list.filter(e => e.contrast === true);
        if (q) {
            list = list.filter(e =>
                String(e.name_ar || e.name || '').toLowerCase().includes(q) ||
                String(e.name_en || '').toLowerCase().includes(q) ||
                String(e.modality || '').toLowerCase().includes(q)
            );
        }

        const badge = document.getElementById('dent-rad-selected-count');
        if (badge) badge.textContent = `${this.selectedRadKeys.size} فحص محدد`;

        grid.innerHTML = list.slice(0, 60).map(e => {
            const k = e.key || e.id || e.name_ar;
            const checked = this.selectedRadKeys.has(k);
            return `
                <label class="flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition ${checked ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'}">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="DentistApp.toggleRad('${String(k).replace(/'/g, "\\'")}')" class="mt-0.5 rounded text-indigo-600">
                    <div class="text-[11px] leading-snug">
                        <div class="font-bold text-slate-900 dark:text-white">${e.name_ar || e.name}</div>
                        <div class="text-[10px] text-slate-500">${e.modality} • ${e.contrast ? '⚠️ بالصبغة' : 'بدون صبغة'}</div>
                    </div>
                </label>
            `;
        }).join('') || '<div class="col-span-2 p-4 text-center text-slate-400">لا توجد فحوصات مطابقة للبحث</div>';
    },

    toggleRad(key) {
        if (this.selectedRadKeys.has(key)) this.selectedRadKeys.delete(key);
        else this.selectedRadKeys.add(key);
        this.renderRadOptions();
    },

    clearSelectedRad() {
        this.selectedRadKeys.clear();
        this.renderRadOptions();
    },

    submitRadOrder(shouldPrint = true) {
        if (!this._requirePatient()) return;
        if (this.selectedRadKeys.size === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ اختر فحص أشعة واحد على الأقل من الاختيارات المتاحة', 'warning');
            return;
        }
        const catalog = this._getRadCatalog();
        const items = Array.from(this.selectedRadKeys).map(k => catalog.find(e => (e.key || e.id || e.name_ar) === k)).filter(Boolean);
        const notes = document.getElementById('dent-rad-notes')?.value?.trim() || '';

        const order = {
            id: 'DRAD-' + Math.floor(100000 + Math.random() * 900000),
            patient_id: this.activePatient.patient_id,
            patient_name: this.activePatient.name,
            patient_phone: this.activePatient.phone,
            doctor_name: this.currentUser?.full_name || 'طبيب الأسنان',
            source: 'عيادة الأسنان',
            items: items.map(e => ({ name: e.name_ar || e.name, name_en: e.name_en || '', modality: e.modality, contrast: Boolean(e.contrast), prep: e.prep_notes_ar || e.prep || '' })),
            notes,
            date: new Date().toISOString().slice(0, 10)
        };

        const key = this._k('alwagih_dental_rad_orders_v1');
        let list = [];
        try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
        list.unshift(order);
        localStorage.setItem(key, JSON.stringify(list));

        this.selectedRadKeys.clear();
        if (document.getElementById('dent-rad-notes')) document.getElementById('dent-rad-notes').value = '';
        this.renderRadOptions();
        this.renderRadHistory();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم حفظ طلب الأشعة (${order.items.length} فحص) بنجاح`, 'success');
        if (shouldPrint) this.printRadOrder(order);
    },

    renderRadHistory() {
        const box = document.getElementById('dent-rad-history');
        if (!box) return;
        let list = [];
        try { list = JSON.parse(localStorage.getItem(this._k('alwagih_dental_rad_orders_v1')) || '[]'); } catch (e) {}
        box.innerHTML = list.slice(0, 8).map((o, idx) => `
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                    <strong class="text-slate-900 dark:text-white">${o.patient_name}</strong> <span class="font-mono text-[10px] text-indigo-600">(${o.patient_id})</span>
                    <div class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">${o.items.map(i => i.name).join(' • ')}</div>
                </div>
                <button type="button" onclick="DentistApp.printRadByIndex(${idx})" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-[11px] shrink-0">🖨️ طباعة</button>
            </div>
        `).join('') || '<div class="text-xs text-slate-400">لا توجد طلبات أشعة بعد</div>';
    },

    printRadByIndex(idx) {
        const list = JSON.parse(localStorage.getItem(this._k('alwagih_dental_rad_orders_v1')) || '[]');
        if (list[idx]) this.printRadOrder(list[idx]);
    },

    printRadOrder(order) {
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('طلب أشعة تشخيصية — عيادة الأسنان', `كود الطلب: ${order.id} • ${order.date}`)
            : '';
        const html = `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#eef2ff;padding:10px;border-radius:10px;font-size:12px;margin-bottom:14px;">
                    <div><strong>المريض:</strong> ${order.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;font-weight:bold;">${order.patient_id}</span></div>
                    <div><strong>الطبيب المحوِّل:</strong> ${order.doctor_name}</div>
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="background:#e0e7ff;"><th style="border:1px solid #cbd5e1;padding:8px;">م</th><th style="border:1px solid #cbd5e1;padding:8px;">الفحص المطلوب</th><th style="border:1px solid #cbd5e1;padding:8px;">الجهاز</th><th style="border:1px solid #cbd5e1;padding:8px;">الصبغة</th></tr></thead>
                    <tbody>${order.items.map((it, i) => `<tr><td style="border:1px solid #cbd5e1;padding:8px;">${i + 1}</td><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${it.name} ${it.name_en ? '(' + it.name_en + ')' : ''}</td><td style="border:1px solid #cbd5e1;padding:8px;">${it.modality}</td><td style="border:1px solid #cbd5e1;padding:8px;">${it.contrast ? '⚠️ بالصبغة' : 'بدون صبغة'}</td></tr>`).join('')}</tbody>
                </table>
                ${order.notes ? `<div style="margin-top:12px;padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;"><strong>ملاحظات الطبيب:</strong> ${order.notes}</div>` : ''}
                <div style="margin-top:30px;display:flex;justify-content:space-between;font-size:12px;">
                    <div>توقيع وخاتم طبيب الأسنان: <strong>${order.doctor_name}</strong></div>
                    <div>${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 3. طلب علاج / روشتة الأسنان (124+ دواء)
    // =========================================================================
    populateDrugsSelect() {
        const sel = document.getElementById('dent-drug-select');
        if (!sel) return;
        const all = (window.MedicalCatalog && MedicalCatalog.medications) ? MedicalCatalog.medications : [];
        const cat = document.getElementById('dent-drug-cat')?.value || 'all';
        const q = (document.getElementById('dent-drug-search')?.value || '').toLowerCase().trim();

        let list = all;
        if (cat !== 'all') list = list.filter(d => d.category === cat);
        if (q) {
            list = list.filter(d =>
                String(d.name_ar || d.name || '').toLowerCase().includes(q) ||
                String(d.name_en || '').toLowerCase().includes(q) ||
                String(d.generic || '').toLowerCase().includes(q)
            );
        }
        sel.innerHTML = `<option value="">-- اختر دواء من القائمة (${list.length} دواء) --</option>` + list.map(d =>
            `<option value="${d.name_ar || d.name}" data-dosage="${d.strength || ''}" data-inst="${d.default_instructions || d.dosage || 'حسب إرشادات الطبيب'}">${d.name_ar || d.name} ${d.strength ? '[' + d.strength + ']' : ''}</option>`
        ).join('');
    },

    onDrugPicked() {
        const sel = document.getElementById('dent-drug-select');
        if (!sel || sel.selectedIndex < 0) return;
        const opt = sel.options[sel.selectedIndex];
        if (!opt || !opt.value) return;
        const dEl = document.getElementById('dent-drug-dosage');
        const iEl = document.getElementById('dent-drug-inst');
        if (dEl) dEl.value = opt.dataset.dosage || '';
        if (iEl) iEl.value = opt.dataset.inst || '';
    },

    addSelectedDrugToRx() {
        const sel = document.getElementById('dent-drug-select');
        const name = sel ? sel.value : '';
        if (!name) return;
        const dosage = document.getElementById('dent-drug-dosage')?.value?.trim() || 'جرعة قياسية';
        const inst = document.getElementById('dent-drug-inst')?.value?.trim() || 'بعد الأكل';
        this.addQuickDrug(name, dosage, inst);
    },

    addQuickDrug(name, dosage, inst) {
        this.rxItems.push({ name, dosage, inst });
        this.renderRxList();
    },

    removeRxItem(idx) {
        this.rxItems.splice(idx, 1);
        this.renderRxList();
    },

    clearRx() {
        this.rxItems = [];
        this.renderRxList();
    },

    renderRxList() {
        const box = document.getElementById('dent-rx-list');
        if (!box) return;
        if (this.rxItems.length === 0) {
            box.innerHTML = `<div class="p-3 rounded-xl bg-white dark:bg-slate-950 border border-dashed border-purple-200 dark:border-purple-800 text-center text-slate-400">لم تُضف أدوية للروشتة بعد — اختر من القائمة أو الأزرار السريعة أعلاه</div>`;
            return;
        }
        box.innerHTML = this.rxItems.map((it, idx) => `
            <div class="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-purple-200 dark:border-purple-800 flex items-center justify-between gap-2">
                <div>
                    <strong class="text-slate-900 dark:text-white">${idx + 1}. ${it.name}</strong>
                    <span class="text-slate-500 font-mono text-[10px]">[${it.dosage}]</span>
                    <div class="text-[11px] text-purple-700 dark:text-purple-300">${it.inst}</div>
                </div>
                <button type="button" onclick="DentistApp.removeRxItem(${idx})" class="text-rose-600 font-bold text-xs px-2">✕</button>
            </div>
        `).join('');
    },

    saveAndPrintRx(format = 'a4') {
        if (!this._requirePatient()) return;
        if (this.rxItems.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ أضف دواءً واحداً على الأقل قبل طباعة الروشتة', 'warning');
            return;
        }
        const notes = document.getElementById('dent-rx-notes')?.value?.trim() || '';
        const center = this._center();
        const rxNo = 'DRX-' + Math.floor(100000 + Math.random() * 900000);
        const dateStr = new Date().toLocaleDateString('ar-EG');

        const isThermal = format === 'thermal';
        const html = isThermal ? `
            <div dir="rtl" style="max-width:320px;margin:0 auto;padding:14px;font-family:monospace;font-size:12px;">
                <div style="text-align:center;border-bottom:2px dashed #333;padding-bottom:8px;margin-bottom:8px;">
                    <div style="font-size:16px;font-weight:900;">${center.centerName}</div>
                    <div style="font-size:11px;">عيادة طب وجراحة الأسنان</div>
                    <div style="font-size:10px;">${center.address} • ${center.phone}</div>
                </div>
                <div><strong>المريض:</strong> ${this.activePatient.name} (${this.activePatient.patient_id})</div>
                <div><strong>التاريخ:</strong> ${dateStr} • ${rxNo}</div>
                <hr style="border:none;border-top:1px dashed #666;margin:8px 0;">
                <div style="font-weight:900;text-align:center;margin-bottom:6px;">℞ روشتة العلاج</div>
                ${this.rxItems.map((it, i) => `<div style="margin-bottom:6px;"><strong>${i + 1}. ${it.name}</strong><br><small>${it.dosage} — ${it.inst}</small></div>`).join('')}
                ${notes ? `<div style="border-top:1px dashed #666;padding-top:6px;margin-top:6px;"><strong>تعليمات:</strong> ${notes}</div>` : ''}
            </div>
        ` : `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${CenterBranding.buildPrintHeaderHTML('روشتة علاج طبي — عيادة الأسنان', `كود: ${rxNo} • ${dateStr}`)}
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#faf5ff;padding:10px;border-radius:10px;font-size:12px;margin-bottom:14px;">
                    <div><strong>المريض:</strong> ${this.activePatient.name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;font-weight:bold;">${this.activePatient.patient_id}</span></div>
                    <div><strong>طبيب الأسنان:</strong> ${this.currentUser?.full_name || 'طبيب الأسنان'}</div>
                </div>
                <div style="font-size:22px;font-weight:900;color:#6b21a8;margin-bottom:8px;">℞ الوصفة الدوائية:</div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="background:#f3e8ff;"><th style="border:1px solid #cbd5e1;padding:8px;">م</th><th style="border:1px solid #cbd5e1;padding:8px;">اسم الدواء</th><th style="border:1px solid #cbd5e1;padding:8px;">الجرعة</th><th style="border:1px solid #cbd5e1;padding:8px;">طريقة الاستخدام</th></tr></thead>
                    <tbody>${this.rxItems.map((it, i) => `<tr><td style="border:1px solid #cbd5e1;padding:8px;">${i + 1}</td><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${it.name}</td><td style="border:1px solid #cbd5e1;padding:8px;">${it.dosage}</td><td style="border:1px solid #cbd5e1;padding:8px;color:#6b21a8;">${it.inst}</td></tr>`).join('')}</tbody>
                </table>
                ${notes ? `<div style="margin-top:12px;padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;"><strong>تعليمات ما بعد الجلسة:</strong> ${notes}</div>` : ''}
                <div style="margin-top:30px;display:flex;justify-content:space-between;font-size:12px;">
                    <div>توقيع الطبيب: <strong>${this.currentUser?.full_name || 'طبيب الأسنان'}</strong></div>
                    <div>${center.centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 4. طلب معمل / تحاليل (يرسل مباشرة إلى سيستم المعمل الخارجي alwagih_lab_orders)
    // =========================================================================
    _getLabCatalog() {
        return (typeof CatalogManager !== 'undefined' && CatalogManager.getLabTests)
            ? CatalogManager.getLabTests()
            : ((window.MedicalCatalog && MedicalCatalog.labTests) ? MedicalCatalog.labTests : []);
    },

    renderLabOptions() {
        const grid = document.getElementById('dent-lab-options-grid');
        if (!grid) return;
        const cat = document.getElementById('dent-lab-cat')?.value || 'all';
        const q = (document.getElementById('dent-lab-search')?.value || '').toLowerCase().trim();

        let list = this._getLabCatalog();
        if (cat !== 'all') list = list.filter(t => t.category === cat);
        if (q) {
            list = list.filter(t =>
                String(t.name_ar || t.name || '').toLowerCase().includes(q) ||
                String(t.name_en || '').toLowerCase().includes(q) ||
                String(t.code || '').toLowerCase().includes(q)
            );
        }

        const badge = document.getElementById('dent-lab-selected-count');
        if (badge) badge.textContent = `${this.selectedLabKeys.size} تحليل محدد`;

        grid.innerHTML = list.slice(0, 60).map(t => {
            const k = t.key || t.id || t.code;
            const checked = this.selectedLabKeys.has(k);
            return `
                <label class="flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition ${checked ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'}">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="DentistApp.toggleLab('${String(k).replace(/'/g, "\\'")}')" class="mt-0.5 rounded text-teal-600">
                    <div class="text-[11px] leading-snug">
                        <div class="font-bold text-slate-900 dark:text-white">${t.name_ar || t.name}</div>
                        <div class="text-[10px] text-slate-500">${t.tube_name_ar || t.tube || 'أنبوبة فحص'} • ${t.fasting_hours > 0 ? 'صيام ' + t.fasting_hours + ' س' : 'بدون صيام'}</div>
                    </div>
                </label>
            `;
        }).join('') || '<div class="col-span-2 p-4 text-center text-slate-400">لا توجد تحاليل مطابقة للبحث</div>';
    },

    toggleLab(key) {
        if (this.selectedLabKeys.has(key)) this.selectedLabKeys.delete(key);
        else this.selectedLabKeys.add(key);
        this.renderLabOptions();
    },

    quickSelectLabKeywords(keywords) {
        const all = this._getLabCatalog();
        keywords.forEach(kw => {
            const found = all.find(t =>
                String(t.name_en || '').toLowerCase().includes(kw.toLowerCase()) ||
                String(t.name_ar || '').toLowerCase().includes(kw.toLowerCase()) ||
                String(t.key || '').toLowerCase().includes(kw.toLowerCase())
            );
            if (found) this.selectedLabKeys.add(found.key || found.id || found.code);
        });
        this.renderLabOptions();
    },

    clearSelectedLab() {
        this.selectedLabKeys.clear();
        this.renderLabOptions();
    },

    submitLabOrder(shouldPrint = true) {
        if (!this._requirePatient()) return;
        if (this.selectedLabKeys.size === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ اختر تحليلاً واحداً على الأقل من الاختيارات المتاحة', 'warning');
            return;
        }
        const catalog = this._getLabCatalog();
        const tests = Array.from(this.selectedLabKeys).map(k => catalog.find(t => (t.key || t.id || t.code) === k)).filter(Boolean);
        const notes = document.getElementById('dent-lab-notes')?.value?.trim() || '';

        const labKey = this._k('alwagih_lab_orders');
        let labList = [];
        try { labList = JSON.parse(localStorage.getItem(labKey) || '[]'); } catch (e) {}

        const createdOrders = tests.map(t => {
            const o = {
                id: 'DLAB-' + Date.now() + '-' + Math.floor(Math.random() * 999),
                patient_id: this.activePatient.patient_id,
                patient_name: this.activePatient.name,
                patient_phone: this.activePatient.phone,
                doctor_name: this.currentUser?.full_name || 'طبيب الأسنان',
                clinic_name: 'عيادة الأسنان',
                source: 'طبيب الأسنان',
                test_key: t.key || t.id,
                test_name: t.name_ar || t.name,
                test_name_en: t.name_en || '',
                test_code: t.code || 'LAB',
                tube: t.tube || 'أنبوبة معملية',
                tube_name_ar: t.tube_name_ar || t.tube || 'أنبوبة فحص',
                fasting_hours: t.fasting_hours || 0,
                cost: Number(t.cost || 150),
                paid: 0,
                status: 'pending_sampling',
                sample_barcode: 'SMP-' + Math.floor(100000 + Math.random() * 900000),
                notes,
                created_at: new Date().toISOString()
            };
            labList.unshift(o);
            return o;
        });

        localStorage.setItem(labKey, JSON.stringify(labList));
        this.selectedLabKeys.clear();
        if (document.getElementById('dent-lab-notes')) document.getElementById('dent-lab-notes').value = '';
        this.renderLabOptions();
        this.renderLabHistory();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم إرسال ${createdOrders.length} تحليل مباشرة إلى سيستم المعمل الخارجي!`, 'success');

        if (shouldPrint) {
            this.printLabOrdersGroup(createdOrders, notes);
        }
    },

    renderLabHistory() {
        const box = document.getElementById('dent-lab-history');
        if (!box) return;
        let list = [];
        try { list = JSON.parse(localStorage.getItem(this._k('alwagih_lab_orders')) || '[]'); } catch (e) {}
        const dentalOnly = list.filter(o => o.source === 'طبيب الأسنان' || o.clinic_name === 'عيادة الأسنان');
        box.innerHTML = dentalOnly.slice(0, 8).map(o => `
            <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                    <strong class="text-slate-900 dark:text-white">${o.patient_name}</strong> — <span class="font-bold text-teal-700">${o.test_name}</span>
                    <div class="text-[10px] text-slate-500 font-mono">باركود: ${o.sample_barcode} • الحالة: ${o.status === 'completed' ? '✅ نتيجة جاهزة' : '⏳ مرسل للمعمل'}</div>
                </div>
                <button type="button" onclick="DentistApp.printSingleLabOrder('${o.id}')" class="px-3 py-1.5 rounded-xl bg-teal-600 text-white font-bold text-[11px] shrink-0">🖨️ طباعة</button>
            </div>
        `).join('') || '<div class="text-xs text-slate-400">لا توجد طلبات تحاليل مرسلة بعد</div>';
    },

    printSingleLabOrder(id) {
        const list = JSON.parse(localStorage.getItem(this._k('alwagih_lab_orders')) || '[]');
        const found = list.find(o => o.id === id);
        if (found) this.printLabOrdersGroup([found], found.notes || '');
    },

    printLabOrdersGroup(orders, notes = '') {
        if (!orders || !orders.length) return;
        const first = orders[0];
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('طلب تحاليل معملية — عيادة الأسنان', new Date().toLocaleDateString('ar-EG'))
            : '';
        const html = `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#f0fdfa;padding:10px;border-radius:10px;font-size:12px;margin-bottom:14px;">
                    <div><strong>المريض:</strong> ${first.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;font-weight:bold;">${first.patient_id}</span></div>
                    <div><strong>طبيب الأسنان:</strong> ${first.doctor_name}</div>
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="background:#ccfbf1;"><th style="border:1px solid #cbd5e1;padding:8px;">م</th><th style="border:1px solid #cbd5e1;padding:8px;">التحليل المطلوب</th><th style="border:1px solid #cbd5e1;padding:8px;">الأنبوبة</th><th style="border:1px solid #cbd5e1;padding:8px;">باركود العينة</th></tr></thead>
                    <tbody>${orders.map((o, i) => `<tr><td style="border:1px solid #cbd5e1;padding:8px;">${i + 1}</td><td style="border:1px solid #cbd5e1;padding:8px;font-weight:bold;">${o.test_name}</td><td style="border:1px solid #cbd5e1;padding:8px;">${o.tube_name_ar}</td><td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace;">${o.sample_barcode}</td></tr>`).join('')}</tbody>
                </table>
                ${notes ? `<div style="margin-top:12px;padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;"><strong>ملاحظات:</strong> ${notes}</div>` : ''}
                <div style="margin-top:30px;display:flex;justify-content:space-between;font-size:12px;">
                    <div>توقيع طبيب الأسنان: <strong>${first.doctor_name}</strong></div>
                    <div>${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    // =========================================================================
    // 5. التقرير الطبي للأسنان
    // =========================================================================
    printDentalReport() {
        if (!this._requirePatient()) return;
        const title = document.getElementById('dent-rep-title')?.value?.trim() || 'تقرير طبي رسمي — عيادة الأسنان';
        const rest = document.getElementById('dent-rep-rest')?.value || '0';
        const diag = document.getElementById('dent-rep-diag')?.value?.trim() || 'فحص أسنان سريري';
        const rec = document.getElementById('dent-rep-rec')?.value?.trim() || 'متابعة العيادة';
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML(title, new Date().toLocaleDateString('ar-EG'))
            : '';
        const html = `
            <div dir="rtl" style="max-width:740px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.8;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:10px;font-size:12px;margin-bottom:16px;">
                    <div><strong>المريض:</strong> ${this.activePatient.name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;font-weight:bold;">${this.activePatient.patient_id}</span></div>
                    <div><strong>مدة الراحة:</strong> ${rest} يوم</div>
                </div>
                <div style="margin-bottom:14px;"><strong>التشخيص والفحص الإكلينيكي:</strong><div style="padding:10px;background:#f8fafc;border-radius:8px;margin-top:4px;">${diag}</div></div>
                <div style="margin-bottom:14px;"><strong>العلاج والتوصيات الطبية:</strong><div style="padding:10px;background:#f0fdf4;border-radius:8px;margin-top:4px;">${rec}</div></div>
                <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px;">
                    <div>طبيب الأسنان المعالج: <strong>${this.currentUser?.full_name || 'طبيب الأسنان'}</strong></div>
                    <div>خاتم ${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    _printHTML(html) {
        const area = document.getElementById('dentist-print-area');
        if (area) {
            area.innerHTML = html;
            if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
        }
    }
};

window.DentistApp = DentistApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => DentistApp.init());
    else DentistApp.init();
}
