/**
 * محرّك النمو ومضاعفة الأرباح (Growth & Profit Booster Engine v4.18)
 * يشمل:
 * 1. محرك باقات الجلسات والتقسيط والخصم التلقائي (Session Packages, Installments, Realized vs Deferred Revenue)
 * 2. مركز الـ CRM الذكي (تذكير مواعيد الغد • استرجاع المرضى المنقطعين وتجديد الباقات • رابط تقييم Google Maps)
 * 3. ملخص إقفال اليوم للمالك (Owner Daily Executive Digest) جاهز للإرسال بضغطة زر على واتساب المالك والطباعة
 */

const GrowthCRM = {
    PACKAGES_KEY: 'alwagih_session_packages_v1',
    CRM_CFG_KEY: 'alwagih_crm_settings_v1',
    REMINDED_KEY: 'alwagih_crm_reminded_v1',

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _fmtCur(val) {
        if (typeof RegionalTax !== 'undefined' && typeof RegionalTax.formatCurrency === 'function') {
            return RegionalTax.formatCurrency(val);
        }
        if (typeof Utils !== 'undefined' && typeof Utils.formatCurrency === 'function') {
            return Utils.formatCurrency(val);
        }
        return `${Number(val || 0).toLocaleString()} ج.م`;
    },

    _toIntlPhone(rawPhone) {
        const digits = String(rawPhone || '').replace(/[^\d]/g, '');
        if (!digits) return '';
        const cfg = (typeof RegionalTax !== 'undefined' && RegionalTax.getConfig) ? RegionalTax.getConfig() : { country: 'EG' };
        const preset = (typeof RegionalTax !== 'undefined' && RegionalTax.COUNTRY_PRESETS) ? RegionalTax.COUNTRY_PRESETS[cfg.country] : null;
        const prefix = (preset && preset.phonePrefix) ? preset.phonePrefix : '20';
        if (digits.startsWith(prefix)) return digits;
        if (digits.startsWith('00')) return digits.slice(2);
        if (digits.startsWith('0')) return prefix + digits.slice(1);
        return prefix + digits;
    },

    // =========================================================================
    // إعدادات الـ CRM (واتساب المالك + رابط تقييم Google Maps + موقع المركز)
    // =========================================================================
    getCrmSettings() {
        const def = {
            ownerPhone: '',
            ownerName: 'الإدارة العليا',
            googleReviewUrl: '',
            googleMapsLocationUrl: '',
            inactiveDaysThreshold: 14
        };
        try {
            const raw = localStorage.getItem(this._k(this.CRM_CFG_KEY));
            if (raw) return { ...def, ...JSON.parse(raw) };
        } catch (e) {}
        return def;
    },

    saveCrmSettings(partial = {}) {
        const next = { ...this.getCrmSettings(), ...partial };
        next.inactiveDaysThreshold = Math.max(3, Math.min(180, parseInt(next.inactiveDaysThreshold, 10) || 14));
        try { localStorage.setItem(this._k(this.CRM_CFG_KEY), JSON.stringify(next)); } catch (e) {}
        return next;
    },

    _getRemindedMap() {
        try {
            const raw = localStorage.getItem(this._k(this.REMINDED_KEY));
            if (raw) return JSON.parse(raw) || {};
        } catch (e) {}
        return {};
    },

    _markReminded(key) {
        const map = this._getRemindedMap();
        map[String(key)] = new Date().toISOString();
        try { localStorage.setItem(this._k(this.REMINDED_KEY), JSON.stringify(map)); } catch (e) {}
        return map;
    },

    // =========================================================================
    // 1. محرك باقات الجلسات والتقسيط والخصم التلقائي (Session Packages)
    // =========================================================================
    getPackages() {
        try {
            const raw = localStorage.getItem(this._k(this.PACKAGES_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        return [];
    },

    savePackages(list) {
        try { localStorage.setItem(this._k(this.PACKAGES_KEY), JSON.stringify(list)); } catch (e) {}
        return list;
    },

    _postPackagePaymentToTreasury({ pkg, amount, paymentMethod, label }) {
        const paidAmt = Math.max(0, Number(amount || 0));
        if (paidAmt <= 0) return;
        const apptKey = this._k('alwagih_appointments');
        let all = [];
        try {
            const raw = localStorage.getItem(apptKey);
            if (raw) all = JSON.parse(raw) || [];
        } catch (e) {}

        const today = new Date().toISOString().split('T')[0];
        const tax = (typeof RegionalTax !== 'undefined' && RegionalTax.computeTaxBreakdown)
            ? RegionalTax.computeTaxBreakdown(paidAmt)
            : { subtotal: paidAmt, vatRate: 0, vatAmount: 0, grandTotal: paidAmt, currencyCode: 'EGP' };

        const rec = {
            id: 'pkg_rev_' + Date.now() + '_' + Math.floor(Math.random() * 999),
            booking_code: pkg.packageCode + '-PAY-' + (pkg.installments.length),
            patient_id: pkg.patientId || '',
            date: today,
            time_slot: new Date().toTimeString().slice(0, 5),
            patient_name: pkg.patientName,
            patient_phone: pkg.patientPhone || '—',
            doctor_name: pkg.doctorName || 'قسم الباقات والجلسات',
            exam_doctor: pkg.doctorName || 'قسم الباقات والجلسات',
            supervising_doctor: pkg.doctorName || 'قسم الباقات والجلسات',
            procedure_name: `${label}: ${pkg.packageName}`,
            procedure_notes: `${label} — ${pkg.packageName} (${pkg.totalSessions} جلسة)`,
            list_type: 'sessions',
            amount: paidAmt,
            subtotal_amount: tax.subtotal,
            vat_rate: tax.vatRate,
            vat_amount: tax.vatAmount,
            currency_code: tax.currencyCode,
            payment_type: 'cash',
            payment_method_label: paymentMethod || 'كاش',
            patient_paid_amount: paidAmt,
            remaining_balance: 0,
            company_claim_amount: 0,
            status: 'confirmed',
            package_id: pkg.id,
            sheet_synced: false,
            from_google_sheet: false
        };

        all.unshift(rec);
        try { localStorage.setItem(apptKey, JSON.stringify(all)); } catch (e) {}
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync._notifyFinancialsChanged === 'function') {
            SheetsSync._notifyFinancialsChanged();
        }
    },

    createPackage({ patientName, patientPhone, patientId = '', doctorName = '', packageName, totalSessions, totalPrice, paidAmount = 0, paymentMethod = 'كاش', expiryDate = '', notes = '' }) {
        const cleanName = String(patientName || '').trim();
        const cleanPkg = String(packageName || '').trim();
        const sessions = Math.max(1, parseInt(totalSessions, 10) || 1);
        const price = Math.max(0, Number(totalPrice) || 0);
        const paid = Math.max(0, Math.min(price, Number(paidAmount) || 0));
        if (!cleanName || !cleanPkg) return null;

        let pid = String(patientId || '').trim();
        if (!pid && typeof ClinicLists !== 'undefined' && ClinicLists.getOrCreatePatientId) {
            pid = ClinicLists.getOrCreatePatientId(cleanName, patientPhone || '');
        }
        if (typeof PatientRegistry !== 'undefined' && PatientRegistry.upsertPatient) {
            try {
                const r = PatientRegistry.upsertPatient({ id: pid, name: cleanName, phone: patientPhone || '' });
                if (r && r.patient && r.patient.id) pid = r.patient.id;
            } catch (e) {}
        }

        const today = new Date().toISOString().split('T')[0];
        const pkgCode = 'PKG-' + String(Math.floor(1000 + Math.random() * 9000));
        const installments = paid > 0 ? [{
            id: 'inst_' + Date.now(),
            date: today,
            amount: paid,
            paymentMethod: paymentMethod || 'كاش',
            note: 'الدفعة المقدمة عند فتح الباقة'
        }] : [];

        const pkg = {
            id: 'pkg_' + Date.now() + '_' + Math.floor(Math.random() * 999),
            packageCode: pkgCode,
            createdAt: new Date().toISOString(),
            createdDate: today,
            patientId: pid,
            patientName: cleanName,
            patientPhone: String(patientPhone || '').trim() || '—',
            doctorName: String(doctorName || '').trim() || 'العيادة',
            packageName: cleanPkg,
            totalSessions: sessions,
            usedSessions: 0,
            remainingSessions: sessions,
            totalPrice: price,
            paidAmount: paid,
            remainingBalance: Math.max(0, price - paid),
            pricePerSession: sessions > 0 ? Math.round((price / sessions) * 100) / 100 : 0,
            expiryDate: expiryDate || '',
            notes: String(notes || '').trim(),
            status: 'active', // 'active' | 'completed' | 'cancelled'
            lastSessionDate: '',
            attendanceLog: [],
            installments
        };

        const list = this.getPackages();
        list.unshift(pkg);
        this.savePackages(list);

        // تسميع الدفعة المقدمة فوراً في إيرادات النظام والخزنة
        if (paid > 0) {
            this._postPackagePaymentToTreasury({ pkg, amount: paid, paymentMethod, label: 'دفعة باقة جلسات' });
        }

        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'session_package_create',
                entity: 'package',
                entityId: pkg.packageCode,
                summary: `فتح باقة (${pkg.packageName} • ${sessions} جلسة) للمريض ${cleanName} — السعر: ${price} • المدفوع: ${paid}`
            });
        }
        return pkg;
    },

    consumeSession(pkgId, note = '') {
        const list = this.getPackages();
        const idx = list.findIndex(p => p.id === pkgId);
        if (idx === -1) return null;
        const pkg = list[idx];
        if (pkg.usedSessions >= pkg.totalSessions) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ تم استنفاد كافة جلسات هذه الباقة بالكامل!', 'warning');
            return null;
        }

        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const timeStr = now.toTimeString().slice(0, 5);
        const prof = (typeof Auth !== 'undefined' && Auth.getCurrentProfile) ? Auth.getCurrentProfile() : null;

        pkg.usedSessions += 1;
        pkg.remainingSessions = Math.max(0, pkg.totalSessions - pkg.usedSessions);
        pkg.lastSessionDate = today;
        if (pkg.remainingSessions === 0) pkg.status = 'completed';

        pkg.attendanceLog = Array.isArray(pkg.attendanceLog) ? pkg.attendanceLog : [];
        pkg.attendanceLog.unshift({
            sessionNo: pkg.usedSessions,
            date: today,
            time: timeStr,
            staff: prof ? (prof.full_name || prof.role_label) : 'الاستقبال',
            note: String(note || '').trim() || `حضور الجلسة رقم ${pkg.usedSessions} من ${pkg.totalSessions}`
        });

        list[idx] = pkg;
        this.savePackages(list);

        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'session_package_deduct',
                entity: 'package',
                entityId: pkg.packageCode,
                summary: `خصم جلسة (${pkg.usedSessions}/${pkg.totalSessions}) للمريض ${pkg.patientName} — المتبقي: ${pkg.remainingSessions}`
            });
        }

        if (typeof Utils !== 'undefined') {
            if (pkg.remainingSessions === 0) {
                Utils.showToast(`🏁 تم إتمام آخر جلسة (${pkg.usedSessions}/${pkg.totalSessions}) لباقة ${pkg.patientName} — يمكنك عرض تجديد الباقة!`, 'success');
            } else if (pkg.remainingSessions <= 2) {
                Utils.showToast(`🔔 تم خصم الجلسة (${pkg.usedSessions}/${pkg.totalSessions}) — تنبيه: متبقي ${pkg.remainingSessions} جلسة فقط (وقت عرض التجديد!)`, 'warning');
            } else {
                Utils.showToast(`✅ تم تسجيل حضور الجلسة (${pkg.usedSessions} من ${pkg.totalSessions}) — متبقي ${pkg.remainingSessions} جلسات`, 'success');
            }
        }
        return pkg;
    },

    addInstallmentPayment(pkgId, amount, paymentMethod = 'كاش', note = '') {
        const payAmt = Math.max(0, Number(amount || 0));
        if (payAmt <= 0) return null;
        const list = this.getPackages();
        const idx = list.findIndex(p => p.id === pkgId);
        if (idx === -1) return null;
        const pkg = list[idx];
        const actualPay = Math.min(pkg.remainingBalance > 0 ? pkg.remainingBalance : payAmt, payAmt);

        pkg.paidAmount = Math.round((Number(pkg.paidAmount || 0) + actualPay) * 100) / 100;
        pkg.remainingBalance = Math.max(0, Math.round((Number(pkg.totalPrice || 0) - pkg.paidAmount) * 100) / 100);
        pkg.installments = Array.isArray(pkg.installments) ? pkg.installments : [];
        pkg.installments.push({
            id: 'inst_' + Date.now(),
            date: new Date().toISOString().split('T')[0],
            amount: actualPay,
            paymentMethod: paymentMethod || 'كاش',
            note: String(note || '').trim() || `قسط رقم ${pkg.installments.length + 1}`
        });

        list[idx] = pkg;
        this.savePackages(list);
        this._postPackagePaymentToTreasury({ pkg, amount: actualPay, paymentMethod, label: 'سداد قسط باقة' });

        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'session_package_installment',
                entity: 'package',
                entityId: pkg.packageCode,
                summary: `تحصيل قسط (${actualPay}) لباقة ${pkg.patientName} — المتبقي على الباقة: ${pkg.remainingBalance}`
            });
        }
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`💵 تم تحصيل قسط (${this._fmtCur(actualPay)}) وتسميعه بالخزنة فوراً!`, 'success');
        }
        return pkg;
    },

    deletePackage(pkgId) {
        const next = this.getPackages().filter(p => p.id !== pkgId);
        this.savePackages(next);
        return next;
    },

    computePackagesFinancialSummary() {
        const list = this.getPackages().filter(p => p.status !== 'cancelled');
        let totalSold = 0, totalCollected = 0, totalOutstanding = 0, realizedRevenue = 0, deferredRevenue = 0;
        let activeCount = 0, expiringSoonCount = 0;

        list.forEach(p => {
            totalSold += Number(p.totalPrice || 0);
            totalCollected += Number(p.paidAmount || 0);
            totalOutstanding += Number(p.remainingBalance || 0);
            const perSes = p.totalSessions > 0 ? (Number(p.totalPrice || 0) / p.totalSessions) : 0;
            const realized = Math.min(Number(p.totalPrice || 0), perSes * Number(p.usedSessions || 0));
            realizedRevenue += realized;
            deferredRevenue += Math.max(0, Number(p.paidAmount || 0) - realized);
            if (p.remainingSessions > 0) activeCount++;
            if (p.remainingSessions > 0 && p.remainingSessions <= 2) expiringSoonCount++;
        });

        return {
            totalPackages: list.length,
            activeCount,
            expiringSoonCount,
            totalSold: Math.round(totalSold * 100) / 100,
            totalCollected: Math.round(totalCollected * 100) / 100,
            totalOutstanding: Math.round(totalOutstanding * 100) / 100,
            realizedRevenue: Math.round(realizedRevenue * 100) / 100,
            deferredRevenue: Math.round(deferredRevenue * 100) / 100
        };
    },

    printPackageCard(pkgId) {
        const pkg = this.getPackages().find(p => p.id === pkgId);
        if (!pkg) return;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي', centerNameEn: 'Al Wagih Medical Center', address: '—', phone: '—' };
        const boxes = Array.from({ length: pkg.totalSessions }, (_, i) => {
            const done = i < pkg.usedSessions;
            const log = (pkg.attendanceLog || []).find(l => l.sessionNo === i + 1);
            return `<div style="border:1.5px solid ${done ? '#0d9488' : '#cbd5e1'};background:${done ? '#f0fdfa' : '#fff'};border-radius:10px;padding:8px;text-align:center;">
                <div style="font-weight:900;color:${done ? '#0f766e' : '#64748b'};">جلسة #${i + 1}</div>
                <div style="font-size:10px;margin-top:3px;font-family:monospace;">${done ? `✅ ${log?.date || 'تمت'}` : '⬜ متبقية'}</div>
            </div>`;
        }).join('');

        const html = `
        <div dir="rtl" style="max-width:720px;margin:0 auto;padding:24px;background:#fff;color:#0f172a;border:2px solid #0d9488;border-radius:16px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;font-size:12.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0d9488;padding-bottom:12px;margin-bottom:14px;">
                <div>
                    <div style="font-size:18px;font-weight:900;color:#0f766e;">${center.centerName}</div>
                    <div style="font-size:12px;font-weight:700;color:#475569;">${center.centerNameEn || ''} • 📞 ${center.phone}</div>
                </div>
                <div style="text-align:left;">
                    <div style="padding:4px 12px;background:#f0fdfa;border:1.5px solid #99f6e4;border-radius:8px;font-weight:900;color:#0f766e;">بطاقة متابعة باقة جلسات / Package Card</div>
                    <div style="font-family:monospace;font-size:11px;margin-top:4px;">${pkg.packageCode} • ${pkg.createdDate}</div>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;margin-bottom:14px;">
                <div><strong>المريض / Patient:</strong> ${pkg.patientName}</div>
                <div><strong>الهاتف / Phone:</strong> <span style="font-family:monospace;">${pkg.patientPhone}</span></div>
                <div><strong>اسم الباقة / Package:</strong> ${pkg.packageName}</div>
                <div><strong>الطبيب / Physician:</strong> ${pkg.doctorName}</div>
                <div><strong>الإجمالي / Total:</strong> ${this._fmtCur(pkg.totalPrice)} • <strong>المدفوع:</strong> ${this._fmtCur(pkg.paidAmount)}</div>
                <div><strong>المتبقي المالي / Balance:</strong> <strong style="color:${pkg.remainingBalance > 0 ? '#be123c' : '#047857'};">${this._fmtCur(pkg.remainingBalance)}</strong></div>
            </div>
            <div style="font-weight:900;margin-bottom:8px;">جدول حضور الجلسات (${pkg.usedSessions} منفذة من أصل ${pkg.totalSessions} — متبقي ${pkg.remainingSessions}):</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">${boxes}</div>
        </div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`بطاقة باقة — ${pkg.patientName}`, html, '', 'A4');
        }
    },

    // =========================================================================
    // 2. مركز الـ CRM الذكي (تذكير الغد • استرجاع المنقطعين • تقييم Google Maps)
    // =========================================================================
    _getAllAppointments() {
        if (typeof SheetsSync !== 'undefined' && typeof SheetsSync.getAllRevenues === 'function') {
            return SheetsSync.getAllRevenues();
        }
        if (typeof ClinicLists !== 'undefined' && typeof ClinicLists.getAllAppointments === 'function') {
            return ClinicLists.getAllAppointments();
        }
        return [];
    },

    getTomorrowReminders(customDate = '') {
        let targetDate = customDate;
        if (!targetDate) {
            const d = new Date();
            d.setDate(d.getDate() + 1);
            targetDate = d.toISOString().split('T')[0];
        }
        const remMap = this._getRemindedMap();
        const all = this._getAllAppointments();
        return all
            .filter(a => a && a.status !== 'cancelled' && a.status !== 'voided' && String(a.date || '').slice(0, 10) === targetDate)
            .map(a => ({
                id: a.id || a.booking_code,
                date: targetDate,
                time: a.time_slot || '14:00',
                patientName: a.patient ? a.patient.full_name : (a.patient_name || 'مريض'),
                phone: a.patient ? a.patient.phone : (a.patient_phone || ''),
                doctor: a.exam_doctor || a.doctor_name || 'العيادة',
                procedure: a.procedure_name || 'موعد عيادة',
                reminded: Boolean(remMap['rem_' + (a.id || a.booking_code) + '_' + targetDate])
            }));
    },

    getInactiveAndRenewalPatients() {
        const cfg = this.getCrmSettings();
        const remMap = this._getRemindedMap();
        const todayMs = Date.now();
        const thresholdMs = (cfg.inactiveDaysThreshold || 14) * 86400000;
        const results = [];

        // أ. باقات قاربت على الانتهاء أو انقطعت جلساتها
        this.getPackages().forEach(p => {
            if (p.status === 'cancelled') return;
            const lastDateStr = p.lastSessionDate || p.createdDate;
            const daysSince = lastDateStr ? Math.floor((todayMs - new Date(lastDateStr + 'T12:00:00').getTime()) / 86400000) : 0;
            if (p.remainingSessions > 0 && (p.remainingSessions <= 2 || daysSince >= cfg.inactiveDaysThreshold)) {
                const reason = p.remainingSessions <= 2
                    ? `🔔 متبقي ${p.remainingSessions} جلسة فقط في باقة «${p.packageName}» (فرصة تجديد)`
                    : `⏳ منقطع عن جلسات باقة «${p.packageName}» منذ ${daysSince} يوم (متبقي ${p.remainingSessions} جلسة)`;
                results.push({
                    key: 'pkg_' + p.id,
                    type: p.remainingSessions <= 2 ? 'renewal' : 'inactive_pkg',
                    patientName: p.patientName,
                    phone: p.patientPhone,
                    doctor: p.doctorName,
                    reason,
                    daysSince,
                    contacted: Boolean(remMap['crm_pkg_' + p.id])
                });
            }
        });

        // ب. مرضى لم يعودوا للمتابعة منذ مدة طويلة
        const lastVisitByPhone = new Map();
        this._getAllAppointments().forEach(a => {
            if (!a || a.status === 'cancelled' || !a.date) return;
            const ph = String(a.patient_phone || a.patient?.phone || '').trim();
            const nm = String(a.patient_name || a.patient?.full_name || '').trim();
            if (!nm) return;
            const key = ph && ph !== '—' ? ph : nm;
            const dStr = String(a.date).slice(0, 10);
            const cur = lastVisitByPhone.get(key);
            if (!cur || dStr > cur.date) {
                lastVisitByPhone.set(key, {
                    id: a.id || key,
                    patientName: nm,
                    phone: ph,
                    doctor: a.exam_doctor || a.doctor_name || 'العيادة',
                    procedure: a.procedure_name || 'كشف',
                    date: dStr
                });
            }
        });

        lastVisitByPhone.forEach(v => {
            const ms = new Date(v.date + 'T12:00:00').getTime();
            if (!isNaN(ms) && (todayMs - ms) >= thresholdMs) {
                const daysSince = Math.floor((todayMs - ms) / 86400000);
                results.push({
                    key: 'vis_' + v.id,
                    type: 'recall',
                    patientName: v.patientName,
                    phone: v.phone,
                    doctor: v.doctor,
                    reason: `🔄 آخر زيارة (${v.procedure}) كانت منذ ${daysSince} يوم (${v.date}) — متابعة دورية`,
                    daysSince,
                    contacted: Boolean(remMap['crm_vis_' + v.id])
                });
            }
        });

        return results;
    },

    getPostVisitReviewCandidates() {
        const remMap = this._getRemindedMap();
        const all = this._getAllAppointments();
        return all
            .filter(a => a && ['confirmed', 'completed'].includes(a.status))
            .slice(0, 25)
            .map(a => ({
                id: a.id || a.booking_code,
                date: String(a.date || '').slice(0, 10),
                patientName: a.patient ? a.patient.full_name : (a.patient_name || 'مريض'),
                phone: a.patient ? a.patient.phone : (a.patient_phone || ''),
                doctor: a.exam_doctor || a.doctor_name || 'العيادة',
                procedure: a.procedure_name || 'كشف',
                sent: Boolean(remMap['rev_' + (a.id || a.booking_code)])
            }));
    },

    buildWhatsAppReminderMessage(item) {
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي' };
        const crm = this.getCrmSettings();
        const locLine = crm.googleMapsLocationUrl ? `\n📍 موقع المركز: ${crm.googleMapsLocationUrl}` : '';
        return `مرحباً أ/ ${item.patientName} 🌸\nنذكّركم بموعدكم في *${center.centerName}*:\n📅 التاريخ: ${item.date}\n🕒 الساعة: ${item.time}\n👨‍⚕️ الطبيب: ${item.doctor}\n🩺 الخدمة: ${item.procedure}${locLine}\n\nيرجى الرد بـ «تأكيد» لتثبيت الموعد، نتشرف بخدمتكم 🏥`;
    },

    buildWhatsAppReviewMessage(item) {
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي' };
        const crm = this.getCrmSettings();
        const linkLine = crm.googleReviewUrl ? `\n⭐ رابط التقييم المباشر على Google:\n${crm.googleReviewUrl}` : '\n⭐ يسعدنا تقييمكم لخدماتنا على خرائط جوجل!';
        return `أهلاً بك أ/ ${item.patientName} 💐\nنتمنى لك دوام الصحة والعافية بعد زيارتك في *${center.centerName}* (${item.procedure} — ${item.doctor}).\nرأيك يهمنا جداً لمواصلة تقديم أفضل رعاية طبية:${linkLine}\nشكراً لثقتكم الغالية 🏥`;
    },

    buildWhatsAppRecallMessage(item) {
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي' };
        return `أهلاً بك أ/ ${item.patientName} 🌸\nنطمئن على صحتك من *${center.centerName}*.\n${item.reason}\nيسعدنا حجز موعد المتابعة أو تجديد باقتك في الوقت المناسب لك — تواصل معنا هنا مباشرة 🏥`;
    },

    sendCrmWhatsApp(phone, msg, markKey = '') {
        const intl = this._toIntlPhone(phone);
        if (!intl) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ لا يوجد رقم هاتف صالح لهذا المريض', 'warning');
            return false;
        }
        if (markKey) this._markReminded(markKey);
        window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, '_blank');
        if (typeof Utils !== 'undefined') Utils.showToast('💬 تم تجهيز رسالة الواتساب بنجاح!', 'success');
        this._renderStudioBody();
        return true;
    },

    // =========================================================================
    // 3. ملخص إقفال اليوم للمالك (Owner Daily Executive Digest)
    // =========================================================================
    computeOwnerDailyDigest(targetDate = '') {
        const dateStr = (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) ? targetDate : new Date().toISOString().split('T')[0];
        const allCases = this._getAllAppointments();
        const allExps = (typeof SheetsSync !== 'undefined' && SheetsSync.getAllExpenses) ? SheetsSync.getAllExpenses() : [];

        const dayCasesAll = allCases.filter(a => a && String(a.date || '').slice(0, 10) === dateStr);
        const cancelledCases = dayCasesAll.filter(a => a.status === 'cancelled' || a.status === 'voided');
        const activeDayCases = dayCasesAll.filter(a => a.status !== 'cancelled' && a.status !== 'voided');
        const dayExps = allExps.filter(e => e && String(e.date || '').slice(0, 10) === dateStr);

        const dayFin = (typeof SheetsSync !== 'undefined' && SheetsSync.computeExactFinancialSummary)
            ? SheetsSync.computeExactFinancialSummary(dayCasesAll, dayExps)
            : { kpis: { totalRevenue: 0, totalCollected: 0, cashCollected: 0, visaCollected: 0, walletCollected: 0, totalExpenses: 0, netProfit: 0, totalVat: 0, corporateClaims: 0 } };
        const overallFin = (typeof SheetsSync !== 'undefined' && SheetsSync.computeExactFinancialSummary)
            ? SheetsSync.computeExactFinancialSummary(allCases, allExps)
            : { kpis: { treasuryBalance: 0, treasuryCashBalance: 0 } };

        // حساب المرضى الجدد vs المتكررين
        const priorPatients = new Set();
        allCases.forEach(a => {
            if (!a || !a.date || String(a.date).slice(0, 10) >= dateStr) return;
            const k = (a.patient_phone && a.patient_phone !== '—') ? String(a.patient_phone) : String(a.patient_name || '');
            if (k) priorPatients.add(k);
        });
        let newPatients = 0, returningPatients = 0;
        const docCounts = {}, procCounts = {};
        let examCnt = 0, followCnt = 0, sesCnt = 0;

        activeDayCases.forEach(a => {
            const pk = (a.patient_phone && a.patient_phone !== '—') ? String(a.patient_phone) : String(a.patient_name || '');
            if (priorPatients.has(pk)) returningPatients++;
            else newPatients++;

            const doc = a.exam_doctor || a.doctor_name || 'غير محدد';
            docCounts[doc] = (docCounts[doc] || 0) + 1;

            const proc = String(a.procedure_name || 'كشف').split('|')[0].trim();
            procCounts[proc] = (procCounts[proc] || 0) + 1;

            if (typeof SheetsSync !== 'undefined' && SheetsSync.classifyCaseCategory) {
                const cat = SheetsSync.classifyCaseCategory(proc, a.list_type);
                examCnt += cat.exam; followCnt += cat.followup; sesCnt += cat.session;
            }
        });

        const topDocEntry = Object.entries(docCounts).sort((a, b) => b[1] - a[1])[0];
        const topProcEntry = Object.entries(procCounts).sort((a, b) => b[1] - a[1])[0];

        const dayPackages = this.getPackages().filter(p => p.createdDate === dateStr);
        const pkgSummary = this.computePackagesFinancialSummary();

        return {
            date: dateStr,
            totalCases: activeDayCases.length,
            cancelledCount: cancelledCases.length,
            noShowRate: dayCasesAll.length > 0 ? Math.round((cancelledCases.length / dayCasesAll.length) * 100) : 0,
            examCnt, followCnt, sesCnt,
            newPatients,
            returningPatients,
            todayRevenue: dayFin.kpis.totalRevenue,
            todayCollected: dayFin.kpis.totalCollected,
            todayCash: dayFin.kpis.cashCollected,
            todayElectronic: (dayFin.kpis.visaCollected || 0) + (dayFin.kpis.walletCollected || 0),
            todayCorporate: dayFin.kpis.corporateClaims || 0,
            todayExpenses: dayFin.kpis.totalExpenses,
            todayNet: dayFin.kpis.netProfit,
            todayVat: dayFin.kpis.totalVat || 0,
            treasuryBalance: overallFin.kpis.treasuryBalance,
            treasuryCashBalance: overallFin.kpis.treasuryCashBalance,
            topDoctor: topDocEntry ? `${topDocEntry[0]} (${topDocEntry[1]} حالة)` : '—',
            topProcedure: topProcEntry ? `${topProcEntry[0]} (${topProcEntry[1]} مرة)` : '—',
            dayNewPackagesCount: dayPackages.length,
            activePackagesCount: pkgSummary.activeCount,
            packagesOutstanding: pkgSummary.totalOutstanding
        };
    },

    buildOwnerDigestWhatsAppText(digest) {
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : { centerName: 'مجمع الوجيه الطبي التخصصي' };
        return [
            `📊 *ملخص إقفال اليوم التنفيذي — ${center.centerName}*`,
            `📅 التاريخ: ${digest.date}`,
            `━━━━━━━━━━━━━━━`,
            `💰 *الإيرادات والخزنة:*`,
            `• إجمالي إيراد اليوم: *${this._fmtCur(digest.todayRevenue)}*`,
            `• المحصّل الفعلي: *${this._fmtCur(digest.todayCollected)}* (كاش: ${this._fmtCur(digest.todayCash)} | إلكتروني: ${this._fmtCur(digest.todayElectronic)})`,
            `• مطالبات التعاقدات اليوم: ${this._fmtCur(digest.todayCorporate)}`,
            `• مصروفات اليوم: ${this._fmtCur(digest.todayExpenses)}`,
            `• صافي اليوم: *${this._fmtCur(digest.todayNet)}*`,
            digest.todayVat > 0 ? `• ضريبة VAT المحصّلة اليوم: ${this._fmtCur(digest.todayVat)}` : '',
            `🏦 *رصيد الخزنة الكلي الآن: ${this._fmtCur(digest.treasuryBalance)}*`,
            `━━━━━━━━━━━━━━━`,
            `🩺 *ملخص الحالات والأداء:*`,
            `• إجمالي الحالات: *${digest.totalCases}* (كشف: ${digest.examCnt} • متابعة: ${digest.followCnt} • جلسات: ${digest.sesCnt})`,
            `• مرضى جدد: ${digest.newPatients} | متكررين: ${digest.returningPatients} | ملغي/غياب: ${digest.cancelledCount} (${digest.noShowRate}%)`,
            `• 🏆 أنجح طبيب: ${digest.topDoctor}`,
            `• ⭐ أكثر خدمة طلباً: ${digest.topProcedure}`,
            `• 🎁 الباقات النشطة: ${digest.activePackagesCount} (أقساط مستحقة: ${this._fmtCur(digest.packagesOutstanding)})`,
            `━━━━━━━━━━━━━━━`,
            `✅ صادر آلياً من نظام الوجيه الطبي المتكامل`
        ].filter(Boolean).join('\n');
    },

    sendOwnerDigestWhatsApp() {
        const crm = this.getCrmSettings();
        const digest = this.computeOwnerDailyDigest(this._digestDate);
        const text = this.buildOwnerDigestWhatsAppText(digest);
        const intl = this._toIntlPhone(crm.ownerPhone);
        const url = intl
            ? `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
            : `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
        if (typeof Utils !== 'undefined') Utils.showToast('📱 تم تجهيز ملخص إقفال اليوم لإرساله على واتساب المالك!', 'success');
    },

    copyOwnerDigestText() {
        const digest = this.computeOwnerDailyDigest(this._digestDate);
        const text = this.buildOwnerDigestWhatsAppText(digest);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
        }
        if (typeof Utils !== 'undefined') Utils.showToast('📋 تم نسخ ملخص إقفال اليوم بنجاح!', 'success');
    },

    // =========================================================================
    // الواجهة الموحدة (Studio Modal — 3 Tabs: باقات الجلسات • مركز CRM • ملخص المالك)
    // =========================================================================
    _activeTab: 'packages',
    _crmSubTab: 'reminders',
    _digestDate: new Date().toISOString().split('T')[0],

    openStudioModal(initialTab = 'packages') {
        this._activeTab = ['packages', 'crm', 'owner_digest'].includes(initialTab) ? initialTab : 'packages';
        this._digestDate = new Date().toISOString().split('T')[0];
        document.getElementById('alwagih-growth-crm-modal')?.remove();

        const m = document.createElement('div');
        m.id = 'alwagih-growth-crm-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 border-2 border-teal-300 dark:border-teal-800 shadow-2xl flex flex-col max-h-[94vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white flex items-center justify-center text-xl shadow">🚀</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">منظومة النمو ومضاعفة الأرباح (باقات الجلسات • CRM التذكير والتقييم • ملخص المالك اليومي)</h3>
                            <p class="text-[11px] text-slate-500">أدوات زيادة الإيرادات وتقليل الغياب ومتابعة المالك اليومية المصممة للمراكز الطبية في مصر والخليج</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-growth-crm-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <!-- التبويبات الرئيسية الثلاثة -->
                <div class="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-950 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shrink-0">
                    <button type="button" id="gc-tab-packages" onclick="GrowthCRM._activeTab='packages'; GrowthCRM._renderStudioBody();" class="btn-press px-4 py-2 rounded-xl font-black">🎁 باقات الجلسات والتقسيط</button>
                    <button type="button" id="gc-tab-crm" onclick="GrowthCRM._activeTab='crm'; GrowthCRM._renderStudioBody();" class="btn-press px-4 py-2 rounded-xl font-black">💬 مركز CRM (تذكير • استرجاع • تقييم Google)</button>
                    <button type="button" id="gc-tab-owner_digest" onclick="GrowthCRM._activeTab='owner_digest'; GrowthCRM._renderStudioBody();" class="btn-press px-4 py-2 rounded-xl font-black">📱 ملخص إقفال اليوم للمالك (واتساب)</button>
                </div>

                <div id="gc-studio-body" class="flex-1 overflow-y-auto space-y-3.5"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderStudioBody();
    },

    _renderStudioBody() {
        ['packages', 'crm', 'owner_digest'].forEach(t => {
            const btn = document.getElementById(`gc-tab-${t}`);
            if (!btn) return;
            btn.className = this._activeTab === t
                ? 'btn-press px-4 py-2 rounded-xl font-black bg-teal-600 text-white shadow'
                : 'btn-press px-4 py-2 rounded-xl font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';
        });

        const body = document.getElementById('gc-studio-body');
        if (!body) return;

        if (this._activeTab === 'packages') {
            this._renderPackagesTab(body);
        } else if (this._activeTab === 'crm') {
            this._renderCrmTab(body);
        } else {
            this._renderOwnerDigestTab(body);
        }
    },

    _renderPackagesTab(body) {
        const fin = this.computePackagesFinancialSummary();
        const list = this.getPackages();
        body.innerHTML = `
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                <div class="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200"><div class="text-[10px] font-bold text-teal-700">🎁 باقات نشطة</div><strong class="text-base font-mono font-black">${fin.activeCount} / ${fin.totalPackages}</strong></div>
                <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200"><div class="text-[10px] font-bold text-emerald-700">💵 المحصّل من الباقات</div><strong class="text-sm font-mono font-black text-emerald-800 dark:text-emerald-200">${this._fmtCur(fin.totalCollected)}</strong></div>
                <div class="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200"><div class="text-[10px] font-bold text-rose-700">⏳ أقساط مستحقة</div><strong class="text-sm font-mono font-black text-rose-700">${this._fmtCur(fin.totalOutstanding)}</strong></div>
                <div class="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200"><div class="text-[10px] font-bold text-sky-700">✅ إيراد مُحقق (جلسات نُفذت)</div><strong class="text-sm font-mono font-black text-sky-800">${this._fmtCur(fin.realizedRevenue)}</strong></div>
                <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200"><div class="text-[10px] font-bold text-amber-800">🔔 قاربت على الانتهاء</div><strong class="text-base font-mono font-black text-amber-900">${fin.expiringSoonCount}</strong></div>
            </div>

            <!-- نموذج فتح باقة جلسات جديدة -->
            <form onsubmit="GrowthCRM._submitNewPackageForm(event)" class="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div class="sm:col-span-3">
                    <label class="block font-bold mb-1">اسم المريض *</label>
                    <input type="text" id="gp-name" required placeholder="اسم المريض" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                </div>
                <div class="sm:col-span-2">
                    <label class="block font-bold mb-1">رقم الهاتف *</label>
                    <input type="tel" id="gp-phone" required placeholder="010 / 05..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                </div>
                <div class="sm:col-span-3">
                    <label class="block font-bold mb-1">اسم الباقة *</label>
                    <input type="text" id="gp-title" required placeholder="مثال: باقة 12 جلسة علاج طبيعي / ليزر" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                </div>
                <div class="sm:col-span-2">
                    <label class="block font-bold mb-1">الطبيب / القسم</label>
                    <input type="text" id="gp-doctor" placeholder="د. ..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                </div>
                <div class="sm:col-span-2">
                    <label class="block font-bold mb-1">عدد الجلسات *</label>
                    <input type="number" id="gp-sessions" required min="1" max="200" value="12" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black text-center">
                </div>
                <div class="sm:col-span-3">
                    <label class="block font-bold mb-1">سعر الباقة الكلي *</label>
                    <input type="number" id="gp-price" required min="0" placeholder="مثلاً: 3000" class="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-900 font-mono font-black">
                </div>
                <div class="sm:col-span-3">
                    <label class="block font-bold mb-1">المدفوع الآن (أول قسط / كامل)</label>
                    <input type="number" id="gp-paid" min="0" placeholder="مثلاً: 1500" class="w-full px-3 py-2 rounded-xl border border-sky-400 bg-white dark:bg-slate-900 font-mono font-black">
                </div>
                <div class="sm:col-span-3">
                    <label class="block font-bold mb-1">طريقة السداد</label>
                    <select id="gp-pay-method" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                        <option value="كاش">💵 كاش</option>
                        <option value="فيزا / مدى">💳 فيزا / مدى</option>
                        <option value="تحويل / إنستاباي">📱 تحويل / إنستاباي</option>
                    </select>
                </div>
                <div class="sm:col-span-3">
                    <button type="submit" class="btn-press w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">➕ فتح الباقة وتسميع الدفعة بالخزنة</button>
                </div>
            </form>

            <!-- قائمة الباقات النشطة والمكتملة -->
            <div class="space-y-2">
                ${list.length === 0 ? `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed border-slate-300">لا توجد باقات جلسات مسجلة بعد — أضف أول باقة من النموذج بالأعلى ☝️</div>` : list.map(p => {
                    const pct = Math.min(100, Math.round((p.usedSessions / Math.max(1, p.totalSessions)) * 100));
                    const needsRenewal = p.remainingSessions > 0 && p.remainingSessions <= 2;
                    return `
                    <div class="p-3.5 rounded-2xl border ${needsRenewal ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'} space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="px-2 py-0.5 rounded-lg bg-teal-100 text-teal-800 font-mono font-black text-[10px]">${p.packageCode}</span>
                                    <strong class="text-sm text-slate-900 dark:text-white">${p.patientName}</strong>
                                    <span class="text-slate-500 font-mono text-[11px]">📞 ${p.patientPhone}</span>
                                    ${needsRenewal ? `<span class="px-2 py-0.5 rounded-full bg-amber-500 text-white font-black text-[10px]">🔔 قاربت على الانتهاء — اعرض تجديد!</span>` : ''}
                                    ${p.remainingSessions === 0 ? `<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[10px]">🏁 مكتملة</span>` : ''}
                                </div>
                                <div class="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">🎁 ${p.packageName} • 👨‍⚕️ ${p.doctorName} • السعر: ${this._fmtCur(p.totalPrice)} • مدفوع: <span class="text-emerald-700">${this._fmtCur(p.paidAmount)}</span> • متبقي مالي: <span class="${p.remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}">${this._fmtCur(p.remainingBalance)}</span></div>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5">
                                ${p.remainingSessions > 0 ? `<button type="button" onclick="GrowthCRM.consumeSession('${p.id}'); GrowthCRM._renderStudioBody();" class="btn-press px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black">✅ خصم جلسة (${p.usedSessions + 1}/${p.totalSessions})</button>` : ''}
                                ${p.remainingBalance > 0 ? `<button type="button" onclick="GrowthCRM._promptInstallment('${p.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">💵 سداد قسط</button>` : ''}
                                <button type="button" onclick="GrowthCRM.printPackageCard('${p.id}')" class="btn-press px-2.5 py-1.5 rounded-xl bg-slate-800 text-white font-bold">🖨️ بطاقة</button>
                                <button type="button" onclick="GrowthCRM.deletePackage('${p.id}'); GrowthCRM._renderStudioBody();" class="btn-press px-2 py-1.5 rounded-xl bg-rose-100 text-rose-700 font-bold">🗑️</button>
                            </div>
                        </div>
                        <div class="flex items-center gap-2">
                            <div class="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div class="h-full bg-gradient-to-l from-teal-500 to-emerald-500 transition-all" style="width:${pct}%"></div>
                            </div>
                            <span class="font-mono font-black text-[11px] text-teal-800 dark:text-teal-300">منفذ: ${p.usedSessions} / ${p.totalSessions} (متبقي ${p.remainingSessions})</span>
                        </div>
                    </div>`;
                }).join('')}
            </div>
        `;
    },

    _submitNewPackageForm(e) {
        if (e) e.preventDefault();
        const pkg = this.createPackage({
            patientName: document.getElementById('gp-name')?.value,
            patientPhone: document.getElementById('gp-phone')?.value,
            packageName: document.getElementById('gp-title')?.value,
            doctorName: document.getElementById('gp-doctor')?.value,
            totalSessions: document.getElementById('gp-sessions')?.value,
            totalPrice: document.getElementById('gp-price')?.value,
            paidAmount: document.getElementById('gp-paid')?.value || document.getElementById('gp-price')?.value,
            paymentMethod: document.getElementById('gp-pay-method')?.value
        });
        if (pkg) {
            if (typeof Utils !== 'undefined') Utils.showToast(`🎁 تم فتح باقة (${pkg.packageName}) بنجاح وتسميع الدفعة بالخزنة!`, 'success');
            this._renderStudioBody();
        }
    },

    _promptInstallment(pkgId) {
        const pkg = this.getPackages().find(p => p.id === pkgId);
        if (!pkg) return;
        const val = typeof prompt === 'function' ? prompt(`أدخل مبلغ القسط المدفوع لباقة (${pkg.patientName}) — المتبقي حالياً: ${pkg.remainingBalance}:`, String(pkg.remainingBalance)) : pkg.remainingBalance;
        if (val === null) return;
        const num = Number(val);
        if (num > 0) {
            this.addInstallmentPayment(pkgId, num, 'كاش');
            this._renderStudioBody();
        }
    },

    _renderCrmTab(body) {
        const crm = this.getCrmSettings();
        const reminders = this.getTomorrowReminders();
        const inactive = this.getInactiveAndRenewalPatients();
        const reviews = this.getPostVisitReviewCandidates();

        body.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-indigo-50/60 dark:bg-indigo-950/20 p-2.5 rounded-2xl border border-indigo-200 dark:border-indigo-800">
                <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" onclick="GrowthCRM._crmSubTab='reminders'; GrowthCRM._renderStudioBody();" class="btn-press px-3 py-1.5 rounded-xl font-black ${this._crmSubTab === 'reminders' ? 'bg-indigo-600 text-white shadow' : 'bg-white dark:bg-slate-900 border'}">📅 تذكير مواعيد الغد (${reminders.length})</button>
                    <button type="button" onclick="GrowthCRM._crmSubTab='inactive'; GrowthCRM._renderStudioBody();" class="btn-press px-3 py-1.5 rounded-xl font-black ${this._crmSubTab === 'inactive' ? 'bg-amber-500 text-white shadow' : 'bg-white dark:bg-slate-900 border'}">🔄 منقطعين وتجديد باقات (${inactive.length})</button>
                    <button type="button" onclick="GrowthCRM._crmSubTab='reviews'; GrowthCRM._renderStudioBody();" class="btn-press px-3 py-1.5 rounded-xl font-black ${this._crmSubTab === 'reviews' ? 'bg-emerald-600 text-white shadow' : 'bg-white dark:bg-slate-900 border'}">⭐ تقييم Google Maps (${reviews.length})</button>
                    <button type="button" onclick="GrowthCRM._crmSubTab='settings'; GrowthCRM._renderStudioBody();" class="btn-press px-3 py-1.5 rounded-xl font-black ${this._crmSubTab === 'settings' ? 'bg-slate-900 text-white shadow' : 'bg-white dark:bg-slate-900 border'}">⚙️ روابط جوجل والمالك</button>
                </div>
            </div>
            <div id="gc-crm-sub-body" class="space-y-2"></div>
        `;

        const sub = document.getElementById('gc-crm-sub-body');
        if (!sub) return;

        if (this._crmSubTab === 'reminders') {
            sub.innerHTML = reminders.length === 0
                ? `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed">لا توجد مواعيد مسجلة ليوم الغد حالياً</div>`
                : reminders.map(r => {
                    const msg = this.buildWhatsAppReminderMessage(r).replace(/'/g, "\\'").replace(/\n/g, '\\n');
                    return `
                    <div class="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="font-black text-slate-900 dark:text-white">${r.patientName} <span class="font-mono text-[11px] text-slate-500">📞 ${r.phone}</span> ${r.reminded ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">✅ تم التذكير</span>` : ''}</div>
                            <div class="text-[11px] text-slate-600">📅 ${r.date} • 🕒 ${r.time} • 👨‍⚕️ ${r.doctor} • ${r.procedure}</div>
                        </div>
                        <button type="button" onclick="GrowthCRM.sendCrmWhatsApp('${r.phone}', '${msg}', 'rem_${r.id}_${r.date}')" class="btn-press px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white font-black">💬 إرسال تذكير واتساب</button>
                    </div>`;
                }).join('');
        } else if (this._crmSubTab === 'inactive') {
            sub.innerHTML = inactive.length === 0
                ? `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed">لا يوجد مرضى منقطعين أو باقات قاربت على الانتهاء حالياً — ممتاز!</div>`
                : inactive.map(it => {
                    const msg = this.buildWhatsAppRecallMessage(it).replace(/'/g, "\\'").replace(/\n/g, '\\n');
                    return `
                    <div class="p-3 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="font-black text-slate-900 dark:text-white">${it.patientName} <span class="font-mono text-[11px] text-slate-500">📞 ${it.phone}</span> ${it.contacted ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">✅ تم التواصل</span>` : ''}</div>
                            <div class="text-[11px] font-bold text-amber-900 dark:text-amber-200">${it.reason}</div>
                        </div>
                        <button type="button" onclick="GrowthCRM.sendCrmWhatsApp('${it.phone}', '${msg}', 'crm_${it.key}')" class="btn-press px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black">💬 رسالة متابعة واسترجاع</button>
                    </div>`;
                }).join('');
        } else if (this._crmSubTab === 'reviews') {
            sub.innerHTML = reviews.length === 0
                ? `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed">لا توجد زيارات مؤكدة أو مكتملة لإرسال طلب التقييم بعد</div>`
                : reviews.map(r => {
                    const msg = this.buildWhatsAppReviewMessage(r).replace(/'/g, "\\'").replace(/\n/g, '\\n');
                    return `
                    <div class="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="font-black text-slate-900 dark:text-white">${r.patientName} <span class="font-mono text-[11px] text-slate-500">📞 ${r.phone}</span> ${r.sent ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">⭐ تم الإرسال</span>` : ''}</div>
                            <div class="text-[11px] text-slate-600">📅 ${r.date} • 👨‍⚕️ ${r.doctor} • ${r.procedure}</div>
                        </div>
                        <button type="button" onclick="GrowthCRM.sendCrmWhatsApp('${r.phone}', '${msg}', 'rev_${r.id}')" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">⭐ إرسال رابط تقييم Google</button>
                    </div>`;
                }).join('');
        } else {
            sub.innerHTML = `
                <form onsubmit="GrowthCRM._saveCrmSettingsFromForm(event)" class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block font-bold mb-1">📱 رقم واتساب المالك / المدير (لإرسال ملخص اليوم):</label>
                            <input type="tel" id="crm-owner-phone" dir="ltr" value="${crm.ownerPhone}" placeholder="+9665... / 010..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">⏳ اعتبار المريض منقطعاً بعد (عدد أيام):</label>
                            <input type="number" id="crm-inactive-days" min="3" max="180" value="${crm.inactiveDaysThreshold}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block font-bold mb-1">⭐ رابط تقييم المركز على Google Maps (Google Review Link):</label>
                            <input type="url" id="crm-google-review" dir="ltr" value="${crm.googleReviewUrl}" placeholder="https://g.page/r/..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="block font-bold mb-1">📍 رابط موقع المركز على الخريطة (Google Maps Location — يُرفق في تذكير المواعيد):</label>
                            <input type="url" id="crm-google-loc" dir="ltr" value="${crm.googleMapsLocationUrl}" placeholder="https://maps.google.com/..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                        </div>
                    </div>
                    <button type="submit" class="btn-press px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">💾 حفظ إعدادات الـ CRM وروابط جوجل</button>
                </form>
            `;
        }
    },

    _saveCrmSettingsFromForm(e) {
        if (e) e.preventDefault();
        this.saveCrmSettings({
            ownerPhone: document.getElementById('crm-owner-phone')?.value?.trim() || '',
            inactiveDaysThreshold: document.getElementById('crm-inactive-days')?.value || 14,
            googleReviewUrl: document.getElementById('crm-google-review')?.value?.trim() || '',
            googleMapsLocationUrl: document.getElementById('crm-google-loc')?.value?.trim() || ''
        });
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ إعدادات الـ CRM وروابط جوجل بنجاح!', 'success');
    },

    _renderOwnerDigestTab(body) {
        const d = this.computeOwnerDailyDigest(this._digestDate);
        const waText = this.buildOwnerDigestWhatsAppText(d);

        body.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div class="flex items-center gap-2">
                    <label class="font-black">📅 تاريخ ملخص المالك:</label>
                    <input type="date" value="${this._digestDate}" onchange="GrowthCRM._digestDate=this.value; GrowthCRM._renderStudioBody();" class="px-3 py-1.5 rounded-xl border border-teal-400 bg-white dark:bg-slate-900 font-mono font-bold">
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="GrowthCRM.sendOwnerDigestWhatsApp()" class="btn-press px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white font-black shadow">💬 إرسال الآن على واتساب المالك</button>
                    <button type="button" onclick="GrowthCRM.copyOwnerDigestText()" class="btn-press px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black">📋 نسخ النص</button>
                    <button type="button" onclick="GrowthCRM.printOwnerDigest()" class="btn-press px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">🖨️ طباعة كارت المالك</button>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"><div class="text-[10px] font-bold text-emerald-700">💰 إيراد اليوم</div><strong class="text-base font-mono font-black text-emerald-800 dark:text-emerald-200">${this._fmtCur(d.todayRevenue)}</strong></div>
                <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200"><div class="text-[10px] font-bold text-sky-700">💵 المحصّل الفعلي</div><strong class="text-base font-mono font-black text-sky-800 dark:text-sky-200">${this._fmtCur(d.todayCollected)}</strong></div>
                <div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200"><div class="text-[10px] font-bold text-rose-700">💸 مصروفات اليوم</div><strong class="text-base font-mono font-black text-rose-700">${this._fmtCur(d.todayExpenses)}</strong></div>
                <div class="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300"><div class="text-[10px] font-bold text-amber-800">🏦 رصيد الخزنة الكلي الآن</div><strong class="text-base font-mono font-black text-amber-900 dark:text-amber-200">${this._fmtCur(d.treasuryBalance)}</strong></div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div class="p-4 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div class="font-black text-teal-800 dark:text-teal-300 text-sm">📊 مؤشرات التشغيل والأداء ليوم (${d.date})</div>
                    <div class="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>إجمالي الحالات النشطة:</span><strong class="font-mono">${d.totalCases} (🩺 ${d.examCnt} كشف • 🔁 ${d.followCnt} متابعة • ⚡ ${d.sesCnt} جلسة)</strong></div>
                    <div class="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>مرضى جدد vs متكررين:</span><strong class="font-mono text-emerald-700">🆕 ${d.newPatients} جديد • 🔁 ${d.returningPatients} متكرر</strong></div>
                    <div class="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>الإلغاء والغياب (No-Show):</span><strong class="font-mono text-rose-600">${d.cancelledCount} (${d.noShowRate}%)</strong></div>
                    <div class="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>🏆 أنجح طبيب اليوم:</span><strong class="text-indigo-700">${d.topDoctor}</strong></div>
                    <div class="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>⭐ أكثر خدمة طلباً:</span><strong class="text-teal-700">${d.topProcedure}</strong></div>
                    <div class="flex justify-between py-1.5"><span>🎁 الباقات النشطة / الأقساط المستحقة:</span><strong class="font-mono">${d.activePackagesCount} باقة • ${this._fmtCur(d.packagesOutstanding)}</strong></div>
                </div>
                <div class="p-4 rounded-2xl bg-emerald-50/50 dark:bg-slate-950 border border-emerald-200 dark:border-emerald-900 space-y-2">
                    <div class="font-black text-emerald-800 dark:text-emerald-300">💬 معاينة رسالة واتساب الجاهزة للمالك:</div>
                    <pre class="whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-xl border border-emerald-200 dark:border-slate-800 max-h-60 overflow-y-auto">${waText}</pre>
                </div>
            </div>
        `;
    },

    printOwnerDigest() {
        const d = this.computeOwnerDailyDigest(this._digestDate);
        const txt = this.buildOwnerDigestWhatsAppText(d).replace(/\*/g, '').replace(/\n/g, '<br>');
        const html = `<div dir="rtl" style="max-width:680px;margin:0 auto;padding:24px;border:2px solid #0d9488;border-radius:16px;font-family:'Segoe UI',Tahoma,sans-serif;line-height:1.95;font-size:13px;">${txt}</div>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`ملخص إقفال اليوم للمالك — ${d.date}`, html, '', 'A4');
        }
    }
};

if (typeof window !== 'undefined') {
    window.GrowthCRM = GrowthCRM;
}
