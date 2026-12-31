/**
 * مركز طباعة التقارير والإحصائيات اليومية الموحّد لجميع المستخدمين (DailyReportCenter v1.0)
 * يتيح لكل يوزر في السيستم اختيار نوع التقرير اليومي المطبوع بدقة:
 *   1) التقرير اليومي الشامل (حالات التأكيد فقط — confirmed_only)
 *   2) تقرير حجز جلسات اليوم (sessions_today — الكل أو المعلّق أو المؤكد)
 *   3) التقرير اليومي الكامل (حجز + تأكيد — all_today)
 * مع معاينة لحظية للأرقام، طباعة A4 رسمية أو حراري 80mm، وتصدير Excel.
 */

const DailyReportCenter = {
    _state: {
        period: 'daily',             // 'daily' | 'weekly' | 'monthly'
        scope: 'confirmed_only',     // 'confirmed_only' | 'sessions_today' | 'all_today'
        sessionSubFilter: 'all',     // 'all' | 'pending' | 'confirmed'
        date: '',
        clinicFilter: 'all',
        includeExpenses: true,
        includeDoctors: true,
        includeProcedures: true,
        printFormat: 'a4'            // 'a4' | 'thermal'
    },

    _matchPeriod(isoDate, anchorDate, period = 'daily') {
        const d = this._normDate(isoDate);
        if (!d) return false;
        if (period === 'monthly') return d.slice(0, 7) === anchorDate.slice(0, 7);
        if (period === 'weekly') {
            const p = anchorDate.split('-').map(Number);
            const dt = new Date(p[0], p[1] - 1, p[2]);
            const diffToSat = (dt.getDay() + 1) % 7;
            const sat = new Date(dt); sat.setDate(dt.getDate() - diffToSat);
            const fri = new Date(sat); fri.setDate(sat.getDate() + 6);
            const fmt = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
            return d >= fmt(sat) && d <= fmt(fri);
        }
        return d === anchorDate;
    },

    _todayStr() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    },

    _storageKey(base) {
        if (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function') {
            return BranchManager.storageKey(base);
        }
        return base;
    },

    _safeJson(key, fallback = []) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return parsed ?? fallback;
        } catch (e) {
            return fallback;
        }
    },

    _currencyLabel() {
        try {
            if (typeof RegionalTax !== 'undefined' && typeof RegionalTax.getActiveConfig === 'function') {
                const cfg = RegionalTax.getActiveConfig();
                if (cfg && cfg.currencyAr) return cfg.currencyAr;
            }
        } catch (e) {}
        return 'ج.م';
    },

    _fmtMoney(val) {
        const n = Number(val || 0);
        return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${this._currencyLabel()}`;
    },

    _normDate(raw) {
        if (!raw) return '';
        const s = String(raw).trim();
        const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
        if (m) return m[1];
        const m2 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (m2) {
            const d = m2[1].padStart(2, '0');
            const mo = m2[2].padStart(2, '0');
            return `${m2[3]}-${mo}-${d}`;
        }
        try {
            const dt = new Date(s);
            if (!isNaN(dt.getTime())) {
                return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            }
        } catch (e) {}
        return s.slice(0, 10);
    },

    _isCancelled(status) {
        const st = String(status || '').trim().toLowerCase();
        return ['cancelled', 'canceled', 'voided', 'deleted', 'no_show', 'noshow', 'ملغي', 'ملغى', 'محذوف'].includes(st);
    },

    _isConfirmedRecord(rec, source = 'appt') {
        const st = String(rec.status || '').trim().toLowerCase();
        if (this._isCancelled(st)) return false;
        if (rec.is_confirmed === true || rec.confirmed === true) return true;
        if (['confirmed', 'completed', 'in_progress', 'checked_in', 'paid', 'arrived', 'done', 'examined', 'ready', 'delivered', 'settled', 'مؤكد', 'مكتمل', 'تم الدفع', 'منتهي', 'تم التأكيد'].includes(st)) {
            return true;
        }
        if (['pending', 'booked', 'scheduled', 'new', 'waiting_confirm', 'online_pending', 'unconfirmed', 'draft', 'حجز', 'معلق', 'قيد التأكيد', 'محجوز'].includes(st)) {
            return false;
        }
        if (String(rec.payment_status || '').toLowerCase() === 'paid') return true;
        if (source === 'sheet') return true;
        return Number(rec.patient_paid_amount || rec.patient_paid || 0) > 0;
    },

    _classifyKind(rec, source = 'appt') {
        if (source === 'lab') return 'lab';
        if (source === 'rad') return 'radiology';
        const lt = String(rec.list_type || rec.booking_list_type || rec.clinic_list_type || '').toLowerCase();
        const vt = String(rec.visit_type || rec.appointment_type || rec.type || '').toLowerCase();
        const text = `${rec.procedure_name || ''} ${rec.procedure_notes || ''} ${rec.service_name || ''} ${rec.clinic_name || ''} ${rec.notes || ''}`.toLowerCase();

        if (lt === 'sessions' || lt === 'session' || vt === 'session' || vt === 'sessions' || vt === 'جلسة' || vt === 'جلسات') {
            return 'session';
        }
        if (/جلس|تأهيل|علاج طبيعي|ليزر|تقويم|باقة|باقه|تنظيف بشر|فراكشنال|هايفو|ديرما|ميزوثيرابي|session|physio|rehab|laser|package/i.test(text)) {
            return 'session';
        }
        if (vt === 'followup' || vt === 'follow_up' || vt === 'متابعة' || /متابع|إعادة|استشار|follow[\s_-]?up|consult/i.test(text)) {
            return 'followup';
        }
        if (lt === 'lab' || vt === 'lab' || /تحليل|معمل|مختبر|cbc|hba1c/i.test(text)) {
            return 'lab';
        }
        if (lt === 'radiology' || vt === 'radiology' || /أشعة|اشعة|سونار|رنين|مقطعية|دوبلر|x-?ray|mri|ct\b|ultrasound/i.test(text)) {
            return 'radiology';
        }
        return 'exam';
    },

    _kindLabel(kind) {
        const map = {
            session: '⚡ جلسة',
            exam: '🩺 كشف',
            followup: '🔁 متابعة',
            lab: '🔬 معمل',
            radiology: '🩻 أشعة'
        };
        return map[kind] || '📋 إجراء';
    },

    /**
     * تجميع وتوحيد كافة حالات الفترة المختارة (يومي / أسبوعي / شهري) من كل مصادر الفرع النشط مع منع التكرار
     */
    collectDayData(targetDate, periodMode = null) {
        const dateStr = this._normDate(targetDate) || this._todayStr();
        const period = periodMode || this._state.period || 'daily';
        const seen = new Map();
        const allCases = [];

        const pushCase = (norm) => {
            if (!norm || this._isCancelled(norm.status)) return;
            if (!this._matchPeriod(norm.date, dateStr, period)) return;
            const key = norm.code
                ? `code:${String(norm.code).trim().toLowerCase()}`
                : `fp:${norm.patient_name}|${norm.procedure_name}|${norm.doctor_name}|${norm.gross}`;
            if (seen.has(key)) {
                // إذا وجدت نسخة مؤكدة لنفس الحجز نحدّث النسخة السابقة لتكون مؤكدة
                const existing = seen.get(key);
                if (norm.isConfirmed && !existing.isConfirmed) {
                    existing.isConfirmed = true;
                    existing.status = norm.status;
                    existing.paid = Math.max(existing.paid, norm.paid);
                    existing.gross = Math.max(existing.gross, norm.gross);
                    existing.remaining = Math.max(0, existing.gross - existing.paid - existing.company_claim);
                }
                return;
            }
            seen.set(key, norm);
            allCases.push(norm);
        };

        // 1. حجوزات الاستقبال وقوائم العيادات والحجز الأونلاين والكول سنتر
        const appts = this._safeJson(this._storageKey('alwagih_appointments'), []);
        (Array.isArray(appts) ? appts : []).forEach((a, idx) => {
            const d = this._normDate(a.appointment_date || a.date || a.booking_date || a.created_at);
            const gross = Number(a.amount ?? a.gross_amount ?? a.price ?? 0);
            const paid = Number(a.patient_paid_amount ?? a.patient_paid ?? (this._isConfirmedRecord(a, 'appt') ? gross : 0));
            const claim = Number(a.company_claim_amount ?? a.company_claim ?? 0);
            const rem = a.remaining_balance !== undefined ? Number(a.remaining_balance) : Math.max(0, gross - paid - claim);
            pushCase({
                code: a.booking_code || a.id || `APT-${idx + 1}`,
                date: d,
                time: a.appointment_time || a.time_slot || a.time || '',
                patient_name: a.patient_name || a.patient?.full_name || 'مريض',
                patient_phone: a.patient_phone || a.patient?.phone || '',
                clinic_name: a.clinic_name || a.department || 'العيادة العامة',
                doctor_name: a.exam_doctor || a.doctor_name || a.supervising_doctor || 'الطبيب المعالج',
                procedure_name: a.procedure_name || a.procedure_notes || a.service_name || (a.list_type === 'sessions' ? 'جلسة علاجية' : 'كشف طبي'),
                kind: this._classifyKind(a, 'appt'),
                status: a.status || 'pending',
                isConfirmed: this._isConfirmedRecord(a, 'appt'),
                payment_method: a.payment_method || (claim > 0 ? 'تعاقد' : 'كاش'),
                gross,
                paid,
                company_claim: claim,
                remaining: rem,
                source: 'appointments'
            });
        });

        // 2. سجلات SheetsSync (الإيرادات والشيت الشهري والحالات المؤكدة)
        let sheetCases = [];
        try {
            if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.getLocalCases === 'function') {
                sheetCases = SheetsSync.getLocalCases() || [];
            } else {
                const sc = this._safeJson(this._storageKey('alwagih_sheets_local_cases'), []);
                const sc2 = this._safeJson(this._storageKey('alwagih_sheet_cases_cache_v1'), []);
                sheetCases = [...(Array.isArray(sc) ? sc : []), ...(Array.isArray(sc2) ? sc2 : [])];
            }
        } catch (e) {}
        sheetCases.forEach((c, idx) => {
            const d = this._normDate(c.date || c.visit_date || c.created_at);
            const gross = Number(c.gross_amount ?? c.amount ?? 0);
            const paid = Number(c.patient_paid ?? c.paid_amount ?? gross);
            const claim = Number(c.company_claim ?? 0);
            const rem = Math.max(0, gross - paid - claim);
            pushCase({
                code: c.booking_code || c.visit_id || c.id || `SH-${idx + 1}`,
                date: d,
                time: c.time || '',
                patient_name: c.patient_name || 'مريض',
                patient_phone: c.patient_phone || '',
                clinic_name: c.clinic_name || c.department || 'العيادات',
                doctor_name: c.doctor_name || c.exam_doctor || 'الطبيب',
                procedure_name: c.procedure_name || c.service_name || 'إجراء طبي',
                kind: this._classifyKind(c, 'sheet'),
                status: c.status || 'confirmed',
                isConfirmed: this._isConfirmedRecord(c, 'sheet'),
                payment_method: c.payment_method || (claim > 0 ? 'تعاقد' : 'كاش'),
                gross,
                paid,
                company_claim: claim,
                remaining: rem,
                source: 'sheet'
            });
        });

        // 3. طلبات المعمل (LIS)
        const labOrders = this._safeJson(this._storageKey('alwagih_lab_orders'), []);
        (Array.isArray(labOrders) ? labOrders : []).forEach((o, idx) => {
            const d = this._normDate(o.date || o.order_date || o.created_at);
            const gross = Number(o.total_price ?? o.amount ?? o.price ?? 0);
            const isConf = this._isConfirmedRecord(o, 'lab');
            const paid = Number(o.paid_amount ?? (isConf ? gross : 0));
            pushCase({
                code: o.sample_code || o.order_code || o.id || `LAB-${idx + 1}`,
                date: d,
                time: o.time || '',
                patient_name: o.patient_name || 'مريض معمل',
                patient_phone: o.patient_phone || '',
                clinic_name: 'معمل التحاليل (LIS)',
                doctor_name: o.referring_doctor || o.doctor_name || 'طبيب محوّل',
                procedure_name: Array.isArray(o.tests) ? o.tests.map(t => t.name || t).join(' + ') : (o.test_name || 'تحليل طبي'),
                kind: 'lab',
                status: o.status || 'pending',
                isConfirmed: isConf,
                payment_method: o.payment_method || 'كاش',
                gross,
                paid,
                company_claim: Number(o.company_claim || 0),
                remaining: Math.max(0, gross - paid),
                source: 'lab'
            });
        });

        // 4. طلبات الأشعة (RIS)
        const radOrders = this._safeJson(this._storageKey('alwagih_rad_orders'), []);
        (Array.isArray(radOrders) ? radOrders : []).forEach((o, idx) => {
            const d = this._normDate(o.date || o.order_date || o.created_at);
            const gross = Number(o.total_price ?? o.amount ?? o.price ?? 0);
            const isConf = this._isConfirmedRecord(o, 'rad');
            const paid = Number(o.paid_amount ?? (isConf ? gross : 0));
            pushCase({
                code: o.order_code || o.id || `RAD-${idx + 1}`,
                date: d,
                time: o.time || '',
                patient_name: o.patient_name || 'مريض أشعة',
                patient_phone: o.patient_phone || '',
                clinic_name: 'الأشعة التشخيصية (RIS)',
                doctor_name: o.referring_doctor || o.radiologist || 'أخصائي الأشعة',
                procedure_name: o.exam_name || o.study_name || 'فحص أشعة',
                kind: 'radiology',
                status: o.status || 'pending',
                isConfirmed: isConf,
                payment_method: o.payment_method || 'كاش',
                gross,
                paid,
                company_claim: Number(o.company_claim || 0),
                remaining: Math.max(0, gross - paid),
                source: 'rad'
            });
        });

        // 4.5 مبيعات الصيدلية (Pharmacy POS)
        const pharmSales = this._safeJson(this._storageKey('alwagih_pharmacy_sales'), []);
        const pharmFallback = pharmSales.length ? pharmSales : this._safeJson('alwagih_pharmacy_sales', []);
        (Array.isArray(pharmFallback) ? pharmFallback : []).forEach((s, idx) => {
            const d = this._normDate(s.date || s.created_at);
            const gross = Number(s.total ?? s.amount ?? s.grand_total ?? 0);
            if (gross <= 0) return;
            const paid = Number(s.paid ?? gross);
            pushCase({
                code: s.invoice_no || s.id || `PH-${idx + 1}`,
                date: d,
                time: s.time || '',
                patient_name: s.patient_name || s.customer_name || 'عميل صيدلية',
                patient_phone: s.patient_phone || '',
                clinic_name: 'الصيدلية (Pharmacy POS)',
                doctor_name: s.pharmacist || 'الصيدلي',
                procedure_name: s.items_summary || s.drug_name || 'صرف أدوية / مبيعات صيدلية',
                kind: 'exam',
                status: 'completed',
                isConfirmed: true,
                payment_method: s.payment_method || 'كاش',
                gross,
                paid,
                company_claim: Number(s.company_claim || 0),
                remaining: Math.max(0, gross - paid),
                source: 'pharmacy'
            });
        });

        // 5. مصروفات الفترة المختارة (شامل alwagih_local_expenses الخاص بـ SheetsSync!)
        const syncExps = (typeof SheetsSync !== 'undefined' && typeof SheetsSync.getAllExpenses === 'function')
            ? (SheetsSync.getAllExpenses() || [])
            : [];
        const expSources = [
            ...syncExps,
            ...this._safeJson(this._storageKey('alwagih_local_expenses'), []),
            ...this._safeJson(this._storageKey('alwagih_expenses'), []),
            ...this._safeJson(this._storageKey('alwagih_sheets_local_expenses'), []),
            ...this._safeJson(this._storageKey('alwagih_sheet_expenses_cache_v1'), [])
        ];
        const expSeen = new Set();
        const expenses = [];
        expSources.forEach((e, idx) => {
            if (!e) return;
            const d = this._normDate(e.date || e.expense_date || e.created_at);
            if (!this._matchPeriod(d, dateStr, period)) return;
            const key = e.id ? `id:${e.id}` : `fp:${e.description || e.title || ''}|${e.amount || 0}|${d}`;
            if (expSeen.has(key)) return;
            expSeen.add(key);
            expenses.push({
                id: e.id || `EXP-${idx + 1}`,
                date: d,
                category: e.category || e.type || 'مصروف تشغيلي',
                description: e.description || e.title || e.notes || 'مصروف',
                amount: Number(e.amount || 0)
            });
        });

        // قائمة العيادات المتاحة للفلترة
        const clinics = Array.from(new Set(allCases.map(c => c.clinic_name).filter(Boolean)));

        return { dateStr, allCases, expenses, clinics };
    },

    /**
     * تطبيق اختيار المستخدم (تقرير التأكيد فقط | تقرير حجز جلسات اليوم | التقرير الكامل)
     */
    computeFilteredReport() {
        const st = this._state;
        const { dateStr, allCases, expenses, clinics } = this.collectDayData(st.date || this._todayStr());

        let rows = allCases.slice();
        if (st.clinicFilter && st.clinicFilter !== 'all') {
            rows = rows.filter(r => r.clinic_name === st.clinicFilter);
        }

        if (st.scope === 'confirmed_only') {
            rows = rows.filter(r => r.isConfirmed);
        } else if (st.scope === 'sessions_today') {
            rows = rows.filter(r => r.kind === 'session');
            if (st.sessionSubFilter === 'pending') rows = rows.filter(r => !r.isConfirmed);
            else if (st.sessionSubFilter === 'confirmed') rows = rows.filter(r => r.isConfirmed);
        }

        // إحصائيات تفصيلية دقيقة
        const stats = {
            totalCount: rows.length,
            confirmedCount: rows.filter(r => r.isConfirmed).length,
            pendingCount: rows.filter(r => !r.isConfirmed).length,
            sessionsCount: rows.filter(r => r.kind === 'session').length,
            examsCount: rows.filter(r => r.kind === 'exam').length,
            followupsCount: rows.filter(r => r.kind === 'followup').length,
            labCount: rows.filter(r => r.kind === 'lab').length,
            radCount: rows.filter(r => r.kind === 'radiology').length,
            totalGross: rows.reduce((s, r) => s + Number(r.gross || 0), 0),
            totalPaid: rows.reduce((s, r) => s + Number(r.paid || 0), 0),
            totalClaim: rows.reduce((s, r) => s + Number(r.company_claim || 0), 0),
            totalRemaining: rows.reduce((s, r) => s + Number(r.remaining || 0), 0),
            totalExpenses: expenses.reduce((s, e) => s + Number(e.amount || 0), 0)
        };
        stats.netCash = stats.totalPaid - stats.totalExpenses;

        // تجميع الأطباء
        const docMap = {};
        rows.forEach(r => {
            const k = r.doctor_name || 'غير محدد';
            if (!docMap[k]) docMap[k] = { name: k, total: 0, exam: 0, followup: 0, session: 0, labRad: 0, gross: 0, paid: 0 };
            docMap[k].total++;
            if (r.kind === 'exam') docMap[k].exam++;
            else if (r.kind === 'followup') docMap[k].followup++;
            else if (r.kind === 'session') docMap[k].session++;
            else docMap[k].labRad++;
            docMap[k].gross += Number(r.gross || 0);
            docMap[k].paid += Number(r.paid || 0);
        });

        // تجميع الإجراءات/الجلسات
        const procMap = {};
        rows.forEach(r => {
            const k = (r.procedure_name || 'إجراء').split('|')[0].trim();
            if (!procMap[k]) procMap[k] = { name: k, count: 0, confirmed: 0, pending: 0, gross: 0, paid: 0 };
            procMap[k].count++;
            if (r.isConfirmed) procMap[k].confirmed++;
            else procMap[k].pending++;
            procMap[k].gross += Number(r.gross || 0);
            procMap[k].paid += Number(r.paid || 0);
        });

        const scopeMeta = {
            confirmed_only: {
                title: 'التقرير اليومي الشامل والإحصائية اليومية (حالات التأكيد فقط)',
                badge: '✅ حالات التأكيد فقط',
                accent: '#059669'
            },
            sessions_today: {
                title: st.sessionSubFilter === 'pending'
                    ? 'تقرير حجز جلسات اليوم (الحجوزات المعلّقة فقط)'
                    : (st.sessionSubFilter === 'confirmed'
                        ? 'تقرير جلسات اليوم (المؤكدة فقط)'
                        : 'تقرير حجز جلسات اليوم والإحصائية التفصيلية'),
                badge: '⚡ حجز جلسات اليوم',
                accent: '#0284c7'
            },
            all_today: {
                title: 'التقرير اليومي الكامل والإحصائية اليومية (حجز + تأكيد)',
                badge: '📋 الكل: حجز + تأكيد',
                accent: '#4f46e5'
            }
        }[st.scope] || { title: 'التقرير اليومي', badge: 'تقرير يومي', accent: '#0d9488' };

        return {
            dateStr,
            scope: st.scope,
            scopeMeta,
            rows,
            expenses,
            clinics,
            stats,
            allDayCounts: {
                total: allCases.length,
                confirmed: allCases.filter(c => c.isConfirmed).length,
                sessions: allCases.filter(c => c.kind === 'session').length
            },
            doctors: Object.values(docMap).sort((a, b) => b.total - a.total),
            procedures: Object.values(procMap).sort((a, b) => b.count - a.count)
        };
    },

    /**
     * فتح نافذة اختيار وطباعة التقرير اليومي والإحصائية اليومية (تعمل من أي يوزر)
     */
    openModal(opts = {}) {
        if (opts.defaultScope) this._state.scope = opts.defaultScope;
        if (opts.defaultDate) this._state.date = this._normDate(opts.defaultDate);
        if (!this._state.date) this._state.date = this._todayStr();
        this._state.clinicFilter = 'all';

        let modal = document.getElementById('drc-daily-report-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'drc-daily-report-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[9998] flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            modal.onclick = (e) => { if (e.target === modal) this.closeModal(); };
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border-2 border-teal-500/40 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-3">
                        <span class="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center text-xl shadow-md">🖨️</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">طباعة التقرير اليومي والإحصائية اليومية</h3>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400">اختر بين «التقرير اليومي الشامل (التأكيد فقط)» أو «تقرير حجز جلسات اليوم» أو «الكل» واطبع فوراً</p>
                        </div>
                    </div>
                    <button type="button" onclick="DailyReportCenter.closeModal()" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 font-black">✕</button>
                </div>

                <!-- 1. اختيار نوع التقرير (3 أوضاع واضحة) -->
                <div class="space-y-2">
                    <div class="text-xs font-black text-slate-700 dark:text-slate-200">1️⃣ اختر نوع التقرير المطلوب طباعته:</div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5" id="drc-scope-cards">
                        <button type="button" data-scope="confirmed_only" onclick="DailyReportCenter.setScope('confirmed_only')" class="drc-scope-btn text-right p-3.5 rounded-2xl border-2 transition">
                            <div class="flex items-center justify-between mb-1">
                                <span class="text-lg">✅</span>
                                <span id="drc-badge-confirmed" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">0 حالة</span>
                            </div>
                            <div class="font-black text-xs text-slate-900 dark:text-white">التقرير اليومي الشامل (التأكيد فقط)</div>
                            <div class="text-[10.5px] text-slate-500 mt-0.5">يطبع الحالات المؤكدة والمدفوعة فقط بدون الحجوزات المعلّقة</div>
                        </button>

                        <button type="button" data-scope="sessions_today" onclick="DailyReportCenter.setScope('sessions_today')" class="drc-scope-btn text-right p-3.5 rounded-2xl border-2 transition">
                            <div class="flex items-center justify-between mb-1">
                                <span class="text-lg">⚡</span>
                                <span id="drc-badge-sessions" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-800">0 جلسة</span>
                            </div>
                            <div class="font-black text-xs text-slate-900 dark:text-white">تقرير حجز جلسات اليوم</div>
                            <div class="text-[10.5px] text-slate-500 mt-0.5">يطبع كشف وإحصائية جلسات اليوم بالاسم والعيادة والطبيب والحالة</div>
                        </button>

                        <button type="button" data-scope="all_today" onclick="DailyReportCenter.setScope('all_today')" class="drc-scope-btn text-right p-3.5 rounded-2xl border-2 transition">
                            <div class="flex items-center justify-between mb-1">
                                <span class="text-lg">📋</span>
                                <span id="drc-badge-all" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800">0 حالة</span>
                            </div>
                            <div class="font-black text-xs text-slate-900 dark:text-white">التقرير اليومي الكامل (حجز + تأكيد)</div>
                            <div class="text-[10.5px] text-slate-500 mt-0.5">يطبع كل حالات اليوم (المؤكدة + الحجوزات المعلّقة) مع بيان الحالة</div>
                        </button>
                    </div>
                </div>

                <!-- فلتر فرعي يظهر عند اختيار تقرير حجز جلسات اليوم -->
                <div id="drc-sessions-subfilter-wrap" class="hidden p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-wrap items-center gap-2 text-xs">
                    <span class="font-black text-sky-900 dark:text-sky-200">⚡ تصفية جلسات اليوم:</span>
                    <button type="button" onclick="DailyReportCenter.setSessionSubFilter('all')" id="drc-sub-all" class="px-3 py-1 rounded-xl font-bold border">الكل (محجوز + مؤكد)</button>
                    <button type="button" onclick="DailyReportCenter.setSessionSubFilter('pending')" id="drc-sub-pending" class="px-3 py-1 rounded-xl font-bold border">⏳ حجز معلّق فقط</button>
                    <button type="button" onclick="DailyReportCenter.setSessionSubFilter('confirmed')" id="drc-sub-confirmed" class="px-3 py-1 rounded-xl font-bold border">✅ جلسات مؤكدة فقط</button>
                </div>

                <!-- 2. الفترة والتاريخ والعيادة وخيارات الطباعة -->
                <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                        <label class="block font-black text-slate-700 dark:text-slate-300 mb-1">🗓️ فترة التجميع</label>
                        <select id="drc-period-select" onchange="DailyReportCenter.setPeriod(this.value)" class="w-full px-3 py-2 rounded-xl border border-teal-400 dark:border-teal-700 bg-white dark:bg-slate-900 font-black text-teal-800 dark:text-teal-300">
                            <option value="daily" ${this._state.period === 'daily' ? 'selected' : ''}>📅 تجميع يومي (يوم واحد)</option>
                            <option value="weekly" ${this._state.period === 'weekly' ? 'selected' : ''}>📆 تجميع أسبوعي (سبت ← جمعة)</option>
                            <option value="monthly" ${this._state.period === 'monthly' ? 'selected' : ''}>🗓️ تجميع شهري (الشهر بالكامل)</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-black text-slate-700 dark:text-slate-300 mb-1">📅 التاريخ المرجعي</label>
                        <input type="date" id="drc-date-input" value="${this._state.date}" onchange="DailyReportCenter.setDate(this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block font-black text-slate-700 dark:text-slate-300 mb-1">🏥 العيادة / القسم</label>
                        <select id="drc-clinic-filter" onchange="DailyReportCenter.setClinicFilter(this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            <option value="all">كل العيادات والأقسام</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-black text-slate-700 dark:text-slate-300 mb-1">🖨️ مقاس الطابعة</label>
                        <select id="drc-format-select" onchange="DailyReportCenter._state.printFormat = this.value" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            <option value="a4" ${this._state.printFormat === 'a4' ? 'selected' : ''}>📄 ورق رسمي A4 (جدول تفصيلي)</option>
                            <option value="thermal" ${this._state.printFormat === 'thermal' ? 'selected' : ''}>🧾 طابعة حرارية 80mm (ملخص سريع)</option>
                        </select>
                    </div>
                </div>

                <div class="flex flex-wrap items-center gap-3 text-xs">
                    <label class="flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" id="drc-inc-docs" ${this._state.includeDoctors ? 'checked' : ''} onchange="DailyReportCenter._state.includeDoctors = this.checked"> 👨‍⚕️ مجمّع الأطباء</label>
                    <label class="flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" id="drc-inc-procs" ${this._state.includeProcedures ? 'checked' : ''} onchange="DailyReportCenter._state.includeProcedures = this.checked"> 📊 إحصائية الإجراءات</label>
                    <label class="flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" id="drc-inc-exp" ${this._state.includeExpenses ? 'checked' : ''} onchange="DailyReportCenter._state.includeExpenses = this.checked"> 💸 المصروفات اليومية</label>
                </div>

                <!-- 3. معاينة حية للإحصائية اليومية قبل الطباعة -->
                <div id="drc-preview-container" class="space-y-3"></div>

                <!-- 4. أزرار الطباعة والتصدير -->
                <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onclick="DailyReportCenter.closeModal()" class="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold">إغلاق</button>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="DailyReportCenter.exportExcel()" class="btn-press px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm">📗 تصدير Excel</button>
                        <button type="button" onclick="DailyReportCenter.printNow('thermal')" class="btn-press px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-sm">🧾 طباعة حراري 80mm</button>
                        <button type="button" onclick="DailyReportCenter.printNow()" class="btn-press px-5 py-2.5 rounded-xl bg-gradient-to-l from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-xs font-black shadow-md">🖨️ طباعة التقرير والإحصائية الآن</button>
                    </div>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        this.refreshPreview();
    },

    closeModal() {
        document.getElementById('drc-daily-report-modal')?.classList.add('hidden');
    },

    setPeriod(p) {
        this._state.period = ['daily', 'weekly', 'monthly'].includes(p) ? p : 'daily';
        this.refreshPreview();
    },

    setScope(scope) {
        this._state.scope = scope;
        this.refreshPreview();
    },

    setSessionSubFilter(sub) {
        this._state.sessionSubFilter = sub;
        this.refreshPreview();
    },

    setDate(d) {
        this._state.date = this._normDate(d) || this._todayStr();
        this.refreshPreview();
    },

    setClinicFilter(c) {
        this._state.clinicFilter = c || 'all';
        this.refreshPreview();
    },

    refreshPreview() {
        const rep = this.computeFilteredReport();
        const st = this._state;

        // تحديث شارات الأعداد على أزرار الاختيار الثلاثة
        const bConf = document.getElementById('drc-badge-confirmed');
        const bSess = document.getElementById('drc-badge-sessions');
        const bAll = document.getElementById('drc-badge-all');
        if (bConf) bConf.textContent = `${rep.allDayCounts.confirmed} مؤكد`;
        if (bSess) bSess.textContent = `${rep.allDayCounts.sessions} جلسة`;
        if (bAll) bAll.textContent = `${rep.allDayCounts.total} حالة`;

        document.querySelectorAll('.drc-scope-btn').forEach(btn => {
            const active = btn.dataset.scope === st.scope;
            btn.className = active
                ? 'drc-scope-btn text-right p-3.5 rounded-2xl border-2 border-teal-600 bg-teal-50/80 dark:bg-teal-950/50 shadow-md transition'
                : 'drc-scope-btn text-right p-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-400 transition';
        });

        const subWrap = document.getElementById('drc-sessions-subfilter-wrap');
        if (subWrap) {
            subWrap.classList.toggle('hidden', st.scope !== 'sessions_today');
            ['all', 'pending', 'confirmed'].forEach(k => {
                const b = document.getElementById(`drc-sub-${k}`);
                if (b) {
                    b.className = st.sessionSubFilter === k
                        ? 'px-3 py-1 rounded-xl font-black bg-sky-600 text-white border border-sky-600'
                        : 'px-3 py-1 rounded-xl font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700';
                }
            });
        }

        // تحديث قائمة العيادات المتاحة في اليوم
        const cSel = document.getElementById('drc-clinic-filter');
        if (cSel) {
            const cur = st.clinicFilter;
            cSel.innerHTML = `<option value="all">كل العيادات والأقسام (${rep.allDayCounts.total})</option>` +
                rep.clinics.map(c => `<option value="${c}" ${cur === c ? 'selected' : ''}>${c}</option>`).join('');
        }

        const box = document.getElementById('drc-preview-container');
        if (!box) return;

        const s = rep.stats;
        box.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-black text-teal-800 dark:text-teal-300">📌 معاينة: ${rep.scopeMeta.title} — ${rep.dateStr}</div>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-teal-100 text-teal-800">${rep.scopeMeta.badge} (${s.totalCount} حالة)</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                    <div class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">✅ مؤكد / ⏳ معلّق</div>
                    <div class="text-sm font-mono font-black text-emerald-900 dark:text-emerald-100">${s.confirmedCount} مؤكد • ${s.pendingCount} حجز</div>
                </div>
                <div class="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                    <div class="text-[10px] font-bold text-sky-700 dark:text-sky-300">⚡ جلسات • 🩺 كشف • 🔁 متابعة</div>
                    <div class="text-sm font-mono font-black text-sky-900 dark:text-sky-100">${s.sessionsCount} • ${s.examsCount} • ${s.followupsCount}</div>
                </div>
                <div class="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800">
                    <div class="text-[10px] font-bold text-teal-700 dark:text-teal-300">💵 الإجمالي / المحصّل</div>
                    <div class="text-sm font-mono font-black text-teal-900 dark:text-teal-100">${this._fmtMoney(s.totalPaid)}</div>
                </div>
                <div class="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                    <div class="text-[10px] font-bold text-rose-700 dark:text-rose-300">💸 مصروفات / صافي</div>
                    <div class="text-sm font-mono font-black text-rose-800 dark:text-rose-200">${this._fmtMoney(s.netCash)}</div>
                </div>
            </div>
            <div class="overflow-x-auto max-h-48 border border-slate-200 dark:border-slate-800 rounded-2xl">
                <table class="w-full text-[11px] text-right">
                    <thead class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0">
                        <tr>
                            <th class="p-2">#</th><th class="p-2">المريض</th><th class="p-2">العيادة</th><th class="p-2">الطبيب</th><th class="p-2">الإجراء / الجلسة</th><th class="p-2">الحالة</th><th class="p-2">القيمة</th><th class="p-2">المحصّل</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${rep.rows.length ? rep.rows.map((r, i) => `
                            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td class="p-2 font-mono">${i + 1}</td>
                                <td class="p-2 font-bold">${r.patient_name}<div class="text-[9.5px] text-slate-400 font-mono">${r.patient_phone || r.code}</div></td>
                                <td class="p-2">${r.clinic_name}</td>
                                <td class="p-2">${r.doctor_name}</td>
                                <td class="p-2">${this._kindLabel(r.kind)} — ${r.procedure_name}</td>
                                <td class="p-2"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${r.isConfirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${r.isConfirmed ? '✅ مؤكد' : '⏳ حجز'}</span></td>
                                <td class="p-2 font-mono">${Number(r.gross || 0).toLocaleString()}</td>
                                <td class="p-2 font-mono font-bold text-emerald-700">${Number(r.paid || 0).toLocaleString()}</td>
                            </tr>
                        `).join('') : `<tr><td colspan="8" class="p-6 text-center text-slate-400 font-bold">لا توجد حالات مطابقة لنوع التقرير المختار في يوم ${rep.dateStr}</td></tr>`}
                    </tbody>
                </table>
            </div>
        `;
    },

    buildPrintableHTML(rep, format = 'a4') {
        const s = rep.stats;
        const staffName = (typeof Auth !== 'undefined' && Auth.getCurrentProfile && Auth.getCurrentProfile()?.full_name) || 'المستخدم';
        const nowStr = new Date().toLocaleString('ar-EG');
        const isThermal = format === 'thermal';

        if (isThermal) {
            return `
            <div dir="rtl" style="width:74mm;margin:0 auto;font-family:'Segoe UI',Tahoma,sans-serif;font-size:11px;color:#0f172a;line-height:1.5;">
                <div style="text-align:center;border-bottom:2px dashed #0f172a;padding-bottom:6px;margin-bottom:8px;">
                    <div style="font-weight:900;font-size:14px;">${(typeof CenterBranding !== 'undefined' && CenterBranding.getCenterName) ? CenterBranding.getCenterName() : 'مجمع الوجيه الطبي'}</div>
                    <div style="font-weight:900;font-size:11.5px;margin-top:2px;">${rep.scopeMeta.title}</div>
                    <div style="font-size:10px;color:#475569;">التاريخ: ${rep.dateStr} • طبع بواسطة: ${staffName}</div>
                </div>
                <div style="border-bottom:1px dashed #64748b;padding-bottom:6px;margin-bottom:6px;">
                    <div>إجمالي الحالات: <strong>${s.totalCount}</strong> (مؤكد: ${s.confirmedCount} • حجز: ${s.pendingCount})</div>
                    <div>جلسات: <strong>${s.sessionsCount}</strong> • كشف: <strong>${s.examsCount}</strong> • متابعة: <strong>${s.followupsCount}</strong></div>
                    <div>إجمالي القيمة: <strong>${this._fmtMoney(s.totalGross)}</strong></div>
                    <div>المحصّل الفعلي: <strong>${this._fmtMoney(s.totalPaid)}</strong></div>
                    ${this._state.includeExpenses ? `<div>مصروفات اليوم: <strong>${this._fmtMoney(s.totalExpenses)}</strong></div><div>الصافي: <strong>${this._fmtMoney(s.netCash)}</strong></div>` : ''}
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:10px;">
                    <thead><tr style="border-bottom:1px solid #0f172a;"><th style="text-align:right;padding:3px 0;">المريض / الإجراء</th><th style="text-align:center;">الحالة</th><th style="text-align:left;">المبلغ</th></tr></thead>
                    <tbody>
                        ${rep.rows.map(r => `
                            <tr style="border-bottom:1px dotted #cbd5e1;">
                                <td style="padding:3px 0;"><strong>${r.patient_name}</strong><br><span style="color:#475569;">${r.procedure_name}</span></td>
                                <td style="text-align:center;">${r.isConfirmed ? 'مؤكد' : 'حجز'}</td>
                                <td style="text-align:left;font-family:monospace;font-weight:bold;">${Number(r.paid || r.gross || 0).toLocaleString()}</td>
                            </tr>`).join('') || '<tr><td colspan="3" style="text-align:center;padding:8px;">لا توجد حالات</td></tr>'}
                    </tbody>
                </table>
                <div style="text-align:center;margin-top:8px;font-size:9.5px;color:#64748b;">تمت الطباعة: ${nowStr}</div>
            </div>`;
        }

        const hdr = (typeof CenterBranding !== 'undefined' && typeof CenterBranding.buildPrintHeaderHTML === 'function')
            ? CenterBranding.buildPrintHeaderHTML(rep.scopeMeta.title, `التاريخ: ${rep.dateStr} • ${rep.scopeMeta.badge} • طُبع بواسطة: ${staffName} (${nowStr})`)
            : `<div style="border-bottom:2px solid #0d9488;padding-bottom:10px;margin-bottom:14px;"><h2 style="margin:0;color:#0f766e;">${rep.scopeMeta.title}</h2><div style="font-size:11px;color:#475569;">التاريخ: ${rep.dateStr} • ${rep.scopeMeta.badge} • طُبع بواسطة: ${staffName}</div></div>`;

        const doctorsHtml = (this._state.includeDoctors && rep.doctors.length) ? `
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #0284c7;padding-right:8px;">ثانياً: إحصائية ومجمّع حالات الأطباء</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">
                <thead><tr style="background:#f0f9ff;"><th>الطبيب / الأخصائي</th><th>إجمالي الحالات</th><th>🩺 كشف</th><th>🔁 متابعة</th><th>⚡ جلسات</th><th>🔬/🩻 تشخيص</th><th>القيمة</th><th>المحصّل</th></tr></thead>
                <tbody>
                    ${rep.doctors.map(d => `<tr><td><strong>${d.name}</strong></td><td style="text-align:center;font-family:monospace;font-weight:bold;">${d.total}</td><td style="text-align:center;">${d.exam}</td><td style="text-align:center;">${d.followup}</td><td style="text-align:center;">${d.session}</td><td style="text-align:center;">${d.labRad}</td><td style="font-family:monospace;">${this._fmtMoney(d.gross)}</td><td style="font-family:monospace;font-weight:bold;color:#047857;">${this._fmtMoney(d.paid)}</td></tr>`).join('')}
                </tbody>
            </table>` : '';

        const procsHtml = (this._state.includeProcedures && rep.procedures.length) ? `
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #7c3aed;padding-right:8px;">ثالثاً: توزيع الإجراءات والجلسات</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">
                <thead><tr style="background:#f5f3ff;"><th>الإجراء / الجلسة</th><th>العدد الإجمالي</th><th>مؤكد</th><th>حجز معلّق</th><th>إجمالي القيمة</th><th>إجمالي المحصّل</th></tr></thead>
                <tbody>
                    ${rep.procedures.map(p => `<tr><td><strong>${p.name}</strong></td><td style="text-align:center;font-family:monospace;font-weight:bold;">${p.count}</td><td style="text-align:center;color:#047857;">${p.confirmed}</td><td style="text-align:center;color:#b45309;">${p.pending}</td><td style="font-family:monospace;">${this._fmtMoney(p.gross)}</td><td style="font-family:monospace;font-weight:bold;color:#047857;">${this._fmtMoney(p.paid)}</td></tr>`).join('')}
                </tbody>
            </table>` : '';

        const expensesHtml = (this._state.includeExpenses && rep.expenses.length) ? `
            <h3 style="margin:14px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #e11d48;padding-right:8px;">رابعاً: مصروفات اليوم (${rep.expenses.length} بند)</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">
                <thead><tr style="background:#fff1f2;"><th>#</th><th>البند / التصنيف</th><th>التفاصيل</th><th>القيمة</th></tr></thead>
                <tbody>
                    ${rep.expenses.map((e, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${e.category}</td><td>${e.description}</td><td style="font-family:monospace;font-weight:bold;color:#be123c;">${this._fmtMoney(e.amount)}</td></tr>`).join('')}
                </tbody>
                <tfoot><tr style="background:#ffe4e6;font-weight:900;"><td colspan="3">إجمالي المصروفات اليومية</td><td style="font-family:monospace;color:#be123c;">${this._fmtMoney(s.totalExpenses)}</td></tr></tfoot>
            </table>` : '';

        return `
        <div dir="rtl" style="font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;padding:12px;">
            <style>table th, table td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }</style>
            ${hdr}
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;text-align:center;">
                <div style="background:#f0fdfa;border:1.5px solid #99f6e4;border-radius:10px;padding:8px;">
                    <div style="font-size:10px;color:#0f766e;font-weight:bold;">عدد الحالات (${rep.scopeMeta.badge})</div>
                    <div style="font-size:16px;font-weight:900;font-family:monospace;">${s.totalCount}</div>
                    <div style="font-size:10px;color:#475569;">مؤكد: ${s.confirmedCount} • حجز: ${s.pendingCount}</div>
                </div>
                <div style="background:#f0f9ff;border:1.5px solid #bae6fd;border-radius:10px;padding:8px;">
                    <div style="font-size:10px;color:#0369a1;font-weight:bold;">التوزيع اليومي</div>
                    <div style="font-size:13px;font-weight:900;">⚡ ${s.sessionsCount} جلسة • 🩺 ${s.examsCount} كشف</div>
                    <div style="font-size:10px;color:#475569;">🔁 ${s.followupsCount} متابعة • 🔬/🩻 ${s.labCount + s.radCount}</div>
                </div>
                <div style="background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:10px;padding:8px;">
                    <div style="font-size:10px;color:#047857;font-weight:bold;">إجمالي القيمة / المحصّل</div>
                    <div style="font-size:15px;font-weight:900;font-family:monospace;color:#047857;">${this._fmtMoney(s.totalPaid)}</div>
                    <div style="font-size:10px;color:#475569;">إجمالي: ${this._fmtMoney(s.totalGross)} • متبقي: ${this._fmtMoney(s.totalRemaining)}</div>
                </div>
                <div style="background:#fff1f2;border:1.5px solid #fecdd3;border-radius:10px;padding:8px;">
                    <div style="font-size:10px;color:#be123c;font-weight:bold;">المصروفات / صافي الخزنة</div>
                    <div style="font-size:15px;font-weight:900;font-family:monospace;color:#0f172a;">${this._fmtMoney(s.netCash)}</div>
                    <div style="font-size:10px;color:#be123c;">مصروفات: ${this._fmtMoney(s.totalExpenses)}</div>
                </div>
            </div>

            <h3 style="margin:10px 0 6px;font-size:13px;color:#0f172a;border-right:4px solid #0d9488;padding-right:8px;">أولاً: كشف الحالات التفصيلي (${rep.rows.length} حالة)</h3>
            <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">
                <thead>
                    <tr style="background:#f1f5f9;">
                        <th>#</th><th>الكود</th><th>الوقت</th><th>اسم المريض</th><th>الهاتف</th><th>العيادة</th><th>الطبيب</th><th>الإجراء / الجلسة</th><th>الحالة</th><th>القيمة</th><th>المحصّل</th><th>المتبقي</th>
                    </tr>
                </thead>
                <tbody>
                    ${rep.rows.length ? rep.rows.map((r, i) => `
                        <tr>
                            <td style="text-align:center;">${i + 1}</td>
                            <td style="font-family:monospace;">${r.code}</td>
                            <td style="font-family:monospace;">${r.time || '—'}</td>
                            <td><strong>${r.patient_name}</strong></td>
                            <td style="font-family:monospace;">${r.patient_phone || '—'}</td>
                            <td>${r.clinic_name}</td>
                            <td>${r.doctor_name}</td>
                            <td>${this._kindLabel(r.kind)} — ${r.procedure_name}</td>
                            <td style="font-weight:bold;color:${r.isConfirmed ? '#047857' : '#b45309'};">${r.isConfirmed ? '✅ مؤكد' : '⏳ حجز'}</td>
                            <td style="font-family:monospace;">${Number(r.gross || 0).toLocaleString()}</td>
                            <td style="font-family:monospace;font-weight:bold;color:#047857;">${Number(r.paid || 0).toLocaleString()}</td>
                            <td style="font-family:monospace;color:${r.remaining > 0 ? '#be123c' : '#475569'};">${Number(r.remaining || 0).toLocaleString()}</td>
                        </tr>`).join('') : '<tr><td colspan="12" style="text-align:center;padding:12px;">لا توجد حالات مسجلة لهذا اليوم وفق الاختيار المحدد</td></tr>'}
                </tbody>
                <tfoot>
                    <tr style="background:#ecfdf5;font-weight:900;">
                        <td colspan="9">الإجمالي الكلي (${rep.rows.length} حالة)</td>
                        <td style="font-family:monospace;">${this._fmtMoney(s.totalGross)}</td>
                        <td style="font-family:monospace;color:#047857;">${this._fmtMoney(s.totalPaid)}</td>
                        <td style="font-family:monospace;color:#be123c;">${this._fmtMoney(s.totalRemaining)}</td>
                    </tr>
                </tfoot>
            </table>

            ${doctorsHtml}
            ${procsHtml}
            ${expensesHtml}

            <div style="display:flex;justify-content:space-between;margin-top:24px;padding-top:12px;border-top:1.5px dashed #94a3b8;font-size:11px;color:#475569;">
                <div>توقيع معدّ التقرير: ___________________</div>
                <div>اعتماد الإدارة / المحاسب: ___________________</div>
            </div>
        </div>`;
    },

    printNow(overrideFormat) {
        const fmt = overrideFormat || this._state.printFormat || 'a4';
        const rep = this.computeFilteredReport();
        const html = this.buildPrintableHTML(rep, fmt);
        const title = `${rep.scopeMeta.title} — ${rep.dateStr}`;

        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview(title, html, '', fmt === 'thermal' ? '80mm' : 'A4');
            return;
        }
        const win = window.open('', '_blank');
        if (!win) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى السماح بالنوافذ المنبثقة للطباعة', 'warning');
            return;
        }
        win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>${title}</title></head><body>${html}<script>setTimeout(()=>window.print(),300);<\/script></body></html>`);
        win.document.close();
    },

    exportExcel() {
        const rep = this.computeFilteredReport();
        const rows = rep.rows.map((r, i) => ({
            '#': i + 1,
            'التاريخ': r.date,
            'الوقت': r.time || '',
            'الكود': r.code,
            'اسم المريض': r.patient_name,
            'الهاتف': r.patient_phone || '',
            'العيادة': r.clinic_name,
            'الطبيب': r.doctor_name,
            'النوع': this._kindLabel(r.kind),
            'الإجراء / الجلسة': r.procedure_name,
            'الحالة': r.isConfirmed ? 'مؤكد' : 'حجز معلّق',
            'القيمة': r.gross,
            'المحصّل': r.paid,
            'المتبقي': r.remaining
        }));

        if (typeof XLSX !== 'undefined' && XLSX.utils) {
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'ملاحظة': 'لا توجد حالات' }]);
            XLSX.utils.book_append_sheet(wb, ws, 'DailyReport');
            XLSX.writeFile(wb, `Daily_Report_${rep.scope}_${rep.dateStr}.xlsx`);
            if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تصدير التقرير اليومي إلى Excel بنجاح!', 'success');
            return;
        }
        // Fallback CSV download
        const headers = rows.length ? Object.keys(rows[0]) : ['ملاحظة'];
        const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Daily_Report_${rep.scope}_${rep.dateStr}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تصدير التقرير اليومي CSV بنجاح!', 'success');
    }
};

window.DailyReportCenter = DailyReportCenter;
