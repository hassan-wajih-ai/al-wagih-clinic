/**
 * ============================================================================
 * كود ربط نظام الوجيه الطبي مباشرة بشيت جوجل (Google Apps Script v4.0 — ربط مزدوج)
 * الشيت المستهدف: phyiso vist
 * Spreadsheet ID: 1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0
 *
 * الأوراق المربوطة تلقائياً:
 * 1. صفحة «حجز المواعيد» (صف 12+، الأعمدة B:M) ← لحجوزات الكشف والاستشارة والمتابعة والجلسات
 * 2. صفحة «الورقة1» (صف 13+، الأعمدة B:P + المصروفات R:U) ← لتأكيد الحجز وسجل الزيارات والمحاسبة
 *
 * طريقة التفعيل (مرة واحدة في 30 ثانية):
 * 1. افتح شيت جوجل: https://docs.google.com/spreadsheets/d/1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0/edit
 * 2. من القائمة العلوية: الإضافات (Extensions) ← Apps Script
 * 3. امسح أي كود قديم والصق هذا الكود بالكامل ثم اضغط حفظ (Ctrl+S)
 * 4. اضغط: نشر (Deploy) ← نشر جديد (New deployment) ← تطبيق ويب (Web app)
 * 5. اختر: Execute as: Me (حسابك)  |  Who has access: Anyone (أي شخص)
 * 6. انسخ رابط الـ Web App (ينتهي بـ /exec) والصقه في «إعدادات شيت جوجل» داخل النظام!
 * ============================================================================
 */

var SPREADSHEET_ID = '1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0';
var VISITS_SHEET_NAME = 'الورقة1';
var BOOKINGS_SHEET_NAME = 'حجز المواعيد';
var VISITS_START_ROW = 13;    // صف 12 العناوين في الورقة1
var BOOKINGS_START_ROW = 12;  // صف 11 العناوين في حجز المواعيد

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseDateValue(dateStr) {
  if (!dateStr) return new Date();
  var m = String(dateStr).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  }
  return new Date();
}

function normalizeContractLabel(payMethod) {
  var s = String(payMethod || '').trim();
  if (s.indexOf('تعاقد') !== -1 || s.indexOf('شرك') !== -1 || s.indexOf('تأمين') !== -1) {
    return 'شركات (تعاقد)';
  }
  return 'نقدي (كاش)';
}

function normalizeBookingStatus(statusAr) {
  var s = String(statusAr || '').trim();
  if (s.indexOf('مؤكد') !== -1 || s.indexOf('مكتم') !== -1 || s.indexOf('تم') !== -1) return 'مؤكد';
  if (s.indexOf('ملغ') !== -1) return 'ملغي';
  if (s.indexOf('تعديل') !== -1) return 'تم تعديل الموعد';
  return 'قيد المراجعة';
}

/**
 * الكتابة أو التحديث في صفحة «حجز المواعيد» (الأعمدة B:M — صف 12+)
 * يحافظ تماماً على معادلات جدول الأطباء في الأعمدة O:Q ومعادلات الصف 6
 */
