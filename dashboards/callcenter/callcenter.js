/**
 * منظومة الكول سنتر وخدمة العملاء والحجز الهاتفي (CallCenterApp v1.0)
 * تدعم دورين:
 * - موظف الكول سنتر (callcenter): تسجيل المكالمات، الحجز الهاتفي المباشر للريسبشن، تأكيد المواعيد، متابعة Leads والتذاكر.
 * - مدير الكول سنتر (callcenter_manager): كافة مهام الكول سنتر + تعديل ومسح وفتح التذاكر والمكالمات المغلقة + مؤشرات الأداء + إنشاء يوزرات القسم.
 */

const CallCenterApp = {
    profile: null,
    activeTab: 'calls',

    _k(key) {
        return (typeof BranchManager !== 'undefined' && BranchManager.storageKey) ? BranchManager.storageKey(key) : key;
    },

    canManageRecords() {
        if (!this.profile) return false;
        return ['callcenter_manager', 'admin', 'superadmin', 'accountant'].includes(this.profile.role) || Auth.hasPermission('canEditRecords');
    },

    canDeleteRecords() {
        if (!this.profile) return false;
        return ['callcenter_manager', 'admin', 'superadmin', 'accountant'].includes(this.profile.role) || Auth.hasPermission('canDeleteRecords');
    },

    async init() {
        const authData = await Auth.protectRoute(['callcenter', 'callcenter_manager', 'accountant', 'admin', 'superadmin', 'trial']);
        if (!authData) return;
        this.profile = authData.profile;

        const badge = document.getElementById('cc-role-badge');
        if (badge) badge.textContent = `🎧 ${this.profile.full_name} (${this.profile.role_label})`;

        const staffBtn = document.getElementById('cc-create-staff-btn');
        if (staffBtn && Auth.canCreateDepartmentStaff()) {
            staffBtn.classList.remove('hidden');
        }

        const dt = document.getElementById('cc-appt-date');
        if (dt) dt.value = new Date().toISOString().split('T')[0];

        this.populateDoctorsAndProcs();
        this.ensureSeedData();
        this.bindEvents();
        this.refreshAll();
    },

    populateDoctorsAndProcs() {
        const docSel = document.getElementById('cc-doctor-select');
        const procSel = document.getElementById('cc-proc-select');
        const docs = (typeof ClinicLists !== 'undefined' ? ClinicLists.getAllDoctors().all : null) ||
            ['د. مؤمن البحيري', 'د. معتز علاء', 'د. محمد جمال', 'د. مي فريد', 'عيادة طب الأسنان', 'معمل التحاليل LIS', 'مركز الأشعة RIS'];
        if (docSel) docSel.innerHTML = docs.map(d => `<option value="${d}">${d}</option>`).join('');

        const procs = (typeof CatalogManager !== 'undefined' ? CatalogManager.getSheetProcedures() : null) ||
            [{ label: 'كشف استشاري تخصصي', defaultPrice: 0 }, { label: 'جلسة علاج طبيعي وتأهيل', defaultPrice: 0 }, { label: 'استشارة ومتابعة', defaultPrice: 0 }];
        if (procSel) {
            procSel.innerHTML = procs.map(p => {
                const pr = Number(p.defaultPrice || 0);
                return `<option value="${p.label}" data-price="${pr}">${p.label}${pr > 0 ? ' (' + pr + ' ج.م)' : ''}</option>`;
            }).join('');
        }

        const dirBox = document.getElementById('cc-prices-directory-box');
        if (dirBox) {
            dirBox.innerHTML = procs.map(p => {
                const pr = Number(p.defaultPrice || 0);
                return `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span class="font-bold">${p.label}</span>
                    <span class="font-mono font-black ${pr > 0 ? 'text-emerald-600' : 'text-amber-600'}">${pr > 0 ? pr.toLocaleString() + ' ج.م' : 'يُضاف يدوياً'}</span>
                </div>
            `;
            }).join('');
        }
    },

    getCalls() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_cc_calls_v1')) || '[]'); } catch (e) { return []; }
    },
    saveCalls(list) { localStorage.setItem(this._k('alwagih_cc_calls_v1'), JSON.stringify(list)); },

    getLeads() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_cc_leads_v1')) || '[]'); } catch (e) { return []; }
    },
    saveLeads(list) { localStorage.setItem(this._k('alwagih_cc_leads_v1'), JSON.stringify(list)); },

    getTickets() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_cc_tickets_v1')) || '[]'); } catch (e) { return []; }
    },
    saveTickets(list) { localStorage.setItem(this._k('alwagih_cc_tickets_v1'), JSON.stringify(list)); },

    ensureSeedData() {
        const isMain = typeof BranchManager === 'undefined' || BranchManager.isMainBranch();
        if (!isMain) return;
        if (!localStorage.getItem(this._k('alwagih_cc_calls_v1'))) {
            this.saveCalls([
                { id: 'cc_1', time: '11:20 ص', name: 'محمود عبد السلام', phone: '01012345678', source: 'مكالمة واردة مباشرة', purpose: 'حجز موعد جديد', doctor: 'د. مؤمن البحيري', procedure: 'كشف استشاري تخصصي', price: 350, date: new Date().toISOString().slice(0, 10), outcome: 'booked', notes: 'تم تأكيد الموعد وتحويله للريسبشن', agent: 'موظف الكول سنتر' },
                { id: 'cc_2', time: '12:05 م', name: 'هدى إبراهيم', phone: '01122334455', source: 'إعلان فيسبوك / إنستجرام', purpose: 'استفسار عن الأسعار والتعاقدات', doctor: 'د. معتز علاء', procedure: 'جلسة علاج طبيعي وتأهيل', price: 400, date: new Date().toISOString().slice(0, 10), outcome: 'followup', notes: 'تعاقد نقابة المهندسين — ستتصل لتأكيد الموعد المسائي', agent: 'موظف الكول سنتر' }
            ]);
        }
        if (!localStorage.getItem(this._k('alwagih_cc_leads_v1'))) {
            this.saveLeads([
                { id: 'ld_1', name: 'أحمد سامي', phone: '01234567890', campaign: 'حملة علاج طبيعي وتأهيل', notes: 'تأهيل ركبة بعد منظار', status: 'new' },
                { id: 'ld_2', name: 'مروة خالد', phone: '01098765432', campaign: 'حملة تجميل وزراعة الأسنان', notes: 'استفسار عن هوليوود سمايل وبانوراما', status: 'contacted' }
            ]);
        }
        if (!localStorage.getItem(this._k('alwagih_cc_tickets_v1'))) {
            this.saveTickets([
                { id: 'TK-101', patient: 'كريم عادل', phone: '01055667788', type: 'تقييم رضا ما بعد الزيارة', rating: 5, details: 'إشادة ممتازة بسرعة الاستقبال ونظافة المركز', status: 'closed' },
                { id: 'TK-102', patient: 'سميرة فؤاد', phone: '01199887766', type: 'استفسار طبي عاجل', rating: 4, details: 'طلب إرسال نسخة PDF من تقرير الأشعة على واتساب', status: 'open' }
            ]);
        }
    },

    bindEvents() {
        document.getElementById('cc-call-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitNewCall();
        });
    },

    switchTab(tab) {
        this.activeTab = tab;
        ['calls', 'confirmations', 'leads', 'tickets', 'team'].forEach(t => {
            const p = document.getElementById(`cc-panel-${t}`);
            const b = document.querySelector(`[data-cc-tab="${t}"]`);
            const on = t === tab;
            if (p) p.classList.toggle('hidden', !on);
            if (b) {
                b.className = on
                    ? 'px-4 py-2 rounded-xl text-xs font-black bg-sky-600 text-white shadow-sm'
                    : 'px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200';
            }
        });
        this.refreshAll();
    },

    async submitNewCall() {
        const name = document.getElementById('cc-caller-name')?.value.trim();
        const phone = document.getElementById('cc-caller-phone')?.value.trim();
        if (!name || !phone) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال اسم المتصل ورقم الهاتف أولاً', 'warning');
            if (!name) document.getElementById('cc-caller-name')?.focus();
            else document.getElementById('cc-caller-phone')?.focus();
            return;
        }

        const source = document.getElementById('cc-call-source')?.value || 'مكالمة واردة';
        const purpose = document.getElementById('cc-call-purpose')?.value || 'حجز موعد';
        const doctor = document.getElementById('cc-doctor-select')?.value || 'د. مؤمن البحيري';
        const procSel = document.getElementById('cc-proc-select');
        const procedure = procSel?.value || 'كشف';
        const price = Number(procSel?.options[procSel.selectedIndex]?.getAttribute('data-price') || 350);
        const date = document.getElementById('cc-appt-date')?.value || new Date().toISOString().slice(0, 10);
        const outcome = document.getElementById('cc-call-outcome')?.value || 'booked';
        const notes = document.getElementById('cc-call-notes')?.value.trim() || '';

        const callRec = {
            id: 'cc_' + Date.now(),
            time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
            name, phone, source, purpose, doctor, procedure, price, date, outcome, notes,
            agent: this.profile?.full_name || 'الكول سنتر'
        };

        const calls = this.getCalls();
        calls.unshift(callRec);
        this.saveCalls(calls);

        // إذا كانت النتيجة حجزاً → يرحّل مباشرة لقائمة حجوزات الريسبشن!
        if (outcome === 'booked') {
            this.pushPhoneBookingToReception({ name, phone, doctor, procedure, price, date, notes });
        }

        document.getElementById('cc-caller-name').value = '';
        document.getElementById('cc-caller-phone').value = '';
        document.getElementById('cc-call-notes').value = '';
        this.refreshAll();
        Utils.showToast(outcome === 'booked'
            ? `✅ تم تسجيل المكالمة وتحويل حجز (${name}) فوراً إلى شاشة الريسبشن!`
            : `✅ تم حفظ سجل مكالمة (${name}) في الكول سنتر`, 'success');
    },

    pushPhoneBookingToReception({ name, phone, doctor, procedure, price, date, notes }) {
        const apptKey = this._k('alwagih_appointments');
        let list = [];
        try { list = JSON.parse(localStorage.getItem(apptKey) || '[]') || []; } catch (e) {}
        const code = 'CC-' + String(Date.now()).slice(-5);
        let patientId = (typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId)
            ? ClinicLists.getOrCreatePatientId(name, phone)
            : ('PID-' + String(Date.now()).slice(-4));

        // تسميع وحفظ المتصل في سجل المرضى الموحد
        if (typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.upsertPatient === 'function') {
            try {
                const regRes = PatientRegistry.upsertPatient({ id: patientId, name, phone, contract_type: 'cash' });
                if (regRes && regRes.patient && regRes.patient.id) patientId = regRes.patient.id;
            } catch (e) {}
        }

        // توجيه الحجز تلقائياً للعيادة المطابقة (كشف/متابعة أو جلسات)
        const matchedClinic = (typeof ClinicLists !== 'undefined' && typeof ClinicLists.findMatchingClinic === 'function')
            ? ClinicLists.findMatchingClinic(doctor, procedure, date)
            : null;
        const dayInfo = (matchedClinic && typeof ClinicLists !== 'undefined') ? ClinicLists.getDayInfo(matchedClinic.dayKey) : null;
        const typeInfo = (matchedClinic && typeof ClinicLists !== 'undefined') ? (ClinicLists.LIST_TYPES[matchedClinic.listType] || ClinicLists.LIST_TYPES.exam_followup) : null;

        const newBooking = {
            id: 'apt_cc_' + Date.now(),
            booking_code: code,
            patient_id: patientId,
            clinic_id: matchedClinic ? matchedClinic.id : undefined,
            clinic_title: matchedClinic ? matchedClinic.clinicTitle : undefined,
            clinic_day_key: matchedClinic ? matchedClinic.dayKey : undefined,
            clinic_day_label: dayInfo ? dayInfo.label : undefined,
            list_type: matchedClinic ? matchedClinic.listType : 'exam_followup',
            list_type_label: typeInfo ? typeInfo.shortLabel : 'كشف ومتابعة',
            patient_name: name,
            patient_phone: phone,
            patient: { full_name: name, phone },
            exam_doctor: doctor,
            doctor_name: matchedClinic ? matchedClinic.doctorName : doctor,
            supervising_doctor: doctor,
            procedure_name: procedure,
            procedure_notes: notes ? `${procedure} (${notes})` : procedure,
            amount: Number(price || 0),
            patient_paid_amount: 0,
            remaining_balance: Number(price || 0),
            payment_type: 'cash',
            payment_method_label: 'حجز كول سنتر (يُحصّل بالاستقبال)',
            date: date || new Date().toISOString().slice(0, 10),
            time_slot: '16:00',
            status: 'pending',
            booked_via: 'الكول سنتر',
            cc_confirmed: 'تم الحجز هاتفياً',
            from_google_sheet: false,
            sheet_synced: false
        };
        list.unshift(newBooking);
        localStorage.setItem(apptKey, JSON.stringify(list));
    },

    sendWhatsAppPrep(name, phone, doctor, date, procedure, notes) {
        const clean = String(phone || '').replace(/\D/g, '');
        const intl = clean.startsWith('0') ? '2' + clean : clean;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getInfo) ? CenterBranding.getInfo().centerName : 'نظام الوجيه الطبي';
        const msg = `أهلاً بحضرتك أ/ ${name} في ${center} 🌟\nتم تسجيل موعدكم مع (${doctor}) — الخدمة: ${procedure}\n📅 التاريخ: ${date}\n${notes ? '📌 تعليمات التحضير: ' + notes + '\n' : ''}نتشرف بحضوركم، ولأي استفسار خدمة العملاء في خدمتكم.`;
        window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank');
    },

    refreshAll() {
        this.renderCallsTable();
        this.renderConfirmationsTable();
        this.renderLeadsTable();
        this.renderTicketsTable();
        this.renderTeamStats();
        this.updateKPIs();
    },

    updateKPIs() {
        const calls = this.getCalls();
        const leads = this.getLeads();
        const tickets = this.getTickets();
        let appts = [];
        try { appts = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]') || []; } catch (e) {}

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('cc-kpi-calls', calls.length);
        set('cc-kpi-booked', calls.filter(c => c.outcome === 'booked').length);
        set('cc-kpi-confirmed', appts.filter(a => a.cc_confirmed === 'مؤكد هاتفياً' || a.status === 'confirmed').length);
        set('cc-kpi-leads', leads.length);
        set('cc-kpi-tickets', tickets.filter(t => t.status !== 'closed').length);
    },

    renderCallsTable() {
        const tbody = document.getElementById('cc-calls-tbody');
        if (!tbody) return;
        const q = (document.getElementById('cc-search-calls')?.value || '').toLowerCase().trim();
        const list = this.getCalls().filter(c => !q || [c.name, c.phone, c.doctor, c.procedure, c.notes].join(' ').toLowerCase().includes(q));
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-400">لا توجد مكالمات مسجلة بعد</td></tr>`;
            return;
        }
        const badgeMap = {
            booked: '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">✅ تم الحجز للريسبشن</span>',
            followup: '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">⏳ متابعة لاحقة</span>',
            answered: '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px]">ℹ️ استفسار مجاب</span>',
            no_answer: '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">📵 لم يرد</span>'
        };
        tbody.innerHTML = list.map(c => `
            <tr class="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td class="py-2.5 px-3 font-mono text-slate-500">${c.time}<div class="text-[10px]">${c.date || ''}</div></td>
                <td class="py-2.5 px-3"><strong>${c.name}</strong><div class="font-mono text-[11px] text-slate-500">${c.phone}</div></td>
                <td class="py-2.5 px-3"><div>${c.source}</div><div class="text-[10px] text-sky-600 font-bold">${c.purpose}</div></td>
                <td class="py-2.5 px-3"><strong>${c.doctor}</strong><div class="text-[10px] text-slate-500">${c.procedure} (${c.price} ج.م)</div></td>
                <td class="py-2.5 px-3 text-[11px]">${c.agent || 'الكول سنتر'}</td>
                <td class="py-2.5 px-3">${badgeMap[c.outcome] || c.outcome}${c.notes ? `<div class="text-[10px] text-slate-500 mt-0.5">${c.notes}</div>` : ''}</td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        <button type="button" onclick="CallCenterApp.sendWhatsAppPrep('${c.name.replace(/'/g,"\\'")}','${c.phone}','${c.doctor.replace(/'/g,"\\'")}','${c.date}','${c.procedure.replace(/'/g,"\\'")}','${(c.notes||'').replace(/'/g,"\\'")}')" class="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">💬 واتساب</button>
                        ${c.outcome !== 'booked' ? `<button type="button" onclick="CallCenterApp.convertCallToBooking('${c.id}')" class="px-2 py-1 rounded-lg bg-sky-600 text-white font-black text-[10px]">📅 تحويل لحجز</button>` : ''}
                        ${this.canManageRecords() ? `<button type="button" onclick="CallCenterApp.editCallPrompt('${c.id}')" class="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-[10px]">✏️ تعديل</button>` : ''}
                        ${this.canDeleteRecords() ? `<button type="button" onclick="CallCenterApp.deleteCall('${c.id}')" class="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold text-[10px]">🗑️ مسح</button>` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    },

    convertCallToBooking(callId) {
        const list = this.getCalls();
        const c = list.find(x => x.id === callId);
        if (!c) return;
        c.outcome = 'booked';
        this.saveCalls(list);
        this.pushPhoneBookingToReception(c);
        this.refreshAll();
        Utils.showToast(`✅ تم تحويل مكالمة (${c.name}) إلى حجز فعلي بشاشة الريسبشن!`, 'success');
    },

    editCallPrompt(callId) {
        if (!this.canManageRecords()) return;
        const list = this.getCalls();
        const c = list.find(x => x.id === callId);
        if (!c) return;
        const nextNotes = prompt(`تعديل ملاحظات وموعد المتصل (${c.name}):`, c.notes || '');
        if (nextNotes === null) return;
        c.notes = nextNotes.trim();
        this.saveCalls(list);
        this.renderCallsTable();
        Utils.showToast('✅ تم تعديل سجل المكالمة بصلاحية مدير الكول سنتر', 'success');
    },

    deleteCall(callId) {
        if (!this.canDeleteRecords()) return;
        if (!confirm('تأكيد مسح سجل المكالمة نهائياً؟')) return;
        this.saveCalls(this.getCalls().filter(x => x.id !== callId));
        this.refreshAll();
        Utils.showToast('🗑️ تم مسح سجل المكالمة', 'info');
    },

    renderConfirmationsTable() {
        const tbody = document.getElementById('cc-confirm-tbody');
        if (!tbody) return;
        let appts = [];
        try { appts = JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]') || []; } catch (e) {}
        const showing = appts.slice(0, 35);
        if (showing.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-slate-400">لا توجد مواعيد حالية للتأكيد</td></tr>`;
            return;
        }
        tbody.innerHTML = showing.map(a => {
            const pName = a.patient?.full_name || a.patient_name || 'مريض';
            const pPhone = a.patient?.phone || a.patient_phone || '—';
            const doc = a.exam_doctor || a.doctor_name || 'العيادة';
            const proc = a.procedure_name || a.procedure_notes || 'كشف';
            const ccState = a.cc_confirmed || 'بانتظار الاتصال التأكيدي';
            return `
                <tr class="border-b border-slate-100 dark:border-slate-800">
                    <td class="py-2.5 px-3 font-mono font-bold text-sky-700">${a.booking_code || a.id}</td>
                    <td class="py-2.5 px-3"><strong>${pName}</strong><div class="font-mono text-[11px] text-slate-500">${pPhone}</div></td>
                    <td class="py-2.5 px-3"><div>${doc}</div><div class="text-[10px] text-slate-500">${proc}</div></td>
                    <td class="py-2.5 px-3 font-mono">${a.date || ''}</td>
                    <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${ccState === 'مؤكد هاتفياً' ? 'bg-emerald-100 text-emerald-800' : (ccState === 'لم يرد' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700')}">${ccState}</span></td>
                    <td class="py-2.5 px-3 text-center">
                        <div class="flex items-center justify-center gap-1 flex-wrap">
                            <button type="button" onclick="CallCenterApp.setApptConfirmState('${a.id}','مؤكد هاتفياً','confirmed')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">✅ تم التأكيد</button>
                            <button type="button" onclick="CallCenterApp.setApptConfirmState('${a.id}','لم يرد',null)" class="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold text-[10px]">📵 لم يرد</button>
                            <button type="button" onclick="CallCenterApp.sendWhatsAppPrep('${pName.replace(/'/g,"\\'")}','${pPhone}','${doc.replace(/'/g,"\\'")}','${a.date||''}','${proc.replace(/'/g,"\\'")}','يرجى الحضور قبل الموعد بـ 15 دقيقة')" class="px-2 py-1 rounded-lg bg-green-100 text-green-800 font-bold text-[10px]">💬 تذكير واتساب</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async setApptConfirmState(apptId, label, newStatus) {
        const apptKey = this._k('alwagih_appointments');
        let appts = [];
        try { appts = JSON.parse(localStorage.getItem(apptKey) || '[]') || []; } catch (e) {}
        const target = appts.find(x => String(x.id) === String(apptId) || String(x.booking_code) === String(apptId));
        if (!target) return;
        target.cc_confirmed = label;
        if (newStatus) {
            target.status = newStatus;
            if (newStatus === 'confirmed') {
                target.confirmed_by = this.profile?.full_name || 'الكول سنتر';
                target.confirmed_at = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
            }
        }
        localStorage.setItem(apptKey, JSON.stringify(appts));

        // حفظ التعديل في overrides حتى لا يُمسح عند سحب الشيت في الريسبشن أو الطبيب
        try {
            const ovKey = this._k('alwagih_visit_overrides_v1');
            const ov = JSON.parse(localStorage.getItem(ovKey) || '{}') || {};
            ov[String(target.id)] = { ...target };
            if (target.booking_code) ov[String(target.booking_code)] = { ...target };
            localStorage.setItem(ovKey, JSON.stringify(ov));
        } catch (e) {}

        if (newStatus === 'confirmed' && typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite()) {
            try { await SheetsSync.syncCaseToSheet(target, 'confirm_booking'); } catch (e) {}
        }

        this.refreshAll();
        Utils.showToast(`📞 تم تحديث حالة الحجز إلى: ${label} (مسمّع في الريسبشن والطبيب)`, 'success');
    },

    addLead() {
        const name = document.getElementById('lead-name')?.value.trim();
        const phone = document.getElementById('lead-phone')?.value.trim();
        const campaign = document.getElementById('lead-campaign')?.value || 'حملة إعلانية';
        const notes = document.getElementById('lead-notes')?.value.trim() || '';
        if (!name || !phone) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال اسم العميل المحتمل ورقم الهاتف أولاً', 'warning');
            if (!name) document.getElementById('lead-name')?.focus();
            else document.getElementById('lead-phone')?.focus();
            return;
        }
        const list = this.getLeads();
        list.unshift({ id: 'ld_' + Date.now(), name, phone, campaign, notes, status: 'new' });
        this.saveLeads(list);
        document.getElementById('lead-name').value = '';
        document.getElementById('lead-phone').value = '';
        document.getElementById('lead-notes').value = '';
        this.refreshAll();
        Utils.showToast('✅ تم تسجيل العميل المحتمل في قائمة المتابعة', 'success');
    },

    convertLeadToBooking(leadId) {
        const list = this.getLeads();
        const ld = list.find(x => x.id === leadId);
        if (!ld) return;
        ld.status = 'converted';
        this.saveLeads(list);
        this.pushPhoneBookingToReception({
            name: ld.name, phone: ld.phone, doctor: 'د. مؤمن البحيري',
            procedure: ld.campaign, price: 350, date: new Date().toISOString().slice(0, 10), notes: ld.notes
        });
        this.refreshAll();
        Utils.showToast(`🎉 تم تحويل العميل (${ld.name}) إلى حجز رسمي في شاشة الريسبشن!`, 'success');
    },

    renderLeadsTable() {
        const tbody = document.getElementById('cc-leads-tbody');
        if (!tbody) return;
        const list = this.getLeads();
        tbody.innerHTML = list.map(ld => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-bold">${ld.name}</td>
                <td class="py-2.5 px-3 font-mono">${ld.phone}</td>
                <td class="py-2.5 px-3">${ld.campaign}</td>
                <td class="py-2.5 px-3 text-slate-500">${ld.notes || '—'}</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${ld.status === 'converted' ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'}">${ld.status === 'converted' ? '✅ تم التحويل لحجز' : '🎯 قيد المتابعة'}</span></td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1">
                        ${ld.status !== 'converted' ? `<button type="button" onclick="CallCenterApp.convertLeadToBooking('${ld.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">📅 تحويل لحجز بالريسبشن</button>` : ''}
                        ${this.canDeleteRecords() ? `<button type="button" onclick="CallCenterApp.saveLeads(CallCenterApp.getLeads().filter(x=>x.id!=='${ld.id}'));CallCenterApp.refreshAll();" class="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold text-[10px]">🗑️</button>` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    },

    addTicket() {
        const patient = document.getElementById('tk-patient')?.value.trim();
        const phone = document.getElementById('tk-phone')?.value.trim();
        const type = document.getElementById('tk-type')?.value || 'تقييم رضا';
        const rating = Number(document.getElementById('tk-rating')?.value || 5);
        const details = document.getElementById('tk-details')?.value.trim() || '';
        if (!patient) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال اسم المريض أولاً لتسجيل التذكرة', 'warning');
            document.getElementById('tk-patient')?.focus();
            return;
        }
        const list = this.getTickets();
        list.unshift({ id: 'TK-' + (101 + list.length), patient, phone, type, rating, details, status: 'open' });
        this.saveTickets(list);
        document.getElementById('tk-patient').value = '';
        document.getElementById('tk-phone').value = '';
        document.getElementById('tk-details').value = '';
        this.refreshAll();
        Utils.showToast('🎫 تم تسجيل التذكرة في سجل خدمة العملاء', 'success');
    },

    toggleTicketStatus(id, reopen = false) {
        if (reopen && !this.canManageRecords()) {
            Utils.showToast('⛔ إعادة فتح التذاكر المغلقة مقتصرة على مدير الكول سنتر أو مدير العيادة', 'error');
            return;
        }
        const list = this.getTickets();
        const tk = list.find(x => x.id === id);
        if (!tk) return;
        tk.status = reopen ? 'open' : 'closed';
        this.saveTickets(list);
        this.refreshAll();
    },

    renderTicketsTable() {
        const tbody = document.getElementById('cc-tickets-tbody');
        if (!tbody) return;
        const list = this.getTickets();
        tbody.innerHTML = list.map(t => `
            <tr class="border-b border-slate-100 dark:border-slate-800">
                <td class="py-2.5 px-3 font-mono font-black text-amber-600">${t.id}</td>
                <td class="py-2.5 px-3"><strong>${t.patient}</strong><div class="font-mono text-[10px] text-slate-500">${t.phone || ''}</div></td>
                <td class="py-2.5 px-3"><div>${t.type}</div><div class="text-amber-500">${'⭐'.repeat(t.rating || 5)}</div></td>
                <td class="py-2.5 px-3">${t.details || '—'}</td>
                <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${t.status === 'closed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${t.status === 'closed' ? '✓ تم الحل والإغلاق' : '⏳ مفتوحة للمتابعة'}</span></td>
                <td class="py-2.5 px-3 text-center">
                    <div class="flex items-center justify-center gap-1">
                        ${t.status !== 'closed'
                            ? `<button type="button" onclick="CallCenterApp.toggleTicketStatus('${t.id}',false)" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-[10px]">✓ إغلاق التذكرة</button>`
                            : (this.canManageRecords() ? `<button type="button" onclick="CallCenterApp.toggleTicketStatus('${t.id}',true)" class="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px]">🔓 فتح للتعديل</button>` : '<span class="text-slate-400 text-[10px]">مغلقة</span>')}
                        ${this.canDeleteRecords() ? `<button type="button" onclick="CallCenterApp.saveTickets(CallCenterApp.getTickets().filter(x=>x.id!=='${t.id}'));CallCenterApp.refreshAll();" class="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold text-[10px]">🗑️</button>` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    },

    renderTeamStats() {
        const box = document.getElementById('cc-team-stats-box');
        if (!box) return;
        const calls = this.getCalls();
        const byAgent = {};
        calls.forEach(c => {
            const ag = c.agent || 'موظف الكول سنتر';
            if (!byAgent[ag]) byAgent[ag] = { total: 0, booked: 0 };
            byAgent[ag].total++;
            if (c.outcome === 'booked') byAgent[ag].booked++;
        });
        const entries = Object.entries(byAgent);
        box.innerHTML = entries.length === 0 ? '<div class="text-slate-400">لا توجد إحصائيات بعد</div>' : entries.map(([ag, st]) => {
            const pct = st.total > 0 ? Math.round((st.booked / st.total) * 100) : 0;
            return `
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div><strong>🎧 ${ag}</strong><div class="text-[11px] text-slate-500">إجمالي المكالمات: ${st.total} • حجوزات محققة: ${st.booked}</div></div>
                    <span class="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-black">تحويل ${pct}%</span>
                </div>
            `;
        }).join('');
    },

    printDailyReport() {
        const calls = this.getCalls();
        const centerInfo = (typeof CenterBranding !== 'undefined' && typeof CenterBranding.getIdentity === 'function')
            ? CenterBranding.getIdentity()
            : { centerName: 'مجمع الوجيه الطبي التخصصي' };
        const hdr = (typeof CenterBranding !== 'undefined' && typeof CenterBranding.buildPrintHeaderHTML === 'function')
            ? CenterBranding.buildPrintHeaderHTML('التقرير اليومي لقسم الكول سنتر وخدمة العملاء', new Date().toLocaleDateString('ar-EG'))
            : `<h2>📞 التقرير اليومي لقسم الكول سنتر — ${centerInfo.centerName}</h2>`;
        const inner = `
            ${hdr}
            <div style="margin:10px 0;font-size:13px;">إجمالي المكالمات: <strong>${calls.length}</strong> • الحجوزات المحولة للريسبشن: <strong>${calls.filter(c=>c.outcome==='booked').length}</strong> • التاريخ: ${new Date().toLocaleDateString('ar-EG')}</div>
            <table><thead><tr><th>الوقت</th><th>المريض</th><th>الهاتف</th><th>المصدر</th><th>الطبيب / الخدمة</th><th>الموظف</th><th>النتيجة</th></tr></thead>
            <tbody>${calls.map(c => `<tr><td>${c.time}</td><td>${c.name}</td><td>${c.phone}</td><td>${c.source}</td><td>${c.doctor} — ${c.procedure}</td><td>${c.agent}</td><td>${c.outcome}</td></tr>`).join('') || '<tr><td colspan="7" style="text-align:center;">لا توجد مكالمات مسجلة اليوم</td></tr>'}</tbody></table>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview('التقرير اليومي لقسم الكول سنتر', inner);
        }
    }
};

window.CallCenterApp = CallCenterApp;
document.addEventListener('DOMContentLoaded', () => CallCenterApp.init());
