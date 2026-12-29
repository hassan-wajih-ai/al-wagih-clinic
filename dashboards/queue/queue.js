/**
 * منظومة الدور والانتظار والنداء الصوتي الذكي للحالات (Al Wagih Q-System / Smart TV Queue v4.20)
 * ربط لحظي 100% مع شاشات الاستقبال والأطباء والمعمل والأشعة (بدون بيانات وهمية)
 * يشمل: نداء صوتي آلي ثنائي النغمة + بث النداء الفوري من غرفة الطبيب (alwagih_queue_last_call) + إصدار تذاكر دور Q-Ticket حرارية
 */

const QueueApp = {
    audioContext: null,
    isMuted: false,
    volume: 1.0,
    activeCalling: [],
    upcomingQueue: [],
    _lastHandledCallTs: 0,

    _k(base) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(base)
            : base;
    },

    _todayStr() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    init() {
        this.startClock();
        this.loadQueueData();
        this.renderQueue();
        this._checkLastCall(false);

        // استماع لحظي لتغييرات الاستقبال والأطباء والمعمل والأشعة والنداء الصوتي
        window.addEventListener('storage', (e) => {
            if (!e.key || e.key.includes('alwagih_appointments') || e.key.includes('alwagih_qsystem_tickets') || e.key.includes('alwagih_lab_orders') || e.key.includes('alwagih_rad_orders')) {
                this.loadQueueData();
                this.renderQueue();
            }
            if (!e.key || e.key === 'alwagih_queue_last_call') {
                this._checkLastCall(true);
            }
        });

        setInterval(() => {
            this.loadQueueData();
            this.renderQueue();
            this._checkLastCall(true);
        }, 3000);
    },

    startClock() {
        const update = () => {
            const now = new Date();
            const timeEl = document.getElementById('live-clock');
            const dateEl = document.getElementById('live-date');
            if (timeEl) {
                timeEl.textContent = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            }
            if (dateEl) {
                dateEl.textContent = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            }
        };
        update();
        setInterval(update, 1000);
    },

    _checkLastCall(shouldAnnounce = true) {
        try {
            const raw = localStorage.getItem('alwagih_queue_last_call');
            if (!raw) return;
            const call = JSON.parse(raw);
            if (!call || !call.timestamp || call.timestamp <= this._lastHandledCallTs) return;
            this._lastHandledCallTs = call.timestamp;

            const ticket = call.ticket_no || call.ticket || 'Q-101';
            const patientName = call.patient_name || 'مريض';
            const clinic = call.clinic || 'العيادة التخصصية';
            const room = call.room_no ? (String(call.room_no).includes('غرفة') ? call.room_no : `غرفة ${call.room_no}`) : 'غرفة الكشف';

            // إظهار شريط النداء الفوري المضيء على الشاشة
            this._showSpotlightBanner(ticket, patientName, clinic, room);

            // إدراج الحالة في بطاقات «الآن في غرف الكشف»
            const idx = this.activeCalling.findIndex(x => x.ticket === ticket);
            const entry = {
                ticket,
                patient_name: patientName,
                clinic,
                doctor: call.doctor_name || 'الطبيب المعالج',
                room,
                called_at: 'الآن',
                status: 'in_consultation'
            };
            if (idx >= 0) this.activeCalling[idx] = entry;
            else this.activeCalling.unshift(entry);
            this.activeCalling = this.activeCalling.slice(0, 6);
            this.renderQueue();

            if (shouldAnnounce) {
                this.announceTicket(ticket, clinic, room, patientName);
            }
        } catch (e) {}
    },

    _showSpotlightBanner(ticket, patientName, clinic, room) {
        const el = document.getElementById('qsystem-spotlight-banner');
        if (!el) return;
        el.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3">
                    <span class="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center text-2xl animate-bounce shadow-lg">📢</span>
                    <div>
                        <div class="text-xs font-black text-emerald-300">نداء فوري لحالة الآن — NOW CALLING</div>
                        <div class="text-xl sm:text-2xl font-black text-white">${patientName} <span class="text-sky-300 text-base">(${clinic} — ${room})</span></div>
                    </div>
                </div>
                <div class="px-5 py-2 rounded-2xl bg-white text-slate-950 font-mono text-2xl sm:text-3xl font-black shadow-xl">${ticket}</div>
            </div>
        `;
        el.classList.remove('hidden');
    },

    _getManualTickets() {
        try {
            const raw = localStorage.getItem(this._k('alwagih_qsystem_tickets'));
            const list = raw ? JSON.parse(raw) : [];
            const today = this._todayStr();
            return (Array.isArray(list) ? list : []).filter(t => !t.date || t.date === today);
        } catch (e) { return []; }
    },

    _saveManualTickets(list) {
        try { localStorage.setItem(this._k('alwagih_qsystem_tickets'), JSON.stringify(list || [])); } catch (e) {}
    },

    loadQueueData() {
        let liveAppts = [];
        try {
            const raw = localStorage.getItem(this._k('alwagih_appointments'));
            if (raw) liveAppts = JSON.parse(raw) || [];
        } catch (e) { liveAppts = []; }

        const today = this._todayStr();
        const isTodayOrActive = (a) => {
            const d = String(a.appointment_date || a.date || '').slice(0, 10);
            return !d || d === today;
        };

        const todayAppts = (Array.isArray(liveAppts) ? liveAppts : []).filter(isTodayOrActive);
        const manualTickets = this._getManualTickets();

        const liveInRoom = [
            ...todayAppts.filter(a => a.status === 'in_progress').map((a, i) => ({
                id: a.id,
                source: 'appt',
                ticket: a.booking_code || `A-${101 + i}`,
                patient_name: a.patient ? a.patient.full_name : (a.patient_name || 'مريض'),
                clinic: a.clinic_title || a.clinic_name || a.procedure_name || 'عيادة الكشف',
                doctor: a.exam_doctor || a.doctor_name || 'الطبيب المعالج',
                room: a.room || `غرفة ${i + 1}`,
                called_at: 'بالغرفة الآن',
                status: 'in_consultation'
            })),
            ...manualTickets.filter(t => t.status === 'in_progress').map(t => ({
                id: t.id,
                source: 'manual',
                ticket: t.ticket,
                patient_name: t.patient_name,
                clinic: t.clinic,
                doctor: t.doctor || 'العيادة',
                room: t.room || 'غرفة 1',
                called_at: 'بالغرفة الآن',
                status: 'in_consultation'
            }))
        ];

        const liveWaiting = [
            ...todayAppts.filter(a => a.status === 'confirmed' || a.status === 'checked_in' || a.status === 'arrived').map((a, i) => ({
                id: a.id,
                source: 'appt',
                ticket: a.booking_code || `Q-${201 + i}`,
                patient_name: a.patient ? a.patient.full_name : (a.patient_name || 'مريض'),
                clinic: a.clinic_title || a.clinic_name || a.procedure_name || 'عيادة الكشف',
                doctor: a.exam_doctor || a.doctor_name || 'الطبيب المعالج',
                room: a.room || `غرفة ${(i % 4) + 1}`,
                wait_time: `~${(i + 1) * 5} دقيقة`
            })),
            ...manualTickets.filter(t => t.status === 'waiting').map((t, i) => ({
                id: t.id,
                source: 'manual',
                ticket: t.ticket,
                patient_name: t.patient_name,
                clinic: t.clinic,
                doctor: t.doctor || 'العيادة',
                room: t.room || 'غرفة 1',
                wait_time: `~${(i + 1) * 5} دقيقة`
            }))
        ];

        this.activeCalling = liveInRoom;
        this.upcomingQueue = liveWaiting;
    },

    issueQuickTicket() {
        const name = (document.getElementById('qs-new-patient')?.value || '').trim() || 'مراجع مباشر';
        const clinic = (document.getElementById('qs-new-clinic')?.value || '').trim() || 'العيادة العامة';
        const room = (document.getElementById('qs-new-room')?.value || '').trim() || 'غرفة 1';

        const list = this._getManualTickets();
        const nextNum = 101 + list.length;
        const ticket = `Q-${nextNum}`;
        const item = {
            id: 'qt_' + Date.now(),
            date: this._todayStr(),
            ticket,
            patient_name: name,
            clinic,
            room,
            status: 'waiting',
            created_at: new Date().toISOString()
        };
        list.push(item);
        this._saveManualTickets(list);

        const pIn = document.getElementById('qs-new-patient');
        if (pIn) pIn.value = '';
        this.loadQueueData();
        this.renderQueue();
        if (typeof Utils !== 'undefined') Utils.showToast(`🎫 تم إصدار تذكرة الدور (${ticket}) — ${name} (${clinic})`, 'success');
        return item;
    },

    printQuickTicket(ticket, patientName, clinic, room) {
        const html = `
            <div dir="rtl" style="width:72mm;margin:0 auto;text-align:center;font-family:'Segoe UI',Tahoma,sans-serif;padding:8px;border:2px dashed #0f172a;">
                <div style="font-size:13px;font-weight:900;">${(typeof CenterBranding !== 'undefined' && CenterBranding.getCenterName) ? CenterBranding.getCenterName() : 'مجمع الوجيه الطبي'}</div>
                <div style="font-size:11px;color:#475569;margin-bottom:6px;">تذكرة دور الانتظار (Q-System Ticket)</div>
                <div style="font-size:36px;font-weight:900;font-family:monospace;letter-spacing:2px;margin:6px 0;">${ticket}</div>
                <div style="font-size:13px;font-weight:800;">${patientName}</div>
                <div style="font-size:11.5px;margin-top:4px;">${clinic} • ${room}</div>
                <div style="font-size:10px;color:#64748b;margin-top:8px;">${new Date().toLocaleString('ar-EG')}</div>
            </div>`;
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview(`تذكرة دور ${ticket}`, html, '', '80mm');
        }
    },

    renderQueue() {
        const nowServingContainer = document.getElementById('now-serving-container');
        if (nowServingContainer) {
            if (this.activeCalling.length === 0) {
                nowServingContainer.innerHTML = `
                    <div class="md:col-span-2 p-8 rounded-3xl bg-slate-900/80 border-2 border-dashed border-slate-700 text-center space-y-2">
                        <div class="text-3xl">📺</div>
                        <div class="text-base font-black text-slate-200">نظام الدور والنداء الصوتي (Q-System) جاهز وفي وضع الاستماع المباشر</div>
                        <p class="text-xs text-slate-400">بمجرد تأكيد حالة في الاستقبال أو الضغط على «🔊 نداء المريض» من شاشة الطبيب — أو إصدار تذكرة دور من الأسفل — ستظهر الحالة هنا فوراً بالصوت والجرس.</p>
                    </div>`;
            } else {
                nowServingContainer.innerHTML = this.activeCalling.map((item) => `
                    <div class="active-calling-card bg-slate-900 rounded-3xl border-2 p-5 shadow-2xl relative overflow-hidden transition-all duration-300">
                        <div class="flex items-center justify-between mb-3 border-b border-slate-800 pb-3">
                            <span class="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                <span>بالغرفة الآن</span>
                            </span>
                            <span class="text-sm font-black text-sky-400 bg-sky-950/60 border border-sky-800/40 px-3 py-1 rounded-xl font-mono">
                                ${item.room}
                            </span>
                        </div>

                        <div class="flex items-baseline justify-between my-2">
                            <div>
                                <span class="text-xs text-slate-400 block font-medium">رقم التذكرة:</span>
                                <div class="text-4xl sm:text-5xl font-black font-mono tracking-wider text-white">
                                    ${item.ticket}
                                </div>
                            </div>
                            <button onclick="QueueApp.announceTicket('${String(item.ticket).replace(/'/g, '')}', '${String(item.clinic).replace(/'/g, '')}', '${String(item.room).replace(/'/g, '')}', '${String(item.patient_name).replace(/'/g, '')}')" class="btn-press p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-400 text-xs font-bold border border-slate-700 flex items-center gap-1 shadow-sm" title="إعادة النداء الصوتي">
                                <span>🔊 نداء</span>
                            </button>
                        </div>

                        <div class="mt-4 pt-3 border-t border-slate-800/80 space-y-1">
                            <div class="text-sm font-black text-slate-200">${item.clinic}</div>
                            <div class="text-xs text-slate-400 flex items-center justify-between">
                                <span>الطبيب: ${item.doctor}</span>
                                <span class="text-emerald-400 font-bold">${item.patient_name}</span>
                            </div>
                        </div>
                    </div>
                `).join('');
            }
        }

        const upcomingList = document.getElementById('upcoming-queue-list');
        const countBadge = document.getElementById('waiting-count');
        if (countBadge) countBadge.textContent = `${this.upcomingQueue.length} بالانتظار`;

        if (upcomingList) {
            if (this.upcomingQueue.length === 0) {
                upcomingList.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">لا توجد حالات بالانتظار حالياً — ستظهر تلقائياً عند تأكيد أي حجز بالاستقبال أو إصدار تذكرة دور.</div>`;
            } else {
                upcomingList.innerHTML = this.upcomingQueue.map(item => `
                    <div class="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between hover:border-slate-700 transition gap-2">
                        <div class="flex items-center gap-3 min-w-0">
                            <span class="text-sm font-black font-mono text-amber-400 bg-amber-950/40 border border-amber-900/30 px-2.5 py-1 rounded-xl shrink-0">
                                ${item.ticket}
                            </span>
                            <div class="min-w-0">
                                <div class="text-xs font-bold text-white truncate">${item.patient_name}</div>
                                <div class="text-[11px] text-slate-400 truncate">${item.clinic} • ${item.room}</div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button onclick="QueueApp.printQuickTicket('${String(item.ticket).replace(/'/g, '')}', '${String(item.patient_name).replace(/'/g, '')}', '${String(item.clinic).replace(/'/g, '')}', '${String(item.room).replace(/'/g, '')}')" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold" title="طباعة تذكرة حرارية">🖨️</button>
                            <span class="text-[10px] text-slate-500 font-mono">${item.wait_time}</span>
                        </div>
                    </div>
                `).join('');
            }
        }
    },

    playChime() {
        if (this.isMuted) return Promise.resolve();
        return new Promise((resolve) => {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return resolve();
                if (!this.audioContext) this.audioContext = new AudioContext();
                if (this.audioContext.state === 'suspended') this.audioContext.resume();
                const ctx = this.audioContext;
                const now = ctx.currentTime;

                const osc1 = ctx.createOscillator(), gain1 = ctx.createGain();
                osc1.type = 'sine'; osc1.frequency.setValueAtTime(523.25, now);
                gain1.gain.setValueAtTime(0.3 * this.volume, now);
                gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
                osc1.connect(gain1); gain1.connect(ctx.destination);
                osc1.start(now); osc1.stop(now + 0.6);

                const osc2 = ctx.createOscillator(), gain2 = ctx.createGain();
                osc2.type = 'sine'; osc2.frequency.setValueAtTime(659.25, now + 0.25);
                gain2.gain.setValueAtTime(0.35 * this.volume, now + 0.25);
                gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
                osc2.connect(gain2); gain2.connect(ctx.destination);
                osc2.start(now + 0.25); osc2.stop(now + 1.2);

                setTimeout(resolve, 900);
            } catch (e) { resolve(); }
        });
    },

    async announceTicket(ticket, clinic, room, patientName = '') {
        this._showSpotlightBanner(ticket, patientName || 'الحالة التالية', clinic, room);
        if (this.isMuted) return;
        await this.playChime();
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
                const ticketClean = String(ticket).replace('-', ' ');
                const textToSpeak = patientName
                    ? `تذكرة رقم ${ticketClean}، ${patientName}، يرجى التوجه إلى ${clinic}، ${room}`
                    : `تذكرة رقم ${ticketClean}، ${clinic}، ${room}`;
                const utterance = new SpeechSynthesisUtterance(textToSpeak);
                utterance.lang = 'ar-EG';
                utterance.rate = 0.95;
                utterance.volume = this.volume;
                const voices = window.speechSynthesis.getVoices();
                const arabicVoice = voices.find(v => /^ar/i.test(v.lang));
                if (arabicVoice) utterance.voice = arabicVoice;
                window.speechSynthesis.speak(utterance);
            } catch (e) {}
        }
        if (typeof Utils !== 'undefined') Utils.showToast(`📢 نداء: تذكرة ${ticket} إلى ${room}`, 'info');
    },

    callNextRandom() {
        if (this.upcomingQueue.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('لا توجد حالات في قائمة الانتظار حالياً — أضف تذكرة دور أو أكّد حجزاً في الاستقبال أولاً', 'warning');
            return;
        }
        const next = this.upcomingQueue.shift();

        // تحديث الحالة الفعلية في التخزين (للاستقبال أو التذاكر اليدوية)
        if (next.source === 'manual') {
            const list = this._getManualTickets();
            const found = list.find(t => t.id === next.id);
            if (found) { found.status = 'in_progress'; this._saveManualTickets(list); }
        } else if (next.source === 'appt') {
            try {
                const key = this._k('alwagih_appointments');
                const appts = JSON.parse(localStorage.getItem(key) || '[]') || [];
                const found = appts.find(a => a.id === next.id);
                if (found) { found.status = 'in_progress'; localStorage.setItem(key, JSON.stringify(appts)); }
            } catch (e) {}
        }

        const entry = {
            id: next.id,
            source: next.source,
            ticket: next.ticket,
            patient_name: next.patient_name,
            clinic: next.clinic,
            doctor: next.doctor || 'الطبيب المعالج',
            room: next.room,
            called_at: 'الآن',
            status: 'in_consultation'
        };
        const idx = this.activeCalling.findIndex(a => a.room === next.room);
        if (idx >= 0) this.activeCalling[idx] = entry;
        else this.activeCalling.unshift(entry);

        this.renderQueue();
        this.announceTicket(next.ticket, next.clinic, next.room, next.patient_name);
    },

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.();
        }
    },

    toggleMute() {
        this.isMuted = !this.isMuted;
        const btn = document.getElementById('mute-toggle-btn');
        const icon = document.getElementById('mute-icon');
        if (this.isMuted) {
            if (btn) btn.className = 'btn-press p-2.5 rounded-xl bg-slate-800 text-rose-400 border border-slate-700';
            if (icon) icon.textContent = '🔇';
            if (typeof Utils !== 'undefined') Utils.showToast('تم كتم النداء الصوتي للشاشة', 'warning');
        } else {
            if (btn) btn.className = 'btn-press p-2.5 rounded-xl bg-slate-800 text-emerald-400 border border-slate-700';
            if (icon) icon.textContent = '🔊';
            if (typeof Utils !== 'undefined') Utils.showToast('تم تفعيل النداء الصوتي للشاشة بنجاح', 'success');
        }
    },

    setVolume(val) {
        this.volume = parseFloat(val);
    }
};

window.QueueApp = QueueApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => QueueApp.init());
    } else {
        QueueApp.init();
    }
}