function upsertIntoBookingsSheet(ss, rec, isConfirmed) {
  var sheet = ss.getSheetByName(BOOKINGS_SHEET_NAME);
  if (!sheet) return { ok: false, error: 'الورقة غير موجودة: ' + BOOKINGS_SHEET_NAME };

  var maxScan = Math.max(sheet.getLastRow(), BOOKINGS_START_ROW + 100);
  var colB = sheet.getRange(BOOKINGS_START_ROW, 2, maxScan - BOOKINGS_START_ROW + 1, 1).getDisplayValues();
  var colE = sheet.getRange(BOOKINGS_START_ROW, 5, maxScan - BOOKINGS_START_ROW + 1, 1).getDisplayValues();

  var targetRow = -1;
  var assignedCode = (rec.booking_code || '').trim();

  // 1. البحث بنفس كود الحجز لتحديث نفس الصف
  if (assignedCode) {
    for (var i = 0; i < colB.length; i++) {
      if ((colB[i][0] || '').trim() === assignedCode) {
        targetRow = BOOKINGS_START_ROW + i;
        break;
      }
    }
  }

  // 2. إذا لم يوجد، نبحث عن أول صف فارغ في عمود E (اسم المريض)
  if (targetRow === -1) {
    for (var j = 0; j < colE.length; j++) {
      if (!(colE[j][0] || '').trim()) {
        targetRow = BOOKINGS_START_ROW + j;
        var existingCode = (colB[j][0] || '').trim();
        if (existingCode && !assignedCode) assignedCode = existingCode;
        break;
      }
    }
  }

  if (targetRow === -1) targetRow = maxScan + 1;
  if (!assignedCode) {
    assignedCode = 'BK-2026-' + String(targetRow - BOOKINGS_START_ROW + 1).padStart(3, '0');
  }

  var dateObj = parseDateValue(rec.created_date || rec.date);
  var timeVal = rec.time_slot || '';
  if (!timeVal && rec.session_datetime) {
    var tm = String(rec.session_datetime).match(/(\d{1,2}:\d{2})/);
    if (tm) timeVal = tm[1];
  }
  var contractVal = normalizeContractLabel(rec.payment_method);
  var statusVal = isConfirmed ? 'مؤكد' : normalizeBookingStatus(rec.status_ar);
  var visitsSyncLabel = isConfirmed ? 'تم الترحيل للورقة1 ✅' : 'بانتظار التأكيد';
  var procType = rec.procedure_name || rec.procedure_notes || 'كشف';
  var notesVal = rec.notes || rec.admin_notes || '';
  if (rec.patient_id && notesVal.indexOf(rec.patient_id) === -1) {
    notesVal = 'ID: ' + rec.patient_id + (notesVal ? ' | ' + notesVal : '');
  }

  // الأعمدة B(2) حتى M(13): 12 عموداً بالضبط مطابقة لعناوين صف 11 في «حجز المواعيد»
  var rowVals = [[
    assignedCode,                                       // B: كود الحجز
    dateObj,                                            // C: التاريخ (كتاريخ حقيقي لتعمل معادلة حجوزات اليوم)
    timeVal || '12:00',                                 // D: وقت حجز الجلسة
    rec.patient_name || '',                             // E: اسم المريض
    rec.patient_phone ? ("'" + rec.patient_phone) : '', // F: رقم الهاتف
    procType,                                           // G: نوع الإجراء (كشف / استشارة / متابعة / جلسة)
    contractVal,                                        // H: التعاقد (نقدي (كاش) / شركات (تعاقد))
    rec.exam_doctor || rec.doctor_name || '',           // I: طبيب الكشف
    rec.supervising_doctor || rec.doctor_name || '',    // J: طبيب الجلسة
    statusVal,                                          // K: حالة الحجز
    visitsSyncLabel,                                    // L: حالة التسجيل بالزيارات
    notesVal                                            // M: ملاحظات
  ]];

  sheet.getRange(targetRow, 2, 1, 12).setValues(rowVals);
  sheet.getRange(targetRow, 3).setNumberFormat('yyyy-mm-dd');

  return { ok: true, sheet: BOOKINGS_SHEET_NAME, rowNumber: targetRow, booking_code: assignedCode };
}

/**
 * الكتابة أو التحديث في صفحة «الورقة1» (تأكيد الحجز وسجل الزيارات — صف 13+، الأعمدة B:L و N:P)
 * يحافظ تماماً على عمود M (معادلة إشعار واتساب)
 */
function upsertIntoVisitsSheet(ss, rec, actorName, actorRole) {
  var sheet = ss.getSheetByName(VISITS_SHEET_NAME);
  if (!sheet) return { ok: false, error: 'الورقة غير موجودة: ' + VISITS_SHEET_NAME };

  var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var lastRow = Math.max(sheet.getLastRow(), VISITS_START_ROW);
  var colB = sheet.getRange(VISITS_START_ROW, 2, lastRow - VISITS_START_ROW + 1, 1).getDisplayValues();
  var colD = sheet.getRange(VISITS_START_ROW, 4, lastRow - VISITS_START_ROW + 1, 1).getDisplayValues();

  var targetRow = -1;
  var assignedCode = (rec.booking_code || '').trim();

  if (assignedCode) {
    for (var i = 0; i < colB.length; i++) {
      if ((colB[i][0] || '').trim() === assignedCode) {
        targetRow = VISITS_START_ROW + i;
        break;
      }
    }
  }

  if (targetRow === -1) {
    for (var j = 0; j < colD.length; j++) {
      if (!(colD[j][0] || '').trim()) {
        targetRow = VISITS_START_ROW + j;
        var existingCode = (colB[j][0] || '').trim();
        if (existingCode && !assignedCode) assignedCode = existingCode;
        break;
      }
    }
  }

  if (targetRow === -1) targetRow = lastRow + 1;
  if (!assignedCode) {
    assignedCode = 'PE-2026-' + String(targetRow - VISITS_START_ROW + 1).padStart(3, '0');
  }

  var rowValuesBtoL = [[
    assignedCode,                                       // B: كود الحجز
    parseDateValue(rec.created_date || todayStr),       // C: تاريخ التسجيل
    rec.patient_name || '',                             // D: اسم المريض
    rec.patient_phone ? ("'" + rec.patient_phone) : '', // E: رقم الهاتف / واتساب
    rec.exam_doctor || rec.doctor_name || '',           // F: طبيب الكشف
    rec.supervising_doctor || rec.doctor_name || '',    // G: الطبيب المشرف
    rec.session_datetime || (todayStr + ' ' + (rec.time_slot || '12:00')), // H: وقت الجلسة
    Number(rec.amount || 0),                            // I: قيمة الإجراء / سعر الجلسة
    rec.payment_method || 'كاش',                        // J: طريقة الدفع
    rec.procedure_notes || rec.procedure_name || 'جلسة',// K: ملاحظات الحالة / الجهاز
    rec.status_ar || 'مؤكد'                             // L: حالة الحجز
  ]];

  sheet.getRange(targetRow, 2, 1, 11).setValues(rowValuesBtoL);
  sheet.getRange(targetRow, 3).setNumberFormat('yyyy-mm-dd');

  var adminNote = rec.admin_notes || ('تم التأكيد والتسجيل عبر النظام بواسطة: ' + (actorName || actorRole));
  sheet.getRange(targetRow, 14, 1, 3).setValues([[
    todayStr,
    adminNote,
    rec.patient_age || ''
  ]]);

  return { ok: true, sheet: VISITS_SHEET_NAME, rowNumber: targetRow, booking_code: assignedCode };
}

