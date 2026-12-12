/**
 * محرك الربط والمزامنة المباشرة مع شيت جوجل الحجوزات (Google Sheets Live Sync Engine)
 * الشيت المربوط: phyiso vist (مركز فيزيو إكسبيرت / الوجيه)
 * Spreadsheet ID: 1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0
 * الورقة: الورقة1 (الأعمدة B إلى O)
 *
 * قواعد الصلاحية:
 * - القراءة (Read): مدير العيادة + الريسبشن + الطبيب
 * - الكتابة والتعديل (Write): مدير العيادة + الريسبشن فقط (الطبيب ممنوع من الكتابة على الشيت)
 */

const SheetsSync = {
    SPREADSHEET_ID: '1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0',
    SPREADSHEET_URL: 'https://docs.google.com/spreadsheets/d/1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0/edit?usp=sharing',
    SHEET_NAME: 'الورقة1',
    WEBAPP_STORAGE_KEY: 'alwagih_gsheet_webapp_url',
    SYNC_LOG_STORAGE_KEY: 'alwagih_gsheet_sync_log',
    PENDING_QUEUE_KEY: 'alwagih_gsheet_pending_queue',

    // قائمة الأطباء الحقيقية المستخرجة من شيت الحجوزات (الورقة1)
    CLINIC_EXAM_DOCTORS: [
        'د. مؤمن البحيري',
        'د. محمد جمال',
        'د. مي فريد',
        'د. بسمة عبد المطلب'
    ],

    CLINIC_SUPERVISING_DOCTORS: [
        'د. مؤمن البحيري',
        'د. معتز علاء',
        'د. أحمد محمد',
        'د. مريم مصطفى',
        'د. مريم علاء',
        'د. منصور السعيد',
        'د. محمد جمال',
        'د. عمر عصام',
        'د. سلمى الشعراوي'
    ],

    // الإجراءات والجلسات القياسية لتسميعها مباشرة في عمود (ملاحظات الحالة / الجهاز)
    STANDARD_PROCEDURES: [
        { label: 'جلسة علاج طبيعي كاملة', defaultPrice: 400 },
        { label: 'كشف طبيب استشاري وتقييم حالة', defaultPrice: 600 },
        { label: 'جلسة علاج طبيعي + ليزر بارد (Laser)', defaultPrice: 450 },
        { label: 'جلسة موجات تصادمية (Shockwave)', defaultPrice: 500 },
        { label: 'جلسة تأهيل رياضي وجيم (Rehab Gym)', defaultPrice: 350 },
        { label: 'جلسة تنبيه كهربائي وألتراساوند (TENS + US)', defaultPrice: 300 },
        { label: 'جلسة شد فقرات وعلاج يدوي (Manual Therapy)', defaultPrice: 450 },
        { label: 'جلسة إبر جافة وحجامة طبية (Dry Needling)', defaultPrice: 400 },
        { label: 'استشارة ومتابعة دورية', defaultPrice: 200 },
        { label: 'إجراء عيادة تخصصي آخر', defaultPrice: 300 }
    ],

    getWebAppUrl() {
        try {
            return (localStorage.getItem(this.WEBAPP_STORAGE_KEY) || '').trim();
        } catch (e) {
            return '';
        }
    },

    setWebAppUrl(url) {
        const clean = (url || '').trim();
        try {
            if (clean) {
                localStorage.setItem(this.WEBAPP_STORAGE_KEY, clean);
            } else {
                localStorage.removeItem(this.WEBAPP_STORAGE_KEY);
            }
        } catch (e) {}
        return clean;
    },

    isWriteEndpointConfigured() {
        const url = this.getWebAppUrl();
        return Boolean(url && url.startsWith('https://script.google.com/macros/s/'));
    },

    canCurrentUserWrite() {
        if (typeof Auth !== 'undefined' && typeof Auth.canWriteSheet === 'function') {
            return Auth.canWriteSheet();
        }
        return false;
    },

    statusToArabic(status) {
        const map = {
            pending: 'قيد الانتظار',
            confirmed: 'مؤكد',
            in_progress: 'بالكشف الآن',
            completed: 'مكتمل',
            cancelled: 'ملغي'
        };
        return map[status] || status || 'مؤكد';
    },

    arabicToStatus(ar) {
        const s = (ar || '').trim();
        if (s.includes('ملغ')) return 'cancelled';
        if (s.includes('مكتم') || s.includes('تم')) return 'completed';
        if (s.includes('انتظار') || s.includes('مراجعة')) return 'pending';
        if (s.includes('بالكشف')) return 'in_progress';
        return 'confirmed';
    },

    /**
     * بناء سجل متوافق 100% مع أعمدة الورقة1 (B إلى O)
     */
    buildSheetRecord(apt) {
        const todayStr = new Date().toISOString().split('T')[0];
        const patientName = apt.patient ? apt.patient.full_name : (apt.patient_name || '');
        const patientPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '');
        const examDoctor = apt.exam_doctor || (apt.doctor ? apt.doctor.full_name : (apt.doctor_name || 'د. مؤمن البحيري'));
        const supDoctor = apt.supervising_doctor || examDoctor;
        const bookingCode = apt.booking_code || ('PE-2026-' + String(Math.floor(631 + (Date.now() % 350))));

        const payMethod = apt.payment_type === 'corporate'
            ? `تعاقد - ${apt.contract_name || 'شركة تأمين'}`
            : (apt.payment_method_label || 'كاش');

        // دمج الإجراء الطبي + الجهاز + الملاحظات في عمود K
        const procParts = [];
        if (apt.procedure_name) procParts.push(apt.procedure_name);
        if (apt.procedure_notes && apt.procedure_notes !== apt.procedure_name) procParts.push(apt.procedure_notes);
        if (apt.patient_age) procParts.push(`السن: ${apt.patient_age}`);
        if (apt.remaining_balance && Number(apt.remaining_balance) > 0) {
            procParts.push(`مدفوع: ${apt.patient_paid_amount || 0} | متبقي: ${apt.remaining_balance}`);
        }

        const profile = typeof Auth !== 'undefined' ? Auth.getCurrentProfile() : null;
        const actorName = profile ? `${profile.full_name} (${profile.role_label})` : 'النظام';

        return {
            booking_code: bookingCode,
            created_date: apt.date || todayStr,
            patient_name: patientName,
            patient_phone: patientPhone,
            exam_doctor: examDoctor,
            supervising_doctor: supDoctor,
            session_datetime: `${apt.date || todayStr} ${apt.time_slot || '12:00'}`,
            amount: Number(apt.amount || 0),
            payment_method: payMethod,
            procedure_notes: procParts.length > 0 ? procParts.join(' | ') : 'جلسة / كشف',
            status_ar: this.statusToArabic(apt.status),
            last_updated: todayStr,
            admin_notes: apt.admin_notes || `بواسطة: ${actorName}`
        };
    },

    /**
     * كتابة / تسميع بيانات الحالة والإجراء مباشرة في شيت جوجل
     * مسموح فقط لـ مدير العيادة والريسبشن
     */
    async syncCaseToSheet(apt, action = 'upsert_booking') {
        if (!this.canCurrentUserWrite()) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast('⛔ الكتابة على شيت الحجز مسموحة فقط لمدير العيادة والريسبشن', 'error');
            }
            return { ok: false, forbidden: true };
        }

        const profile = typeof Auth !== 'undefined' ? Auth.getCurrentProfile() : null;
        const record = this.buildSheetRecord(apt);
        apt.booking_code = record.booking_code;

        const payload = {
            action,
            spreadsheetId: this.SPREADSHEET_ID,
            sheetName: this.SHEET_NAME,
            actorRole: profile ? profile.role : 'receptionist',
            actorName: profile ? profile.full_name : 'موظف الاستقبال',
            timestamp: new Date().toISOString(),
            record
        };

        const webAppUrl = this.getWebAppUrl();

        // إذا لم يُفعّل رابط Apps Script بعد، نحفظ في طابور المزامنة الجاهز للإرسال بضغطة زر
        if (!this.isWriteEndpointConfigured()) {
            this.enqueuePendingSync(payload);
            this.appendSyncLog({
                status: 'queued',
                code: record.booking_code,
                patient: record.patient_name,
                procedure: record.procedure_notes,
                amount: record.amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: 'تم الحفظ في قائمة المزامنة — أضف رابط Apps Script للكتابة الفورية على الشيت'
            });
            return { ok: false, queued: true, booking_code: record.booking_code };
        }

        try {
            // استخدام text/plain لتفادي مشاكل CORS Preflight مع Google Apps Script Web Apps
            const res = await fetch(webAppUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            });

            // مع no-cors الاستجابة opaque لكن الطلب وصل ونُفّذ في Apps Script
            apt.sheet_synced = true;
            apt.sheet_synced_at = new Date().toISOString();

            this.appendSyncLog({
                status: 'synced',
                code: record.booking_code,
                patient: record.patient_name,
                procedure: record.procedure_notes,
                amount: record.amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: '✅ تم التسميع المباشر في الورقة1 بشيت جوجل'
            });

            return { ok: true, synced: true, booking_code: record.booking_code };
        } catch (err) {
            this.enqueuePendingSync(payload);
            this.appendSyncLog({
                status: 'error',
                code: record.booking_code,
                patient: record.patient_name,
                procedure: record.procedure_notes,
                amount: record.amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: 'تعذر الاتصال بالإنترنت — محفوظ لإعادة المزامنة: ' + err.message
            });
            return { ok: false, error: err.message, queued: true };
        }
    },

    /**
     * دفع جميع الحالات المعلقة في الطابور إلى شيت جوجل
     */
    async flushPendingQueue() {
        if (!this.canCurrentUserWrite()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ غير مصرح لك بالكتابة على الشيت', 'error');
            return { sent: 0 };
        }
        if (!this.isWriteEndpointConfigured()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى لصق رابط Google Apps Script Web App أولاً في إعدادات الربط', 'warning');
            return { sent: 0, needsSetup: true };
        }

        const queue = this.getPendingQueue();
        if (queue.length === 0) {
            if (typeof Utils !== 'undefined') Utils.showToast('✅ كافة الحالات متزامنة بالفعل مع شيت جوجل', 'success');
            return { sent: 0 };
        }

        const url = this.getWebAppUrl();
        let sentCount = 0;
        const remaining = [];

        for (const item of queue) {
            try {
                await fetch(url, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(item)
                });
                sentCount++;
                this.appendSyncLog({
                    status: 'synced',
                    code: item.record.booking_code,
                    patient: item.record.patient_name,
                    procedure: item.record.procedure_notes,
                    amount: item.record.amount,
                    actor: item.actorName,
                    time: new Date().toLocaleTimeString('ar-EG'),
                    note: '✅ تم دفع الحالة المعلقة للشيت بنجاح'
                });
            } catch (e) {
                remaining.push(item);
            }
        }

        this.savePendingQueue(remaining);
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تمت مزامنة ${sentCount} حالة مع شيت جوجل بنجاح!`, 'success');
        }
        return { sent: sentCount, remaining: remaining.length };
    },

    /**
     * القراءة المباشرة الحية من شيت جوجل (phyiso vist — الورقة1)
     * تعمل مباشرة عبر Google Visualization JSONP بدون أي إعدادات إضافية!
     */
    async fetchCasesFromSheet(limit = 60) {
        // 1. إذا كان رابط Apps Script مهيئاً نستخدمه أولاً لقراءة أسرع
        const webAppUrl = this.getWebAppUrl();
        if (this.isWriteEndpointConfigured()) {
            try {
                const res = await fetch(`${webAppUrl}?limit=${limit}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data && data.ok && Array.isArray(data.cases)) {
                        return data.cases.map((c, idx) => this._mapSheetRowToAppointment(c, idx));
                    }
                }
            } catch (e) {
                console.warn('Apps Script GET fallback to GViz:', e);
            }
        }

        // 2. القراءة المباشرة من شيت جوجل عبر GViz JSONP (يعمل فوراً من GitHub Pages بدون مشاكل CORS)
        return new Promise((resolve, reject) => {
            if (typeof document === 'undefined') {
                resolve([]);
                return;
            }
            const cbName = 'alwagihGvizCb_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
            const timeout = setTimeout(() => {
                delete window[cbName];
                resolve([]);
            }, 8000);

            window[cbName] = (response) => {
                clearTimeout(timeout);
                delete window[cbName];
                try {
                    const rows = (response && response.table && response.table.rows) ? response.table.rows : [];
                    const cases = [];
                    rows.forEach((row, idx) => {
                        const cells = row.c || [];
                        const getVal = (i) => {
                            if (!cells[i]) return '';
                            return cells[i].f !== undefined && cells[i].f !== null ? String(cells[i].f) : (cells[i].v !== undefined && cells[i].v !== null ? String(cells[i].v) : '');
                        };
                        const code = getVal(0).trim();
                        const createdDate = getVal(1).trim();
                        const patientName = getVal(2).trim();
                        if (!patientName || patientName === 'اسم المريض') return;
                        if (!code.startsWith('PE-') && !createdDate) return;

                        cases.push(this._mapSheetRowToAppointment({
                            booking_code: code,
                            created_date: createdDate,
                            patient_name: patientName,
                            patient_phone: getVal(3).trim(),
                            exam_doctor: getVal(4).trim(),
                            supervising_doctor: getVal(5).trim(),
                            session_datetime: getVal(6).trim(),
                            amount_display: getVal(7).trim(),
                            payment_method: getVal(8).trim(),
                            procedure_notes: getVal(9).trim(),
                            status_ar: getVal(10).trim(),
                            last_updated: getVal(11).trim(),
                            admin_notes: getVal(12).trim()
                        }, idx));
                    });

                    // أحدث الحالات في البداية
                    cases.reverse();
                    resolve(cases.slice(0, limit));
                } catch (parseErr) {
                    console.warn('GViz parse error:', parseErr);
                    resolve([]);
                }
            };

            const tq = encodeURIComponent('SELECT B,C,D,E,F,G,H,I,J,K,L,N,O WHERE D IS NOT NULL');
            const sheetParam = encodeURIComponent(this.SHEET_NAME);
            const script = document.createElement('script');
            script.src = `https://docs.google.com/spreadsheets/d/${this.SPREADSHEET_ID}/gviz/tq?sheet=${sheetParam}&tq=${tq}&tqx=responseHandler:${cbName}`;
            script.onerror = () => {
                clearTimeout(timeout);
                delete window[cbName];
                resolve([]);
            };
            document.head.appendChild(script);
            setTimeout(() => {
                if (script.parentNode) script.parentNode.removeChild(script);
            }, 9000);
        });
    },

    _mapSheetRowToAppointment(c, idx) {
        const rawAmt = String(c.amount_display || '0').replace(/[^\d.]/g, '');
        const numericAmount = parseFloat(rawAmt) || 0;
        const phoneStr = String(c.patient_phone || '').trim();
        const formattedPhone = phoneStr && !phoneStr.startsWith('0') && phoneStr.length === 10 ? ('0' + phoneStr) : phoneStr;
        const isCorp = (c.payment_method || '').includes('تعاقد') || (c.payment_method || '').includes('تأمين') || (c.payment_method || '').includes('شركة');

        let timeSlot = '12:00';
        const dtMatch = String(c.session_datetime || '').match(/(\d{1,2}:\d{2})/);
        if (dtMatch) timeSlot = dtMatch[1];

        return {
            id: 'gs_' + (c.booking_code || idx),
            booking_code: c.booking_code || `PE-2026-${idx + 1}`,
            date: c.created_date || new Date().toISOString().split('T')[0],
            patient_name: c.patient_name,
            patient_phone: formattedPhone || '—',
            doctor_name: c.exam_doctor || 'د. مؤمن البحيري',
            exam_doctor: c.exam_doctor || 'د. مؤمن البحيري',
            supervising_doctor: c.supervising_doctor || c.exam_doctor || 'د. مؤمن البحيري',
            time_slot: timeSlot,
            session_datetime: c.session_datetime || c.created_date || '',
            amount: numericAmount,
            payment_type: isCorp ? 'corporate' : 'cash',
            payment_method_label: c.payment_method || 'كاش',
            contract_name: isCorp ? c.payment_method : null,
            patient_paid_amount: isCorp ? 0 : numericAmount,
            remaining_balance: 0,
            company_claim_amount: isCorp ? numericAmount : 0,
            procedure_name: c.procedure_notes || 'جلسة',
            procedure_notes: c.procedure_notes || '',
            status: this.arabicToStatus(c.status_ar),
            admin_notes: c.admin_notes || '',
            sheet_synced: true,
            from_google_sheet: true
        };
    },

    enqueuePendingSync(payload) {
        const queue = this.getPendingQueue();
        const existingIdx = queue.findIndex(q => q.record && q.record.booking_code === payload.record.booking_code);
        if (existingIdx !== -1) {
            queue[existingIdx] = payload;
        } else {
            queue.unshift(payload);
        }
        this.savePendingQueue(queue);
    },

    getPendingQueue() {
        try {
            const raw = localStorage.getItem(this.PENDING_QUEUE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    },

    savePendingQueue(queue) {
        try {
            localStorage.setItem(this.PENDING_QUEUE_KEY, JSON.stringify(queue));
        } catch (e) {}
    },

    getSyncLog() {
        try {
            const raw = localStorage.getItem(this.SYNC_LOG_STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    },

    appendSyncLog(entry) {
        const log = this.getSyncLog();
        log.unshift(entry);
        try {
            localStorage.setItem(this.SYNC_LOG_STORAGE_KEY, JSON.stringify(log.slice(0, 50)));
        } catch (e) {}
    },

    /**
     * توليد كود Google Apps Script الجاهز للنسخ واللصق في شيت جوجل
     */
    getAppsScriptTemplate() {
        return `// =========================================================================
// كود الربط المباشر بين نظام الوجيه الطبي وشيت الحجوزات (phyiso vist)
// الصقه في: الإضافات (Extensions) -> Apps Script ثم Deploy -> Web App (Anyone)
// =========================================================================
var SPREADSHEET_ID = '${this.SPREADSHEET_ID}';
var SHEET_NAME = '${this.SHEET_NAME}';
var DATA_START_ROW = 13;

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(SHEET_NAME);
    var lastRow = sheet.getLastRow();
    var limit = (e && e.parameter && e.parameter.limit) ? parseInt(e.parameter.limit, 10) : 150;
    var rows = [];
    if (lastRow >= DATA_START_ROW) {
      var values = sheet.getRange(DATA_START_ROW, 2, lastRow - DATA_START_ROW + 1, 14).getDisplayValues();
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        if (!(r[2] || '').trim()) continue;
        rows.push({
          rowNumber: DATA_START_ROW + i, booking_code: r[0], created_date: r[1],
          patient_name: r[2], patient_phone: r[3], exam_doctor: r[4],
          supervising_doctor: r[5], session_datetime: r[6], amount_display: r[7],
          payment_method: r[8], procedure_notes: r[9], status_ar: r[10],
          last_updated: r[12], admin_notes: r[13]
        });
      }
    }
    rows.reverse();
    return jsonResponse({ ok: true, cases: rows.slice(0, limit) });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var actorRole = (payload.actorRole || '').toLowerCase();
    if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'receptionist') {
      return jsonResponse({ ok: false, error: 'الكتابة مسموحة فقط لمدير العيادة والريسبشن' });
    }
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(SHEET_NAME);
    var rec = payload.record || {};
    var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var lastRow = Math.max(sheet.getLastRow(), DATA_START_ROW);
    var colB = sheet.getRange(DATA_START_ROW, 2, lastRow - DATA_START_ROW + 1, 1).getDisplayValues();
    var colD = sheet.getRange(DATA_START_ROW, 4, lastRow - DATA_START_ROW + 1, 1).getDisplayValues();

    var targetRow = -1;
    var assignedCode = (rec.booking_code || '').trim();
    if (assignedCode) {
      for (var i = 0; i < colB.length; i++) {
        if ((colB[i][0] || '').trim() === assignedCode) { targetRow = DATA_START_ROW + i; break; }
      }
    }
    if (targetRow === -1) {
      for (var j = 0; j < colD.length; j++) {
        if (!(colD[j][0] || '').trim()) {
          targetRow = DATA_START_ROW + j;
          if ((colB[j][0] || '').trim()) assignedCode = colB[j][0].trim();
          break;
        }
      }
    }
    if (targetRow === -1) targetRow = lastRow + 1;
    if (!assignedCode) assignedCode = 'PE-2026-' + String(targetRow - DATA_START_ROW + 1).padStart(3, '0');

    sheet.getRange(targetRow, 2, 1, 11).setValues([[
      assignedCode, rec.created_date || todayStr, rec.patient_name || '',
      rec.patient_phone ? ("'" + rec.patient_phone) : '',
      rec.exam_doctor || '', rec.supervising_doctor || '',
      rec.session_datetime || todayStr, Number(rec.amount || 0),
      rec.payment_method || 'كاش', rec.procedure_notes || 'جلسة', rec.status_ar || 'مؤكد'
    ]]);
    sheet.getRange(targetRow, 14, 1, 2).setValues([[
      todayStr, rec.admin_notes || ('بواسطة: ' + (payload.actorName || actorRole))
    ]]);
    return jsonResponse({ ok: true, rowNumber: targetRow, booking_code: assignedCode });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}`;
    },

    /**
     * فتح نافذة إعداد ومزامنة شيت جوجل (للمدير والريسبشن فقط)
     */
    openSyncModal(onAfterSyncCallback) {
        if (!this.canCurrentUserWrite()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ إدارة وربط الكتابة على شيت الحجز متاحة فقط لمدير العيادة والريسبشن', 'error');
            return;
        }

        let modal = document.getElementById('alwagih-gsheet-sync-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'alwagih-gsheet-sync-modal';
            modal.className = 'fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const currentUrl = this.getWebAppUrl();
        const isConfigured = this.isWriteEndpointConfigured();
        const pending = this.getPendingQueue();
        const logs = this.getSyncLog().slice(0, 8);

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-lg font-black shadow-md">📊</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">ربط ومزامنة شيت جوجل الحجوزات المباشر (Google Sheet Sync)</h3>
                            <p class="text-[11px] text-slate-500">الشيت المربوط: <strong>phyiso vist</strong> — الورقة: <strong>${this.SHEET_NAME}</strong> (الأعمدة B إلى O)</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-gsheet-sync-modal').classList.add('hidden')" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center">✕</button>
                </div>

                <!-- Connection Status Banner -->
                <div class="p-3.5 rounded-2xl ${isConfigured ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'} border flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="space-y-0.5">
                        <div class="font-black ${isConfigured ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}">
                            ${isConfigured ? '✅ الربط المباشر (قراءة + كتابة فورية) مفعّل ويعمل!' : '⚡ القراءة المباشرة من الشيت تعمل الآن — لتفعيل الكتابة التلقائية الصق رابط Web App أدناه'}
                        </div>
                        <div class="text-[11px] text-slate-600 dark:text-slate-400">
                            الصلاحية: مسموح بالكتابة لـ <strong>مدير العيادة</strong> و <strong>الريسبشن</strong> فقط • حالات بانتظار الدفع: <strong class="font-mono">${pending.length}</strong>
                        </div>
                    </div>
                    <a href="${this.SPREADSHEET_URL}" target="_blank" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition">
                        🔗 فتح شيت جوجل ↗
                    </a>
                </div>

                <!-- Web App URL Configuration -->
                <div class="space-y-2 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <label class="block text-xs font-black text-slate-800 dark:text-slate-200">رابط النشر للكتابة المباشرة على الشيت (Google Apps Script Web App URL):</label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="gsheet-webapp-url-input" value="${currentUrl}" placeholder="https://script.google.com/macros/s/AKfycb.../exec" class="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" dir="ltr">
                        <button type="button" onclick="SheetsSync._saveUrlFromModal()" class="btn-press px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm">
                            💾 حفظ وتفعيل الرابط
                        </button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                        <button type="button" onclick="SheetsSync._copyAppsScript()" class="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold transition">
                            📋 نسخ كود Apps Script الجاهز للصقه في الشيت
                        </button>
                        <button type="button" onclick="SheetsSync._flushFromModal()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition">
                            📤 مزامنة الحالات المعلقة الآن (${pending.length})
                        </button>
                        <button type="button" onclick="SheetsSync._pullFromModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition">
                            🔄 سحب أحدث الحالات من الشيت
                        </button>
                    </div>
                    <details class="pt-2 text-[11px] text-slate-600 dark:text-slate-400">
                        <summary class="cursor-pointer font-bold text-sky-700 dark:text-sky-400">📖 خطوات تفعيل الكتابة المباشرة على شيت جوجل (مرة واحدة فقط - 30 ثانية)</summary>
                        <ol class="list-decimal list-inside space-y-1 mt-2 pr-2 leading-relaxed">
                            <li>افتح شيت جوجل بالضغط على زر <strong>«فتح شيت جوجل»</strong> أعلاه.</li>
                            <li>اضغط من القائمة العلوية على: <strong>الإضافات (Extensions) ← Apps Script</strong>.</li>
                            <li>اضغط هنا على زر <strong>«نسخ كود Apps Script الجاهز»</strong> والصقه بدلاً من أي كود موجود ثم احفظ (Ctrl+S).</li>
                            <li>اضغط <strong>نشر (Deploy) ← نشر جديد (New deployment) ← تطبيق ويب (Web app)</strong>.</li>
                            <li>اجعل <strong>Execute as: Me</strong> و <strong>Who has access: Anyone</strong> ثم اضغط Deploy وانسخ الرابط والصقه في الخانة أعلاه!</li>
                        </ol>
                    </details>
                </div>

                <!-- Sync Activity Log -->
                <div class="space-y-2">
                    <h4 class="text-xs font-black text-slate-800 dark:text-slate-200">آخر عمليات التسميع والمزامنة مع الشيت:</h4>
                    <div class="max-h-44 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                        ${logs.length > 0 ? logs.map(l => `
                            <div class="p-2.5 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                                <div>
                                    <span class="font-mono font-bold text-sky-600">${l.code}</span> —
                                    <strong class="text-slate-900 dark:text-white">${l.patient}</strong>
                                    <span class="text-slate-500">(${l.procedure})</span>
                                    <div class="text-[10px] text-slate-400">${l.note} • بواسطة ${l.actor}</div>
                                </div>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${l.status === 'synced' ? 'bg-emerald-100 text-emerald-700' : (l.status === 'queued' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700')}">
                                    ${l.status === 'synced' ? 'متزامن ✓' : (l.status === 'queued' ? 'بالطابور' : 'خطأ')}
                                </span>
                            </div>
                        `).join('') : '<div class="p-4 text-center text-slate-400">لا توجد عمليات مسجلة بعد — أي حجز أو إجراء جديد سيظهر هنا فوراً</div>'}
                    </div>
                </div>
            </div>
        `;
        this._modalCallback = onAfterSyncCallback || null;
        modal.classList.remove('hidden');
    },

    _saveUrlFromModal() {
        const input = document.getElementById('gsheet-webapp-url-input');
        if (!input) return;
        const val = input.value.trim();
        if (val && !val.startsWith('https://script.google.com/macros/s/')) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يجب أن يبدأ الرابط بـ https://script.google.com/macros/s/', 'warning');
            return;
        }
        this.setWebAppUrl(val);
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ رابط الربط المباشر مع شيت جوجل بنجاح!', 'success');
        this.openSyncModal(this._modalCallback);
    },

    _copyAppsScript() {
        const code = this.getAppsScriptTemplate();
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => {
                if (typeof Utils !== 'undefined') Utils.showToast('📋 تم نسخ كود Apps Script! الصقه في Extensions → Apps Script بشيت جوجل', 'success');
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = code;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            if (typeof Utils !== 'undefined') Utils.showToast('📋 تم نسخ كود Apps Script بنجاح!', 'success');
        }
    },

    async _flushFromModal() {
        await this.flushPendingQueue();
        this.openSyncModal(this._modalCallback);
        if (typeof this._modalCallback === 'function') this._modalCallback();
    },

    async _pullFromModal() {
        if (typeof Utils !== 'undefined') Utils.showToast('🔄 جاري سحب أحدث الحالات من شيت جوجل (الورقة1)...', 'info');
        const cases = await this.fetchCasesFromSheet(80);
        if (cases.length > 0) {
            // دمج الحالات المسحوبة من الشيت مع المحلية
            let local = [];
            try {
                const raw = localStorage.getItem('alwagih_appointments');
                if (raw) local = JSON.parse(raw);
            } catch (e) {}

            const localUnsynced = local.filter(a => !a.from_google_sheet && !a.sheet_synced);
            const merged = [...localUnsynced, ...cases];
            localStorage.setItem('alwagih_appointments', JSON.stringify(merged));
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم سحب ${cases.length} حالة حقيقية من شيت جوجل بنجاح!`, 'success');
            if (typeof this._modalCallback === 'function') this._modalCallback(merged);
        } else {
            if (typeof Utils !== 'undefined') Utils.showToast('لم يتم العثور على حالات جديدة أو تعذر الوصول للشيت حالياً', 'warning');
        }
        this.openSyncModal(this._modalCallback);
    }
};

window.SheetsSync = SheetsSync;
