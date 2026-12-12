/**
 * ============================================================================
 * كود ربط نظام الوجيه الطبي مباشرة بشيت جوجل (Google Apps Script v4.1 — ربط مزدوج ذكي)
 * الشيت المستهدف: phyiso vist
 * Spreadsheet ID: 1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0
 *
 * الأوراق المربوطة تلقائياً (بذكاء حتى مع وجود مسافات زائدة أو تغيير الاسم):
 * 1. صفحة «حجز المواعيد» (صف 12+، الأعمدة B:M) ← لحجز الكشف والاستشارة والمتابعة والجلسات
 * 2. صفحة «تاكيد الحجز » / «تأكيد الحجز» / «الورقة1» (صف 13+، الأعمدة B:P + المصروفات R:U)
 * ============================================================================
 */

var SPREADSHEET_ID = '1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0';
var VISITS_START_ROW = 13;
var BOOKINGS_START_ROW = 12;

function getVisitsSheet(ss) {
  var exactNames = ['تاكيد الحجز ', 'تاكيد الحجز', 'تأكيد الحجز ', 'تأكيد الحجز', 'الورقة1'];
  for (var i = 0; i < exactNames.length; i++) {
    var s = ss.getSheetByName(exactNames[i]);
    if (s) return s;
  }
  var all = ss.getSheets();
  for (var j = 0; j < all.length; j++) {
    var n = all[j].getName().trim();
    if (n.indexOf('تاكيد الحجز') !== -1 || n.indexOf('تأكيد الحجز') !== -1 || n === 'الورقة1') return all[j];
  }
  return null;
}

function getBookingsSheet(ss) {
  var exactNames = ['حجز المواعيد', 'حجز المواعيد '];
  for (var i = 0; i < exactNames.length; i++) {
    var s = ss.getSheetByName(exactNames[i]);
    if (s) return s;
  }
  var all = ss.getSheets();
  for (var j = 0; j < all.length; j++) {
    if (all[j].getName().trim().indexOf('حجز المواعيد') !== -1) return all[j];
  }
  return null;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function parseDateValue(dateStr) {
  if (!dateStr) return new Date();
  var m = String(dateStr).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)) : new Date();
}

function normalizeContractLabel(payMethod) {
  var s = String(payMethod || '').trim();
  return (s.indexOf('تعاقد') !== -1 || s.indexOf('شرك') !== -1 || s.indexOf('تأمين') !== -1) ? 'شركات (تعاقد)' : 'نقدي (كاش)';
}

function normalizeBookingStatus(statusAr) {
  var s = String(statusAr || '').trim();
  if (s.indexOf('مؤكد') !== -1 || s.indexOf('مكتم') !== -1 || s.indexOf('تم') !== -1) return 'مؤكد';
  if (s.indexOf('ملغ') !== -1) return 'ملغي';
  if (s.indexOf('تعديل') !== -1) return 'تم تعديل الموعد';
  return 'قيد المراجعة';
}