/**
 * قراءة الحالات من الورقة1 و«حجز المواعيد» + فحص الاتصال (?action=ping)
 */
function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'read';

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        version: '4.0',
        spreadsheetName: ss.getName(),
        hasVisitsSheet: Boolean(ss.getSheetByName(VISITS_SHEET_NAME)),
        hasBookingsSheet: Boolean(ss.getSheetByName(BOOKINGS_SHEET_NAME)),
        timestamp: new Date().toISOString()
      });
    }

    var limit = (e && e.parameter && e.parameter.limit) ? parseInt(e.parameter.limit, 10) : 200;
    var rows = [];
    var sheet = ss.getSheetByName(VISITS_SHEET_NAME);
    if (sheet && sheet.getLastRow() >= VISITS_START_ROW) {
      var range = sheet.getRange(VISITS_START_ROW, 2, sheet.getLastRow() - VISITS_START_ROW + 1, 15);
      var values = range.getDisplayValues();
      var rawValues = range.getValues();
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var rv = rawValues[i];
        var patientName = (r[2] || '').trim();
        if (!patientName) continue;
        rows.push({
          rowNumber: VISITS_START_ROW + i,
          booking_code: r[0] || '',
          created_date: r[1] || '',
          patient_name: patientName,
          patient_phone: r[3] || '',
          exam_doctor: r[4] || '',
          supervising_doctor: r[5] || '',
          session_datetime: r[6] || '',
          amount_numeric: (typeof rv[7] === 'number' ? rv[7] : null),
          amount_display: r[7] || '0',
          payment_method: r[8] || 'كاش',
          procedure_notes: r[9] || '',
          status_ar: r[10] || 'مؤكد',
          last_updated: r[12] || '',
          admin_notes: r[13] || '',
          patient_age: r[14] || ''
        });
      }
    }

    // قراءة حجوزات المواعيد من صفحة «حجز المواعيد»
    var scheduled = [];
    var bSheet = ss.getSheetByName(BOOKINGS_SHEET_NAME);
    if (bSheet && bSheet.getLastRow() >= BOOKINGS_START_ROW) {
      var bRange = bSheet.getRange(BOOKINGS_START_ROW, 2, bSheet.getLastRow() - BOOKINGS_START_ROW + 1, 12);
      var bVals = bRange.getDisplayValues();
      for (var k = 0; k < bVals.length; k++) {
        var br = bVals[k];
        var pName = (br[3] || '').trim();
        if (!pName) continue;
        scheduled.push({
          rowNumber: BOOKINGS_START_ROW + k,
          booking_code: br[0] || '',
          created_date: br[1] || '',
          time_slot: br[2] || '12:00',
          patient_name: pName,
          patient_phone: br[4] || '',
          procedure_name: br[5] || 'كشف',
          payment_method: br[6] || 'نقدي (كاش)',
          exam_doctor: br[7] || '',
          supervising_doctor: br[8] || '',
          status_ar: br[9] || 'قيد المراجعة',
          visits_status: br[10] || '',
          admin_notes: br[11] || ''
        });
      }
    }

    rows.reverse();
    scheduled.reverse();
    if (limit > 0 && rows.length > limit) rows = rows.slice(0, limit);

    return jsonResponse({
      ok: true,
      version: '4.0',
      sheetName: VISITS_SHEET_NAME,
      bookingsSheetName: BOOKINGS_SHEET_NAME,
      totalCases: rows.length,
      totalScheduled: scheduled.length,
      cases: rows,
      scheduledBookings: scheduled
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

/**
 * الكتابة والتحديث على صفحتي «حجز المواعيد» و«الورقة1»
 * مسموح لـ مدير العيادة (admin) والريسبشن (receptionist) والمدير المالي للمصروفات
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    var actorRole = (payload.actorRole || '').toLowerCase();
    var action = payload.action || 'upsert_booking';
    var rec = payload.record || {};
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');

    // 1. حجز موعد جديد (كشف / استشارة / متابعة / جلسة) → يسمّع في «حجز المواعيد» (وفي «الورقة1» إذا كان مؤكداً)
    if (action === 'book_appointment') {
      if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'receptionist') {
        return jsonResponse({ ok: false, error: 'الكتابة مسموحة لمدير العيادة والريسبشن فقط.' });
      }
      var isConf = (rec.status_ar || '').indexOf('مؤكد') !== -1 || Boolean(payload.syncBoth);
      var bookingRes = upsertIntoBookingsSheet(ss, rec, isConf);
      if (bookingRes.booking_code) rec.booking_code = bookingRes.booking_code;

      var visitsRes = null;
      if (isConf) {
        visitsRes = upsertIntoVisitsSheet(ss, rec, payload.actorName, actorRole);
      }

      return jsonResponse({
        ok: true,
        action: action,
        booking_code: rec.booking_code,
        bookingsSheet: bookingRes,
        visitsSheet: visitsRes,
        message: isConf
          ? 'تم الحجز والتأكيد في صفحتي «حجز المواعيد» و«الورقة1» بنجاح'
          : 'تم تسجيل الموعد في صفحة «حجز المواعيد» بنجاح'
      });
    }

    // 2. تأكيد الحجز / ترحيل للزيارات / تحديث شامل → يسمّع في الصفحتين معاً («حجز المواعيد» + «الورقة1»)
    if (action === 'confirm_booking' || action === 'upsert_booking') {
      if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'receptionist') {
        return jsonResponse({ ok: false, error: 'الكتابة مسموحة لمدير العيادة والريسبشن فقط.' });
      }
      if (action === 'confirm_booking') {
        rec.status_ar = 'مؤكد';
      }
      var confirmedFlag = (rec.status_ar || '').indexOf('مؤكد') !== -1 || (rec.status_ar || '').indexOf('تم') !== -1 || action === 'confirm_booking';
      var bRes = upsertIntoBookingsSheet(ss, rec, confirmedFlag);
      if (bRes.booking_code) rec.booking_code = bRes.booking_code;
      var vRes = upsertIntoVisitsSheet(ss, rec, payload.actorName, actorRole);

      return jsonResponse({
        ok: true,
        action: action,
        booking_code: rec.booking_code,
        bookingsSheet: bRes,
        visitsSheet: vRes,
        message: 'تم التسميع بنجاح في صفحتي «حجز المواعيد» و«الورقة1» (تأكيد الحجز)'
      });
    }

    // 3. تسجيل مصروف يومي (الأعمدة R:U في الورقة1)
    if (action === 'add_expense') {
      if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'accountant') {
        return jsonResponse({ ok: false, error: 'تسجيل المصروفات مسموح لمدير العيادة والمدير المالي فقط.' });
      }
      var vSheet = ss.getSheetByName(VISITS_SHEET_NAME);
      var maxRows = Math.max(vSheet.getLastRow(), VISITS_START_ROW);
      var colS = vSheet.getRange(VISITS_START_ROW, 19, maxRows - VISITS_START_ROW + 1, 1).getDisplayValues();
      var expRow = -1;
      for (var k = 0; k < colS.length; k++) {
        if (!(colS[k][0] || '').trim()) {
          expRow = VISITS_START_ROW + k;
          break;
        }
      }
      if (expRow === -1) expRow = maxRows + 1;

      vSheet.getRange(expRow, 18, 1, 4).setValues([[
        rec.date || todayStr,
        rec.description || '',
        Number(rec.amount || 0),
        rec.notes || ('بواسطة: ' + (payload.actorName || 'مدير العيادة'))
      ]]);

      return jsonResponse({ ok: true, rowNumber: expRow, message: 'تم تسجيل المصروف بنجاح في الورقة1 (R:U)' });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
