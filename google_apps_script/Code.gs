/**
 * ============================================================================
 * كود ربط نظام الوجيه الطبي مباشرة بشيت جوجل الحجوزات (Google Apps Script)
 * الشيت المستهدف: phyiso vist
 * Spreadsheet ID: 1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0
 * الورقة المستهدفة: الورقة1
 * ============================================================================
 * طريقة التفعيل في 30 ثانية:
 * 1. افتح شيت جوجل: https://docs.google.com/spreadsheets/d/1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0/edit
 * 2. من القائمة العلوية اختر: الإضافات (Extensions) ← Apps Script
 * 3. امسح أي كود موجود والصق هذا الكود بالكامل ثم اضغط حفظ (Ctrl+S)
 * 4. اضغط: نشر (Deploy) ← نشر جديد (New deployment) ← تطبيق ويب (Web app)
 * 5. اختر: Execute as: Me (حسابك)  |  Who has access: Anyone (أي شخص)
 * 6. انسخ رابط الـ Web App الذي سيظهر والصقه داخل إعدادات شيت جوجل في نظام الوجيه!
 * ============================================================================
 */

var SPREADSHEET_ID = '1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0';
var SHEET_NAME = 'الورقة1';
var DATA_START_ROW = 13; // الصف 12 هو العناوين والصف 13 بداية بيانات الحالات

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * قراءة الحالات من الورقة1 (متاح للقراءة لكل المستخدمين: مدير العيادة، الريسبشن، الطبيب)
 */
