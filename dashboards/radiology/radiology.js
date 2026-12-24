/**
 * المرحلة 6: منطق بوابة سيستم الأشعة التشخيصية المستقل (Standalone Radiology RIS v1.0)
 * - استقبال طلبات الأشعة من أطباء العيادات وطبيب الأسنان + حجز مباشر (Walk-In)
 * - قائمة أمان فحوصات الصبغة (وظائف الكلى Creatinine + الصيام + الحساسية)
 * - قوالب تقارير إشعاعية جاهزة + إرفاق صور الأشعة + طباعة التقرير والإيصال باسم المركز (مركز فيزيو إكسبيرت)
 */

const RadiologyApp = {
    currentUser: null,
    activeReportId: null,
    attachedImageDataUrl: '',

    REPORT_TEMPLATES: {
        mri_lumbar: {
            findings: 'Normal lumbar lordotic curvature and vertebral body heights and alignment.\nMild disc desiccation and posterior disc bulge at L4-L5 and L5-S1 levels causing mild indentation of the anterior thecal sac.\nNo significant spinal canal stenosis. Conus medullaris terminates normally at L1.',
            impression: 'Mild L4-L5 and L5-S1 disc bulge with no significant neural foraminal compromise. Clinical correlation and physiotherapy follow-up recommended.'
        },
        mri_knee: {
            findings: 'Intact anterior and posterior cruciate ligaments (ACL/PCL) with normal signal intensity.\nIntact medial and lateral collateral ligaments. Mild joint effusion noted.\nPreserved articular cartilage with no meniscal tear.',
            impression: 'Mild knee joint effusion with intact cruciate ligaments and menisci.'
        },
        ct_brain: {
            findings: 'No acute intracranial hemorrhage, space-occupying lesion, or midline shift.\nNormal gray-white matter differentiation. Ventricular system and basal cisterns are normal in size and configuration.\nVisualized paranasal sinuses and mastoid air cells are clear.',
            impression: 'Unremarkable non-contrast CT study of the brain.'
        },
        xray_chest: {
            findings: 'Both lung fields are clear with no focal consolidation, pleural effusion, or pneumothorax.\nNormal cardiothoracic ratio and mediastinal contours. Intact bony thoracic cage.',
            impression: 'Normal chest radiograph.'
        },
        us_abdomen: {
            findings: 'Liver is normal in size and echogenicity with no focal lesions. Gallbladder is distended with clear lumen and normal wall thickness.\nSpleen, pancreas, and both kidneys are normal in size, shape, and echopattern with no hydronephrosis or stones.',
            impression: 'Normal abdominal and pelvic ultrasound examination.'
        },
        dental_opg: {
            findings: 'Panoramic radiograph shows normal maxillary and mandibular bone architecture, intact TMJ condyles, and clear maxillary sinuses.\nLocalized carious lesion noted with preserved periapical lamina dura.',
            impression: 'Panoramic dental study reviewed; correlate clinically with odontogram treatment plan.'
        }
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _center() {
        return (typeof CenterBranding !== 'undefined')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة', phone: '01000402463 - 034299727' };
    },

    _getCatalog() {
        if (typeof CatalogManager !== 'undefined' && CatalogManager.getRadExams) return CatalogManager.getRadExams();
        return (window.MedicalCatalog && MedicalCatalog.radiologyExams) ? MedicalCatalog.radiologyExams : [];
    },

    getOrders() {
        let primary = [];
        let dental = [];
        try { primary = JSON.parse(localStorage.getItem(this._k('alwagih_rad_orders')) || '[]'); } catch (e) {}
        try { dental = JSON.parse(localStorage.getItem(this._k('alwagih_dental_rad_orders_v1')) || '[]'); } catch (e) {}

        // دمج طلبات طبيب الأسنان تلقائياً في بوابة الأشعة بدون تكرار
        const seen = new Set(primary.map(o => o.id));
        dental.forEach(d => {
            if (!seen.has(d.id)) {
                primary.push({
                    id: d.id,
                    patient_id: d.patient_id,
                    patient_name: d.patient_name,
                    patient_phone: d.patient_phone,
                    doctor_name: d.doctor_name,
                    source: 'تحويل طبيب الأسنان',
                    exam_name: (d.items || []).map(i => i.name).join(' + ') || 'أشعة أسنان',
                    modality: (d.items && d.items[0] && d.items[0].modality) || 'Dental X-Ray',
                    contrast: Boolean(d.items && d.items.some(i => i.contrast)),
                    cost: 350,
                    net_cost: 350,
                    paid: 0,
                    status: 'pending',
                    date: d.date || new Date().toISOString().slice(0, 10)
                });
            }
        });
        return primary;
    },

    saveOrders(list) {
        try { localStorage.setItem(this._k('alwagih_rad_orders'), JSON.stringify(list)); } catch (e) {}
    },

    async init() {
        const authData = await Auth.protectRoute(['radiology', 'admin', 'superadmin', 'accountant']);
        if (!authData) return;

        this.currentUser = authData.profile;
        const uEl = document.getElementById('user-display-name');
        if (uEl) uEl.textContent = this.currentUser.full_name || 'قسم الأشعة (RIS)';
        if (this.currentUser.role === 'admin' || this.currentUser.role === 'superadmin') {
            document.getElementById('rad-admin-back-btn')?.classList.remove('hidden');
        }

        this.populateContracts();
        this.populateExamSelect();
        this.refreshAll();
    },

    refreshAll() {
        this.updateKPIs();
        this.renderOrdersTable();
        this.renderReportingQueue();
        this.renderCatalogTable();
        this.renderFinance();
    },

    switchTab(tab) {
        ['reception', 'reporting', 'catalog', 'finance'].forEach(t => {
            document.getElementById(`rad-tab-${t}`)?.classList.toggle('hidden', t !== tab);
            const btn = document.getElementById(`rad-tab-btn-${t}`);
            if (btn) {
                btn.className = t === tab
                    ? 'btn-press px-3.5 py-2 rounded-xl text-xs font-black bg-purple-600 text-white shadow-sm'
                    : 'btn-press px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
            }
        });
        this.refreshAll();
    },

    populateContracts() {
        const sel = document.getElementById('rad-f-payment');
        if (!sel) return;
        const contracts = (typeof CatalogManager !== 'undefined' && CatalogManager.getContracts)
            ? CatalogManager.getContracts().filter(c => c.status !== 'inactive')
            : [];
        sel.innerHTML = `<option value="cash">💵 نقدي (كاش)</option>` + contracts.map(c =>
            `<option value="corp:${c.id}" data-disc="${c.discount_percentage}" data-copay="${c.patient_copay_percentage}" data-name="${c.name}">🏢 تعاقد — ${c.name} (خصم ${c.discount_percentage}%)</option>`
        ).join('');
    },

    populateExamSelect() {
        const sel = document.getElementById('rad-f-exam');
        if (!sel) return;
        const mod = document.getElementById('rad-f-mod')?.value || 'all';
        const q = (document.getElementById('rad-f-search')?.value || '').toLowerCase().trim();
        let list = this._getCatalog();
        if (mod !== 'all') list = list.filter(e => e.modality === mod || e.category === mod);
        if (q) list = list.filter(e => String(e.name_ar || e.name || '').toLowerCase().includes(q) || String(e.name_en || '').toLowerCase().includes(q));
        sel.innerHTML = list.map(e => `<option value="${e.key || e.id}" data-cost="${e.cost || 350}" data-mod="${e.modality || 'X-Ray'}" data-contrast="${e.contrast ? '1' : '0'}">${e.contrast ? '⚠️ [بصبغة] ' : '[عادي] '} ${e.name_ar || e.name} (${e.cost || 350} ج.م)</option>`).join('');
        this.recalcCost();
    },

    recalcCost() {
        const sel = document.getElementById('rad-f-exam');
        const opt = sel && sel.options[sel.selectedIndex];
        const gross = Number(opt?.dataset?.cost || 0);
        const hasContrast = opt?.dataset?.contrast === '1';

        document.getElementById('rad-contrast-safety-box')?.classList.toggle('hidden', !hasContrast);

        const paySel = document.getElementById('rad-f-payment');
        const pOpt = paySel && paySel.options[paySel.selectedIndex];
        let net = gross, patientPay = gross;
        if (pOpt && pOpt.value.startsWith('corp:')) {
            const disc = Math.round((gross * Number(pOpt.dataset.disc || 0)) / 100);
            net = Math.max(0, gross - disc);
            patientPay = Math.round((net * Number(pOpt.dataset.copay || 20)) / 100);
        }
        const pill = document.getElementById('rad-book-cost-pill');
        const paidIn = document.getElementById('rad-f-paid');
        if (pill) pill.textContent = `الصافي: ${net.toLocaleString()} ج.م ${hasContrast ? '• ⚠️ بالصبغة' : ''}`;
        if (paidIn) paidIn.value = patientPay;
    },

    checkDeviceConflict(modality, date, slot) {
        if (!modality || !date || !slot) return null;
        return this.getOrders().find(o => o.status !== 'cancelled' && o.modality === modality && o.date === date && o.time_slot === slot) || null;
    },

    checkDeviceConflictUI() {
        const sel = document.getElementById('rad-f-exam');
        const opt = sel && sel.options[sel.selectedIndex];
        const mod = opt?.dataset?.mod || document.getElementById('rad-f-mod')?.value || 'X-Ray';
        const date = document.getElementById('rad-f-date')?.value || new Date().toISOString().slice(0, 10);
        const slot = document.getElementById('rad-f-slot')?.value || '12:00';
        const conflict = this.checkDeviceConflict(mod, date, slot);
        const box = document.getElementById('rad-device-conflict-alert');
        if (!box) return conflict;
        if (conflict) {
            box.textContent = `⚠️ تضارب في جدول جهاز (${mod}): محجوز مسبقاً للمريض «${conflict.patient_name}» في ${date} الساعة ${slot} — يرجى اختيار موعد آخر!`;
            box.classList.remove('hidden');
        } else {
            box.classList.add('hidden');
        }
        return conflict;
    },

    submitNewRadBooking(e) {
        if (e) e.preventDefault();
        const sel = document.getElementById('rad-f-exam');
        const opt = sel && sel.options[sel.selectedIndex];
        if (!opt) return;
        const modality = opt.dataset.mod || 'X-Ray';
        const schedDate = document.getElementById('rad-f-date')?.value || new Date().toISOString().slice(0, 10);
        const schedSlot = document.getElementById('rad-f-slot')?.value || '12:00';
        const conflict = this.checkDeviceConflict(modality, schedDate, schedSlot);
        if (conflict) {
            this.checkDeviceConflictUI();
            if (typeof Utils !== 'undefined') Utils.showToast(`⛔ تضارب موعد على جهاز ${modality} الساعة ${schedSlot} (محجوز لـ ${conflict.patient_name}) — اختر وقتاً آخر!`, 'error');
            return;
        }
        const hasContrast = opt.dataset.contrast === '1';
        if (hasContrast) {
            const fasting = document.getElementById('rad-safe-fasting')?.checked;
            const noAllergy = document.getElementById('rad-safe-allergy')?.checked;
            if (!fasting || !noAllergy) {
                if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يجب استيفاء قائمة أمان الصبغة (الصيام وعدم وجود حساسية) أولاً!', 'warning');
                return;
            }
        }

        const name = document.getElementById('rad-f-name')?.value?.trim() || '';
        const phone = document.getElementById('rad-f-phone')?.value?.trim() || '—';
        const doc = document.getElementById('rad-f-doc')?.value?.trim() || 'مباشر';
        const gross = Number(opt.dataset.cost || 350);
        const paid = Math.max(0, Number(document.getElementById('rad-f-paid')?.value || 0));
        const paySel = document.getElementById('rad-f-payment');
        const pOpt = paySel && paySel.options[paySel.selectedIndex];
        const isCorp = Boolean(pOpt && pOpt.value.startsWith('corp:'));
        const net = isCorp ? Math.max(0, gross - Math.round((gross * Number(pOpt.dataset.disc || 0)) / 100)) : gross;

        const pid = (typeof ClinicLists !== 'undefined') ? ClinicLists.getOrCreatePatientId(name, phone) : ('PID-' + Date.now());
        const rec = {
            id: 'RAD-' + Date.now(),
            patient_id: pid,
            patient_name: name,
            patient_phone: phone,
            doctor_name: doc,
            source: 'حجز أشعة مباشر',
            exam_name: opt.textContent.replace(/^⚠️ \[بصبغة\] |^\[عادي\] /, '').replace(/\(\d+ ج\.م\)$/, '').trim(),
            modality: opt.dataset.mod || 'X-Ray',
            contrast: hasContrast,
            creatinine: document.getElementById('rad-safe-creat')?.value?.trim() || '',
            cost: gross,
            net_cost: net,
            paid,
            status: 'pending',
            date: schedDate,
            time_slot: schedSlot,
            created_at: new Date().toISOString()
        };

        const orders = this.getOrders();
        orders.unshift(rec);
        this.saveOrders(orders);
        document.getElementById('rad-new-order-form')?.reset();
        this.populateExamSelect();
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تسجيل فحص الأشعة (${rec.id}) للمريض ${name}`, 'success');
        this.printRadReceipt(rec);
    },

    updateKPIs() {
        const orders = this.getOrders();
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('rad-kpi-total', orders.length);
        set('rad-kpi-pending', orders.filter(o => o.status !== 'completed').length);
        set('rad-kpi-contrast', orders.filter(o => o.contrast).length);
        set('rad-kpi-completed', orders.filter(o => o.status === 'completed').length);
        set('rad-kpi-revenue', `${Math.round(orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0)).toLocaleString()} ج.م`);
    },

    renderOrdersTable() {
        const tbody = document.getElementById('rad-orders-tbody');
        if (!tbody) return;
        const q = (document.getElementById('rad-orders-search')?.value || '').toLowerCase().trim();
        let list = this.getOrders();
        if (q) list = list.filter(o => String(o.patient_name || '').toLowerCase().includes(q) || String(o.exam_name || '').toLowerCase().includes(q) || String(o.modality || '').toLowerCase().includes(q));
        tbody.innerHTML = list.map(o => `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3"><div class="font-mono font-black text-purple-700">${o.id}</div><div class="text-[10px] text-slate-500">${o.source || 'تحويل عيادة'} • ${o.date || ''}</div></td>
                <td class="py-2.5 px-3"><strong>${o.patient_name}</strong> <span class="font-mono text-[10px] text-sky-600">${o.patient_id || ''}</span><div class="text-[10px] text-slate-500">${o.doctor_name || ''}</div></td>
                <td class="py-2.5 px-3"><strong>${o.exam_name}</strong><div class="text-[10px] font-mono text-purple-600">${o.modality}</div></td>
                <td class="py-2.5 px-3 font-bold ${o.contrast ? 'text-rose-600' : 'text-emerald-700'}">${o.contrast ? '⚠️ بالصبغة' : 'عادي'}</td>
                <td class="py-2.5 px-3 font-mono font-black">${Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)).toLocaleString()} ج.م</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${o.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${o.status === 'completed' ? '✅ تقرير معتمد' : '⏳ قيد التصوير'}</span>${o.time_slot ? `<div class="text-[9px] font-mono text-slate-500 mt-0.5">⏰ ${o.date || ''} ${o.time_slot}</div>` : ''}${o.tat_label ? `<div class="text-[9px] font-mono text-purple-600">⏱️ TAT: ${o.tat_label}</div>` : ''}</td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        <button type="button" onclick="RadiologyApp.openReportEditor('${o.id}')" class="px-2 py-1 rounded-lg bg-purple-600 text-white text-[10px] font-black">📝 تقرير</button>
                        ${o.dicom_url ? `<a href="${o.dicom_url}" target="_blank" class="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-black">🖥️ DICOM ↗</a>` : ''}
                        ${o.status === 'completed' ? `<button type="button" onclick="RadiologyApp.printRadReport('${o.id}')" class="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black">🖨️ طباعة</button>` : ''}
                        ${o.status === 'completed' ? `<button type="button" onclick="RadiologyApp.openResultShareModal('${o.id}')" class="px-2 py-1 rounded-lg bg-teal-600 text-white text-[10px] font-black">📲 QR / واتساب</button>` : ''}
                        <button type="button" onclick="RadiologyApp.printRadReceiptById('${o.id}')" class="px-2 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-bold">🧾 إيصال</button>
                    </div>
                </td>
            </tr>`).join('') || '<tr><td colspan="7" class="py-8 text-center text-slate-400">لا توجد فحوصات أشعة مسجلة بعد</td></tr>';
    },

    renderReportingQueue() {
        const box = document.getElementById('rad-reporting-queue');
        if (!box) return;
        const orders = this.getOrders();
        box.innerHTML = orders.slice(0, 20).map(o => `
            <div class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2 text-xs">
                <div><strong>${o.patient_name}</strong> — <span class="text-purple-700 font-bold">${o.exam_name}</span><div class="text-[10px] text-slate-500 font-mono">${o.modality} • ${o.status === 'completed' ? '✅ معتمد' : '⏳ بانتظار التقرير'}</div></div>
                <button type="button" onclick="RadiologyApp.openReportEditor('${o.id}')" class="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-black text-[11px] shrink-0">📝 كتابة التقرير</button>
            </div>`).join('') || '<div class="col-span-2 p-6 text-center text-slate-400 text-xs">لا توجد فحوصات متاحة</div>';
    },

    openReportEditor(orderId) {
        this.switchTab('reporting');
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        this.activeReportId = orderId;
        this.attachedImageDataUrl = o.attached_image || '';
        document.getElementById('rad-rep-title').textContent = `📝 التقرير الإشعاعي: ${o.exam_name}`;
        document.getElementById('rad-rep-sub').textContent = `المريض: ${o.patient_name} (${o.patient_id || ''}) • الجهاز: ${o.modality}`;
        document.getElementById('rad-rep-findings').value = o.report_findings || '';
        document.getElementById('rad-rep-impression').value = o.report_impression || '';
        const dicomIn = document.getElementById('rad-rep-dicom-url');
        if (dicomIn) dicomIn.value = o.dicom_url || '';
        const img = document.getElementById('rad-rep-image-preview');
        if (img) {
            if (this.attachedImageDataUrl) { img.src = this.attachedImageDataUrl; img.classList.remove('hidden'); }
            else img.classList.add('hidden');
        }
        document.getElementById('rad-report-editor')?.classList.remove('hidden');
    },

    applyReportTemplate() {
        const key = document.getElementById('rad-rep-template')?.value;
        const tpl = this.REPORT_TEMPLATES[key];
        if (!tpl) return;
        document.getElementById('rad-rep-findings').value = tpl.findings;
        document.getElementById('rad-rep-impression').value = tpl.impression;
    },

    handleImageAttach(input) {
        const file = input && input.files && input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            this.attachedImageDataUrl = String(reader.result || '');
            const img = document.getElementById('rad-rep-image-preview');
            if (img) { img.src = this.attachedImageDataUrl; img.classList.remove('hidden'); }
        };
        reader.readAsDataURL(file);
    },

    saveRadReport(shouldPrint = true) {
        if (!this.activeReportId) return;
        const orders = this.getOrders();
        const o = orders.find(x => x.id === this.activeReportId);
        if (!o) return;
        o.report_findings = document.getElementById('rad-rep-findings')?.value?.trim() || '';
        o.report_impression = document.getElementById('rad-rep-impression')?.value?.trim() || '';
        o.dicom_url = document.getElementById('rad-rep-dicom-url')?.value?.trim() || '';
        o.attached_image = this.attachedImageDataUrl || '';
        o.status = 'completed';
        o.completed_at = new Date().toISOString();
        const startMs = Date.parse(o.created_at || '');
        const endMs = Date.parse(o.completed_at);
        const mins = (!isNaN(startMs) && !isNaN(endMs)) ? Math.max(1, Math.round((endMs - startMs) / 60000)) : 20;
        o.tat_minutes = mins;
        o.tat_label = mins >= 60 ? `${Math.floor(mins / 60)} س ${mins % 60} د` : `${mins} دقيقة`;
        o.patient_result_url = this.buildPatientResultUrl(o.id);
        this.saveOrders(orders);
        this.refreshAll();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم اعتماد تقرير الأشعة (${o.exam_name}) — متاح الآن في بوابة المريض!`, 'success');
        if (shouldPrint) this.printRadReport(o.id);
    },

    buildPatientResultUrl(orderId) {
        const base = window.location.href.split('?')[0].replace(/\/dashboards\/radiology(?:\/.*)?$/i, '/dashboards/patient/index.html');
        return `${base}?result_type=rad&result_id=${encodeURIComponent(orderId)}`;
    },

    openResultShareModal(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const url = this.buildPatientResultUrl(o.id);
        document.getElementById('rad-share-qr-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'rad-share-qr-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs text-center">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 text-right">
                    <h3 class="text-sm font-black text-slate-900 dark:text-white">📲 رابط وQR تقرير الأشعة وإشعار المريض</h3>
                    <button type="button" onclick="document.getElementById('rad-share-qr-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-1">
                    <div class="font-black text-purple-900 dark:text-purple-200">${o.patient_name} — ${o.exam_name}</div>
                    <div class="font-mono text-[11px] text-slate-500">${o.id} • ${o.modality} ${o.dicom_url ? '• 🖥️ DICOM مرفق' : ''}</div>
                </div>
                <input type="text" readonly value="${url}" dir="ltr" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[10px]">
                <div class="flex flex-wrap justify-center gap-2 pt-1">
                    <button type="button" onclick="RadiologyApp.notifyPatientWhatsApp('${o.id}')" class="btn-press px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow">💬 إرسال إشعار واتساب</button>
                    <a href="../patient/index.html?result_type=rad&result_id=${encodeURIComponent(o.id)}" target="_blank" class="btn-press px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black shadow">🔗 فتح ببوابة المريض ↗</a>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    notifyPatientWhatsApp(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const phone = String(o.patient_phone || '').replace(/[^\d]/g, '');
        const intl = phone ? (phone.startsWith('20') ? phone : (phone.startsWith('0') ? '2' + phone : '20' + phone)) : '';
        const url = this.buildPatientResultUrl(o.id);
        const msg = `🏥 ${this._center().centerName}\n✅ مرحباً أ/ ${o.patient_name}\nتقرير الأشعة (${o.exam_name} - ${o.modality}) جاهز ومعتمد الآن.\n🔗 رابط التقرير الرسمي:\n${url}${o.dicom_url ? '\n🖥️ رابط صور DICOM:\n' + o.dicom_url : ''}\nمع تمنياتنا بدوام الصحة 🌸`;
        if (intl) window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank');
        if (typeof Utils !== 'undefined') Utils.showToast(`💬 تم تجهيز إشعار جاهزية الأشعة للمريض (${o.patient_name})!`, 'success');
    },

    printRadReport(orderId) {
        const o = this.getOrders().find(x => x.id === orderId);
        if (!o) return;
        const hdr = (typeof CenterBranding !== 'undefined')
            ? CenterBranding.buildPrintHeaderHTML('تقرير أشعة تشخيصية رسمي (Radiology Report)', `${o.modality} • ${o.date || new Date().toLocaleDateString('ar-EG')}`)
            : '';
        const html = `
            <div dir="rtl" style="max-width:760px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;line-height:1.8;">
                ${hdr}
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#f5f3ff;border:1px solid #ddd6fe;padding:10px;border-radius:10px;font-size:12px;margin-bottom:16px;">
                    <div><strong>المريض:</strong> ${o.patient_name}</div>
                    <div><strong>ID المريض:</strong> <span style="font-family:monospace;">${o.patient_id || '—'}</span></div>
                    <div><strong>الطبيب المحوِّل:</strong> ${o.doctor_name || '—'}</div>
                    <div><strong>الفحص:</strong> ${o.exam_name}</div>
                </div>
                <div style="margin-bottom:14px;"><strong>الموجودات الإشعاعية (Findings):</strong><div style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;white-space:pre-line;margin-top:4px;" dir="auto">${o.report_findings || '—'}</div></div>
                <div style="margin-bottom:14px;"><strong>الخلاصة التشخيصية (Impression):</strong><div style="padding:12px;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:10px;font-weight:bold;white-space:pre-line;margin-top:4px;" dir="auto">${o.report_impression || '—'}</div></div>
                ${o.attached_image ? `<div style="text-align:center;margin:14px 0;"><img src="${o.attached_image}" style="max-height:260px;border-radius:10px;border:1px solid #cbd5e1;"></div>` : ''}
                ${o.dicom_url ? `<div style="margin:12px 0;padding:10px;background:#eef2ff;border:1px solid #a5b4fc;border-radius:10px;font-size:12px;"><strong>🖥️ رابط صور الأشعة (DICOM Viewer):</strong> <a href="${o.dicom_url}" target="_blank" style="color:#4338ca;font-family:monospace;">${o.dicom_url}</a></div>` : ''}
                <div style="margin-top:30px;display:flex;justify-content:space-between;font-size:12px;border-top:1px dashed #cbd5e1;padding-top:12px;">
                    <div>استشاري الأشعة التشخيصية: .............................</div>
                    <div>خاتم ${this._center().centerName}</div>
                </div>
            </div>`;
        this._printHTML(html);
    },

    printRadReceiptById(id) {
        const o = this.getOrders().find(x => x.id === id);
        if (o) this.printRadReceipt(o);
    },

    printRadReceipt(o) {
        const hdr = (typeof CenterBranding !== 'undefined') ? CenterBranding.buildPrintHeaderHTML('إيصال تحصيل فحص أشعة تشخيصية', o.date || new Date().toLocaleDateString('ar-EG')) : '';
        const net = Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0));
        const html = `<div dir="rtl" style="max-width:680px;margin:0 auto;padding:24px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">${hdr}
            <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:12px;border-radius:10px;font-size:12px;margin-bottom:14px;"><strong>المريض:</strong> ${o.patient_name} (${o.patient_id || ''}) • <strong>الفحص:</strong> ${o.exam_name} [${o.modality}]</div>
            <div style="display:flex;justify-content:space-between;background:#ecfdf5;padding:12px;border-radius:10px;font-weight:900;font-size:14px;"><span>الإجمالي: ${net.toLocaleString()} ج.م</span><span>المدفوع: ${Number(o.paid || 0).toLocaleString()} ج.م</span><span>المتبقي: ${Math.max(0, net - Number(o.paid || 0)).toLocaleString()} ج.م</span></div></div>`;
        this._printHTML(html);
    },

    renderCatalogTable() {
        const tbody = document.getElementById('rad-catalog-tbody');
        if (!tbody) return;
        const q = (document.getElementById('rad-cat-search')?.value || '').toLowerCase().trim();
        let list = this._getCatalog();
        if (q) list = list.filter(e => String(e.name_ar || e.name || '').toLowerCase().includes(q) || String(e.modality || '').toLowerCase().includes(q));
        tbody.innerHTML = list.map(e => `<tr><td class="py-2 px-3 font-mono font-bold text-purple-700">${e.modality}</td><td class="py-2 px-3"><strong>${e.name_ar || e.name}</strong><div class="text-[10px] text-slate-400">${e.name_en || ''}</div></td><td class="py-2 px-3 font-bold ${e.contrast ? 'text-rose-600' : 'text-emerald-700'}">${e.contrast ? '⚠️ بالصبغة' : 'عادي'}</td><td class="py-2 px-3 text-[11px]">${e.prep_notes_ar || e.prep || '—'}</td><td class="py-2 px-3 font-mono font-black text-emerald-700">${Number(e.cost || 350).toLocaleString()} ج.م</td></tr>`).join('');
    },

    renderFinance() {
        const el = document.getElementById('rad-finance-summary');
        if (!el) return;
        const orders = this.getOrders();
        const tot = orders.reduce((s, o) => s + Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), 0);
        const paid = orders.reduce((s, o) => s + Number(o.paid || 0), 0);
        el.innerHTML = `
            <div class="p-4 rounded-2xl bg-purple-50 border border-purple-200"><div class="text-xs font-bold text-purple-700">إجمالي إيراد الأشعة</div><div class="text-2xl font-black font-mono text-purple-800 mt-1">${tot.toLocaleString()} ج.م</div></div>
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200"><div class="text-xs font-bold text-emerald-700">المحصل النقدي</div><div class="text-2xl font-black font-mono text-emerald-800 mt-1">${paid.toLocaleString()} ج.م</div></div>
            <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200"><div class="text-xs font-bold text-amber-700">متبقي / شركات</div><div class="text-2xl font-black font-mono text-amber-800 mt-1">${Math.max(0, tot - paid).toLocaleString()} ج.م</div></div>`;
    },

    exportRadExcel() {
        const orders = this.getOrders();
        const header = ['التاريخ', 'الكود', 'المريض', 'ID', 'الفحص', 'الجهاز', 'الصبغة', 'القيمة', 'المدفوع', 'الحالة'];
        const csv = '\uFEFF' + [header, ...orders.map(o => [o.date || '', o.id, o.patient_name, o.patient_id || '', o.exam_name, o.modality, o.contrast ? 'بصبغة' : 'عادي', Number(o.net_cost !== undefined ? o.net_cost : (o.cost || 0)), Number(o.paid || 0), o.status])].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `radiology-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    _printHTML(html) {
        const area = document.getElementById('rad-print-area');
        if (area) { area.innerHTML = html; if (typeof window !== 'undefined' && typeof window.print === 'function') window.print(); }
    }
};

window.RadiologyApp = RadiologyApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => RadiologyApp.init());
    else RadiologyApp.init();
}