function upsertIntoBookingsSheet(ss, rec, isConfirmed) {
  var sheet = getBookingsSheet(ss);
  if (!sheet) return { ok: false, error: 'Bookings sheet not found' };
  var maxScan = Math.max(sheet.getLastRow(), BOOKINGS_START_ROW + 100);
  var colB = sheet.getRange(BOOKINGS_START_ROW, 2, maxScan - BOOKINGS_START_ROW + 1, 1).getDisplayValues();
  var colE = sheet.getRange(BOOKINGS_START_ROW, 5, maxScan - BOOKINGS_START_ROW + 1, 1).getDisplayValues();
  var targetRow = -1, assignedCode = (rec.booking_code || '').trim();
  if (assignedCode) {
    for (var i = 0; i < colB.length; i++) {
      if ((colB[i][0] || '').trim() === assignedCode) { targetRow = BOOKINGS_START_ROW + i; break; }
    }
  }
  if (targetRow === -1) {
    for (var j = 0; j < colE.length; j++) {
      if (!(colE[j][0] || '').trim()) {
        targetRow = BOOKINGS_START_ROW + j;
        if ((colB[j][0] || '').trim() && !assignedCode) assignedCode = colB[j][0].trim();
        break;
      }
    }
  }
  if (targetRow === -1) targetRow = maxScan + 1;
  if (!assignedCode) assignedCode = 'BK-2026-' + String(targetRow - BOOKINGS_START_ROW + 1).padStart(3, '0');
  var timeVal = rec.time_slot || '';
  if (!timeVal && rec.session_datetime) { var tm = String(rec.session_datetime).match(/(\d{1,2}:\d{2})/); if (tm) timeVal = tm[1]; }
  var notesVal = rec.notes || rec.admin_notes || '';
  if (rec.patient_id && notesVal.indexOf(rec.patient_id) === -1) notesVal = 'ID: ' + rec.patient_id + (notesVal ? ' | ' + notesVal : '');
  sheet.getRange(targetRow, 2, 1, 12).setValues([[
    assignedCode, parseDateValue(rec.created_date || rec.date), timeVal || '12:00',
    rec.patient_name || '', rec.patient_phone ? ("'" + rec.patient_phone) : '',
    rec.procedure_name || rec.procedure_notes || 'كشف', normalizeContractLabel(rec.payment_method),
    rec.exam_doctor || rec.doctor_name || '', rec.supervising_doctor || rec.doctor_name || '',
    isConfirmed ? 'مؤكد' : normalizeBookingStatus(rec.status_ar),
    isConfirmed ? 'تم الترحيل لتأكيد الحجز ✅' : 'بانتظار التأكيد', notesVal
  ]]);
  sheet.getRange(targetRow, 3).setNumberFormat('yyyy-mm-dd');
  return { ok: true, sheet: sheet.getName(), rowNumber: targetRow, booking_code: assignedCode };
}