function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({ ok: false, error: 'Sheet not found: ' + SHEET_NAME });
    }

    var lastRow = sheet.getLastRow();
    var limit = (e && e.parameter && e.parameter.limit) ? parseInt(e.parameter.limit, 10) : 150;
    var rows = [];

    if (lastRow >= DATA_START_ROW) {
      var range = sheet.getRange(DATA_START_ROW, 2, lastRow - DATA_START_ROW + 1, 14);
      var values = range.getDisplayValues();
      var rawValues = range.getValues();
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var rv = rawValues[i];
        var patientName = (r[2] || '').trim(); // Col D
        if (!patientName) continue;
        rows.push({
          rowNumber: DATA_START_ROW + i,
          booking_code: r[0] || '',       // Col B: كود الحجز
          created_date: r[1] || '',       // Col C: تاريخ التسجيل
          patient_name: patientName,      // Col D: اسم المريض
          patient_phone: r[3] || '',      // Col E: رقم الهاتف / واتساب
          exam_doctor: r[4] || '',        // Col F: طبيب الكشف
          supervising_doctor: r[5] || '', // Col G: الطبيب المشرف
          session_datetime: r[6] || '',   // Col H: تاريخ وموعد الجلسة
          amount_numeric: (typeof rv[7] === 'number' ? rv[7] : null), // القيمة الرقمية الصافية للسعر
          amount_display: r[7] || '0',    // Col I: قيمة الإجراء / سعر الجلسة
          payment_method: r[8] || 'كاش',  // Col J: طريقة الدفع
          procedure_notes: r[9] || '',    // Col K: ملاحظات الحالة / الجهاز / الإجراء
          status_ar: r[10] || 'مؤكد',     // Col L: حالة الحجز
          last_updated: r[12] || '',      // Col N: تاريخ آخر تعديل
          admin_notes: r[13] || ''        // Col O: ملاحظات الأدمن
        });
      }
    }

    // إرجاع أحدث الحالات أولاً
    rows.reverse();
    if (limit > 0 && rows.length > limit) {
      rows = rows.slice(0, limit);
    }

    return jsonResponse({
      ok: true,
      sheetName: SHEET_NAME,
      totalCases: rows.length,
      cases: rows
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

/**
 * الكتابة والتحديث على الورقة1 — مسموح فقط لـ مدير العيادة (admin) والريسبشن (receptionist)
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    // التحقق الصارم من الصلاحية: فقط الريسبشن ومدير العيادة يمكنهم الكتابة على الشيت
    var actorRole = (payload.actorRole || '').toLowerCase();
    if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'receptionist') {
      return jsonResponse({
        ok: false,
        error: 'غير مصرح! الكتابة على شيت الحجز مسموحة فقط لمدير العيادة والريسبشن.'
      });
    }

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({ ok: false, error: 'الورقة غير موجودة: ' + SHEET_NAME });
    }

    var action = payload.action || 'upsert_booking';
    var rec = payload.record || {};
    var todayStr = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');

    if (action === 'upsert_booking') {
      var lastRow = Math.max(sheet.getLastRow(), DATA_START_ROW);
      var colB = sheet.getRange(DATA_START_ROW, 2, lastRow - DATA_START_ROW + 1, 1).getDisplayValues();
      var colD = sheet.getRange(DATA_START_ROW, 4, lastRow - DATA_START_ROW + 1, 1).getDisplayValues();

      var targetRow = -1;
      var assignedCode = (rec.booking_code || '').trim();

      // 1. البحث هل كود الحجز موجود مسبقاً لتحديث نفس الصف
      if (assignedCode) {
        for (var i = 0; i < colB.length; i++) {
          if ((colB[i][0] || '').trim() === assignedCode) {
            targetRow = DATA_START_ROW + i;
            break;
          }
        }
      }

      // 2. إذا لم يكن موجوداً، نبحث عن أول صف فارغ (عمود D اسم المريض فارغ) مع الحفاظ على الأكواد الجاهزة PE-2026-XXX
      if (targetRow === -1) {
        for (var j = 0; j < colD.length; j++) {
          if (!(colD[j][0] || '').trim()) {
            targetRow = DATA_START_ROW + j;
            var existingCode = (colB[j][0] || '').trim();
            if (existingCode) {
              assignedCode = existingCode;
            }
            break;
          }
        }
      }

      // 3. إذا كانت كل الصفوف ممتلئة نضيف صفاً جديداً
      if (targetRow === -1) {
        targetRow = lastRow + 1;
      }

      if (!assignedCode) {
        assignedCode = 'PE-2026-' + String(targetRow - DATA_START_ROW + 1).padStart(3, '0');
      }

      // كتابة الأعمدة B حتى L دون المساس بالعمود M (معادلة رابط واتساب بالشيت)
      var rowValuesBtoL = [[
        assignedCode,                                       // B: كود الحجز
        rec.created_date || todayStr,                       // C: تاريخ التسجيل
        rec.patient_name || '',                             // D: اسم المريض
        rec.patient_phone ? ("'" + rec.patient_phone) : '', // E: رقم الهاتف (كنص للحفاظ على الصفر)
        rec.exam_doctor || rec.doctor_name || '',           // F: طبيب الكشف
        rec.supervising_doctor || rec.doctor_name || '',    // G: الطبيب المشرف
        rec.session_datetime || (todayStr + ' ' + (rec.time_slot || '12:00')), // H: تاريخ وموعد الجلسة
        Number(rec.amount || 0),                            // I: قيمة الإجراء / سعر الجلسة
        rec.payment_method || 'كاش',                        // J: طريقة الدفع
        rec.procedure_notes || rec.procedure || 'جلسة',     // K: ملاحظات الحالة / الإجراء / الجهاز
        rec.status_ar || 'مؤكد'                             // L: حالة الحجز
      ]];

      sheet.getRange(targetRow, 2, 1, 11).setValues(rowValuesBtoL);

      // كتابة الأعمدة N و O (تاريخ آخر تعديل + ملاحظات الأدمن / المستخدم المسجل)
      var adminNote = rec.admin_notes || ('تم التسجيل عبر النظام بواسطة: ' + (payload.actorName || actorRole));
      sheet.getRange(targetRow, 14, 1, 2).setValues([[
        todayStr,
        adminNote
      ]]);

      return jsonResponse({
        ok: true,
        rowNumber: targetRow,
        booking_code: assignedCode,
        message: 'تم تسجيل بيانات الحالة والإجراء بنجاح في الشيت'
      });
    }

    // تسجيل مصروف يومي (لمدير العيادة والمدير المالي — الأعمدة R(18) إلى U(21))
    if (action === 'add_expense') {
      if (actorRole !== 'admin' && actorRole !== 'superadmin' && actorRole !== 'accountant') {
        return jsonResponse({ ok: false, error: 'تسجيل المصروفات مسموح لمدير العيادة والمدير المالي فقط.' });
      }
      var maxRows = Math.max(sheet.getLastRow(), DATA_START_ROW);
      var colS = sheet.getRange(DATA_START_ROW, 19, maxRows - DATA_START_ROW + 1, 1).getDisplayValues();
      var expRow = -1;
      for (var k = 0; k < colS.length; k++) {
        if (!(colS[k][0] || '').trim()) {
          expRow = DATA_START_ROW + k;
          break;
        }
      }
      if (expRow === -1) expRow = maxRows + 1;

      sheet.getRange(expRow, 18, 1, 4).setValues([[
        rec.date || todayStr,
        rec.description || '',
        Number(rec.amount || 0),
        rec.notes || ('بواسطة: ' + (payload.actorName || 'مدير العيادة'))
      ]]);

      return jsonResponse({ ok: true, rowNumber: expRow, message: 'تم تسجيل المصروف بنجاح في الأعمدة R:U بالشيت' });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}
