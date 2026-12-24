/**
 * محرك الربط والمزامنة الشامل مع شيت جوجل (Google Sheets Full Clinic Sync Engine v3.0)
 * مصدر البيانات الموحد للنظام بالكامل:
 * - اسم العيادة والعنوان والهاتف والطاقة الاستيعابية: الورقة1 (B1:F6)
 * - سجل الحالات والحجوزات والإجراءات: الورقة1 (B12:O2000)
 * - سجل المصروفات التفصيلية: الورقة1 (R12:U1000)
 * - الإيرادات والمصروفات اليومية + المؤشرات + إحصائيات الأطباء + أكبر المصروفات: بيانات_الحسابات (A1:P60)
 *
 * Spreadsheet ID: 1F3s_nbFmXNb6MrfXmXXcFAgkkKrQ6YfSRhKmXJpJHX0
 */

const SheetsSync = {
    ENABLED_STORAGE_KEY: 'alwagih_gsheet_integration_enabled_v1',
    CUSTOM_SHEET_ID_KEY: 'alwagih_gsheet_custom_spreadsheet_id_v1',
    SPREADSHEET_ID: '',
    SPREADSHEET_URL: '',
    SHEET_NAME: 'تاكيد الحجز ',
    SHEET_NAME_FALLBACKS: ['تاكيد الحجز ', 'تاكيد الحجز', 'تأكيد الحجز ', 'تأكيد الحجز', 'الورقة1'],
    BOOKINGS_SHEET_NAME: 'حجز المواعيد',
    KPI_SHEET_NAME: 'بيانات_الحسابات',
    DEFAULT_WEBAPP_URL: '',
    WEBAPP_STORAGE_KEY: 'alwagih_gsheet_webapp_url',
    SYNC_LOG_STORAGE_KEY: 'alwagih_gsheet_sync_log',
    PENDING_QUEUE_KEY: 'alwagih_gsheet_pending_queue',
    BUNDLE_CACHE_KEY: 'alwagih_gsheet_full_bundle_v3',

    DEFAULT_CLINIC_INFO: {
        name: 'مجمع الوجيه الطبي التخصصي',
        name_en: 'Al Wagih Medical Center',
        address: 'الإسكندرية، سموحة',
        phone: '01000402463 - 034299727',
        capacity: '18 غرفة كشف وجلسات + المعمل والأشعة والصيدلية'
    },

    isIntegrationEnabled() {
        try {
            return localStorage.getItem(this.ENABLED_STORAGE_KEY) === 'true';
        } catch (e) {
            return false;
        }
    },

    setIntegrationEnabled(enabled) {
        try {
            localStorage.setItem(this.ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
        } catch (e) {}
        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_sheets_toggle_changed', { detail: { enabled: Boolean(enabled) } }));
        }
        if (typeof RoleCommandMenu !== 'undefined' && typeof RoleCommandMenu.mount === 'function') {
            RoleCommandMenu.mount();
        }
        if (typeof Utils !== 'undefined') {
            Utils.showToast(
                enabled
                    ? '✅ تم تفعيل إضافة التكامل الاختياري مع Google Sheets'
                    : '🔒 تم إيقاف ربط Google Sheets — النظام يعمل الآن بقاعدة البيانات المستقلة 100%',
                enabled ? 'success' : 'info'
            );
        }
        return Boolean(enabled);
    },

    setCustomSpreadsheetId(sheetIdOrUrl) {
        let clean = String(sheetIdOrUrl || '').trim();
        const m = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
        if (m && m[1]) clean = m[1];
        try {
            const key = this._k(this.CUSTOM_SHEET_ID_KEY);
            if (clean) localStorage.setItem(key, clean);
            else localStorage.removeItem(key);
        } catch (e) {}
        const b = this.getActiveBranch();
        if (b && typeof BranchManager !== 'undefined' && BranchManager.updateBranch) {
            BranchManager.updateBranch(b.id, { spreadsheetId: clean });
        }
        return clean;
    },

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

    // الإجراءات الأساسية المطابقة لعمود K في الشيت + إجراءات المركز التخصصية
    STANDARD_PROCEDURES: [
        { label: 'جلسة', defaultPrice: 400, fromSheet: true },
        { label: 'كشف وجلسة', defaultPrice: 600, fromSheet: true },
        { label: 'كشف', defaultPrice: 300, fromSheet: true },
        { label: 'استشارة', defaultPrice: 250, fromSheet: true },
        { label: 'متابعة وجلسة', defaultPrice: 400, fromSheet: true },
        { label: 'متابعة', defaultPrice: 200, fromSheet: true },
        { label: 'جلسة ليزر بارد (Laser)', defaultPrice: 450, fromSheet: false },
        { label: 'جلسة موجات تصادمية (Shockwave)', defaultPrice: 500, fromSheet: false },
        { label: 'جلسة تأهيل رياضي وجيم (Rehab Gym)', defaultPrice: 350, fromSheet: false },
        { label: 'جلسة تنبيه كهربائي وألتراساوند (TENS + US)', defaultPrice: 300, fromSheet: false },
        { label: 'جلسة شد فقرات وعلاج يدوي (Manual Therapy)', defaultPrice: 450, fromSheet: false },
        { label: 'جلسة إبر جافة وحجامة طبية (Dry Needling)', defaultPrice: 400, fromSheet: false }
    ],

    parseArabicNumber(val) {
        if (typeof val === 'number' && !isNaN(val)) return val;
        if (val === null || val === undefined) return 0;

        let str = String(val).trim();
        if (!str) return 0;

        const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
        str = str.replace(/[٠-٩]/g, d => String(arabicDigits.indexOf(d)));
        str = str.replace(/\u066C/g, ''); // ٬
        str = str.replace(/,/g, '');
        str = str.replace(/\u066B/g, '.'); // ٫

        const match = str.match(/-?\d+(?:\.\d+)?/);
        return match ? parseFloat(match[0]) : 0;
    },

    normalizeSheetDate(rawVal, formattedVal) {
        if (typeof rawVal === 'string' && rawVal.startsWith('Date(')) {
            const nums = rawVal.match(/\d+/g);
            if (nums && nums.length >= 3) {
                const y = nums[0];
                const m = String(parseInt(nums[1], 10) + 1).padStart(2, '0');
                const d = String(parseInt(nums[2], 10)).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }
        }
        const str = String(formattedVal || rawVal || '').trim();
        if (!str) return '';
        const isoMatch = str.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
        const dmyMatch = str.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
        if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
        return str;
    },

    normalizeEgyptPhone(rawPhone) {
        let s = String(rawPhone || '').trim().replace(/[^\d+]/g, '');
        if (!s) return '—';
        if (s.length === 10 && /^(10|11|12|15)/.test(s)) s = '0' + s;
        return s;
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    getActiveBranch() {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.getActiveBranch === 'function')
            ? BranchManager.getActiveBranch()
            : null;
    },

    getActiveSpreadsheetId() {
        if (!this.isIntegrationEnabled()) return '';
        try {
            const custom = (localStorage.getItem(this._k(this.CUSTOM_SHEET_ID_KEY)) || '').trim();
            if (custom) return custom;
        } catch (e) {}
        const b = this.getActiveBranch();
        if (b && b.spreadsheetId) return String(b.spreadsheetId).trim();
        return this.SPREADSHEET_ID;
    },

    getActiveSpreadsheetUrl() {
        const sid = this.getActiveSpreadsheetId();
        return sid ? `https://docs.google.com/spreadsheets/d/${sid}/edit?usp=sharing` : '';
    },

    isSheetLinkedForActiveBranch() {
        return this.isIntegrationEnabled() && Boolean(this.getActiveSpreadsheetId());
    },

    getWebAppUrl() {
        const b = this.getActiveBranch();
        try {
            const saved = (localStorage.getItem(this._k(this.WEBAPP_STORAGE_KEY)) || '').trim();
            if (saved) return saved;
        } catch (e) {}
        if (b && !b.isMain) {
            return String(b.webAppUrl || '').trim();
        }
        return (this.DEFAULT_WEBAPP_URL || '').trim();
    },

    setWebAppUrl(url) {
        const clean = (url || '').trim();
        try {
            const key = this._k(this.WEBAPP_STORAGE_KEY);
            if (clean) localStorage.setItem(key, clean);
            else localStorage.removeItem(key);
        } catch (e) {}
        const b = this.getActiveBranch();
        if (b && typeof BranchManager !== 'undefined' && BranchManager.updateBranch) {
            BranchManager.updateBranch(b.id, { webAppUrl: clean });
        }
        return clean;
    },

    isWriteEndpointConfigured() {
        if (!this.isIntegrationEnabled()) return false;
        const url = this.getWebAppUrl();
        return Boolean(url && url.startsWith('https://script.google.com/macros/s/'));
    },

    canCurrentUserWrite() {
        return typeof Auth !== 'undefined' && typeof Auth.canWriteSheet === 'function' ? Auth.canWriteSheet() : false;
    },

    statusToArabic(status) {
        const map = { pending: 'قيد الانتظار', confirmed: 'مؤكد', in_progress: 'بالكشف الآن', completed: 'مكتمل', cancelled: 'ملغي' };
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

    async _gvizQuery(sheetName, range, headers = 1) {
        const sid = this.getActiveSpreadsheetId();
        if (!sid) return null;
        const base = `https://docs.google.com/spreadsheets/d/${sid}/gviz/tq`;
        const params = `sheet=${encodeURIComponent(sheetName)}&range=${encodeURIComponent(range)}&headers=${headers}`;

        if (typeof fetch === 'function' && typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:') {
            try {
                const res = await fetch(`${base}?${params}&tqx=out:json&_ts=${Date.now()}`);
                if (res.ok) {
                    const text = await res.text();
                    const match = text.match(/setResponse\(([\s\S]*)\)\s*;?\s*$/);
                    if (match && match[1]) {
                        const parsed = JSON.parse(match[1]);
                        if (parsed && parsed.table) return parsed.table;
                    }
                }
            } catch (err) {
                console.warn('GViz fetch fallback to JSONP:', err);
            }
        }

        return new Promise((resolve) => {
            if (typeof document === 'undefined') { resolve(null); return; }
            const cbName = 'alwagihGvizCb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
            const timeout = setTimeout(() => { delete window[cbName]; resolve(null); }, 10000);
            window[cbName] = (response) => {
                clearTimeout(timeout);
                delete window[cbName];
                resolve(response && response.table ? response.table : null);
            };
            const script = document.createElement('script');
            script.src = `${base}?${params}&tqx=responseHandler:${cbName}&_ts=${Date.now()}`;
            script.onerror = () => { clearTimeout(timeout); delete window[cbName]; resolve(null); };
            document.head.appendChild(script);
            setTimeout(() => { if (script.parentNode) script.parentNode.removeChild(script); }, 11000);
        });
    },

    /**
     * 1. قراءة هوية واسم العيادة والعنوان والهاتف مباشرة من الورقة1 (B1:F6)
     */
    async fetchClinicInfoFromSheet() {
        const info = { ...this.DEFAULT_CLINIC_INFO };
        try {
            const table = await this._gvizQuery(this.SHEET_NAME, 'B1:F6', 0);
            if (table && Array.isArray(table.rows) && table.rows.length >= 2) {
                const getCell = (rIdx, cIdx) => {
                    const row = table.rows[rIdx];
                    if (!row || !row.c || !row.c[cIdx]) return '';
                    return String(row.c[cIdx].f || row.c[cIdx].v || '').trim();
                };
                const row1 = getCell(0, 0);
                if (row1) {
                    const parts = row1.split('|');
                    info.name = parts[0].trim();
                    if (parts[1]) info.name_en = parts[1].trim();
                }
                const row2 = getCell(1, 0);
                if (row2) {
                    const addrMatch = row2.match(/📍\s*([^|]+)/);
                    const phoneMatch = row2.match(/📞\s*(?:هاتف\s*\/\s*واتساب:)?\s*([^|]+)/);
                    if (addrMatch) info.address = addrMatch[1].trim();
                    if (phoneMatch) info.phone = phoneMatch[1].trim();
                }
                const cap1 = getCell(4, 0);
                const cap2 = getCell(4, 2);
                if (cap1 || cap2) info.capacity = [cap1, cap2].filter(Boolean).join(' + ');
            }
        } catch (e) {}
        return info;
    },

    /**
     * 2. قراءة كافة الحالات والحجوزات من الورقة1 (B12:O2000)
     */
    async fetchCasesFromSheet(limit = 1000) {
        if (!this.isIntegrationEnabled()) return [];
        const webAppUrl = this.getWebAppUrl();
        if (this.isWriteEndpointConfigured()) {
            try {
                const res = await fetch(`${webAppUrl}?limit=${limit}&_ts=${Date.now()}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data && data.ok && Array.isArray(data.cases) && data.cases.length > 0) {
                        return data.cases.map((c, idx) => this._mapSheetRowToAppointment(c, idx));
                    }
                }
            } catch (e) {}
        }

        try {
            const table = await this._gvizQuery(this.SHEET_NAME, 'B12:O2000', 1);
            if (!table || !Array.isArray(table.rows)) return [];

            const cases = [];
            table.rows.forEach((row, idx) => {
                const cells = row.c || [];
                const cellRaw = (i) => (cells[i] && cells[i].v !== undefined && cells[i].v !== null) ? cells[i].v : '';
                const cellFmt = (i) => (cells[i] && cells[i].f !== undefined && cells[i].f !== null) ? String(cells[i].f) : String(cellRaw(i) || '');

                const patientName = String(cellFmt(2) || '').trim();
                if (!patientName || patientName === 'اسم المريض') return;

                const amountNum = typeof cellRaw(7) === 'number' ? cellRaw(7) : this.parseArabicNumber(cellFmt(7));

                cases.push(this._mapSheetRowToAppointment({
                    booking_code: String(cellFmt(0) || '').trim(),
                    created_date: this.normalizeSheetDate(cellRaw(1), cellFmt(1)),
                    patient_name: patientName,
                    patient_phone: cellFmt(3),
                    exam_doctor: String(cellFmt(4) || '').trim(),
                    supervising_doctor: String(cellFmt(5) || '').trim(),
                    session_datetime: String(cellFmt(6) || '').trim(),
                    amount_numeric: amountNum,
                    amount_display: cellFmt(7),
                    payment_method: String(cellFmt(8) || 'كاش').trim(),
                    procedure_notes: String(cellFmt(9) || '').trim(),
                    status_ar: String(cellFmt(10) || 'مؤكد').trim(),
                    last_updated: this.normalizeSheetDate(cellRaw(12), cellFmt(12)),
                    admin_notes: String(cellFmt(13) || '').trim()
                }, idx));
            });

            cases.reverse();
            return limit > 0 ? cases.slice(0, limit) : cases;
        } catch (err) {
            return [];
        }
    },

    /**
     * 2ب. قراءة المواعيد المحجوزة من صفحة «حجز المواعيد» (B11:M500)
     */
    async fetchScheduledBookingsFromSheet() {
        try {
            const table = await this._gvizQuery(this.BOOKINGS_SHEET_NAME, 'B11:M500', 1);
            if (!table || !Array.isArray(table.rows)) return [];
            const list = [];
            table.rows.forEach((row, idx) => {
                const cells = row.c || [];
                const cellRaw = (i) => (cells[i] && cells[i].v !== undefined && cells[i].v !== null) ? cells[i].v : '';
                const cellFmt = (i) => (cells[i] && cells[i].f !== undefined && cells[i].f !== null) ? String(cells[i].f) : String(cellRaw(i) || '');

                const patientName = String(cellFmt(3) || '').trim(); // Col E
                if (!patientName || patientName === 'اسم المريض') return;

                const code = String(cellFmt(0) || `BK-2026-${idx + 1}`).trim();
                const dateVal = this.normalizeSheetDate(cellRaw(1), cellFmt(1)) || new Date().toISOString().split('T')[0];
                const timeSlot = String(cellFmt(2) || '12:00').trim();
                const phone = this.normalizeEgyptPhone(cellFmt(4));
                const proc = String(cellFmt(5) || 'كشف').trim();
                const payMethod = String(cellFmt(6) || 'نقدي (كاش)').trim();
                const examDoc = String(cellFmt(7) || 'د. مؤمن البحيري').trim();
                const supDoc = String(cellFmt(8) || examDoc).trim();
                const statusAr = String(cellFmt(9) || 'قيد المراجعة').trim();
                const notes = String(cellFmt(11) || '').trim();
                const isCorp = payMethod.includes('شرك') || payMethod.includes('تعاقد');

                list.push({
                    id: 'gs_bk_' + code + '_' + idx,
                    booking_code: code,
                    date: dateVal,
                    time_slot: timeSlot,
                    patient_name: patientName,
                    patient_phone: phone,
                    doctor_name: examDoc,
                    exam_doctor: examDoc,
                    supervising_doctor: supDoc,
                    procedure_name: proc,
                    procedure_notes: proc,
                    amount: proc.includes('كشف وجلسة') ? 600 : (proc.includes('جلس') ? 400 : (proc.includes('استشار') ? 250 : 300)),
                    payment_type: isCorp ? 'corporate' : 'cash',
                    payment_method_label: payMethod,
                    patient_paid_amount: 0,
                    remaining_balance: 0,
                    company_claim_amount: 0,
                    status: this.arabicToStatus(statusAr),
                    admin_notes: notes,
                    sheet_synced: true,
                    from_google_sheet: true,
                    from_bookings_sheet: true
                });
            });
            list.reverse();
            return list;
        } catch (e) {
            return [];
        }
    },

    /**
     * 3. قراءة كافة المصروفات التفصيلية من الورقة1 (النطاق الدقيق R12:U1000)
     */
    async fetchExpensesFromSheet() {
        try {
            const table = await this._gvizQuery(this.SHEET_NAME, 'R12:U1000', 1);
            if (!table || !Array.isArray(table.rows)) return [];

            const expenses = [];
            table.rows.forEach((row, idx) => {
                const cells = row.c || [];
                const cellRaw = (i) => (cells[i] && cells[i].v !== undefined && cells[i].v !== null) ? cells[i].v : '';
                const cellFmt = (i) => (cells[i] && cells[i].f !== undefined && cells[i].f !== null) ? String(cells[i].f) : String(cellRaw(i) || '');

                const desc = String(cellFmt(1) || '').trim();
                const amt = typeof cellRaw(2) === 'number' ? cellRaw(2) : this.parseArabicNumber(cellFmt(2));
                if (!desc || amt <= 0) return;

                expenses.push({
                    id: 'exp_gs_' + (idx + 1),
                    date: this.normalizeSheetDate(cellRaw(0), cellFmt(0)) || 'بدون تاريخ',
                    description: desc,
                    amount: Math.round(amt),
                    notes: String(cellFmt(3) || '').trim(),
                    from_google_sheet: true
                });
            });

            expenses.reverse();
            return expenses;
        } catch (err) {
            return [];
        }
    },

    /**
     * 4. قراءة ورقة (بيانات_الحسابات) بالكامل: المؤشرات + الإيرادات والمصروفات اليومية + إحصائيات الأطباء + أكبر المصروفات
     */
    async fetchAccountingAnalyticsFromSheet() {
        const result = {
            kpis: {
                totalRevenue: 0,
                totalExpenses: 0,
                netProfit: 0,
                totalBookings: 0,
                confirmedBookings: 0,
                avgSessionPrice: 0,
                treasuryBalance: 0
            },
            dailyBreakdown: [],
            supervisingDoctors: [],
            examDoctors: [],
            topExpenses: []
        };

        try {
            const table = await this._gvizQuery(this.KPI_SHEET_NAME, 'A1:P60', 1);
            if (!table || !Array.isArray(table.rows)) return result;

            table.rows.forEach(row => {
                const cells = row.c || [];
                const txt = (i) => String((cells[i] && (cells[i].f || cells[i].v)) || '').trim();
                const num = (i) => cells[i] ? (typeof cells[i].v === 'number' ? cells[i].v : this.parseArabicNumber(cells[i].f || cells[i].v)) : 0;

                // A:B المؤشرات الرئيسية
                const kpiLabel = txt(0);
                if (kpiLabel) {
                    const v = Math.round(num(1));
                    if (kpiLabel.includes('إجمالي الإيرادات')) result.kpis.totalRevenue = v;
                    else if (kpiLabel.includes('إجمالي المصروفات')) result.kpis.totalExpenses = v;
                    else if (kpiLabel.includes('صافي الربح')) result.kpis.netProfit = v;
                    else if (kpiLabel.includes('إجمالي الحجوزات')) result.kpis.totalBookings = v;
                    else if (kpiLabel.includes('الحجوزات المؤكدة')) result.kpis.confirmedBookings = v;
                    else if (kpiLabel.includes('متوسط قيمة الجلسة')) result.kpis.avgSessionPrice = v;
                    else if (kpiLabel.includes('رصيد الخزنة')) result.kpis.treasuryBalance = v;
                }

                // E:G الإيرادات والمصروفات اليومية (index 4=E التاريخ, 5=F الإيراد, 6=G المصروف)
                const rawDay = cells[4] ? cells[4].v : null;
                const fmtDay = txt(4);
                if (fmtDay) {
                    const dayStr = this.normalizeSheetDate(rawDay, fmtDay);
                    if (dayStr && /^\d{4}-\d{2}-\d{2}$/.test(dayStr)) {
                        const rev = Math.round(num(5));
                        const exp = Math.round(num(6));
                        result.dailyBreakdown.push({
                            date: dayStr,
                            revenue: rev,
                            expenses: exp,
                            net: rev - exp
                        });
                    }
                }

                // I:J الطبيب المشرف وعدد الجلسات (index 8=I, 9=J)
                const supDoc = txt(8);
                if (supDoc && num(9) > 0) {
                    result.supervisingDoctors.push({ name: supDoc, sessions: Math.round(num(9)) });
                }

                // L:M طبيب الكشف وعدد الحالات (index 11=L, 12=M)
                const exDoc = txt(11);
                if (exDoc && num(12) > 0) {
                    result.examDoctors.push({ name: exDoc, cases: Math.round(num(12)) });
                }

                // O:P أكبر بنود المصروفات (index 14=O, 15=P)
                const expName = txt(14);
                if (expName && num(15) > 0) {
                    result.topExpenses.push({ item: expName, amount: Math.round(num(15)) });
                }
            });

            // ترتيب الأيام من الأحدث إلى الأقدم
            result.dailyBreakdown.sort((a, b) => b.date.localeCompare(a.date));
        } catch (err) {
            console.warn('Error loading accounting analytics from sheet:', err);
        }

        return result;
    },

    /**
     * استخراج أنواع الإجراءات الحقيقية ومتوسط أسعارها وعددها مباشرة من الحالات في الشيت
     */
    extractProceduresFromCases(cases) {
        const statsMap = {};
        (cases || []).forEach(c => {
            const rawProc = String(c.procedure_name || c.procedure_notes || '').split('|')[0].trim();
            if (!rawProc) return;
            // توحيد الكتابة البسيطة مثل "جلسه" -> "جلسة" و "kشف وجلسة" -> "كشف وجلسة"
            let clean = rawProc.replace(/^kشف/, 'كشف').replace(/^جلسه$/, 'جلسة').replace(/وجلسه$/, 'وجلسة').trim();
            if (!statsMap[clean]) {
                statsMap[clean] = { label: clean, count: 0, totalRev: 0, paidCount: 0, fromSheet: true };
            }
            statsMap[clean].count++;
            if (Number(c.amount || 0) > 0) {
                statsMap[clean].totalRev += Number(c.amount);
                statsMap[clean].paidCount++;
            }
        });

        const extracted = Object.values(statsMap)
            .sort((a, b) => b.count - a.count)
            .map(p => ({
                label: p.label,
                count: p.count,
                totalRevenue: Math.round(p.totalRev),
                defaultPrice: p.paidCount > 0 ? Math.round(p.totalRev / p.paidCount / 10) * 10 : 400,
                fromSheet: true
            }));

        // دمج إجراءات المركز التخصصية الإضافية غير الموجودة بالاسم الحرفي
        const existingLabels = new Set(extracted.map(e => e.label));
        this.STANDARD_PROCEDURES.forEach(sp => {
            if (!existingLabels.has(sp.label)) {
                extracted.push({ ...sp, count: 0, totalRevenue: 0 });
            }
        });

        return extracted;
    },

    /**
     * بناء حزمة بيانات معزولة 100% لفرع غير مربوط بشيت جوجل (يعتمد على تخزينه المحلي المنفصل فقط)
     */
    _buildIsolatedLocalBranchBundle(branch) {
        const b = branch || {
            id: 'br_local',
            name: 'فرع مستقل',
            clinicName: this.DEFAULT_CLINIC_INFO.name,
            clinicNameEn: this.DEFAULT_CLINIC_INFO.name_en,
            address: this.DEFAULT_CLINIC_INFO.address,
            phone: this.DEFAULT_CLINIC_INFO.phone,
            capacity: this.DEFAULT_CLINIC_INFO.capacity
        };

        const cb = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : null;
        const clinicInfo = {
            name: (cb && cb.centerName) || b.clinicName || this.DEFAULT_CLINIC_INFO.name,
            name_en: (cb && cb.centerNameEn) || b.clinicNameEn || this.DEFAULT_CLINIC_INFO.name_en,
            address: (cb && cb.address) || b.address || this.DEFAULT_CLINIC_INFO.address,
            phone: (cb && cb.phone) || b.phone || this.DEFAULT_CLINIC_INFO.phone,
            capacity: b.capacity || this.DEFAULT_CLINIC_INFO.capacity,
            branchId: b.id,
            branchName: b.name
        };

        let cases = [];
        try {
            const rawC = localStorage.getItem(this._k('alwagih_appointments'));
            if (rawC) cases = JSON.parse(rawC) || [];
        } catch (e) {}

        // تهيئة بيانات تشغيل احترافية نظيفة للفرع الرئيسي إذا كانت فارغة تماماً (لعرض ERP متكامل فورياً)
        if (cases.length === 0 && (b.isMain || b.id === 'br_main')) {
            const today = new Date().toISOString().split('T')[0];
            const yest = new Date(Date.now() - 86400000).toISOString().split('T')[0];
            cases = [
                { id: 'erp_101', booking_code: 'AWG-2026-101', patient_id: 'PID-1001', date: today, time_slot: '10:30', patient_name: 'أحمد سعيد عبد الله', patient_phone: '01012345678', doctor_name: 'د. مؤمن البحيري', exam_doctor: 'د. مؤمن البحيري', supervising_doctor: 'د. مريم علاء', procedure_name: 'كشف وجلسة', procedure_notes: 'كشف استشاري وجلسة تأهيل', amount: 600, payment_type: 'cash', payment_method_label: 'كاش', patient_paid_amount: 600, remaining_balance: 0, company_claim_amount: 0, status: 'completed', from_google_sheet: false },
                { id: 'erp_102', booking_code: 'AWG-2026-102', patient_id: 'PID-1002', date: today, time_slot: '11:30', patient_name: 'مريم عادل خليل', patient_phone: '01122334455', doctor_name: 'د. محمد جمال', exam_doctor: 'د. محمد جمال', supervising_doctor: 'د. أحمد محمد', procedure_name: 'جلسة ليزر بارد (Laser)', procedure_notes: 'جلسة ليزر بارد للركبة', amount: 450, payment_type: 'cash', payment_method_label: 'فيزا', patient_paid_amount: 450, remaining_balance: 0, company_claim_amount: 0, status: 'confirmed', from_google_sheet: false },
                { id: 'erp_103', booking_code: 'AWG-2026-103', patient_id: 'PID-1003', date: today, time_slot: '12:30', patient_name: 'كريم عادل مبروك', patient_phone: '01277835838', doctor_name: 'د. مي فريد', exam_doctor: 'د. مي فريد', supervising_doctor: 'د. معتز علاء', procedure_name: 'جلسة موجات تصادمية (Shockwave)', procedure_notes: 'جلسة موجات تصادمية — تعاقد أكسا', amount: 500, payment_type: 'corporate', contract_name: 'أكسا للتأمين الطبي (AXA)', payment_method_label: 'تعاقد - أكسا', patient_paid_amount: 100, remaining_balance: 0, company_claim_amount: 325, discount_amount: 75, status: 'pending', from_google_sheet: false },
                { id: 'erp_104', booking_code: 'AWG-2026-104', patient_id: 'PID-1004', date: yest, time_slot: '14:00', patient_name: 'سامية إبراهيم سلامة', patient_phone: '01099198491', doctor_name: 'د. مؤمن البحيري', exam_doctor: 'د. مؤمن البحيري', supervising_doctor: 'د. منصور السعيد', procedure_name: 'جلسة', procedure_notes: 'جلسة تأهيل حركي متكاملة', amount: 400, payment_type: 'cash', payment_method_label: 'كاش', patient_paid_amount: 300, remaining_balance: 100, company_claim_amount: 0, status: 'completed', from_google_sheet: false },
                { id: 'erp_105', booking_code: 'AWG-2026-105', patient_id: 'PID-1005', date: yest, time_slot: '16:30', patient_name: 'طارق حسام مصطفى', patient_phone: '01555667788', doctor_name: 'د. بسمة عبد المطلب', exam_doctor: 'د. بسمة عبد المطلب', supervising_doctor: 'د. سلمى الشعراوي', procedure_name: 'كشف', procedure_notes: 'كشف استشاري أول مرة', amount: 300, payment_type: 'corporate', contract_name: 'نقابة المهندسين', payment_method_label: 'تعاقد - نقابة المهندسين', patient_paid_amount: 75, remaining_balance: 0, company_claim_amount: 150, discount_amount: 75, status: 'completed', from_google_sheet: false }
            ];
            try { localStorage.setItem(this._k('alwagih_appointments'), JSON.stringify(cases)); } catch (e) {}
        }

        let expenses = [];
        try {
            const rawE = localStorage.getItem(this._k('alwagih_local_expenses'));
            if (rawE) expenses = JSON.parse(rawE) || [];
        } catch (e) {}

        if (expenses.length === 0 && (b.isMain || b.id === 'br_main')) {
            const today = new Date().toISOString().split('T')[0];
            const yest = new Date(Date.now() - 86400000).toISOString().split('T')[0];
            expenses = [
                { id: 'exp_init_1', date: today, description: 'مستلزمات تعقيم وجل سونار وملايات طبية', amount: 450, notes: 'صرف مخزن المستلزمات اليومي', from_google_sheet: false },
                { id: 'exp_init_2', date: yest, description: 'صيانة ومعايرة أجهزة العيادات', amount: 650, notes: 'صيانة دورية معتمدة', from_google_sheet: false }
            ];
            try { localStorage.setItem(this._k('alwagih_local_expenses'), JSON.stringify(expenses)); } catch (e) {}
        }

        const activeCases = cases.filter(c => c.status !== 'cancelled' && c.status !== 'voided');
        const totalRevenue = activeCases.reduce((s, c) => s + Number(c.amount || c.gross_amount || 0), 0);
        const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        const confirmedBookings = activeCases.filter(c => c.status === 'confirmed' || c.status === 'completed').length;

        const dailyMap = {};
        activeCases.forEach(c => {
            const d = String(c.date || new Date().toISOString().split('T')[0]).slice(0, 10);
            if (!dailyMap[d]) dailyMap[d] = { date: d, revenue: 0, expenses: 0, net: 0 };
            dailyMap[d].revenue += Number(c.amount || c.gross_amount || 0);
        });
        expenses.forEach(e => {
            const d = String(e.date || new Date().toISOString().split('T')[0]).slice(0, 10);
            if (!dailyMap[d]) dailyMap[d] = { date: d, revenue: 0, expenses: 0, net: 0 };
            dailyMap[d].expenses += Number(e.amount || 0);
        });
        const dailyBreakdown = Object.values(dailyMap)
            .map(row => ({ ...row, net: row.revenue - row.expenses }))
            .sort((a, b) => b.date.localeCompare(a.date));

        const todayStr = new Date().toISOString().split('T')[0];
        const todayRow = dailyBreakdown.find(d => d.date === todayStr)
            || dailyBreakdown[0]
            || { date: todayStr, revenue: 0, expenses: 0, net: 0 };

        const supMap = {};
        const examMap = {};
        activeCases.forEach(c => {
            const sd = c.supervising_doctor || c.doctor_name;
            const ed = c.exam_doctor || c.doctor_name;
            if (sd) supMap[sd] = (supMap[sd] || 0) + 1;
            if (ed) examMap[ed] = (examMap[ed] || 0) + 1;
        });

        const topExpMap = {};
        expenses.forEach(e => {
            const k = e.description || 'مصروف';
            topExpMap[k] = (topExpMap[k] || 0) + Number(e.amount || 0);
        });

        const kpis = {
            totalRevenue: Math.round(totalRevenue),
            totalExpenses: Math.round(totalExpenses),
            netProfit: Math.round(totalRevenue - totalExpenses),
            totalBookings: activeCases.length,
            confirmedBookings,
            avgSessionPrice: activeCases.length > 0 ? Math.round(totalRevenue / activeCases.length) : 0,
            treasuryBalance: Math.round(totalRevenue - totalExpenses)
        };

        const procedures = this.extractProceduresFromCases(activeCases);
        const bundle = {
            clinicInfo,
            cases,
            scheduledBookings: cases.filter(c => c.status === 'pending'),
            expenses,
            procedures,
            kpis,
            dailyBreakdown,
            latestDaySummary: todayRow,
            supervisingDoctors: Object.entries(supMap).map(([name, sessions]) => ({ name, sessions })).sort((a, b) => b.sessions - a.sessions),
            examDoctors: Object.entries(examMap).map(([name, casesCount]) => ({ name, cases: casesCount })).sort((a, b) => b.cases - a.cases),
            topExpenses: Object.entries(topExpMap).map(([item, amount]) => ({ item, amount })).sort((a, b) => b.amount - a.amount),
            examDoctorNames: this.CLINIC_EXAM_DOCTORS,
            supervisingDoctorNames: this.CLINIC_SUPERVISING_DOCTORS,
            isolatedLocalBranch: true,
            branchId: b.id,
            branchName: b.name,
            fetchedAt: new Date().toISOString()
        };

        try {
            localStorage.setItem(this._k(this.BUNDLE_CACHE_KEY), JSON.stringify({
                clinicInfo,
                kpis,
                procedures,
                dailyBreakdown: dailyBreakdown.slice(0, 40),
                latestDaySummary: todayRow,
                fetchedAt: bundle.fetchedAt
            }));
        } catch (e) {}

        this.applyClinicBrandingToDOM(clinicInfo);
        return bundle;
    },

    /**
     * الدالة الموحدة الشاملة: تسحب كل بيانات العيادة بالكامل من شيت جوجل (أو من التخزين المعزول للفرع الجديد)
     */
    async fetchAllClinicData() {
        const activeBranch = this.getActiveBranch();
        // افتراضياً النظام يعمل بقاعدة البيانات المستقلة 100%؛ ولا يتصل بشيت جوجل إلا عند تفعيل الإضافة الاختيارية صراحةً
        if (!this.isIntegrationEnabled() || !this.isSheetLinkedForActiveBranch()) {
            return this._buildIsolatedLocalBranchBundle(activeBranch || {
                id: 'br_main',
                name: 'الفرع الرئيسي',
                isMain: true,
                clinicName: this.DEFAULT_CLINIC_INFO.name,
                clinicNameEn: this.DEFAULT_CLINIC_INFO.name_en,
                address: this.DEFAULT_CLINIC_INFO.address,
                phone: this.DEFAULT_CLINIC_INFO.phone
            });
        }

        const [clinicInfo, cases, scheduledBookings, expenses, analytics] = await Promise.all([
            this.fetchClinicInfoFromSheet(),
            this.fetchCasesFromSheet(1000),
            this.fetchScheduledBookingsFromSheet(),
            this.fetchExpensesFromSheet(),
            this.fetchAccountingAnalyticsFromSheet()
        ]);

        if (activeBranch) {
            clinicInfo.branchId = activeBranch.id;
            clinicInfo.branchName = activeBranch.name;
            if (!activeBranch.isMain) {
                clinicInfo.name = activeBranch.clinicName || clinicInfo.name;
                clinicInfo.address = activeBranch.address || clinicInfo.address;
                clinicInfo.phone = activeBranch.phone || clinicInfo.phone;
            }
        }

        // دمج مواعيد «حجز المواعيد» غير المرحلة بعد مع حالات «الورقة1» بدون تكرار الكود
        const existingCodes = new Set(cases.map(c => c.booking_code).filter(Boolean));
        const pendingScheduled = (scheduledBookings || []).filter(b => !existingCodes.has(b.booking_code));
        const mergedCases = [...pendingScheduled, ...cases];

        const procedures = this.extractProceduresFromCases(mergedCases);

        // دمج المصروفات المحلية غير المزامنة مع مصروفات الشيت (معزولة لكل فرع)
        let localExpenses = [];
        try {
            const rawExp = localStorage.getItem(this._k('alwagih_local_expenses'));
            if (rawExp) localExpenses = JSON.parse(rawExp);
        } catch (e) {}
        const allExpenses = [...localExpenses.filter(e => !e.from_google_sheet), ...expenses];

        // حساب ملخص اليوم الأخير في الشيت + اليوم الحالي
        const todayStr = new Date().toISOString().split('T')[0];
        const todayRow = analytics.dailyBreakdown.find(d => d.date === todayStr)
            || analytics.dailyBreakdown[0]
            || { date: todayStr, revenue: 0, expenses: 0, net: 0 };

        // دمج الأطباء من الشيت تلقائياً
        const examSet = new Set(this.CLINIC_EXAM_DOCTORS);
        const supSet = new Set(this.CLINIC_SUPERVISING_DOCTORS);
        cases.forEach(c => {
            if (c.exam_doctor) examSet.add(c.exam_doctor);
            if (c.supervising_doctor) supSet.add(c.supervising_doctor);
        });

        const bundle = {
            clinicInfo,
            cases: mergedCases,
            scheduledBookings,
            expenses: allExpenses,
            procedures,
            kpis: analytics.kpis,
            dailyBreakdown: analytics.dailyBreakdown,
            latestDaySummary: todayRow,
            supervisingDoctors: analytics.supervisingDoctors,
            examDoctors: analytics.examDoctors,
            topExpenses: analytics.topExpenses,
            examDoctorNames: Array.from(examSet),
            supervisingDoctorNames: Array.from(supSet),
            branchId: activeBranch ? activeBranch.id : 'br_main',
            branchName: activeBranch ? activeBranch.name : 'الفرع الرئيسي — سموحة',
            fetchedAt: new Date().toISOString()
        };

        try {
            localStorage.setItem(this._k(this.BUNDLE_CACHE_KEY), JSON.stringify({
                clinicInfo,
                kpis: analytics.kpis,
                procedures,
                dailyBreakdown: analytics.dailyBreakdown.slice(0, 40),
                latestDaySummary: todayRow,
                fetchedAt: bundle.fetchedAt
            }));
        } catch (e) {}

        // تطبيق اسم العيادة تلقائياً على العناصر المميزة بالصفحة
        this.applyClinicBrandingToDOM(clinicInfo);
        return bundle;
    },

    getCachedClinicInfo() {
        if (typeof CenterBranding !== 'undefined' && typeof CenterBranding.getIdentity === 'function') {
            const cb = CenterBranding.getIdentity();
            return {
                name: cb.centerName || 'مجمع الوجيه الطبي التخصصي',
                full_name: cb.centerFullName || cb.centerName || 'مجمع الوجيه الطبي التخصصي',
                name_en: cb.centerNameEn || 'Al Wagih Medical Center',
                address: cb.address || 'الإسكندرية، سموحة',
                phone: cb.phone || '01000402463 - 034299727',
                capacity: this.DEFAULT_CLINIC_INFO.capacity,
                branchName: cb.branchName || ''
            };
        }
        const b = this.getActiveBranch();
        if (b && !b.isMain) {
            return {
                name: b.clinicName || `مجمع الوجيه الطبي — ${b.name}`,
                name_en: b.clinicNameEn || `Al Wagih Medical Center — ${b.name}`,
                address: b.address || 'الإسكندرية',
                phone: b.phone || '01000402463',
                capacity: b.capacity || 'فرع مستقل',
                branchId: b.id,
                branchName: b.name
            };
        }
        try {
            const raw = localStorage.getItem(this._k(this.BUNDLE_CACHE_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.clinicInfo) return parsed.clinicInfo;
            }
        } catch (e) {}
        return this.DEFAULT_CLINIC_INFO;
    },

    applyClinicBrandingToDOM(info) {
        if (typeof CenterBranding !== 'undefined' && typeof CenterBranding.applyToDOM === 'function') {
            CenterBranding.applyToDOM();
            return;
        }
        if (typeof document === 'undefined') return;
        const data = info || this.getCachedClinicInfo();
        if (!data) return;
        const isEn = typeof I18n !== 'undefined' && I18n.currentLang === 'en';
        const displayName = isEn ? (data.name_en || 'Al Wagih Medical Center') : data.name;
        const displayAddress = isEn
            ? (data.address && data.address.includes('سموحة') ? 'Alexandria, Smouha' : (data.address || 'Alexandria, Smouha'))
            : (data.address || 'الإسكندرية، سموحة');

        document.querySelectorAll('.live-clinic-name').forEach(el => {
            el.textContent = displayName;
        });
        document.querySelectorAll('.live-clinic-meta').forEach(el => {
            el.textContent = `📍 ${displayAddress} • 📞 ${data.phone || '01000402463 - 034299727'}`;
        });
    },

    async fetchLiveKPIsFromSheet() {
        const analytics = await this.fetchAccountingAnalyticsFromSheet();
        return analytics.kpis;
    },

    _mapSheetRowToAppointment(c, idx) {
        const numericAmount = (typeof c.amount_numeric === 'number' && !isNaN(c.amount_numeric))
            ? c.amount_numeric
            : this.parseArabicNumber(c.amount_display || c.amount || 0);

        const formattedPhone = this.normalizeEgyptPhone(c.patient_phone);
        const payMethod = (c.payment_method || 'كاش').trim();
        const isCorp = payMethod.includes('تعاقد') || payMethod.includes('تأمين') || payMethod.includes('شركة');

        let timeSlot = '12:00';
        const dtMatch = String(c.session_datetime || '').match(/(\d{1,2}:\d{2})/);
        if (dtMatch && dtMatch[1] !== '0:00' && dtMatch[1] !== '00:00') {
            timeSlot = dtMatch[1].padStart(5, '0');
        }

        const normalizedDate = this.normalizeSheetDate(null, c.created_date) || new Date().toISOString().split('T')[0];

        return {
            id: 'gs_' + (c.booking_code || idx),
            booking_code: c.booking_code || `PE-2026-${idx + 1}`,
            date: normalizedDate,
            patient_name: c.patient_name,
            patient_phone: formattedPhone,
            doctor_name: c.exam_doctor || 'د. مؤمن البحيري',
            exam_doctor: c.exam_doctor || 'د. مؤمن البحيري',
            supervising_doctor: c.supervising_doctor || c.exam_doctor || 'د. مؤمن البحيري',
            time_slot: timeSlot,
            session_datetime: c.session_datetime || normalizedDate,
            amount: numericAmount,
            payment_type: isCorp ? 'corporate' : 'cash',
            payment_method_label: payMethod || 'كاش',
            contract_name: isCorp ? payMethod : null,
            patient_paid_amount: isCorp ? 0 : numericAmount,
            remaining_balance: 0,
            company_claim_amount: isCorp ? numericAmount : 0,
            procedure_name: c.procedure_notes || 'جلسة',
            procedure_notes: c.procedure_notes || 'جلسة',
            status: this.arabicToStatus(c.status_ar),
            admin_notes: c.admin_notes || '',
            sheet_synced: true,
            from_google_sheet: true
        };
    },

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
            patient_id: apt.patient_id || '',
            patient_age: apt.patient_age || '',
            created_date: apt.date || todayStr,
            date: apt.date || todayStr,
            time_slot: apt.time_slot || '12:00',
            patient_name: patientName,
            patient_phone: patientPhone,
            exam_doctor: examDoctor,
            supervising_doctor: supDoctor,
            session_datetime: `${apt.date || todayStr} ${apt.time_slot || '12:00'}`,
            amount: Number(apt.amount || 0),
            payment_method: payMethod,
            procedure_name: apt.procedure_name || 'كشف',
            procedure_notes: procParts.length > 0 ? procParts.join(' | ') : 'جلسة',
            status_ar: this.statusToArabic(apt.status),
            last_updated: todayStr,
            notes: apt.admin_notes || `بواسطة: ${actorName}`,
            admin_notes: apt.admin_notes || `بواسطة: ${actorName}`
        };
    },

    async syncCaseToSheet(apt, action = 'upsert_booking') {
        const record = this.buildSheetRecord(apt);
        apt.booking_code = record.booking_code;

        // إذا كان ربط Google Sheets الاختياري مغلقاً (الوضع الافتراضي المستقل) يتم الحفظ محلياً بصمت ونجاح 100%
        if (!this.isIntegrationEnabled()) {
            return { ok: true, localOnly: true, synced: false, booking_code: record.booking_code };
        }

        if (!this.canCurrentUserWrite()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ الكتابة على شيت جوجل مسموحة فقط للمستخدمين المصرح لهم', 'error');
            return { ok: false, forbidden: true };
        }

        const profile = typeof Auth !== 'undefined' ? Auth.getCurrentProfile() : null;
        const sid = this.getActiveSpreadsheetId();
        if (!sid && !this.isWriteEndpointConfigured()) {
            return { ok: true, localOnly: true, booking_code: record.booking_code };
        }

        const payload = {
            action,
            spreadsheetId: sid || this.SPREADSHEET_ID,
            sheetName: this.SHEET_NAME,
            actorRole: profile ? profile.role : 'receptionist',
            actorName: profile ? profile.full_name : 'الاستقبال',
            timestamp: new Date().toISOString(),
            record
        };

        return this._postPayloadToSheet(payload, apt, record.booking_code, record.patient_name, record.procedure_notes, record.amount);
    },

    /**
     * تسجيل مصروف جديد وتسميعه مباشرة في شيت جوجل (أعمدة R:U) أو في المساحة المعزولة للفرع
     */
    async syncExpenseToSheet(expense) {
        const profile = typeof Auth !== 'undefined' ? Auth.getCurrentProfile() : null;
        if (!profile || (profile.role !== 'admin' && profile.role !== 'superadmin' && profile.role !== 'accountant')) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ تسجيل المصروفات مسموح فقط لمدير العيادة والمدير المالي', 'error');
            return { ok: false, forbidden: true };
        }

        const todayStr = new Date().toISOString().split('T')[0];
        const rec = {
            date: expense.date || todayStr,
            description: expense.description || 'مصروف عيادة',
            amount: Number(expense.amount || 0),
            notes: expense.notes || `بواسطة: ${profile.full_name}`
        };

        // حفظ محلي فوري معزول لكل فرع
        try {
            const expKey = this._k('alwagih_local_expenses');
            const raw = localStorage.getItem(expKey);
            const list = raw ? JSON.parse(raw) : [];
            list.unshift({ id: 'exp_loc_' + Date.now(), ...rec, from_google_sheet: false });
            localStorage.setItem(expKey, JSON.stringify(list));
        } catch (e) {}

        // إذا كان ربط Google Sheets الاختياري مغلقاً (الوضع الافتراضي المستقل) يكفي الحفظ المحلي/السحابي
        if (!this.isIntegrationEnabled()) {
            return { ok: true, localOnly: true, booking_code: 'EXP' };
        }

        const sid = this.getActiveSpreadsheetId();
        if (!sid && !this.isWriteEndpointConfigured()) {
            return { ok: true, localOnly: true, booking_code: 'EXP' };
        }

        const payload = {
            action: 'add_expense',
            spreadsheetId: sid || this.SPREADSHEET_ID,
            sheetName: this.SHEET_NAME,
            actorRole: profile.role,
            actorName: profile.full_name,
            timestamp: new Date().toISOString(),
            record: rec
        };

        return this._postPayloadToSheet(payload, expense, 'EXP', rec.description, 'مصروف يومي (R:U)', rec.amount);
    },

    async _postPayloadToSheet(payload, targetObj, code, title, desc, amount) {
        const webAppUrl = this.getWebAppUrl();
        if (!this.isWriteEndpointConfigured()) {
            this.enqueuePendingSync(payload);
            this.appendSyncLog({
                status: 'queued',
                code,
                patient: title,
                procedure: desc,
                amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: 'محفوظ في قائمة المزامنة — الصق رابط Apps Script للتسميع التلقائي بالشيت'
            });
            return { ok: false, queued: true, booking_code: code };
        }

        try {
            await fetch(webAppUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            });
            if (targetObj) {
                targetObj.sheet_synced = true;
                targetObj.sheet_synced_at = new Date().toISOString();
            }
            this.appendSyncLog({
                status: 'synced',
                code,
                patient: title,
                procedure: desc,
                amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: '✅ تم التسميع المباشر في الورقة1 بشيت جوجل'
            });
            return { ok: true, synced: true, booking_code: code };
        } catch (err) {
            this.enqueuePendingSync(payload);
            this.appendSyncLog({
                status: 'error',
                code,
                patient: title,
                procedure: desc,
                amount,
                actor: payload.actorName,
                time: new Date().toLocaleTimeString('ar-EG'),
                note: 'تعذر الاتصال — محفوظ لإعادة المزامنة: ' + err.message
            });
            return { ok: false, error: err.message, queued: true };
        }
    },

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
            if (typeof Utils !== 'undefined') Utils.showToast('✅ كافة الحالات والمصروفات متزامنة بالفعل مع شيت جوجل', 'success');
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
                    code: item.record.booking_code || 'EXP',
                    patient: item.record.patient_name || item.record.description || 'سجل',
                    procedure: item.record.procedure_notes || 'مصروف',
                    amount: item.record.amount || 0,
                    actor: item.actorName,
                    time: new Date().toLocaleTimeString('ar-EG'),
                    note: '✅ تم دفع السجل المعلق للشيت بنجاح'
                });
            } catch (e) {
                remaining.push(item);
            }
        }

        this.savePendingQueue(remaining);
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تمت مزامنة ${sentCount} سجل مع شيت جوجل بنجاح!`, 'success');
        return { sent: sentCount, remaining: remaining.length };
    },

    enqueuePendingSync(payload) {
        const queue = this.getPendingQueue();
        const key = payload.record && (payload.record.booking_code || payload.record.description);
        const existingIdx = key ? queue.findIndex(q => q.record && (q.record.booking_code === key)) : -1;
        if (existingIdx !== -1) queue[existingIdx] = payload;
        else queue.unshift(payload);
        this.savePendingQueue(queue);
    },

    getPendingQueue() {
        try { const raw = localStorage.getItem(this._k(this.PENDING_QUEUE_KEY)); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    },

    savePendingQueue(queue) {
        try { localStorage.setItem(this._k(this.PENDING_QUEUE_KEY), JSON.stringify(queue)); } catch (e) {}
    },

    getSyncLog() {
        try { const raw = localStorage.getItem(this._k(this.SYNC_LOG_STORAGE_KEY)); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    },

    appendSyncLog(entry) {
        const log = this.getSyncLog();
        log.unshift(entry);
        try { localStorage.setItem(this._k(this.SYNC_LOG_STORAGE_KEY), JSON.stringify(log.slice(0, 50))); } catch (e) {}
    },

    getAppsScriptTemplate() {
        return `// =========================================================================
// كود الربط المزدوج v4.0 بين نظام الوجيه الطبي وشيت جوجل (phyiso vist)
// يربط تلقائياً بين:
// 1. صفحة «حجز المواعيد» (صف 12+، الأعمدة B:M) ← لحجز الكشف والاستشارة والمتابعة والجلسات
// 2. صفحة «الورقة1» (صف 13+، الأعمدة B:P + المصروفات R:U) ← لتأكيد الحجز وسجل الزيارات
// الصقه في: الإضافات (Extensions) -> Apps Script ثم Deploy -> Web App (Anyone)
// =========================================================================
var SPREADSHEET_ID = '${this.SPREADSHEET_ID}';
var VISITS_SHEET_NAME = '${this.SHEET_NAME}';
var BOOKINGS_SHEET_NAME = '${this.BOOKINGS_SHEET_NAME}';
var VISITS_START_ROW = 13;
var BOOKINGS_START_ROW = 12;

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function parseDateValue(dateStr) {
  if (!dateStr) return new Date();
  var m = String(dateStr).match(/(\\d{4})-(\\d{1,2})-(\\d{1,2})/);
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
  var sheet = ss.getSheetByName(BOOKINGS_SHEET_NAME);
  if (!sheet) return { ok: false, error: 'الورقة غير موجودة: ' + BOOKINGS_SHEET_NAME };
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
  if (!timeVal && rec.session_datetime) { var tm = String(rec.session_datetime).match(/(\\d{1,2}:\\d{2})/); if (tm) timeVal = tm[1]; }
  var notesVal = rec.notes || rec.admin_notes || '';
  if (rec.patient_id && notesVal.indexOf(rec.patient_id) === -1) notesVal = 'ID: ' + rec.patient_id + (notesVal ? ' | ' + notesVal : '');
  sheet.getRange(targetRow, 2, 1, 12).setValues([[
    assignedCode, parseDateValue(rec.created_date || rec.date), timeVal || '12:00',
    rec.patient_name || '', rec.patient_phone ? ("'" + rec.patient_phone) : '',
    rec.procedure_name || rec.procedure_notes || 'كشف', normalizeContractLabel(rec.payment_method),
    rec.exam_doctor || rec.doctor_name || '', rec.supervising_doctor || rec.doctor_name || '',
    isConfirmed ? 'مؤكد' : normalizeBookingStatus(rec.status_ar),
    isConfirmed ? 'تم الترحيل للورقة1 ✅' : 'بانتظار التأكيد', notesVal
  ]]);
  sheet.getRange(targetRow, 3).setNumberFormat('yyyy-mm-dd');
  return { ok: true, rowNumber: targetRow, booking_code: assignedCode };
}

function upsertIntoVisitsSheet(ss, rec, actorName, actorRole) {
  var sheet = ss.getSheetByName(VISITS_SHEET_NAME);
  if (!sheet) return { ok: false, error: 'الورقة غير موجودة: ' + VISITS_SHEET_NAME };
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
  return { ok: true, rowNumber: targetRow, booking_code: assignedCode };
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'read';
    if (action === 'ping') {
      return jsonResponse({ ok: true, version: '4.0', spreadsheetName: ss.getName(), hasVisitsSheet: Boolean(ss.getSheetByName(VISITS_SHEET_NAME)), hasBookingsSheet: Boolean(ss.getSheetByName(BOOKINGS_SHEET_NAME)) });
    }
    var sheet = ss.getSheetByName(VISITS_SHEET_NAME);
    var lastRow = sheet ? sheet.getLastRow() : 0;
    var limit = (e && e.parameter && e.parameter.limit) ? parseInt(e.parameter.limit, 10) : 1000;
    var rows = [];
    if (sheet && lastRow >= VISITS_START_ROW) {
      var range = sheet.getRange(VISITS_START_ROW, 2, lastRow - VISITS_START_ROW + 1, 15);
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
    return jsonResponse({ ok: true, version: '4.0', total: rows.length, cases: limit > 0 ? rows.slice(0, limit) : rows });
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
      var vSheet = ss.getSheetByName(VISITS_SHEET_NAME);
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
}`;
    },

    openSyncModal(onAfterSyncCallback) {
        if (!this.canCurrentUserWrite()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ إدارة التكاملات الخارجية متاحة للمدير والمحاسب والريسبشن فقط', 'error');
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

        const isEnabled = this.isIntegrationEnabled();
        const currentSheetId = this.getActiveSpreadsheetId();
        const currentUrl = this.getWebAppUrl();
        const isConfigured = this.isWriteEndpointConfigured();
        const pending = this.getPendingQueue();
        const logs = this.getSyncLog().slice(0, 8);
        const clinic = this.getCachedClinicInfo();

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center text-lg font-black shadow-md">🔌</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">التكامل الاختياري مع Google Sheets — (${clinic.name})</h3>
                            <p class="text-[11px] text-slate-500">إضافة اختيارية (Add-on): النظام يعمل مستقلاً 100% بقاعدة بياناته، ويمكن للعملاء الراغبين تفعيل المزامنة مع شيت جوجل</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-gsheet-sync-modal').classList.add('hidden')" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center">✕</button>
                </div>

                <!-- Master ON/OFF Toggle Card -->
                <div class="p-4 rounded-2xl ${isEnabled ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'} border-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div class="space-y-1">
                        <div class="font-black text-sm ${isEnabled ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}">
                            ${isEnabled ? '🟢 التكامل مع Google Sheets: مفعّل حالياً' : '🔒 الوضع المستقل (Standalone Cloud ERP) — ربط Google Sheets مغلق افتراضياً'}
                        </div>
                        <p class="text-[11px] text-slate-500 dark:text-slate-400">
                            ${isEnabled ? 'يقرأ النظام ويكتب في شيت العميل المحدد أدناه بالإضافة لقاعدة البيانات المحلية.' : 'الوضع الموصى به للعيادات والمراكز: سرعة فورية، خصوصية كاملة، ونسخ احتياطي مشفّر AES-256 بدون الحاجة لـ Google Sheets.'}
                        </p>
                    </div>
                    <button type="button" onclick="SheetsSync.setIntegrationEnabled(${!isEnabled}); SheetsSync.openSyncModal(SheetsSync._modalCallback);"
                        class="btn-press px-4 py-2.5 rounded-xl font-black text-xs shadow-md transition ${isEnabled ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}">
                        ${isEnabled ? '🔒 فصل وإيقاف ربط Google Sheets' : '⚡ تفعيل إضافة Google Sheets'}
                    </button>
                </div>

                ${isEnabled ? `
                <div class="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                        <label class="block font-black text-slate-800 dark:text-slate-200 mb-1">1. رابط أو معرّف شيت العميل (Google Spreadsheet ID أو URL):</label>
                        <input type="text" id="gsheet-custom-id-input" value="${currentSheetId}" placeholder="الصق رابط شيت جوجل أو الـ Spreadsheet ID الخاص بالعميل..." class="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" dir="ltr">
                    </div>
                    <div>
                        <label class="block font-black text-slate-800 dark:text-slate-200 mb-1">2. رابط النشر للكتابة المباشرة (Google Apps Script Web App URL — اختياري):</label>
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="gsheet-webapp-url-input" value="${currentUrl}" placeholder="https://script.google.com/macros/s/AKfycb.../exec" class="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" dir="ltr">
                            <button type="button" onclick="SheetsSync._saveUrlFromModal()" class="btn-press px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm">💾 حفظ الإعدادات</button>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                        <button type="button" onclick="SheetsSync._copyAppsScript()" class="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold transition">📋 نسخ كود Apps Script</button>
                        <button type="button" onclick="SheetsSync._testConnectionFromModal()" class="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition">🔌 اختبار الاتصال</button>
                        <button type="button" onclick="SheetsSync._flushFromModal()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition">📤 مزامنة الطابور (${pending.length})</button>
                        <button type="button" onclick="SheetsSync._pullFromModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition">🔄 سحب البيانات الآن</button>
                        ${this.getActiveSpreadsheetUrl() ? `<a href="${this.getActiveSpreadsheetUrl()}" target="_blank" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold transition">🔗 فتح الشيت ↗</a>` : ''}
                    </div>
                </div>

                <div class="space-y-2">
                    <h4 class="text-xs font-black text-slate-800 dark:text-slate-200">سجل عمليات المزامنة:</h4>
                    <div class="max-h-36 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                        ${logs.length > 0 ? logs.map(l => `
                            <div class="p-2.5 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                                <div>
                                    <span class="font-mono font-bold text-sky-600">${l.code}</span> —
                                    <strong class="text-slate-900 dark:text-white">${l.patient}</strong>
                                    <span class="text-slate-500">(${l.procedure})</span>
                                    <div class="text-[10px] text-slate-400">${l.note} • ${l.actor}</div>
                                </div>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${l.status === 'synced' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
                                    ${l.status === 'synced' ? 'متزامن ✓' : 'بالطابور'}
                                </span>
                            </div>
                        `).join('') : '<div class="p-4 text-center text-slate-400">لا توجد عمليات مسجلة بعد</div>'}
                    </div>
                </div>` : ''}
            </div>
        `;
        this._modalCallback = onAfterSyncCallback || null;
        modal.classList.remove('hidden');
    },

    async _saveUrlFromModal() {
        const sidInput = document.getElementById('gsheet-custom-id-input');
        if (sidInput) this.setCustomSpreadsheetId(sidInput.value);
        const input = document.getElementById('gsheet-webapp-url-input');
        if (!input) return;
        const val = input.value.trim();
        if (val && !val.startsWith('https://script.google.com/macros/s/')) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يجب أن يبدأ الرابط بـ https://script.google.com/macros/s/ وينتهي بـ /exec', 'warning');
            return;
        }
        this.setWebAppUrl(val);
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم حفظ إعدادات التكامل مع Google Sheets بنجاح!', 'success');
        if (val && this.getPendingQueue().length > 0) {
            await this.flushPendingQueue();
        }
        this.openSyncModal(this._modalCallback);
        if (typeof this._modalCallback === 'function') this._modalCallback();
    },

    async _testConnectionFromModal() {
        const url = this.getWebAppUrl();
        if (!url) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ الصق رابط Web App URL أولاً ثم اضغط حفظ وتفعيل', 'warning');
            return;
        }
        try {
            if (typeof Utils !== 'undefined') Utils.showToast('🔌 جاري اختبار الاتصال بصفحتي «حجز المواعيد» و«الورقة1»...', 'info');
            const res = await fetch(`${url}?action=ping&_ts=${Date.now()}`);
            const data = await res.json();
            if (data && data.ok) {
                if (typeof Utils !== 'undefined') {
                    Utils.showToast(`✅ اتصال ناجح (v${data.version || '4.0'})! حجز المواعيد: ${data.hasBookingsSheet ? '✓' : '✕'} | الورقة1: ${data.hasVisitsSheet ? '✓' : '✕'}`, 'success');
                }
            } else {
                if (typeof Utils !== 'undefined') Utils.showToast('⚠️ تم الوصول لكن الكود قديم — انسخ كود v4.0 وأعد النشر (New deployment)', 'warning');
            }
        } catch (err) {
            if (typeof Utils !== 'undefined') Utils.showToast('❌ تعذر التحقق — تأكد أن صلاحية النشر مضبوطة على «Anyone» وأن الرابط ينتهي بـ /exec', 'error');
        }
    },

    _copyAppsScript() {
        const code = this.getAppsScriptTemplate();
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => {
                if (typeof Utils !== 'undefined') Utils.showToast('📋 تم نسخ كود Apps Script v4.0 المزدوج (حجز المواعيد + الورقة1)!', 'success');
            });
        }
    },

    async _flushFromModal() {
        await this.flushPendingQueue();
        this.openSyncModal(this._modalCallback);
        if (typeof this._modalCallback === 'function') this._modalCallback();
    },

    async _pullFromModal() {
        if (typeof Utils !== 'undefined') Utils.showToast('🔄 جاري التحديث الشامل...', 'info');
        const bundle = await this.fetchAllClinicData();
        if (bundle && bundle.cases.length > 0) {
            const apptKey = this._k('alwagih_appointments');
            let local = [];
            try { const raw = localStorage.getItem(apptKey); if (raw) local = JSON.parse(raw); } catch (e) {}
            const localUnsynced = local.filter(a => !a.from_google_sheet && !a.sheet_synced && !String(a.id).startsWith('10'));
            const merged = [...localUnsynced, ...bundle.cases];
            localStorage.setItem(apptKey, JSON.stringify(merged));
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم سحب ${bundle.cases.length} حالة و ${bundle.expenses.length} مصروف و ${bundle.dailyBreakdown.length} يوم مالي!`, 'success');
            if (typeof this._modalCallback === 'function') this._modalCallback(merged, bundle);
        }
        this.openSyncModal(this._modalCallback);
    }
};

if (typeof window !== 'undefined') {
    window.SheetsSync = SheetsSync;
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => {
            SheetsSync.applyClinicBrandingToDOM(SheetsSync.getCachedClinicInfo());
        });
    }
    if (window.addEventListener) {
        window.addEventListener('alwagih_language_changed', () => {
            SheetsSync.applyClinicBrandingToDOM(SheetsSync.getCachedClinicInfo());
        });
    }
}

window.SheetsSync = SheetsSync;