function upsertIntoVisitsSheet(ss, rec, actorName, actorRole) {
  var sheet = getVisitsSheet(ss);
  if (!sheet) return { ok: false, error: 'Visits/Confirmation sheet not found' };
  var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var lastRow = Math.max(sheet.getLastRow(), VISITS_START_ROW);
  var colB = sheet.getRange(VISITS_START_ROW, 2, lastRow - VISITS_START_ROW + 1, 1).getDisplayValues();
  var colD = sheet.getRange(VISITS_START_ROW, 4, lastRow - VISITS_START_ROW + 1, 1).getDisplayValues();
  var targetRow = -1, assignedCode = (rec.booking_code || '').trim();
  if (assignedCode) {
    for (var i = 0; i < colB.length; i++) {
      if ((colB[i][0] || '').trim() === assignedCode) { targetRow = VISITS_START_ROW + i; break; }
    }
  }
  if (targetRow === -1) {
    for (var j = 0; j < colD.length; j++) {
      if (!(colD[j][0] || '').trim()) {
        targetRow = VISITS_START_ROW + j;
        if ((colB[j][0] || '').trim() && !assignedCode) assignedCode = colB[j][0].trim();
        break;
      }
    }
  }
  if (targetRow === -1) targetRow = lastRow + 1;
  if (!assignedCode) assignedCode = 'PE-2026-' + String(targetRow - VISITS_START_ROW + 1).padStart(3, '0');
  sheet.getRange(targetRow, 2, 1, 11).setValues([[
    assignedCode, parseDateValue(rec.created_date || todayStr), rec.patient_name || '',
    rec.patient_phone ? ("'" + rec.patient_phone) : '',
    rec.exam_doctor || rec.doctor_name || '', rec.supervising_doctor || rec.doctor_name || '',
    rec.session_datetime || (todayStr + ' ' + (rec.time_slot || '12:00')), Number(rec.amount || 0),
    rec.payment_method || 'كاش', rec.procedure_notes || rec.procedure_name || 'جلسة', rec.status_ar || 'مؤكد'
  ]]);
  sheet.getRange(targetRow, 3).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(targetRow, 14, 1, 3).setValues([[
    todayStr, rec.admin_notes || ('بواسطة: ' + (actorName || actorRole)), rec.patient_age || ''
  ]]);
  return { ok: true, sheet: sheet.getName(), rowNumber: targetRow, booking_code: assignedCode };
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var vSheet = getVisitsSheet(ss);
    var bSheet = getBookingsSheet(ss);
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'read';
    if (action === 'ping') {
      return jsonResponse({
        ok: true, version: '4.1', spreadsheetName: ss.getName(),
        hasVisitsSheet: Boolean(vSheet), visitsSheetName: vSheet ? vSheet.getName() : null,
        hasBookingsSheet: Boolean(bSheet), bookingsSheetName: bSheet ? bSheet.getName() : null
      });
    }
    var lastRow = vSheet ? vSheet.getLastRow() : 0;
    var limit = (e && e.parameter && e.parameter.limit) ? parseInt(e.parameter.limit, 10) : 1000;
    var rows = [];
    if (vSheet && lastRow >= VISITS_START_ROW) {
      var range = vSheet.getRange(VISITS_START_ROW, 2, lastRow - VISITS_START_ROW + 1, 15);
      var displayVals = range.getDisplayValues(), rawVals = range.getValues();
      for (var i = 0; i < displayVals.length; i++) {
        var r = displayVals[i], rv = rawVals[i];
        if (!(r[2] || '').trim()) continue;
        rows.push({
          rowNumber: VISITS_START_ROW + i, booking_code: r[0], created_date: r[1],
          patient_name: r[2], patient_phone: r[3], exam_doctor: r[4],
          supervising_doctor: r[5], session_datetime: r[6],
          amount_numeric: (typeof rv[7] === 'number' ? rv[7] : null),
          amount_display: r[7], payment_method: r[8], procedure_notes: r[9],
          status_ar: r[10], last_updated: r[12], admin_notes: r[13], patient_age: r[14]
        });
      }
    }
    rows.reverse();
    return jsonResponse({ ok: true, version: '4.1', total: rows.length, cases: limit > 0 ? rows.slice(0, limit) : rows });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var actorRole = (payload.actorRole || '').toLowerCase();
    var action = payload.action || 'upsert_booking';
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var rec = payload.record || {};
    var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');

    if (action === 'add_expense') {
      if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'accountant') {
        return jsonResponse({ ok: false, error: 'تسجيل المصروفات مسموح لمدير العيادة والمدير المالي فقط' });
      }
      var vSheet = getVisitsSheet(ss);
      var maxRows = Math.max(vSheet.getLastRow(), VISITS_START_ROW);
      var colS = vSheet.getRange(VISITS_START_ROW, 19, maxRows - VISITS_START_ROW + 1, 1).getDisplayValues();
      var expRow = -1;
      for (var k = 0; k < colS.length; k++) { if (!(colS[k][0] || '').trim()) { expRow = VISITS_START_ROW + k; break; } }
      if (expRow === -1) expRow = maxRows + 1;
      vSheet.getRange(expRow, 18, 1, 4).setValues([[ rec.date || todayStr, rec.description || '', Number(rec.amount || 0), rec.notes || '' ]]);
      return jsonResponse({ ok: true, rowNumber: expRow });
    }

    if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'receptionist') {
      return jsonResponse({ ok: false, error: 'الكتابة مسموحة فقط لمدير العيادة والريسبشن' });
    }

    if (action === 'book_appointment') {
      var isConf = (rec.status_ar || '').indexOf('مؤكد') !== -1 || Boolean(payload.syncBoth);
      var bRes = upsertIntoBookingsSheet(ss, rec, isConf);
      if (bRes.booking_code) rec.booking_code = bRes.booking_code;
      var vRes = isConf ? upsertIntoVisitsSheet(ss, rec, payload.actorName, actorRole) : null;
      return jsonResponse({ ok: true, action: action, booking_code: rec.booking_code, bookingsSheet: bRes, visitsSheet: vRes });
    }

    if (action === 'confirm_booking') rec.status_ar = 'مؤكد';
    var confirmedFlag = (rec.status_ar || '').indexOf('مؤكد') !== -1 || (rec.status_ar || '').indexOf('تم') !== -1 || action === 'confirm_booking';
    var bkRes = upsertIntoBookingsSheet(ss, rec, confirmedFlag);
    if (bkRes.booking_code) rec.booking_code = bkRes.booking_code;
    var visRes = upsertIntoVisitsSheet(ss, rec, payload.actorName, actorRole);
    return jsonResponse({ ok: true, action: action, booking_code: rec.booking_code, bookingsSheet: bkRes, visitsSheet: visRes });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
