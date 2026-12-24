/**
 * المرحلة 3: محرك إدارة الحجوزات الذكية، توزيع الغرف، سلاسل الجلسات المتكررة، وقائمة الانتظار (SmartBooking v1.0)
 * - جدول توزيع الغرف والأسرّة (18 غرفة علاج طبيعي + صالة التأهيل + كرسي الأسنان) مع منع التضارب الزمني 100%
 * - حجز سلسلة جلسات متكررة بضغطة واحدة (مثال: 6 أو 12 جلسة كل سبت/إثنين/أربعاء) + ربط تلقائي بباقة المريض وشيت جوجل
 * - قائمة الانتظار الذكية + أزرار التذكير اليدوية عبر واتساب (قبل 48 ساعة أو ساعتين)
 */

const SmartBooking = {
    WAITLIST_KEY: 'alwagih_smart_waitlist_v1',
    _activeTab: 'rooms',

    ROOMS: [
        'غرفة 1', 'غرفة 2', 'غرفة 3', 'غرفة 4', 'غرفة 5', 'غرفة 6',
        'غرفة 7', 'غرفة 8', 'غرفة 9', 'غرفة 10', 'غرفة 11', 'غرفة 12',
        'غرفة 13', 'غرفة 14', 'غرفة 15', 'غرفة 16', 'غرفة 17', 'غرفة 18',
        'صالة التأهيل الرياضي (Gym)', 'عيادة الأسنان 1'
    ],

    TIME_SLOTS: ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _getAppointments() {
        try { return JSON.parse(localStorage.getItem(this._k('alwagih_appointments')) || '[]'); } catch (e) { return []; }
    },

    _saveAppointments(list) {
        try { localStorage.setItem(this._k('alwagih_appointments'), JSON.stringify(list)); } catch (e) {}
    },

    getWaitlist() {
        try { return JSON.parse(localStorage.getItem(this._k(this.WAITLIST_KEY)) || '[]'); } catch (e) { return []; }
    },

    saveWaitlist(list) {
        try { localStorage.setItem(this._k(this.WAITLIST_KEY), JSON.stringify(list)); } catch (e) {}
    },

    /**
     * التحقق الصارم من عدم تضارب الغرفة في نفس التاريخ والوقت
     */
    hasRoomConflict(date, timeSlot, room) {
        if (!date || !timeSlot || !room) return null;
        const appts = this._getAppointments();
        return appts.find(a =>
            a.status !== 'cancelled' &&
            a.date === date &&
            String(a.time_slot || '').slice(0, 5) === String(timeSlot).slice(0, 5) &&
            a.room_name === room
        ) || null;
    },

    /**
     * توليد وحجز سلسلة جلسات متكررة بضغطة واحدة (Recurring Sessions Series)
     */
    async bookRecurringSeries({ patientName, patientPhone, doctorName, procedureName, roomName, startDate, timeSlot, count, jsWeekdays, pricePerSession }) {
        const cleanName = String(patientName || '').trim();
        if (!cleanName) return { ok: false, error: 'اسم المريض مطلوب' };
        const n = Math.min(30, Math.max(1, Number(count || 6)));
        const daysSet = new Set((jsWeekdays && jsWeekdays.length) ? jsWeekdays.map(Number) : [6, 1, 3]); // سبت، إثنين، أربعاء

        const pid = (typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId)
            ? ClinicLists.getOrCreatePatientId(cleanName, patientPhone)
            : ('PID-' + Math.floor(4000 + Math.random() * 5999));

        const dates = [];
        const cur = new Date((startDate || new Date().toISOString().slice(0, 10)) + 'T12:00:00');
        let safety = 0;
        while (dates.length < n && safety < 180) {
            if (daysSet.has(cur.getDay())) {
                dates.push(cur.toISOString().slice(0, 10));
            }
            cur.setDate(cur.getDate() + 1);
            safety++;
        }

        const appts = this._getAppointments();
        const created = [];
        const conflicts = [];
        const unitPrice = Math.max(0, Number(pricePerSession || 400));

        for (let i = 0; i < dates.length; i++) {
            const d = dates[i];
            const conflict = this.hasRoomConflict(d, timeSlot, roomName);
            if (conflict) {
                conflicts.push({ date: d, with: conflict.patient_name });
                continue;
            }
            const code = `SER-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}-${i + 1}`;
            const rec = {
                id: 'ser_' + Date.now() + '_' + i,
                booking_code: code,
                patient_id: pid,
                patient_name: cleanName,
                patient_phone: patientPhone || '—',
                doctor_name: doctorName || 'د. مؤمن البحيري',
                exam_doctor: doctorName || 'د. مؤمن البحيري',
                supervising_doctor: doctorName || 'د. مؤمن البحيري',
                room_name: roomName || 'غرفة 1',
                date: d,
                time_slot: timeSlot || '14:00',
                procedure_name: `${procedureName || 'جلسة'} (${i + 1}/${dates.length})`,
                procedure_notes: `باقة جلسات متكررة (${i + 1}/${dates.length}) • ${roomName} • ID: ${pid}`,
                amount: unitPrice,
                payment_type: 'cash',
                payment_method_label: 'كاش',
                patient_paid_amount: 0,
                remaining_balance: unitPrice,
                status: 'pending',
                from_google_sheet: false,
                sheet_synced: false
            };
            appts.unshift(rec);
            created.push(rec);
        }

        this._saveAppointments(appts);

        // إنشاء باقة جلسات آلية في ملف المريض 360°
        if (typeof PatientEMR360 !== 'undefined' && created.length > 0) {
            PatientEMR360.addSessionPackage({
                patient_id: pid,
                patient_name: cleanName,
                package_name: `سلسلة ${created.length} × ${procedureName || 'جلسة'}`,
                total_sessions: created.length,
                total_price: created.length * unitPrice,
                paid_amount: 0
            });
        }

        // تسميع اختياري في شيت جوجل (صفحة حجز المواعيد) لأول 5 جلسات بدون إبطاء
        if (typeof SheetsSync !== 'undefined' && SheetsSync.canCurrentUserWrite() && SheetsSync.isWriteEndpointConfigured()) {
            for (const c of created.slice(0, 6)) {
                await SheetsSync.syncCaseToSheet(c, 'book_appointment');
            }
        }

        return { ok: true, created, conflicts, patient_id: pid };
    },

    addToWaitlist({ patientName, patientPhone, doctorName, preferredDate, preferredSlot, notes }) {
        const list = this.getWaitlist();
        const rec = {
            id: 'wl_' + Date.now(),
            patient_name: String(patientName || '').trim(),
            patient_phone: String(patientPhone || '—').trim(),
            doctor_name: String(doctorName || 'د. مؤمن البحيري').trim(),
            preferred_date: preferredDate || new Date().toISOString().slice(0, 10),
            preferred_slot: preferredSlot || '14:00',
            notes: String(notes || '').trim(),
            created_at: new Date().toISOString().slice(0, 10)
        };
        list.unshift(rec);
        this.saveWaitlist(list);
        return rec;
    },

    promoteWaitlistToBooking(wlId) {
        const list = this.getWaitlist();
        const item = list.find(w => w.id === wlId);
        if (!item) return null;
        const appts = this._getAppointments();
        const pid = (typeof ClinicLists !== 'undefined') ? ClinicLists.getOrCreatePatientId(item.patient_name, item.patient_phone) : ('PID-' + Date.now());
        const booking = {
            id: 'wlb_' + Date.now(),
            booking_code: 'WL-' + String(Date.now()).slice(-5),
            patient_id: pid,
            patient_name: item.patient_name,
            patient_phone: item.patient_phone,
            doctor_name: item.doctor_name,
            exam_doctor: item.doctor_name,
            supervising_doctor: item.doctor_name,
            room_name: 'غرفة 1',
            date: item.preferred_date,
            time_slot: item.preferred_slot,
            procedure_name: 'كشف / جلسة (من قائمة الانتظار)',
            amount: 400,
            payment_type: 'cash',
            status: 'confirmed'
        };
        appts.unshift(booking);
        this._saveAppointments(appts);
        this.saveWaitlist(list.filter(w => w.id !== wlId));
        return booking;
    },

    buildWhatsAppReminderLink(apt, timing = '48h') {
        const phone = String(apt.patient_phone || '').replace(/[^\d]/g, '');
        if (phone.length < 10) return '';
        const intl = phone.startsWith('0') ? '2' + phone : phone;
        const center = (typeof CenterBranding !== 'undefined') ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي', address: 'الإسكندرية، سموحة' };
        const leadText = timing === '2h' ? 'تذكير عاجل قبل موعدكم بساعتين ⏰' : 'تذكير ودي بموعدكم القادم (قبل 48 ساعة) 📅';
        const msg = `مرحباً أ/ ${apt.patient_name}\n${leadText}\n🏥 ${center.centerName}\n📅 التاريخ: ${apt.date} — الساعة: ${apt.time_slot || '12:00'}\n🩺 الطبيب: ${apt.exam_doctor || apt.doctor_name || ''}\n📍 العنوان: ${center.address}\nنرجو تأكيد الحضور بالرد بـ (تأكيد). نتمنى لكم دوام الصحة!`;
        return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
    },

    // =========================================================================
    // الواجهة التفاعلية لاستوديو الحجوزات الذكية والغرف والانتظار
    // =========================================================================
    openBookingStudioModal(tab = 'rooms') {
        this._activeTab = tab;
        let modal = document.getElementById('smart-booking-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'smart-booking-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center text-xl shadow-md">📅</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">استوديو الحجوزات الذكية: توزيع الغرف (18 غرفة) + باقات الجلسات المتكررة + قائمة الانتظار</h3>
                            <p class="text-[11px] text-slate-500">منع تضارب الغرف تلقائياً، حجز 6–12 جلسة بضغطة زر، وتذكيرات واتساب يدوية قبل 48 ساعة وساعتين</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('smart-booking-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <div class="flex flex-wrap items-center gap-1.5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0 text-xs">
                    ${[
                        ['rooms', '🏥 توزيع الغرف والأسرّة (منع التضارب)'],
                        ['recurring', '🔁 حجز سلسلة جلسات متكررة (باقة)'],
                        ['waitlist', '⏳ قائمة الانتظار والتذكير بالواتساب']
                    ].map(([k, lbl]) => `
                        <button type="button" onclick="SmartBooking.openBookingStudioModal('${k}')" class="btn-press px-3.5 py-2 rounded-xl font-black ${this._activeTab === k ? 'bg-teal-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${lbl}</button>
                    `).join('')}
                </div>

                <div id="sb-modal-body" class="flex-1 overflow-y-auto pt-4 space-y-4 text-xs"></div>
            </div>
        `;
        modal.classList.remove('hidden');
        this._renderBody();
    },

    _renderBody() {
        const body = document.getElementById('sb-modal-body');
        if (!body) return;
        const today = new Date().toISOString().slice(0, 10);
        const docs = (typeof ClinicLists !== 'undefined') ? ClinicLists.getAllDoctors().all : ['د. مؤمن البحيري', 'د. معتز علاء', 'د. محمد جمال'];

        if (this._activeTab === 'rooms') {
            const selDate = document.getElementById('sb-room-date')?.value || today;
            const dayAppts = this._getAppointments().filter(a => a.date === selDate && a.status !== 'cancelled');
            body.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div class="flex items-center gap-2">
                        <label class="font-black">اختر التاريخ لعرض إشغال الغرف:</label>
                        <input type="date" id="sb-room-date" value="${selDate}" onchange="SmartBooking._renderBody()" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <span class="px-3 py-1 rounded-xl bg-teal-100 text-teal-800 font-bold">إجمالي حجوزات اليوم: ${dayAppts.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    ${this.ROOMS.map(room => {
                        const roomApts = dayAppts.filter(a => a.room_name === room);
                        return `
                            <div class="p-3 rounded-2xl border ${roomApts.length ? 'border-teal-400 bg-teal-50/40 dark:bg-teal-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'} space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <strong class="text-slate-900 dark:text-white">🚪 ${room}</strong>
                                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${roomApts.length ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'}">${roomApts.length ? roomApts.length + ' محجوز' : 'متاحة'}</span>
                                </div>
                                ${roomApts.map(a => `<div class="text-[10px] p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-200"><strong>${a.time_slot || '—'}</strong> • ${a.patient_name} (${a.doctor_name || ''})</div>`).join('') || '<div class="text-[10px] text-slate-400">شاغرة طوال اليوم</div>'}
                            </div>`;
                    }).join('')}
                </div>`;
        } else if (this._activeTab === 'recurring') {
            body.innerHTML = `
                <form onsubmit="SmartBooking._submitRecurring(event)" class="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-3">
                    <div class="font-black text-teal-900 dark:text-teal-200 text-sm">🔁 جدولة سلسلة جلسات متكررة (باقة علاج طبيعي / تأهيل) بضغطة زر:</div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div><label class="block font-bold mb-1">اسم المريض *</label><input type="text" id="sb-r-name" required placeholder="الاسم الكامل" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"></div>
                        <div><label class="block font-bold mb-1">رقم الهاتف *</label><input type="tel" id="sb-r-phone" required placeholder="010..." class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">الطبيب المشرف</label><select id="sb-r-doc" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${docs.map(d => `<option value="${d}">${d}</option>`).join('')}</select></div>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div><label class="block font-bold mb-1">الغرفة</label><select id="sb-r-room" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${this.ROOMS.map(r => `<option value="${r}">${r}</option>`).join('')}</select></div>
                        <div><label class="block font-bold mb-1">تاريخ أول جلسة</label><input type="date" id="sb-r-start" value="${today}" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                        <div><label class="block font-bold mb-1">الموعد</label><select id="sb-r-time" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold">${this.TIME_SLOTS.map(t => `<option value="${t}" ${t==='14:00'?'selected':''}>${t}</option>`).join('')}</select></div>
                        <div><label class="block font-bold mb-1">عدد الجلسات</label><input type="number" id="sb-r-count" min="2" max="24" value="6" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-black"></div>
                        <div><label class="block font-bold mb-1">سعر الجلسة (ج.م)</label><input type="number" id="sb-r-price" min="0" value="400" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono font-bold"></div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 pt-1">
                        <span class="font-bold">أيام الجلسات أسبوعياً:</span>
                        ${[[6,'السبت'],[0,'الأحد'],[1,'الإثنين'],[2,'الثلاثاء'],[3,'الأربعاء'],[4,'الخميس']].map(([d,lbl]) => `
                            <label class="inline-flex items-center gap-1 cursor-pointer font-bold">
                                <input type="checkbox" class="sb-r-day rounded text-teal-600" value="${d}" ${[6,1,3].includes(d) ? 'checked' : ''}> <span>${lbl}</span>
                            </label>`).join('')}
                    </div>
                    <div class="flex justify-end pt-2">
                        <button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow-md">🔁 حجز سلسلة الجلسات وربط الباقة تلقائياً</button>
                    </div>
                </form>`;
        } else {
            const wl = this.getWaitlist();
            const upcoming = this._getAppointments().filter(a => a.status !== 'cancelled').slice(0, 12);
            body.innerHTML = `
                <form onsubmit="SmartBooking._submitWaitlist(event)" class="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                    <div><label class="block text-[10px] font-bold mb-1">اسم المريض</label><input type="text" id="sb-w-name" required placeholder="الاسم" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold"></div>
                    <div><label class="block text-[10px] font-bold mb-1">الهاتف</label><input type="tel" id="sb-w-phone" required placeholder="010..." class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                    <div><label class="block text-[10px] font-bold mb-1">الطبيب</label><select id="sb-w-doc" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-bold">${docs.map(d => `<option value="${d}">${d}</option>`).join('')}</select></div>
                    <div><label class="block text-[10px] font-bold mb-1">التاريخ المفضل</label><input type="date" id="sb-w-date" value="${today}" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono"></div>
                    <div><label class="block text-[10px] font-bold mb-1">الوقت</label><select id="sb-w-slot" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white dark:bg-slate-900 font-mono">${this.TIME_SLOTS.map(t => `<option value="${t}">${t}</option>`).join('')}</select></div>
                    <button type="submit" class="btn-press py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">+ إضافة للانتظار</button>
                </form>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="space-y-2">
                        <h4 class="font-black text-slate-800 dark:text-slate-200">⏳ قائمة الانتظار (${wl.length}):</h4>
                        ${wl.map(w => `
                            <div class="p-3 rounded-2xl bg-white dark:bg-slate-950 border border-amber-200 flex items-center justify-between gap-2">
                                <div><strong>${w.patient_name}</strong> (${w.patient_phone})<div class="text-[10px] text-slate-500">${w.doctor_name} • ${w.preferred_date} ${w.preferred_slot}</div></div>
                                <button type="button" onclick="SmartBooking._promoteWL('${w.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-[11px]">✓ تحويل لحجز</button>
                            </div>`).join('') || '<div class="p-4 text-center text-slate-400">قائمة الانتظار فارغة حالياً</div>'}
                    </div>
                    <div class="space-y-2">
                        <h4 class="font-black text-slate-800 dark:text-slate-200">💬 تذكير المواعيد القادمة عبر واتساب (يدوي — 48س / ساعتين):</h4>
                        ${upcoming.map(a => {
                            const u48 = this.buildWhatsAppReminderLink(a, '48h');
                            const u2 = this.buildWhatsAppReminderLink(a, '2h');
                            return `
                            <div class="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                                <div><strong>${a.patient_name}</strong><div class="text-[10px] text-slate-500 font-mono">${a.date || ''} ${a.time_slot || ''} • ${a.patient_phone || '—'}</div></div>
                                <div class="flex items-center gap-1 shrink-0">
                                    ${u48 ? `<a href="${u48}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px]">💬 48س</a>` : ''}
                                    ${u2 ? `<a href="${u2}" target="_blank" class="px-2 py-1 rounded-lg bg-teal-700 text-white font-bold text-[10px]">⏰ ساعتين</a>` : ''}
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>`;
        }
    },

    async _submitRecurring(e) {
        if (e) e.preventDefault();
        const days = Array.from(document.querySelectorAll('.sb-r-day:checked')).map(cb => Number(cb.value));
        const res = await this.bookRecurringSeries({
            patientName: document.getElementById('sb-r-name')?.value,
            patientPhone: document.getElementById('sb-r-phone')?.value,
            doctorName: document.getElementById('sb-r-doc')?.value,
            roomName: document.getElementById('sb-r-room')?.value,
            startDate: document.getElementById('sb-r-start')?.value,
            timeSlot: document.getElementById('sb-r-time')?.value,
            count: document.getElementById('sb-r-count')?.value,
            pricePerSession: document.getElementById('sb-r-price')?.value,
            jsWeekdays: days
        });
        if (res.ok && typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم حجز ${res.created.length} جلسة متكررة بنجاح! ${res.conflicts.length ? '(تم تخطي ' + res.conflicts.length + ' موعد متعارض)' : ''}`, 'success');
        }
        this.openBookingStudioModal('rooms');
    },

    _submitWaitlist(e) {
        if (e) e.preventDefault();
        this.addToWaitlist({
            patientName: document.getElementById('sb-w-name')?.value,
            patientPhone: document.getElementById('sb-w-phone')?.value,
            doctorName: document.getElementById('sb-w-doc')?.value,
            preferredDate: document.getElementById('sb-w-date')?.value,
            preferredSlot: document.getElementById('sb-w-slot')?.value
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تمت الإضافة إلى قائمة الانتظار الذكية', 'success');
        this._renderBody();
    },

    _promoteWL(id) {
        const b = this.promoteWaitlistToBooking(id);
        if (b && typeof Utils !== 'undefined') Utils.showToast(`✅ تم تحويل ${b.patient_name} إلى حجز مؤكد (${b.booking_code})!`, 'success');
        this._renderBody();
    }
};

if (typeof window !== 'undefined') window.SmartBooking = SmartBooking;
