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

    // الإجراءات الأساسية للعيادة (الأسعار تُدخل يدوياً عند الحجز أو من قائمة الأسعار)
    STANDARD_PROCEDURES: [
        { label: 'كشف', defaultPrice: 0, fromSheet: true },
        { label: 'متابعة', defaultPrice: 0, fromSheet: true },
        { label: 'استشارة', defaultPrice: 0, fromSheet: true },
        { label: 'كشف وجلسة', defaultPrice: 0, fromSheet: true },
        { label: 'جلسة', defaultPrice: 0, fromSheet: true },
        { label: 'متابعة وجلسة', defaultPrice: 0, fromSheet: true },
        { label: 'جلسة ليزر بارد (Laser)', defaultPrice: 0, fromSheet: false },
        { label: 'جلسة موجات تصادمية (Shockwave)', defaultPrice: 0, fromSheet: false },
        { label: 'جلسة تأهيل رياضي وجيم (Rehab Gym)', defaultPrice: 0, fromSheet: false },
        { label: 'جلسة تنبيه كهربائي وألتراساوند (TENS + US)', defaultPrice: 0, fromSheet: false },
        { label: 'جلسة شد فقرات وعلاج يدوي (Manual Therapy)', defaultPrice: 0, fromSheet: false },
        { label: 'جلسة إبر جافة وحجامة طبية (Dry Needling)', defaultPrice: 0, fromSheet: false }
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
        if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
            const y = rawVal.getFullYear();
            const m = String(rawVal.getMonth() + 1).padStart(2, '0');
            const d = String(rawVal.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }
        if (typeof rawVal === 'string' && rawVal.startsWith('Date(')) {
            const nums = rawVal.match(/\d+/g);
            if (nums && nums.length >= 3) {
                const y = nums[0];
                const m = String(parseInt(nums[1], 10) + 1).padStart(2, '0');
                const d = String(parseInt(nums[2], 10)).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }
        }
        // دعم أرقام التواريخ المتسلسلة في إكسل (Excel Serial Date مثل 46380)
        const numVal = (typeof rawVal === 'number') ? rawVal : (/^\d{5}(?:\.\d+)?$/.test(String(formattedVal || rawVal || '').trim()) ? parseFloat(String(formattedVal || rawVal).trim()) : NaN);
        if (!isNaN(numVal) && numVal >= 25569 && numVal <= 73050) {
            const dt = new Date(Math.round((numVal - 25569) * 86400 * 1000));
            if (!isNaN(dt.getTime())) {
                const y = dt.getUTCFullYear();
                const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
                const d = String(dt.getUTCDate()).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }
        }

        let str = String(formattedVal || rawVal || '').trim();
        if (!str) return '';
        const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
        str = str.replace(/[٠-٩]/g, d => String(arabicDigits.indexOf(d)));

        const isoMatch = str.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
        if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
        const dmyMatch = str.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
        if (dmyMatch) {
            let yr = dmyMatch[3];
            if (yr.length === 2) yr = '20' + yr;
            let p1 = parseInt(dmyMatch[1], 10);
            let p2 = parseInt(dmyMatch[2], 10);
            // في مصر والخليج الصيغة القياسية DD/MM/YYYY؛ لو الشهر > 12 نبدل تلقائياً
            let day = p1, mon = p2;
            if (mon > 12 && day <= 12) { const tmp = day; day = mon; mon = tmp; }
            if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
                return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            }
        }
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
                defaultPrice: 0,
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
        const rawC = localStorage.getItem(this._k('alwagih_appointments'));
        try {
            if (rawC) cases = JSON.parse(rawC) || [];
        } catch (e) {}

        let expenses = [];
        const rawE = localStorage.getItem(this._k('alwagih_local_expenses'));
        try {
            if (rawE) expenses = JSON.parse(rawE) || [];
        } catch (e) {}

        // استبعاد أي مصروفات أو إيرادات تم مسحها معتمداً
        try {
            const delExp = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_expenses_v1')) || '[]'));
            if (delExp.size) expenses = expenses.filter(e => !delExp.has(String(e.id)));
            const delVis = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_visits_v1')) || '[]'));
            if (delVis.size) cases = cases.filter(c => !delVis.has(String(c.id)) && !delVis.has(String(c.booking_code || '')));
        } catch (e) {}

        // محرك الحسابات الدقيق بالقرش الصحيح (صفر أخطاء حسابية + حساب دقيق لرصيد الخزنة)
        const fin = this.computeExactFinancialSummary(cases, expenses);
        const activeCases = cases.filter(c => c.status !== 'cancelled' && c.status !== 'voided');
        const dailyBreakdown = fin.dailyBreakdown;
        const todayStr = new Date().toISOString().split('T')[0];
        const todayRow = dailyBreakdown.find(d => d.date === todayStr)
            || dailyBreakdown[0]
            || { date: todayStr, revenue: 0, collected: 0, expenses: 0, net: 0 };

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
            topExpMap[k] = this._fromCents(this._toCents(topExpMap[k] || 0) + this._toCents(e.amount || 0));
        });

        const kpis = fin.kpis;

        const procedures = this.extractProceduresFromCases(activeCases);
        const bundle = {
            clinicInfo,
            cases,
            scheduledBookings: cases.filter(c => c.status === 'pending'),
            expenses,
            procedures,
            kpis,
            financialSummary: fin,
            dailyBreakdown,
            weeklyBreakdown: fin.weeklyBreakdown,
            monthlyBreakdown: fin.monthlyBreakdown,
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
    },

    // =========================================================================
    // الصلاحية الشاملة لمدير العيادات ومدير الحسابات: تعديل ومسح المصروفات والإيرادات في كل يوزر
    // =========================================================================
    canManageFinancials() {
        if (typeof Auth === 'undefined') return false;
        if (typeof Auth.isClinicManagerMaster === 'function' && Auth.isClinicManagerMaster()) return true;
        const p = typeof Auth.getCurrentProfile === 'function' ? Auth.getCurrentProfile() : null;
        return Boolean(p && ['admin', 'superadmin', 'branch_manager', 'accountant'].includes(p.role));
    },

    _notifyFinancialsChanged() {
        try { window.dispatchEvent(new CustomEvent('alwagih_financials_updated')); } catch (e) {}
        if (typeof AccountantApp !== 'undefined' && typeof AccountantApp.loadFinancialData === 'function') {
            AccountantApp.loadFinancialData(false);
        }
        if (typeof ClinicAdminApp !== 'undefined' && typeof ClinicAdminApp.loadLiveGoogleSheetPanel === 'function') {
            ClinicAdminApp.loadLiveGoogleSheetPanel(false);
        }
        if (typeof ReceptionistApp !== 'undefined' && typeof ReceptionistApp.getStoredAppointments === 'function') {
            ReceptionistApp.appointments = ReceptionistApp.applyVisitOverridesAndDeletions(ReceptionistApp.getStoredAppointments());
            ReceptionistApp.renderAppointmentsTable();
            ReceptionistApp.renderWeeklyClinicsWorkspace();
            ReceptionistApp.renderBookingPipeline();
            ReceptionistApp.updateShiftSummaryKPIs();
        }
    },

    getAllExpenses() {
        const expKey = this._k('alwagih_local_expenses');
        let list = [];
        try { list = JSON.parse(localStorage.getItem(expKey) || '[]') || []; } catch (e) { list = []; }
        let delSet = new Set();
        try { delSet = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_expenses_v1')) || '[]')); } catch (e) {}
        let normalized = false;
        list = list.map((e, i) => {
            if (!e.id) { normalized = true; return { ...e, id: 'exp_auto_' + i + '_' + Date.now() }; }
            return e;
        }).filter(e => !delSet.has(String(e.id)));
        if (normalized) {
            try { localStorage.setItem(expKey, JSON.stringify(list)); } catch (e) {}
        }
        return list;
    },

    updateExpense(expenseId, { date, description, amount, notes }) {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ تعديل المصروفات متاح فقط لمدير العيادات ومدير الحسابات', 'error');
            return false;
        }
        const expKey = this._k('alwagih_local_expenses');
        const list = this.getAllExpenses();
        const idx = list.findIndex(e => String(e.id) === String(expenseId));
        if (idx === -1) return false;
        const prev = { ...list[idx] };
        list[idx] = {
            ...list[idx],
            date: date || list[idx].date || new Date().toISOString().split('T')[0],
            description: String(description || list[idx].description || '').trim(),
            amount: Math.max(0, Number(amount ?? list[idx].amount ?? 0)),
            notes: notes !== undefined ? String(notes).trim() : (list[idx].notes || '')
        };
        try { localStorage.setItem(expKey, JSON.stringify(list)); } catch (e) {}
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'expense_edit',
                entity: 'expense',
                entityId: String(expenseId),
                summary: `تعديل مصروف: ${prev.description} (${prev.amount} ج.م) ← ${list[idx].description} (${list[idx].amount} ج.م)`
            });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تعديل المصروف (${list[idx].description}) بنجاح!`, 'success');
        return true;
    },

    deleteExpense(expenseId, skipConfirm = false) {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ مسح المصروفات متاح فقط لمدير العيادات ومدير الحسابات', 'error');
            return false;
        }
        const expKey = this._k('alwagih_local_expenses');
        const list = this.getAllExpenses();
        const target = list.find(e => String(e.id) === String(expenseId));
        if (!target) return false;
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`تأكيد مسح المصروف «${target.description}» (${target.amount} ج.م) نهائياً؟`)) return false;

        const next = list.filter(e => String(e.id) !== String(expenseId));
        try {
            localStorage.setItem(expKey, JSON.stringify(next));
            const delKey = this._k('alwagih_deleted_expenses_v1');
            const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
            delSet.add(String(expenseId));
            localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
        } catch (e) {}

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'expense_delete',
                entity: 'expense',
                entityId: String(expenseId),
                summary: `مسح مصروف نهائياً: ${target.description} (${target.amount} ج.م)`
            });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم مسح المصروف (${target.description}) نهائياً`, 'info');
        return true;
    },

    clearAllExpenses(skipConfirm = false) {
        if (!this.canManageFinancials()) return false;
        const list = this.getAllExpenses();
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح جميع المصروفات (${list.length} بند) في هذا الفرع نهائياً؟`)) return false;
        try {
            const delKey = this._k('alwagih_deleted_expenses_v1');
            const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
            list.forEach(e => delSet.add(String(e.id)));
            localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
            localStorage.setItem(this._k('alwagih_local_expenses'), '[]');
        } catch (e) {}
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'expense_clear_all', entity: 'expense', entityId: 'all', summary: `مسح جميع مصروفات الفرع (${list.length} بند)` });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح جميع المصروفات بنجاح', 'info');
        return true;
    },

    getAllRevenues() {
        const apptKey = this._k('alwagih_appointments');
        let list = [];
        try { list = JSON.parse(localStorage.getItem(apptKey) || '[]') || []; } catch (e) { list = []; }
        let delSet = new Set();
        try { delSet = new Set(JSON.parse(localStorage.getItem(this._k('alwagih_deleted_visits_v1')) || '[]')); } catch (e) {}

        const merged = [];
        const seen = new Set();
        const pushRec = (rec) => {
            if (!rec) return;
            const idStr = String(rec.id || '');
            const codeStr = String(rec.booking_code || '');
            if ((idStr && delSet.has(idStr)) || (codeStr && delSet.has(codeStr))) return;
            const k = codeStr ? ('c:' + codeStr.toLowerCase()) : ('id:' + idStr.toLowerCase());
            if (k && k !== 'id:' && seen.has(k)) return;
            if (k && k !== 'id:') seen.add(k);
            merged.push(rec);
        };

        (Array.isArray(list) ? list : []).forEach(pushRec);

        // دمج إيرادات المعمل (LIS) والأشعة (RIS) والصيدلية (POS) تلقائياً في الإجماليات المالية والخزنة
        const readArr = (base) => {
            try {
                const raw = localStorage.getItem(this._k(base)) || localStorage.getItem(base);
                const p = raw ? JSON.parse(raw) : [];
                return Array.isArray(p) ? p : [];
            } catch (e) { return []; }
        };

        readArr('alwagih_lab_orders').forEach((o, i) => {
            const amt = Number(o.total_price ?? o.amount ?? o.price ?? 0);
            const paid = Number(o.paid_amount ?? o.patient_paid_amount ?? 0);
            if (amt <= 0 && paid <= 0) return;
            pushRec({
                id: o.id || `lab_${i}`,
                booking_code: o.sample_code || o.order_code || o.id || `LAB-${i + 1}`,
                date: String(o.date || o.order_date || o.created_at || new Date().toISOString()).slice(0, 10),
                patient_name: o.patient_name || 'مريض معمل',
                doctor_name: o.referring_doctor || o.doctor_name || 'معمل التحاليل',
                procedure_name: Array.isArray(o.tests) ? o.tests.map(t => t.name || t).join(' + ') : (o.test_name || 'تحاليل معمل'),
                amount: amt,
                patient_paid_amount: paid,
                company_claim_amount: Number(o.company_claim || 0),
                payment_type: Number(o.company_claim || 0) > 0 ? 'corporate' : 'cash',
                payment_method_label: o.payment_method || 'كاش',
                status: paid > 0 ? 'confirmed' : (o.status || 'pending'),
                source_dept: 'lab'
            });
        });

        readArr('alwagih_rad_orders').forEach((o, i) => {
            const amt = Number(o.total_price ?? o.amount ?? o.price ?? 0);
            const paid = Number(o.paid_amount ?? o.patient_paid_amount ?? 0);
            if (amt <= 0 && paid <= 0) return;
            pushRec({
                id: o.id || `rad_${i}`,
                booking_code: o.order_code || o.id || `RAD-${i + 1}`,
                date: String(o.date || o.order_date || o.created_at || new Date().toISOString()).slice(0, 10),
                patient_name: o.patient_name || 'مريض أشعة',
                doctor_name: o.referring_doctor || o.radiologist || 'الأشعة التشخيصية',
                procedure_name: o.exam_name || o.study_name || 'فحص أشعة',
                amount: amt,
                patient_paid_amount: paid,
                company_claim_amount: Number(o.company_claim || 0),
                payment_type: Number(o.company_claim || 0) > 0 ? 'corporate' : 'cash',
                payment_method_label: o.payment_method || 'كاش',
                status: paid > 0 ? 'confirmed' : (o.status || 'pending'),
                source_dept: 'radiology'
            });
        });

        readArr('alwagih_pharmacy_sales').forEach((s, i) => {
            const amt = Number(s.total ?? s.amount ?? s.grand_total ?? 0);
            if (amt <= 0) return;
            pushRec({
                id: s.id || `ph_${i}`,
                booking_code: s.invoice_no || s.id || `PH-${i + 1}`,
                date: String(s.date || s.created_at || new Date().toISOString()).slice(0, 10),
                patient_name: s.patient_name || s.customer_name || 'عميل صيدلية',
                doctor_name: s.pharmacist || 'الصيدلية POS',
                procedure_name: s.items_summary || s.drug_name || 'صرف أدوية صيدلية',
                amount: amt,
                patient_paid_amount: Number(s.paid ?? amt),
                company_claim_amount: Number(s.company_claim || 0),
                payment_type: 'cash',
                payment_method_label: s.payment_method || 'كاش',
                status: 'completed',
                source_dept: 'pharmacy'
            });
        });

        return merged;
    },

    updateRevenueRecord(recordId, updates = {}) {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ تعديل الإيرادات متاح فقط لمدير العيادات ومدير الحسابات', 'error');
            return false;
        }
        const apptKey = this._k('alwagih_appointments');
        const list = this.getAllRevenues();
        const idx = list.findIndex(a => String(a.id) === String(recordId) || String(a.booking_code) === String(recordId));
        if (idx === -1) return false;
        const prev = { ...list[idx] };
        const amt = updates.amount !== undefined ? Math.max(0, Number(updates.amount)) : Number(prev.amount || 0);
        const paid = updates.patient_paid_amount !== undefined ? Math.max(0, Number(updates.patient_paid_amount)) : Number(prev.patient_paid_amount ?? amt);
        const payMethod = updates.payment_method_label || prev.payment_method_label || 'كاش';
        const isCorp = payMethod.includes('تعاقد');

        list[idx] = {
            ...prev,
            patient_name: updates.patient_name !== undefined ? String(updates.patient_name).trim() : prev.patient_name,
            doctor_name: updates.doctor_name !== undefined ? String(updates.doctor_name).trim() : (prev.doctor_name || prev.exam_doctor),
            exam_doctor: updates.doctor_name !== undefined ? String(updates.doctor_name).trim() : (prev.exam_doctor || prev.doctor_name),
            procedure_name: updates.procedure_name !== undefined ? String(updates.procedure_name).trim() : prev.procedure_name,
            date: updates.date !== undefined ? String(updates.date).trim() : prev.date,
            amount: amt,
            patient_paid_amount: paid,
            payment_method_label: payMethod,
            payment_type: isCorp ? 'corporate' : 'cash',
            remaining_balance: isCorp ? 0 : Math.max(0, amt - paid),
            company_claim_amount: isCorp ? Math.max(0, amt - paid) : 0,
            status: updates.status || prev.status
        };
        try {
            localStorage.setItem(apptKey, JSON.stringify(list));
            const ovKey = this._k('alwagih_visit_overrides_v1');
            const ov = JSON.parse(localStorage.getItem(ovKey) || '{}') || {};
            ov[String(list[idx].id)] = { ...list[idx] };
            if (list[idx].booking_code) ov[String(list[idx].booking_code)] = { ...list[idx] };
            localStorage.setItem(ovKey, JSON.stringify(ov));
        } catch (e) {}

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'revenue_edit',
                entity: 'revenue',
                entityId: String(list[idx].booking_code || list[idx].id),
                summary: `تعديل إيراد (${list[idx].patient_name}): ${prev.procedure_name || ''} (${prev.amount || 0} ج.م) ← ${list[idx].procedure_name || ''} (${amt} ج.م • مدفوع: ${paid} ج.م)`
            });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تعديل الإيراد (${list[idx].patient_name}) بنجاح!`, 'success');
        return true;
    },

    deleteRevenueRecord(recordId, skipConfirm = false) {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ مسح الإيرادات متاح فقط لمدير العيادات ومدير الحسابات', 'error');
            return false;
        }
        const apptKey = this._k('alwagih_appointments');
        const list = this.getAllRevenues();
        const target = list.find(a => String(a.id) === String(recordId) || String(a.booking_code) === String(recordId));
        if (!target) return false;
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`تأكيد مسح الإيراد / الزيارة «${target.patient_name}» (${target.amount || 0} ج.م) نهائياً؟`)) return false;

        const next = list.filter(a => a !== target);
        try {
            localStorage.setItem(apptKey, JSON.stringify(next));
            const delKey = this._k('alwagih_deleted_visits_v1');
            const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
            if (target.id) delSet.add(String(target.id));
            if (target.booking_code) delSet.add(String(target.booking_code));
            localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
        } catch (e) {}

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'revenue_delete',
                entity: 'revenue',
                entityId: String(target.booking_code || target.id),
                summary: `مسح إيراد نهائياً: ${target.patient_name} — ${target.procedure_name || ''} (${target.amount || 0} ج.م)`
            });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`🗑️ تم مسح الإيراد (${target.patient_name}) نهائياً`, 'info');
        return true;
    },

    clearAllRevenues(skipConfirm = false) {
        if (!this.canManageFinancials()) return false;
        const list = this.getAllRevenues();
        if (!skipConfirm && typeof confirm === 'function' && !confirm(`⚠️ تأكيد مسح جميع الإيرادات والحجوزات (${list.length} سجل) في هذا الفرع نهائياً؟`)) return false;
        try {
            const delKey = this._k('alwagih_deleted_visits_v1');
            const delSet = new Set(JSON.parse(localStorage.getItem(delKey) || '[]'));
            list.forEach(a => { if (a.id) delSet.add(String(a.id)); if (a.booking_code) delSet.add(String(a.booking_code)); });
            localStorage.setItem(delKey, JSON.stringify(Array.from(delSet)));
            localStorage.setItem(this._k('alwagih_appointments'), '[]');
            localStorage.setItem(this._k('alwagih_monthly_claims_v1'), '[]');
        } catch (e) {}
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({ action: 'revenue_clear_all', entity: 'revenue', entityId: 'all', summary: `مسح جميع إيرادات وحجوزات الفرع (${list.length} سجل)` });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast('🗑️ تم مسح جميع الإيرادات بنجاح', 'info');
        return true;
    },

    openEditExpenseModal(expenseId, onSaved) {
        if (!this.canManageFinancials()) return;
        const exp = this.getAllExpenses().find(e => String(e.id) === String(expenseId));
        if (!exp) return;
        this._onFinSavedCb = onSaved || null;
        document.getElementById('alwagih-edit-expense-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-edit-expense-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border border-rose-300 dark:border-rose-800 shadow-2xl space-y-3 text-xs text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-rose-700 dark:text-rose-300">✏️ تعديل بند المصروف</h3>
                    <button type="button" onclick="document.getElementById('alwagih-edit-expense-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="space-y-2.5">
                    <div><label class="block font-bold mb-1">التاريخ</label><input type="date" id="ss-ee-date" value="${exp.date || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"></div>
                    <div><label class="block font-bold mb-1">بيان المصروف *</label><input type="text" id="ss-ee-desc" value="${String(exp.description || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></div>
                    <div><label class="block font-bold mb-1">المبلغ (ج.م) *</label><input type="number" id="ss-ee-amt" min="0" value="${Number(exp.amount || 0)}" class="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-950 font-mono font-black text-rose-700"></div>
                    <div><label class="block font-bold mb-1">ملاحظات / القسم</label><input type="text" id="ss-ee-notes" value="${String(exp.notes || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"></div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="SheetsSync._submitEditExpense('${String(exp.id).replace(/'/g, "\\'")}')" class="btn-press px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow">💾 حفظ التعديل</button>
                    <button type="button" onclick="document.getElementById('alwagih-edit-expense-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _submitEditExpense(expenseId) {
        const ok = this.updateExpense(expenseId, {
            date: document.getElementById('ss-ee-date')?.value || '',
            description: document.getElementById('ss-ee-desc')?.value || '',
            amount: Number(document.getElementById('ss-ee-amt')?.value || 0),
            notes: document.getElementById('ss-ee-notes')?.value || ''
        });
        if (ok) {
            document.getElementById('alwagih-edit-expense-modal')?.remove();
            if (typeof this._onFinSavedCb === 'function') this._onFinSavedCb();
            if (document.getElementById('alwagih-fin-ctrl-modal')) this._renderFinControlBody();
        }
    },

    openEditRevenueModal(recordId, onSaved) {
        if (!this.canManageFinancials()) return;
        const rec = this.getAllRevenues().find(a => String(a.id) === String(recordId) || String(a.booking_code) === String(recordId));
        if (!rec) return;
        this._onFinSavedCb = onSaved || null;
        document.getElementById('alwagih-edit-revenue-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-edit-revenue-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-5 border border-emerald-300 dark:border-emerald-800 shadow-2xl space-y-3 text-xs text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 class="text-sm font-black text-emerald-700 dark:text-emerald-300">✏️ تعديل سجل الإيراد (${rec.booking_code || rec.id})</h3>
                    <button type="button" onclick="document.getElementById('alwagih-edit-revenue-modal')?.remove()" class="text-slate-400 font-bold">✕</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div><label class="block font-bold mb-1">اسم المريض</label><input type="text" id="ss-er-name" value="${String(rec.patient_name || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></div>
                    <div><label class="block font-bold mb-1">الطبيب</label><input type="text" id="ss-er-doc" value="${String(rec.exam_doctor || rec.doctor_name || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"></div>
                    <div><label class="block font-bold mb-1">الإجراء / الخدمة</label><input type="text" id="ss-er-proc" value="${String(rec.procedure_name || '').replace(/"/g, '&quot;')}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"></div>
                    <div><label class="block font-bold mb-1">التاريخ</label><input type="date" id="ss-er-date" value="${rec.date || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"></div>
                    <div><label class="block font-bold mb-1">إجمالي القيمة (ج.م)</label><input type="number" id="ss-er-amt" min="0" value="${Number(rec.amount || 0)}" class="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-950 font-mono font-black"></div>
                    <div><label class="block font-bold mb-1">المدفوع فعلياً (ج.م)</label><input type="number" id="ss-er-paid" min="0" value="${Number(rec.patient_paid_amount ?? rec.amount ?? 0)}" class="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-950 font-mono font-black text-emerald-700"></div>
                    <div>
                        <label class="block font-bold mb-1">طريقة الدفع</label>
                        <select id="ss-er-pay" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="كاش" ${(rec.payment_method_label || 'كاش') === 'كاش' ? 'selected' : ''}>💵 كاش</option>
                            <option value="فيزا" ${(rec.payment_method_label || '').includes('فيزا') ? 'selected' : ''}>💳 فيزا</option>
                            <option value="فودافون كاش / إنستاباي" ${(rec.payment_method_label || '').includes('فودافون') || (rec.payment_method_label || '').includes('إنستا') ? 'selected' : ''}>📱 فودافون كاش / إنستاباي</option>
                            <option value="تعاقد" ${rec.payment_type === 'corporate' ? 'selected' : ''}>🏢 تعاقد شركة / تأمين</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">الحالة</label>
                        <select id="ss-er-st" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="pending" ${rec.status === 'pending' ? 'selected' : ''}>قيد الانتظار</option>
                            <option value="confirmed" ${rec.status === 'confirmed' ? 'selected' : ''}>مؤكد</option>
                            <option value="completed" ${rec.status === 'completed' ? 'selected' : ''}>مكتمل</option>
                            <option value="cancelled" ${rec.status === 'cancelled' ? 'selected' : ''}>ملغى</option>
                        </select>
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="SheetsSync._submitEditRevenue('${String(rec.id).replace(/'/g, "\\'")}')" class="btn-press px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow">💾 حفظ التعديل</button>
                    <button type="button" onclick="document.getElementById('alwagih-edit-revenue-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _submitEditRevenue(recordId) {
        const ok = this.updateRevenueRecord(recordId, {
            patient_name: document.getElementById('ss-er-name')?.value || '',
            doctor_name: document.getElementById('ss-er-doc')?.value || '',
            procedure_name: document.getElementById('ss-er-proc')?.value || '',
            date: document.getElementById('ss-er-date')?.value || '',
            amount: Number(document.getElementById('ss-er-amt')?.value || 0),
            patient_paid_amount: Number(document.getElementById('ss-er-paid')?.value || 0),
            payment_method_label: document.getElementById('ss-er-pay')?.value || 'كاش',
            status: document.getElementById('ss-er-st')?.value || 'confirmed'
        });
        if (ok) {
            document.getElementById('alwagih-edit-revenue-modal')?.remove();
            if (typeof this._onFinSavedCb === 'function') this._onFinSavedCb();
            if (document.getElementById('alwagih-fin-ctrl-modal')) this._renderFinControlBody();
        }
    },

    _finCtrlTab: 'revenues',

    openFinancialControlModal(initialTab = 'revenues') {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ مركز تعديل ومسح الإيرادات والمصروفات متاح حصرياً لمدير العيادات ومدير الحسابات', 'error');
            return;
        }
        this._finCtrlTab = initialTab === 'expenses' ? 'expenses' : 'revenues';
        document.getElementById('alwagih-fin-ctrl-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-fin-ctrl-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col max-h-[92vh] text-xs text-slate-800 dark:text-slate-100 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-rose-600 text-white flex items-center justify-center text-xl shadow-md">💼</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">مركز إدارة وتعديل ومسح الإيرادات والمصروفات (في كل اليوزرات)</h3>
                            <p class="text-[11px] text-slate-500">صلاحية حصرية لمدير العيادات ومدير الحسابات — أي تعديل أو مسح يسمّع لحظياً في جميع الشاشات ويُوثّق في سجل التدقيق</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-fin-ctrl-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div id="fin-ctrl-kpis" class="grid grid-cols-3 gap-2.5 shrink-0"></div>

                <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div class="flex items-center gap-2">
                        <button type="button" id="fin-ctrl-tab-revenues" onclick="SheetsSync._finCtrlTab='revenues'; SheetsSync._renderFinControlBody();" class="btn-press px-4 py-2 rounded-xl font-black">💰 جميع الإيرادات (كل اليوزرات)</button>
                        <button type="button" id="fin-ctrl-tab-expenses" onclick="SheetsSync._finCtrlTab='expenses'; SheetsSync._renderFinControlBody();" class="btn-press px-4 py-2 rounded-xl font-black">💸 جميع المصروفات (كل اليوزرات)</button>
                    </div>
                    <input type="text" id="fin-ctrl-search" oninput="SheetsSync._renderFinControlBody()" placeholder="🔍 ابحث بالاسم أو الإجراء أو البيان أو التاريخ..." class="w-full sm:w-72 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                </div>

                <div id="fin-ctrl-body" class="flex-1 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderFinControlBody();
    },

    // =========================================================================
    // محرك الحسابات المالية الدقيقة بالقرش الصحيح (Zero-Error Accounting & Treasury Engine)
    // + استيراد شيتات إكسل شغل الشهر (الإيرادات) والمصروفات مع تسميع فوري بكل شاشات النظام
    // =========================================================================
    _toCents(val) {
        const n = typeof val === 'number' && !isNaN(val) ? val : this.parseArabicNumber(val);
        return Math.round((Number(n) || 0) * 100);
    },

    _fromCents(cents) {
        return Math.round(Number(cents) || 0) / 100;
    },

    getOpeningTreasuryBalance() {
        try {
            const raw = localStorage.getItem(this._k('alwagih_treasury_opening_v1'));
            if (!raw) return 0;
            const parsed = JSON.parse(raw);
            return this._fromCents(this._toCents(parsed.amount || 0));
        } catch (e) {
            return 0;
        }
    },

    getOpeningTreasuryMeta() {
        try {
            const raw = localStorage.getItem(this._k('alwagih_treasury_opening_v1'));
            if (raw) return JSON.parse(raw);
        } catch (e) {}
        return { amount: 0, note: '', updatedAt: '' };
    },

    setOpeningTreasuryBalance(amount, note = '') {
        if (!this.canManageFinancials()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ تعديل الرصيد الافتتاحي للخزنة متاح فقط لمدير العيادات ومدير الحسابات', 'error');
            return false;
        }
        const cleanAmt = this._fromCents(this._toCents(amount));
        const meta = {
            amount: cleanAmt,
            note: String(note || '').trim(),
            updatedAt: new Date().toISOString()
        };
        try {
            localStorage.setItem(this._k('alwagih_treasury_opening_v1'), JSON.stringify(meta));
        } catch (e) {}
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'treasury_opening_set',
                entity: 'treasury',
                entityId: 'opening_balance',
                summary: `ضبط الرصيد الافتتاحي للخزنة: ${cleanAmt.toLocaleString()} ج.م${meta.note ? ' — ' + meta.note : ''}`
            });
        }
        this._notifyFinancialsChanged();
        if (typeof Utils !== 'undefined') Utils.showToast(`🏦 تم حفظ الرصيد الافتتاحي للخزنة (${cleanAmt.toLocaleString()} ج.م) وتحديث كل الشاشات!`, 'success');
        return true;
    },

    /**
     * الحساب الموحد الدقيق لكل الإيرادات والمصروفات وصافي الربح ورصيد الخزنة (بالقرش الصحيح بدون أخطاء عشرية)
     */
    computeExactFinancialSummary(casesInput = null, expensesInput = null) {
        const cases = Array.isArray(casesInput) ? casesInput : this.getAllRevenues();
        const expenses = Array.isArray(expensesInput) ? expensesInput : this.getAllExpenses();

        let grossC = 0;
        let discC = 0;
        let refC = 0;
        let cashPaidC = 0;
        let visaPaidC = 0;
        let walletPaidC = 0;
        let remC = 0;
        let corpClaimC = 0;
        let vatC = 0;
        let activeCount = 0;
        let confirmedCount = 0;
        let pendingCount = 0;

        const dailyMap = {};
        const weeklyMap = {};
        const monthlyMap = {};
        const getWeekKey = (isoDate) => {
            try {
                const parts = String(isoDate || '').slice(0, 10).split('-').map(Number);
                if (parts.length !== 3 || !parts[0]) return { key: '0000-W00', label: isoDate };
                const dt = new Date(parts[0], parts[1] - 1, parts[2]);
                // أسبوع العمل الطبي (السبت ← الجمعة)
                const diffToSat = (dt.getDay() + 1) % 7;
                const sat = new Date(dt);
                sat.setDate(dt.getDate() - diffToSat);
                const fri = new Date(sat);
                fri.setDate(sat.getDate() + 6);
                const fmt = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
                const sStr = fmt(sat), fStr = fmt(fri);
                return { key: sStr, label: `${sStr} ← ${fStr}` };
            } catch (e) { return { key: isoDate, label: isoDate }; }
        };
        const ensureDay = (d) => {
            if (!dailyMap[d]) dailyMap[d] = { date: d, casesCount: 0, revC: 0, colC: 0, expC: 0 };
            return dailyMap[d];
        };
        const ensureWeek = (d) => {
            const wk = getWeekKey(d);
            if (!weeklyMap[wk.key]) weeklyMap[wk.key] = { weekStart: wk.key, weekLabel: wk.label, casesCount: 0, revC: 0, colC: 0, expC: 0, corpC: 0 };
            return weeklyMap[wk.key];
        };
        const ensureMonth = (m) => {
            if (!monthlyMap[m]) monthlyMap[m] = { month: m, casesCount: 0, revC: 0, colC: 0, expC: 0, corpC: 0 };
            return monthlyMap[m];
        };

        for (let i = 0; i < cases.length; i++) {
            const c = cases[i];
            if (!c) continue;
            const st = String(c.status || 'confirmed').toLowerCase();
            const rC = Math.max(0, this._toCents(c.refund_amount || 0));
            refC += rC;
            if (st === 'cancelled' || st === 'canceled' || st === 'voided' || st === 'deleted') continue;

            // تمييز الحجز المعلّق غير المؤكد (Pending) حتى لا يدخل في الخزنة أو الإيراد قبل التأكيد والدفع!
            const explicitPaidRaw = (c.patient_paid_amount !== undefined && c.patient_paid_amount !== null && c.patient_paid_amount !== '')
                ? c.patient_paid_amount
                : ((c.patient_paid !== undefined && c.patient_paid !== null && c.patient_paid !== '') ? c.patient_paid : null);
            const explicitPaidC = explicitPaidRaw !== null ? Math.max(0, this._toCents(explicitPaidRaw)) : null;
            const isPendingUnpaid = ['pending', 'booked', 'scheduled', 'online_pending', 'unconfirmed', 'waiting_confirm', 'حجز', 'معلق'].includes(st)
                && c.is_confirmed !== true
                && !(explicitPaidC !== null && explicitPaidC > 0);
            if (isPendingUnpaid) {
                pendingCount++;
                continue;
            }

            activeCount++;
            confirmedCount++;

            const gC = Math.max(0, this._toCents(c.amount !== undefined ? c.amount : (c.gross_amount || 0)));
            const dC = Math.max(0, Math.min(gC, this._toCents(c.discount_amount || 0)));
            const netCaseC = Math.max(0, gC - dC - rC);
            const isCorp = c.payment_type === 'corporate' || String(c.payment_method_label || '').includes('تعاقد');

            let paidC = 0;
            if (explicitPaidC !== null) {
                paidC = explicitPaidC;
            } else {
                paidC = isCorp ? 0 : Math.max(0, gC - dC);
            }

            let claimC = 0;
            if (isCorp) {
                if (c.company_claim_amount !== undefined && c.company_claim_amount !== null && c.company_claim_amount !== '') {
                    claimC = Math.max(0, this._toCents(c.company_claim_amount));
                } else if (c.company_claim !== undefined && c.company_claim !== null && c.company_claim !== '') {
                    claimC = Math.max(0, this._toCents(c.company_claim));
                } else {
                    claimC = Math.max(0, gC - dC - paidC);
                }
            }

            let caseRemC = 0;
            if (!isCorp) {
                if (c.remaining_balance !== undefined && c.remaining_balance !== null && c.remaining_balance !== '') {
                    caseRemC = Math.max(0, this._toCents(c.remaining_balance));
                } else {
                    caseRemC = Math.max(0, gC - dC - paidC);
                }
            }

            grossC += gC;
            discC += dC;
            corpClaimC += claimC;
            remC += caseRemC;
            if (c.vat_amount !== undefined && c.vat_amount !== null) {
                vatC += Math.max(0, this._toCents(c.vat_amount));
            }

            const payLbl = String(c.payment_method_label || 'كاش').toLowerCase();
            if (payLbl.includes('فيزا') || payLbl.includes('visa') || payLbl.includes('بطاق') || payLbl.includes('بنك') || payLbl.includes('تحويل')) {
                visaPaidC += paidC;
            } else if (payLbl.includes('فودافون') || payLbl.includes('إنستا') || payLbl.includes('انستا') || payLbl.includes('محفظ') || payLbl.includes('instapay') || payLbl.includes('wallet')) {
                walletPaidC += paidC;
            } else {
                cashPaidC += paidC;
            }

            const dateStr = String(c.appointment_date || c.date || new Date().toISOString().split('T')[0]).slice(0, 10);
            const monthStr = /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : new Date().toISOString().slice(0, 7);
            const dRow = ensureDay(dateStr);
            dRow.casesCount++;
            dRow.revC += netCaseC;
            dRow.colC += Math.max(0, paidC - rC);

            const wRow = ensureWeek(dateStr);
            wRow.casesCount++;
            wRow.revC += netCaseC;
            wRow.colC += Math.max(0, paidC - rC);
            wRow.corpC += claimC;

            const mRow = ensureMonth(monthStr);
            mRow.casesCount++;
            mRow.revC += netCaseC;
            mRow.colC += Math.max(0, paidC - rC);
            mRow.corpC += claimC;
        }

        let totalExpC = 0;
        let cashExpC = 0;
        let bankExpC = 0;

        for (let i = 0; i < expenses.length; i++) {
            const e = expenses[i];
            if (!e) continue;
            const amtC = Math.max(0, this._toCents(e.amount || 0));
            totalExpC += amtC;
            const payStr = String(e.payment_method || e.notes || '').toLowerCase();
            if (payStr.includes('بنك') || payStr.includes('تحويل') || payStr.includes('فيزا') || payStr.includes('bank')) {
                bankExpC += amtC;
            } else {
                cashExpC += amtC;
            }

            const dateStr = String(e.date || new Date().toISOString().split('T')[0]).slice(0, 10);
            const monthStr = /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : new Date().toISOString().slice(0, 7);
            ensureDay(dateStr).expC += amtC;
            ensureWeek(dateStr).expC += amtC;
            ensureMonth(monthStr).expC += amtC;
        }

        const openingC = this._toCents(this.getOpeningTreasuryBalance());
        const netRevC = Math.max(0, grossC - discC - refC);
        const electronicPaidC = visaPaidC + walletPaidC;
        const totalCollectedC = cashPaidC + electronicPaidC - refC;
        const netProfitC = netRevC - totalExpC;
        const treasuryCashC = openingC + cashPaidC - refC - cashExpC;
        const treasuryTotalC = openingC + totalCollectedC - totalExpC;

        const dailyBreakdown = Object.values(dailyMap)
            .map(r => ({
                date: r.date,
                casesCount: r.casesCount || 0,
                revenue: this._fromCents(r.revC),
                collected: this._fromCents(r.colC),
                expenses: this._fromCents(r.expC),
                net: this._fromCents(r.revC - r.expC)
            }))
            .sort((a, b) => b.date.localeCompare(a.date));

        const weeklyBreakdown = Object.values(weeklyMap)
            .map(r => ({
                weekStart: r.weekStart,
                weekLabel: r.weekLabel,
                casesCount: r.casesCount,
                revenue: this._fromCents(r.revC),
                collected: this._fromCents(r.colC),
                expenses: this._fromCents(r.expC),
                net: this._fromCents(r.revC - r.expC),
                corporateClaims: this._fromCents(r.corpC)
            }))
            .sort((a, b) => b.weekStart.localeCompare(a.weekStart));

        const monthlyBreakdown = Object.values(monthlyMap)
            .map(r => ({
                month: r.month,
                casesCount: r.casesCount,
                revenue: this._fromCents(r.revC),
                collected: this._fromCents(r.colC),
                expenses: this._fromCents(r.expC),
                net: this._fromCents(r.revC - r.expC),
                corporateClaims: this._fromCents(r.corpC)
            }))
            .sort((a, b) => b.month.localeCompare(a.month));

        const kpis = {
            grossRevenue: this._fromCents(grossC),
            totalDiscounts: this._fromCents(discC),
            totalRefunds: this._fromCents(refC),
            totalVat: this._fromCents(vatC),
            totalRevenue: this._fromCents(netRevC),
            cashCollected: this._fromCents(cashPaidC),
            visaCollected: this._fromCents(visaPaidC),
            walletCollected: this._fromCents(walletPaidC),
            electronicCollected: this._fromCents(electronicPaidC),
            totalCollected: this._fromCents(totalCollectedC),
            totalRemaining: this._fromCents(remC),
            corporateClaims: this._fromCents(corpClaimC),
            totalExpenses: this._fromCents(totalExpC),
            cashExpenses: this._fromCents(cashExpC),
            bankExpenses: this._fromCents(bankExpC),
            openingTreasury: this._fromCents(openingC),
            netProfit: this._fromCents(netProfitC),
            treasuryCashBalance: this._fromCents(treasuryCashC),
            treasuryBalance: this._fromCents(treasuryTotalC),
            totalBookings: activeCount,
            confirmedBookings: confirmedCount,
            pendingBookings: pendingCount,
            avgSessionPrice: activeCount > 0 ? this._fromCents(Math.round(netRevC / activeCount)) : 0
        };

        return { kpis, dailyBreakdown, weeklyBreakdown, monthlyBreakdown };
    },

    /**
     * استيراد شيت إكسل «شغل الشهر والإيرادات» وتسميعه فوراً في كل شاشات النظام (المحاسب + المدير + الريسبشن + سجل المرضى)
     */
    bulkImportRevenues(records = [], opts = {}) {
        if (!Array.isArray(records) || records.length === 0) {
            return { ok: false, added: 0, skipped: 0, totalAmount: 0, error: 'لا توجد صفوف صالحة للاستيراد' };
        }
        const apptKey = this._k('alwagih_appointments');
        let existing = this.getAllRevenues();
        const targetMonths = new Set();
        const prepared = [];
        const patientsBatch = [];
        const baseTs = Date.now();
        let totalAmountC = 0;
        let totalCollectedC = 0;
        let lastSeenDate = '';

        for (let i = 0; i < records.length; i++) {
            const r = records[i];
            if (!r) continue;
            const rawDateNorm = this.normalizeSheetDate(r.date, r.date);
            const isValidIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDateNorm);
            if (isValidIso) lastSeenDate = rawDateNorm;
            const dateStr = isValidIso ? rawDateNorm : (lastSeenDate || new Date().toISOString().split('T')[0]);
            const monthKey = /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : new Date().toISOString().slice(0, 7);
            targetMonths.add(monthKey);

            const amount = Math.max(0, this._fromCents(this._toCents(r.amount || 0)));
            const discount = Math.max(0, Math.min(amount, this._fromCents(this._toCents(r.discount || 0))));
            const refund = Math.max(0, this._fromCents(this._toCents(r.refund || 0)));
            const payLabel = String(r.payment_method_label || 'كاش').trim() || 'كاش';
            const isCorp = Boolean(r.isCorporate) || payLabel.includes('تعاقد') || payLabel.includes('شرك') || payLabel.includes('تأمين') || payLabel.includes('تامين') || Boolean(r.contract_name);

            let paid = 0;
            if (r.paid !== undefined && r.paid !== null && String(r.paid).trim() !== '') {
                paid = Math.max(0, this._fromCents(this._toCents(r.paid)));
            } else {
                paid = isCorp ? 0 : Math.max(0, this._fromCents(this._toCents(amount) - this._toCents(discount)));
            }
            const netAfterDiscC = Math.max(0, this._toCents(amount) - this._toCents(discount));
            const paidC = this._toCents(paid);
            const claim = isCorp ? this._fromCents(Math.max(0, netAfterDiscC - paidC)) : 0;
            const remaining = isCorp ? 0 : this._fromCents(Math.max(0, netAfterDiscC - paidC));

            const patientName = String(r.patient_name || 'حالة إيراد شهري').trim();
            const phone = this.normalizeEgyptPhone(r.patient_phone || '');
            const docName = String(r.doctor_name || 'د. مؤمن البحيري').trim() || 'د. مؤمن البحيري';
            const supDoc = String(r.supervising_doctor || docName).trim() || docName;
            const procName = String(r.procedure_name || 'كشف / جلسة').trim() || 'كشف / جلسة';
            const code = String(r.booking_code || (`XLS-${monthKey.replace('-', '')}-${String(i + 1).padStart(3, '0')}`)).trim();

            const rec = {
                id: `xls_rev_${baseTs}_${i}`,
                booking_code: code,
                date: dateStr,
                time_slot: r.time_slot || '12:00',
                patient_name: patientName,
                patient_phone: phone,
                doctor_name: docName,
                exam_doctor: docName,
                supervising_doctor: supDoc,
                procedure_name: procName,
                procedure_notes: r.notes ? `${procName} | ${r.notes}` : procName,
                amount,
                discount_amount: discount,
                refund_amount: refund,
                payment_type: isCorp ? 'corporate' : 'cash',
                payment_method_label: isCorp ? (r.contract_name ? `تعاقد - ${r.contract_name}` : payLabel) : payLabel,
                contract_name: isCorp ? (r.contract_name || payLabel) : '',
                patient_paid_amount: paid,
                remaining_balance: remaining,
                company_claim_amount: claim,
                status: r.status || 'completed',
                admin_notes: r.notes || `مستورد من شيت شغل الشهر (${monthKey})`,
                imported_from_excel: true,
                import_month: monthKey,
                from_google_sheet: false,
                sheet_synced: false
            };

            prepared.push(rec);
            totalAmountC += Math.max(0, netAfterDiscC - this._toCents(refund));
            totalCollectedC += Math.max(0, paidC - this._toCents(refund));

            if (patientName && patientName !== 'حالة إيراد شهري') {
                patientsBatch.push({
                    name: patientName,
                    phone: phone === '—' ? '' : phone,
                    contract_type: isCorp ? 'company' : 'cash',
                    company_name: isCorp ? (r.contract_name || '') : ''
                });
            }
        }

        if (opts.replaceMonth && targetMonths.size > 0) {
            existing = existing.filter(a => {
                const m = String(a.date || '').slice(0, 7);
                return !targetMonths.has(m);
            });
        }

        const merged = [...prepared, ...existing];
        try {
            localStorage.setItem(apptKey, JSON.stringify(merged));
        } catch (e) {
            return { ok: false, added: 0, error: e.message || 'امتلاء مساحة التخزين بالمتصفح' };
        }

        // مزامنة المرضى المستوردين تلقائياً مع سجل المرضى الموحد
        if (patientsBatch.length > 0 && typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.bulkUpsertPatients === 'function') {
            try { PatientRegistry.bulkUpsertPatients(patientsBatch); } catch (e) {}
        }

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'monthly_revenues_excel_import',
                entity: 'revenue',
                entityId: Array.from(targetMonths).join(',') || 'excel',
                summary: `استيراد شيت شغل الشهر والإيرادات (${prepared.length} حركة • إجمالي: ${this._fromCents(totalAmountC).toLocaleString()} ج.م • محصّل: ${this._fromCents(totalCollectedC).toLocaleString()} ج.م${opts.replaceMonth ? ' — استبدال الشهر' : ''})`
            });
        }

        this._notifyFinancialsChanged();
        return {
            ok: true,
            added: prepared.length,
            totalAmount: this._fromCents(totalAmountC),
            totalCollected: this._fromCents(totalCollectedC),
            months: Array.from(targetMonths),
            summary: this.computeExactFinancialSummary()
        };
    },

    /**
     * استيراد شيت إكسل «المصروفات الشهرية» وتسميعه فوراً في المحاسب ومدير العيادات ورصيد الخزنة
     */
    bulkImportExpenses(records = [], opts = {}) {
        if (!Array.isArray(records) || records.length === 0) {
            return { ok: false, added: 0, totalAmount: 0, error: 'لا توجد صفوف مصروفات صالحة للاستيراد' };
        }
        const expKey = this._k('alwagih_local_expenses');
        let existing = this.getAllExpenses();
        const targetMonths = new Set();
        const prepared = [];
        const baseTs = Date.now();
        let totalExpC = 0;

        for (let i = 0; i < records.length; i++) {
            const r = records[i];
            if (!r) continue;
            const amount = Math.max(0, this._fromCents(this._toCents(r.amount || 0)));
            const desc = String(r.description || '').trim();
            if (!desc || amount <= 0) continue;
            const dateStr = this.normalizeSheetDate(r.date, r.date) || new Date().toISOString().split('T')[0];
            const monthKey = /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : new Date().toISOString().slice(0, 7);
            targetMonths.add(monthKey);

            const payMethod = String(r.payment_method || 'كاش (خزنة)').trim() || 'كاش (خزنة)';
            const notesParts = [];
            if (r.category) notesParts.push(r.category);
            if (r.notes) notesParts.push(r.notes);
            if (!notesParts.length) notesParts.push(`مستورد من شيت المصروفات (${monthKey})`);

            prepared.push({
                id: `xls_exp_${baseTs}_${i}`,
                date: dateStr,
                description: desc,
                amount,
                payment_method: payMethod,
                category: r.category || '',
                notes: notesParts.join(' • '),
                imported_from_excel: true,
                import_month: monthKey,
                from_google_sheet: false
            });
            totalExpC += this._toCents(amount);
        }

        if (prepared.length === 0) {
            return { ok: false, added: 0, totalAmount: 0, error: 'لم يتم العثور على بنود مصروفات بمبالغ أكبر من صفر' };
        }

        if (opts.replaceMonth && targetMonths.size > 0) {
            existing = existing.filter(e => {
                const m = String(e.date || '').slice(0, 7);
                return !targetMonths.has(m);
            });
        }

        const merged = [...prepared, ...existing];
        try {
            localStorage.setItem(expKey, JSON.stringify(merged));
        } catch (e) {
            return { ok: false, added: 0, error: e.message || 'امتلاء مساحة التخزين بالمتصفح' };
        }

        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'monthly_expenses_excel_import',
                entity: 'expense',
                entityId: Array.from(targetMonths).join(',') || 'excel',
                summary: `استيراد شيت المصروفات (${prepared.length} بند • إجمالي: ${this._fromCents(totalExpC).toLocaleString()} ج.م${opts.replaceMonth ? ' — استبدال الشهر' : ''})`
            });
        }

        this._notifyFinancialsChanged();
        return {
            ok: true,
            added: prepared.length,
            totalAmount: this._fromCents(totalExpC),
            months: Array.from(targetMonths),
            summary: this.computeExactFinancialSummary()
        };
    },

    /**
     * نافذة معادلة رصيد الخزنة الفعلي وضبط الرصيد الافتتاحي (للمحاسب ومدير العيادات)
     */
    openTreasurySettingsModal() {
        const fin = this.computeExactFinancialSummary();
        const k = fin.kpis;
        const meta = this.getOpeningTreasuryMeta();
        const canEdit = this.canManageFinancials();

        document.getElementById('alwagih-treasury-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-treasury-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-5 sm:p-6 border-2 border-amber-400 shadow-2xl space-y-4 my-auto text-xs text-slate-800 dark:text-slate-100">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center text-xl shadow">🏦</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">معادلة رصيد الخزنة الفعلي والرصيد الافتتاحي (صفر أخطاء حسابية)</h3>
                            <p class="text-[11px] text-slate-500">تطابق لحظي 100% بين المحاسب ومدير العيادات — محسوب بدقة القرش الصحيح</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-treasury-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <!-- بطاقتان رئيسيتان لرصيد الخزنة -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-slate-900 border-2 border-amber-300 dark:border-amber-700">
                        <div class="text-[11px] font-black text-amber-800 dark:text-amber-300">🏦 إجمالي رصيد الخزنة والبنوك الفعلي</div>
                        <div class="text-2xl font-black font-mono text-amber-900 dark:text-amber-200 mt-1">${k.treasuryBalance.toLocaleString()} ج.م</div>
                        <div class="text-[10px] text-amber-700/80 mt-1">الافتتاحي (${k.openingTreasury.toLocaleString()}) + المحصّل الفعلي (${k.totalCollected.toLocaleString()}) − المصروفات (${k.totalExpenses.toLocaleString()})</div>
                    </div>
                    <div class="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-slate-900 border-2 border-emerald-300 dark:border-emerald-700">
                        <div class="text-[11px] font-black text-emerald-800 dark:text-emerald-300">💵 النقدية الفعلية بالدرج (كاش فقط)</div>
                        <div class="text-2xl font-black font-mono text-emerald-900 dark:text-emerald-200 mt-1">${k.treasuryCashBalance.toLocaleString()} ج.م</div>
                        <div class="text-[10px] text-emerald-700/80 mt-1">💳 فيزا: ${k.visaCollected.toLocaleString()} ج.م • 📱 إنستاباي/محفظة: ${k.walletCollected.toLocaleString()} ج.م</div>
                    </div>
                </div>

                <!-- جدول المطابقة التفصيلي -->
                <div class="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <table class="w-full text-right text-xs">
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            <tr class="bg-slate-50 dark:bg-slate-950"><td class="p-2.5 font-bold">1. الرصيد الافتتاحي للخزنة (عهدة البداية)</td><td class="p-2.5 font-mono font-black text-left text-slate-900 dark:text-white">+${k.openingTreasury.toLocaleString()} ج.م</td></tr>
                            <tr><td class="p-2.5 font-bold text-emerald-700">2. إجمالي الإيرادات الصافية (${k.totalBookings} حركة بعد الخصم ${k.totalDiscounts.toLocaleString()} والمرتجع ${k.totalRefunds.toLocaleString()})</td><td class="p-2.5 font-mono font-bold text-left text-emerald-700">${k.totalRevenue.toLocaleString()} ج.م</td></tr>
                            <tr class="bg-emerald-50/40 dark:bg-emerald-950/20"><td class="p-2.5 font-black text-emerald-800 dark:text-emerald-300">3. المحصّل الفعلي داخل الخزنة والبنوك (كاش ${k.cashCollected.toLocaleString()} + فيزا ${k.visaCollected.toLocaleString()} + محفظة ${k.walletCollected.toLocaleString()} − مرتجع ${k.totalRefunds.toLocaleString()})</td><td class="p-2.5 font-mono font-black text-left text-emerald-800 dark:text-emerald-300">+${k.totalCollected.toLocaleString()} ج.م</td></tr>
                            <tr><td class="p-2.5 font-bold text-rose-700">4. إجمالي المصروفات (كاش ${k.cashExpenses.toLocaleString()} + بنكي ${k.bankExpenses.toLocaleString()})</td><td class="p-2.5 font-mono font-black text-left text-rose-700">-${k.totalExpenses.toLocaleString()} ج.م</td></tr>
                            <tr class="bg-sky-50/50 dark:bg-sky-950/20"><td class="p-2.5 font-bold text-sky-800 dark:text-sky-300">📊 صافي الربح المحاسبي (صافي الإيراد − المصروفات)</td><td class="p-2.5 font-mono font-black text-left text-sky-800 dark:text-sky-300">${k.netProfit.toLocaleString()} ج.م</td></tr>
                            <tr><td class="p-2.5 font-bold text-purple-700">🏢 مطالبات شركات وتعاقدات آجلة (غير داخلة بالخزنة حتى التحصيل)</td><td class="p-2.5 font-mono font-bold text-left text-purple-700">${k.corporateClaims.toLocaleString()} ج.م</td></tr>
                            <tr><td class="p-2.5 font-bold text-slate-600">💳 متبقي آجل على المرضى (غير داخل بالخزنة حتى السداد)</td><td class="p-2.5 font-mono font-bold text-left text-slate-600">${k.totalRemaining.toLocaleString()} ج.م</td></tr>
                        </tbody>
                    </table>
                </div>

                ${canEdit ? `
                <div class="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 space-y-2">
                    <div class="font-black text-amber-900 dark:text-amber-200">⚙️ ضبط الرصيد الافتتاحي للخزنة (مثال: رصيد مرحّل من الشهر السابق):</div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input type="number" id="tr-opening-amt" step="0.01" value="${meta.amount || 0}" placeholder="الرصيد الافتتاحي (ج.م)" class="sm:col-span-4 px-3 py-2 rounded-xl border border-amber-300 bg-white dark:bg-slate-950 font-mono font-black text-amber-900 dark:text-amber-200">
                        <input type="text" id="tr-opening-note" value="${String(meta.note || '').replace(/"/g, '&quot;')}" placeholder="ملاحظة (مثال: مرحّل من الشهر السابق)..." class="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                        <button type="button" onclick="SheetsSync._saveOpeningTreasuryFromModal()" class="sm:col-span-3 btn-press py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black shadow">💾 حفظ الرصيد</button>
                    </div>
                </div>` : ''}

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" onclick="document.getElementById('alwagih-treasury-modal')?.remove(); if(typeof PatientRegistry!=='undefined') PatientRegistry.openExcelImportModal('revenues');" class="btn-press px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">📥 رفع شيت شغل الشهر</button>
                        <button type="button" onclick="document.getElementById('alwagih-treasury-modal')?.remove(); if(typeof PatientRegistry!=='undefined') PatientRegistry.openExcelImportModal('expenses');" class="btn-press px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">📥 رفع شيت المصروفات</button>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-treasury-modal')?.remove()" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold">إغلاق</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    _saveOpeningTreasuryFromModal() {
        const amt = document.getElementById('tr-opening-amt')?.value || '0';
        const note = document.getElementById('tr-opening-note')?.value || '';
        if (this.setOpeningTreasuryBalance(amt, note)) {
            this.openTreasurySettingsModal();
        }
    },

    /**
     * تصنيف نوع الإجراء بدقة (كشف / متابعة / جلسة / كشف وجلسة / متابعة وجلسة / أخرى)
     */
    classifyCaseCategory(procName = '', listType = '') {
        const s = String(procName || '')
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .toLowerCase();
        const hasExam = s.includes('كشف') || s.includes('استشار') || s.includes('exam') || s.includes('consult');
        const hasFollowup = s.includes('متابع') || s.includes('اعاده') || s.includes('follow');
        const hasSession = s.includes('جلس') || s.includes('ليزر') || s.includes('موجات') || s.includes('تاهيل') || s.includes('تنبيه') || s.includes('حجام') || s.includes('ابر') || s.includes('شد') || s.includes('session') || listType === 'sessions';

        if (hasExam && hasSession) return { exam: 1, followup: 0, session: 1, other: 0, label: 'كشف وجلسة' };
        if (hasFollowup && hasSession) return { exam: 0, followup: 1, session: 1, other: 0, label: 'متابعة وجلسة' };
        if (hasFollowup) return { exam: 0, followup: 1, session: 0, other: 0, label: 'متابعة' };
        if (hasSession) return { exam: 0, followup: 0, session: 1, other: 0, label: 'جلسة' };
        if (hasExam) return { exam: 1, followup: 0, session: 0, other: 0, label: 'كشف' };
        return { exam: 0, followup: 0, session: 0, other: 1, label: 'أخرى' };
    },

    /**
     * تحليل «إجراءات اليوم بيومه» + «تجميع عدد حالات كل طبيب (كشف • متابعة • جلسات)» من البيانات الحية أو الشيت الشهري المرفوع
     */
    computeDailyProceduresAndDoctorSummary(casesInput = null, filterOpts = {}) {
        const allCases = (Array.isArray(casesInput) ? casesInput : this.getAllRevenues())
            .filter(c => c && c.status !== 'cancelled' && c.status !== 'voided');

        const mode = filterOpts.mode || 'month'; // 'day' | 'month' | 'all'
        const monthsSet = new Set();
        const daysSet = new Set();

        allCases.forEach(c => {
            const d = String(c.date || '').slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
                daysSet.add(d);
                monthsSet.add(d.slice(0, 7));
            }
        });

        const availableMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
        const availableDaysAll = Array.from(daysSet).sort((a, b) => b.localeCompare(a));

        const targetMonth = filterOpts.month || availableMonths[0] || new Date().toISOString().slice(0, 7);
        const daysInTargetMonth = availableDaysAll.filter(d => d.startsWith(targetMonth));
        const targetDay = filterOpts.date || (mode === 'day' ? (daysInTargetMonth[0] || availableDaysAll[0] || new Date().toISOString().split('T')[0]) : (daysInTargetMonth[0] || availableDaysAll[0] || ''));

        const scopedCases = allCases.filter(c => {
            const d = String(c.date || '').slice(0, 10);
            if (mode === 'day' && targetDay) return d === targetDay;
            if (mode === 'month' && targetMonth) return d.startsWith(targetMonth);
            return true;
        });

        // 1. تجميع الأيام وإجراءات كل يوم بيومه (Daily Procedures)
        const dailyMap = {};
        const docMap = {};
        let gCases = 0, gExam = 0, gFollow = 0, gSes = 0, gOther = 0, gRevC = 0, gColC = 0;

        for (let i = 0; i < scopedCases.length; i++) {
            const c = scopedCases[i];
            const d = String(c.date || 'بدون تاريخ').slice(0, 10);
            const procRaw = String(c.procedure_name || c.procedure_notes || 'إجراء عيادة').split('|')[0].trim() || 'إجراء عيادة';
            const cat = this.classifyCaseCategory(procRaw, c.list_type);
            const docName = String(c.exam_doctor || c.doctor_name || c.supervising_doctor || 'غير محدد').trim() || 'غير محدد';

            const grossC = Math.max(0, this._toCents(c.amount !== undefined ? c.amount : (c.gross_amount || 0)));
            const discC = Math.max(0, Math.min(grossC, this._toCents(c.discount_amount || 0)));
            const refC = Math.max(0, this._toCents(c.refund_amount || 0));
            const netRevC = Math.max(0, grossC - discC - refC);
            const isCorp = c.payment_type === 'corporate' || String(c.payment_method_label || '').includes('تعاقد');
            const paidC = (c.patient_paid_amount !== undefined && c.patient_paid_amount !== null && c.patient_paid_amount !== '')
                ? Math.max(0, this._toCents(c.patient_paid_amount) - refC)
                : (isCorp ? 0 : netRevC);

            gCases++;
            gExam += cat.exam;
            gFollow += cat.followup;
            gSes += cat.session;
            gOther += cat.other;
            gRevC += netRevC;
            gColC += paidC;

            // تجميع اليوم
            if (!dailyMap[d]) {
                dailyMap[d] = { date: d, casesCount: 0, examCount: 0, followupCount: 0, sessionsCount: 0, otherCount: 0, revC: 0, colC: 0, procMap: {}, cases: [] };
            }
            const dr = dailyMap[d];
            dr.casesCount++;
            dr.examCount += cat.exam;
            dr.followupCount += cat.followup;
            dr.sessionsCount += cat.session;
            dr.otherCount += cat.other;
            dr.revC += netRevC;
            dr.colC += paidC;
            dr.cases.push({
                code: c.booking_code || c.id,
                date: d,
                patient: c.patient_name || c.patient?.full_name || 'مريض',
                doctor: docName,
                procedure: procRaw,
                categoryLabel: cat.label,
                payment: c.payment_method_label || (isCorp ? 'تعاقد' : 'كاش'),
                revenue: this._fromCents(netRevC),
                collected: this._fromCents(paidC)
            });
            if (!dr.procMap[procRaw]) dr.procMap[procRaw] = { name: procRaw, count: 0, revC: 0, colC: 0 };
            dr.procMap[procRaw].count++;
            dr.procMap[procRaw].revC += netRevC;
            dr.procMap[procRaw].colC += paidC;

            // تجميع الطبيب (كشف / متابعة / جلسات)
            if (!docMap[docName]) {
                docMap[docName] = { doctorName: docName, examCount: 0, followupCount: 0, sessionsCount: 0, otherCount: 0, totalCases: 0, revC: 0, colC: 0 };
            }
            const dm = docMap[docName];
            dm.examCount += cat.exam;
            dm.followupCount += cat.followup;
            dm.sessionsCount += cat.session;
            dm.otherCount += cat.other;
            dm.totalCases++;
            dm.revC += netRevC;
            dm.colC += paidC;
        }

        const dailyList = Object.values(dailyMap)
            .map(d => ({
                date: d.date,
                casesCount: d.casesCount,
                examCount: d.examCount,
                followupCount: d.followupCount,
                sessionsCount: d.sessionsCount,
                otherCount: d.otherCount,
                revenue: this._fromCents(d.revC),
                collected: this._fromCents(d.colC),
                procedures: Object.values(d.procMap).map(p => ({
                    name: p.name, count: p.count, revenue: this._fromCents(p.revC), collected: this._fromCents(p.colC)
                })).sort((a, b) => b.count - a.count),
                cases: d.cases
            }))
            .sort((a, b) => b.date.localeCompare(a.date));

        const doctorSummary = Object.values(docMap)
            .map(d => ({
                doctorName: d.doctorName,
                examCount: d.examCount,
                followupCount: d.followupCount,
                sessionsCount: d.sessionsCount,
                otherCount: d.otherCount,
                totalCases: d.totalCases,
                revenue: this._fromCents(d.revC),
                collected: this._fromCents(d.colC)
            }))
            .sort((a, b) => b.totalCases - a.totalCases);

        return {
            mode,
            targetMonth,
            targetDay,
            availableMonths,
            availableDays: mode === 'month' ? daysInTargetMonth : availableDaysAll,
            dailyList,
            doctorSummary,
            grandTotals: {
                totalCases: gCases,
                examCount: gExam,
                followupCount: gFollow,
                sessionsCount: gSes,
                otherCount: gOther,
                revenue: this._fromCents(gRevC),
                collected: this._fromCents(gColC)
            }
        };
    },

    _dpTab: 'daily_procs',
    _dpFilterMode: 'month',
    _dpSelectedMonth: '',
    _dpSelectedDay: '',

    /**
     * نافذة «إجراءات اليوم بيومه + مجمّع حالات كل طبيب (كشف / متابعة / جلسات)»
     */
    openDailyProceduresAndDoctorsModal(initialTab = 'daily_procs') {
        this._dpTab = initialTab === 'doctors' ? 'doctors' : 'daily_procs';
        const probe = this.computeDailyProceduresAndDoctorSummary(null, { mode: 'all' });
        if (!this._dpSelectedMonth) this._dpSelectedMonth = probe.availableMonths[0] || new Date().toISOString().slice(0, 7);
        if (!this._dpSelectedDay) this._dpSelectedDay = probe.availableDays[0] || new Date().toISOString().split('T')[0];

        document.getElementById('alwagih-daily-procs-doctors-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-daily-procs-doctors-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-6xl w-full p-5 sm:p-6 border-2 border-indigo-300 dark:border-indigo-800 shadow-2xl flex flex-col max-h-[93vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-amber-500 text-white flex items-center justify-center text-xl shadow">📊</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">تحليل إجراءات اليوم بيومه + مجمّع حالات كل طبيب (كشف • متابعة • جلسات)</h3>
                            <p class="text-[11px] text-slate-500">يقرأ مباشرة من الشيت الشهري المرفوع ومن حجوزات النظام بدقة حسابية 100% — مع طباعة وتصدير Excel</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="SheetsSync.printDailyProcsAndDoctorsReport()" class="btn-press px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">🖨️ طباعة التقرير</button>
                        <button type="button" onclick="SheetsSync.exportDoctorCasesCSV()" class="btn-press px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black">📗 تصدير Excel</button>
                        <button type="button" onclick="document.getElementById('alwagih-daily-procs-doctors-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                    </div>
                </div>

                <!-- التبويبات وفلاتر الفترة (يوم محدد / شهر كامل / الكل) -->
                <div class="flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" id="dp-tab-daily_procs" onclick="SheetsSync._dpTab='daily_procs'; SheetsSync._renderDailyProcsModal();" class="btn-press px-3.5 py-2 rounded-xl font-black">📅 إجراءات اليوم بيومه</button>
                        <button type="button" id="dp-tab-doctors" onclick="SheetsSync._dpTab='doctors'; SheetsSync._renderDailyProcsModal();" class="btn-press px-3.5 py-2 rounded-xl font-black">👨‍⚕️ مجمّع حالات الأطباء (كشف / متابعة / جلسات)</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select id="dp-filter-mode" onchange="SheetsSync._dpFilterMode=this.value; SheetsSync._renderDailyProcsModal();" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            <option value="day">📅 يوم محدد (يوم بيومه)</option>
                            <option value="month">📆 شهر كامل</option>
                            <option value="all">📋 كل الفترات</option>
                        </select>
                        <input type="month" id="dp-month-input" value="${this._dpSelectedMonth}" onchange="SheetsSync._dpSelectedMonth=this.value; SheetsSync._dpFilterMode='month'; SheetsSync._renderDailyProcsModal();" class="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                        <input type="date" id="dp-day-input" value="${this._dpSelectedDay}" onchange="SheetsSync._dpSelectedDay=this.value; SheetsSync._dpFilterMode='day'; SheetsSync._renderDailyProcsModal();" class="px-2.5 py-1.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                </div>

                <div id="dp-modal-kpis" class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center shrink-0"></div>
                <div id="dp-modal-body" class="flex-1 overflow-y-auto space-y-3"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderDailyProcsModal();
    },

    _renderDailyProcsModal() {
        const modeSel = document.getElementById('dp-filter-mode');
        if (modeSel) modeSel.value = this._dpFilterMode;
        const mIn = document.getElementById('dp-month-input');
        if (mIn && this._dpSelectedMonth) mIn.value = this._dpSelectedMonth;
        const dIn = document.getElementById('dp-day-input');
        if (dIn && this._dpSelectedDay) dIn.value = this._dpSelectedDay;

        const data = this.computeDailyProceduresAndDoctorSummary(null, {
            mode: this._dpFilterMode,
            month: this._dpSelectedMonth,
            date: this._dpSelectedDay
        });
        this._lastDpData = data;

        const btn1 = document.getElementById('dp-tab-daily_procs');
        const btn2 = document.getElementById('dp-tab-doctors');
        if (btn1 && btn2) {
            btn1.className = this._dpTab === 'daily_procs' ? 'btn-press px-3.5 py-2 rounded-xl font-black bg-indigo-600 text-white shadow' : 'btn-press px-3.5 py-2 rounded-xl font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';
            btn2.className = this._dpTab === 'doctors' ? 'btn-press px-3.5 py-2 rounded-xl font-black bg-teal-600 text-white shadow' : 'btn-press px-3.5 py-2 rounded-xl font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';
        }

        const gt = data.grandTotals;
        const kpiEl = document.getElementById('dp-modal-kpis');
        if (kpiEl) {
            kpiEl.innerHTML = `
                <div class="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800"><div class="text-[10px] font-bold text-slate-500">📊 إجمالي الحالات</div><strong class="text-base font-mono font-black">${gt.totalCases}</strong></div>
                <div class="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200"><div class="text-[10px] font-bold text-sky-700">🩺 كشف</div><strong class="text-base font-mono font-black text-sky-800 dark:text-sky-200">${gt.examCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200"><div class="text-[10px] font-bold text-indigo-700">🔁 متابعة</div><strong class="text-base font-mono font-black text-indigo-800 dark:text-indigo-200">${gt.followupCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200"><div class="text-[10px] font-bold text-teal-700">⚡ جلسات</div><strong class="text-base font-mono font-black text-teal-800 dark:text-teal-200">${gt.sessionsCount}</strong></div>
                <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200"><div class="text-[10px] font-bold text-emerald-700">💰 إجمالي الإيراد</div><strong class="text-sm font-mono font-black text-emerald-800 dark:text-emerald-200">${gt.revenue.toLocaleString()} ج.م</strong></div>
                <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200"><div class="text-[10px] font-bold text-amber-800">💵 المحصّل الفعلي</div><strong class="text-sm font-mono font-black text-amber-900 dark:text-amber-200">${gt.collected.toLocaleString()} ج.م</strong></div>
            `;
        }

        const body = document.getElementById('dp-modal-body');
        if (!body) return;

        // أزرار اختيار يوم سريع من أيام الشهر
        const allDaysInMonth = this.computeDailyProceduresAndDoctorSummary(null, { mode: 'month', month: this._dpSelectedMonth }).availableDays;
        const quickDaysHtml = allDaysInMonth.length > 0 ? `
            <div class="p-2.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center gap-1.5">
                <span class="font-black text-indigo-900 dark:text-indigo-200 text-[11px]">📅 اختر يوماً بعينه (${this._dpSelectedMonth}):</span>
                <button type="button" onclick="SheetsSync._dpFilterMode='month'; SheetsSync._renderDailyProcsModal();" class="px-2.5 py-1 rounded-lg font-black text-[10px] ${this._dpFilterMode === 'month' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}">الشهر كامل</button>
                ${allDaysInMonth.slice().reverse().map(d => `
                    <button type="button" onclick="SheetsSync._dpSelectedDay='${d}'; SheetsSync._dpFilterMode='day'; SheetsSync._renderDailyProcsModal();" class="px-2 py-1 rounded-lg font-mono font-black text-[10px] ${this._dpFilterMode === 'day' && this._dpSelectedDay === d ? 'bg-amber-500 text-white shadow' : 'bg-white dark:bg-slate-900 border border-slate-200 hover:border-indigo-400'}">${d.slice(8)}/${d.slice(5, 7)}</button>
                `).join('')}
            </div>` : '';

        if (this._dpTab === 'daily_procs') {
            if (data.dailyList.length === 0) {
                body.innerHTML = quickDaysHtml + `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed border-slate-300">لا توجد إجراءات مسجلة في الفترة المختارة — ارفع شيت شغل الشهر أو اختر يوماً آخر</div>`;
                return;
            }
            body.innerHTML = quickDaysHtml + data.dailyList.map(day => `
                <div class="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950">
                    <div class="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="px-2.5 py-1 rounded-xl bg-indigo-600 text-white font-mono font-black">${day.date}</span>
                            <strong class="text-slate-900 dark:text-white">${day.casesCount} حالة</strong>
                            <span class="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800 font-bold text-[10px]">🩺 كشف: ${day.examCount}</span>
                            <span class="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold text-[10px]">🔁 متابعة: ${day.followupCount}</span>
                            <span class="px-2 py-0.5 rounded-lg bg-teal-100 text-teal-800 font-bold text-[10px]">⚡ جلسات: ${day.sessionsCount}</span>
                        </div>
                        <div class="font-mono font-black text-emerald-700 dark:text-emerald-300">إيراد اليوم: ${day.revenue.toLocaleString()} ج.م (محصّل: ${day.collected.toLocaleString()} ج.م)</div>
                    </div>
                    <div class="p-3 bg-slate-50/60 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                        ${day.procedures.map(p => `<span class="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-[11px]">${p.name}: <strong class="font-mono text-indigo-700">${p.count}</strong> • <strong class="font-mono text-emerald-700">${p.revenue.toLocaleString()} ج.م</strong></span>`).join('')}
                    </div>
                    <div class="overflow-x-auto max-h-56 overflow-y-auto">
                        <table class="w-full text-right text-[11px]">
                            <thead class="bg-slate-50 dark:bg-slate-900 sticky top-0 border-b"><tr><th class="p-2">المريض</th><th class="p-2">الطبيب</th><th class="p-2">الإجراء</th><th class="p-2">التصنيف</th><th class="p-2">الدفع</th><th class="p-2 font-mono">الإيراد</th><th class="p-2 font-mono">المحصّل</th></tr></thead>
                            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                                ${day.cases.map(c => `<tr><td class="p-2 font-bold">${c.patient}</td><td class="p-2">${c.doctor}</td><td class="p-2 font-bold text-indigo-700 dark:text-indigo-300">${c.procedure}</td><td class="p-2">${c.categoryLabel}</td><td class="p-2">${c.payment}</td><td class="p-2 font-mono font-bold">${c.revenue.toLocaleString()}</td><td class="p-2 font-mono font-black text-emerald-700">${c.collected.toLocaleString()}</td></tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `).join('');
        } else {
            // تبويب مجمّع حالات كل طبيب (كشف / متابعة / جلسات)
            const docs = data.doctorSummary;
            body.innerHTML = quickDaysHtml + `
                <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                    <table class="w-full text-right text-xs">
                        <thead class="bg-teal-50 dark:bg-slate-800 text-teal-950 dark:text-white sticky top-0 border-b">
                            <tr>
                                <th class="p-3">#</th>
                                <th class="p-3">اسم الطبيب</th>
                                <th class="p-3 text-center">🩺 كشف</th>
                                <th class="p-3 text-center">🔁 متابعة</th>
                                <th class="p-3 text-center">⚡ جلسات</th>
                                <th class="p-3 text-center">📋 أخرى</th>
                                <th class="p-3 text-center">📊 إجمالي الحالات</th>
                                <th class="p-3 font-mono">💰 إجمالي الإيراد</th>
                                <th class="p-3 font-mono">💵 المحصّل الفعلي</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${docs.map((d, i) => `
                                <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                    <td class="p-3 font-mono text-slate-400">${i + 1}</td>
                                    <td class="p-3 font-black text-slate-900 dark:text-white">👨‍⚕️ ${d.doctorName}</td>
                                    <td class="p-3 text-center font-mono font-black text-sky-700">${d.examCount}</td>
                                    <td class="p-3 text-center font-mono font-black text-indigo-700">${d.followupCount}</td>
                                    <td class="p-3 text-center font-mono font-black text-teal-700">${d.sessionsCount}</td>
                                    <td class="p-3 text-center font-mono text-slate-500">${d.otherCount}</td>
                                    <td class="p-3 text-center"><span class="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-mono font-black">${d.totalCases}</span></td>
                                    <td class="p-3 font-mono font-black text-emerald-700">${d.revenue.toLocaleString()} ج.م</td>
                                    <td class="p-3 font-mono font-black text-amber-700">${d.collected.toLocaleString()} ج.م</td>
                                </tr>
                            `).join('') || `<tr><td colspan="9" class="py-8 text-center text-slate-400">لا توجد حالات أطباء في الفترة المختارة</td></tr>`}
                        </tbody>
                        ${docs.length > 0 ? `
                        <tfoot class="bg-emerald-50 dark:bg-emerald-950/30 font-black border-t-2 border-emerald-300">
                            <tr>
                                <td colspan="2" class="p-3">الإجمالي الكلي (${docs.length} طبيب)</td>
                                <td class="p-3 text-center font-mono text-sky-800">${gt.examCount}</td>
                                <td class="p-3 text-center font-mono text-indigo-800">${gt.followupCount}</td>
                                <td class="p-3 text-center font-mono text-teal-800">${gt.sessionsCount}</td>
                                <td class="p-3 text-center font-mono">${gt.otherCount}</td>
                                <td class="p-3 text-center font-mono">${gt.totalCases}</td>
                                <td class="p-3 font-mono text-emerald-800">${gt.revenue.toLocaleString()} ج.م</td>
                                <td class="p-3 font-mono text-amber-800">${gt.collected.toLocaleString()} ج.م</td>
                            </tr>
                        </tfoot>` : ''}
                    </table>
                </div>
            `;
        }
    },

    exportDoctorCasesCSV() {
        const data = this._lastDpData || this.computeDailyProceduresAndDoctorSummary();
        const header = ['اسم الطبيب', 'كشف', 'متابعة', 'جلسات', 'أخرى', 'إجمالي الحالات', 'إجمالي الإيراد (ج.م)', 'المحصّل الفعلي (ج.م)'];
        const rows = data.doctorSummary.map(d => [d.doctorName, d.examCount, d.followupCount, d.sessionsCount, d.otherCount, d.totalCases, d.revenue, d.collected]);
        rows.push(['الإجمالي الكلي', data.grandTotals.examCount, data.grandTotals.followupCount, data.grandTotals.sessionsCount, data.grandTotals.otherCount, data.grandTotals.totalCases, data.grandTotals.revenue, data.grandTotals.collected]);
        const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `doctors-cases-summary-${data.targetMonth || 'all'}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (typeof Utils !== 'undefined') Utils.showToast('📗 تم تصدير مجمّع حالات الأطباء (كشف / متابعة / جلسات) إلى Excel بنجاح!', 'success');
    },

    printDailyProcsAndDoctorsReport() {
        const data = this._lastDpData || this.computeDailyProceduresAndDoctorSummary();
        const periodLbl = data.mode === 'day' ? `يوم ${data.targetDay}` : (data.mode === 'month' ? `شهر ${data.targetMonth}` : 'كل الفترات');
        const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
            ? CenterBranding.buildPrintHeaderHTML(`تقرير إجراءات اليوم بيومه ومجمّع حالات الأطباء (${periodLbl})`, `إجمالي الحالات: ${data.grandTotals.totalCases} • كشف: ${data.grandTotals.examCount} • متابعة: ${data.grandTotals.followupCount} • جلسات: ${data.grandTotals.sessionsCount}`)
            : `<h2>تقرير إجراءات اليوم ومجمّع الأطباء (${periodLbl})</h2>`;
        const docsTable = `
            <h3 style="margin:12px 0 6px;font-size:13px;">أولاً: مجمّع عدد حالات كل طبيب (كشف • متابعة • جلسات)</h3>
            <table><thead><tr><th>الطبيب</th><th>كشف</th><th>متابعة</th><th>جلسات</th><th>أخرى</th><th>الإجمالي</th><th>الإيراد</th><th>المحصّل</th></tr></thead>
            <tbody>${data.doctorSummary.map(d => `<tr><td><strong>${d.doctorName}</strong></td><td>${d.examCount}</td><td>${d.followupCount}</td><td>${d.sessionsCount}</td><td>${d.otherCount}</td><td><strong>${d.totalCases}</strong></td><td>${d.revenue.toLocaleString()} ج.م</td><td>${d.collected.toLocaleString()} ج.م</td></tr>`).join('')}</tbody>
            <tfoot><tr style="background:#ecfdf5;font-weight:900;"><td>الإجمالي الكلي</td><td>${data.grandTotals.examCount}</td><td>${data.grandTotals.followupCount}</td><td>${data.grandTotals.sessionsCount}</td><td>${data.grandTotals.otherCount}</td><td>${data.grandTotals.totalCases}</td><td>${data.grandTotals.revenue.toLocaleString()} ج.م</td><td>${data.grandTotals.collected.toLocaleString()} ج.م</td></tr></tfoot></table>`;
        const dailyTable = `
            <h3 style="margin:14px 0 6px;font-size:13px;">ثانياً: ملخص إجراءات اليوم بيومه</h3>
            <table><thead><tr><th>التاريخ</th><th>الحالات</th><th>كشف</th><th>متابعة</th><th>جلسات</th><th>تفصيل الإجراءات</th><th>الإيراد</th></tr></thead>
            <tbody>${data.dailyList.map(day => `<tr><td style="font-family:monospace;">${day.date}</td><td>${day.casesCount}</td><td>${day.examCount}</td><td>${day.followupCount}</td><td>${day.sessionsCount}</td><td>${day.procedures.map(p => `${p.name} (${p.count})`).join(' • ')}</td><td><strong>${day.revenue.toLocaleString()} ج.م</strong></td></tr>`).join('')}</tbody></table>`;
        if (typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview(`إجراءات اليوم ومجمّع الأطباء — ${periodLbl}`, hdr + docsTable + dailyTable, '', 'A4');
        }
    },

    _renderFinControlBody() {
        const revs = this.getAllRevenues();
        const exps = this.getAllExpenses();
        const fin = this.computeExactFinancialSummary(revs, exps);
        const k = fin.kpis;

        const kpiBox = document.getElementById('fin-ctrl-kpis');
        if (kpiBox) {
            kpiBox.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0';
            kpiBox.innerHTML = `
                <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <div class="text-[11px] font-bold text-emerald-700">💰 إجمالي الإيرادات (${k.totalBookings} سجل)</div>
                    <div class="text-lg font-black font-mono text-emerald-800 dark:text-emerald-300">${k.totalRevenue.toLocaleString()} ج.م</div>
                </div>
                <div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                    <div class="text-[11px] font-bold text-rose-700">💸 إجمالي المصروفات (${exps.length} بند)</div>
                    <div class="text-lg font-black font-mono text-rose-700 dark:text-rose-300">${k.totalExpenses.toLocaleString()} ج.م</div>
                </div>
                <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800">
                    <div class="text-[11px] font-bold text-sky-700">📊 صافي الربح</div>
                    <div class="text-lg font-black font-mono text-sky-800 dark:text-sky-300">${k.netProfit.toLocaleString()} ج.م</div>
                </div>
                <div class="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800">
                    <div class="text-[11px] font-bold text-amber-800 dark:text-amber-300">🏦 رصيد الخزنة الفعلي</div>
                    <div class="text-lg font-black font-mono text-amber-900 dark:text-amber-200">${k.treasuryBalance.toLocaleString()} ج.م</div>
                </div>
            `;
        }

        const btnR = document.getElementById('fin-ctrl-tab-revenues');
        const btnE = document.getElementById('fin-ctrl-tab-expenses');
        if (btnR && btnE) {
            btnR.className = this._finCtrlTab === 'revenues' ? 'btn-press px-4 py-2 rounded-xl font-black bg-emerald-600 text-white shadow' : 'btn-press px-4 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
            btnE.className = this._finCtrlTab === 'expenses' ? 'btn-press px-4 py-2 rounded-xl font-black bg-rose-600 text-white shadow' : 'btn-press px-4 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
        }

        const q = (document.getElementById('fin-ctrl-search')?.value || '').trim().toLowerCase();
        const body = document.getElementById('fin-ctrl-body');
        if (!body) return;

        if (this._finCtrlTab === 'revenues') {
            const list = revs.filter(r => !q || `${r.booking_code} ${r.patient_name} ${r.doctor_name} ${r.procedure_name} ${r.date}`.toLowerCase().includes(q));
            body.innerHTML = `
                <div class="p-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span class="font-bold text-slate-600">عرض ${list.length} سجل إيراد</span>
                    ${list.length > 0 ? `<button type="button" onclick="if(SheetsSync.clearAllRevenues()) SheetsSync._renderFinControlBody();" class="btn-press px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px]">🗑️ مسح جميع الإيرادات</button>` : ''}
                </div>
                <table class="w-full text-right text-xs">
                    <thead class="bg-slate-100 dark:bg-slate-800 sticky top-0">
                        <tr><th class="p-2.5">الكود / التاريخ</th><th class="p-2.5">المريض والطبيب</th><th class="p-2.5">الإجراء</th><th class="p-2.5">القيمة / المدفوع</th><th class="p-2.5">الدفع</th><th class="p-2.5 text-center">تعديل / مسح</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${list.slice(0, 120).map(r => {
                            const rid = String(r.id || r.booking_code).replace(/'/g, "\\'");
                            return `
                            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td class="p-2.5 font-mono text-[11px]"><div class="font-bold text-sky-700">${r.booking_code || r.id}</div><div class="text-slate-400">${r.date || 'مفتوح'}</div></td>
                                <td class="p-2.5"><div class="font-black">${r.patient_name || '—'}</div><div class="text-[10px] text-slate-500">${r.exam_doctor || r.doctor_name || ''}</div></td>
                                <td class="p-2.5 font-bold">${r.procedure_name || '—'}</td>
                                <td class="p-2.5 font-mono"><div class="font-black text-emerald-700">${Number(r.amount || 0).toLocaleString()} ج.م</div><div class="text-[10px] text-slate-500">مدفوع: ${Number(r.patient_paid_amount ?? r.amount ?? 0).toLocaleString()}</div></td>
                                <td class="p-2.5">${r.payment_method_label || (r.payment_type === 'corporate' ? 'تعاقد' : 'كاش')}</td>
                                <td class="p-2.5 text-center">
                                    <div class="flex items-center justify-center gap-1">
                                        <button type="button" onclick="SheetsSync.openEditRevenueModal('${rid}')" class="btn-press px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-black text-[10px]">✏️ تعديل</button>
                                        <button type="button" onclick="if(SheetsSync.deleteRevenueRecord('${rid}')) SheetsSync._renderFinControlBody();" class="btn-press px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px]">🗑️ مسح</button>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('') || `<tr><td colspan="6" class="py-8 text-center text-slate-400">لا توجد إيرادات مسجلة حالياً</td></tr>`}
                    </tbody>
                </table>
            `;
        } else {
            const list = exps.filter(e => !q || `${e.description} ${e.notes} ${e.date}`.toLowerCase().includes(q));
            body.innerHTML = `
                <div class="p-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span class="font-bold text-slate-600">عرض ${list.length} بند مصروف</span>
                    ${list.length > 0 ? `<button type="button" onclick="if(SheetsSync.clearAllExpenses()) SheetsSync._renderFinControlBody();" class="btn-press px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px]">🗑️ مسح جميع المصروفات</button>` : ''}
                </div>
                <table class="w-full text-right text-xs">
                    <thead class="bg-rose-50 dark:bg-slate-800 sticky top-0">
                        <tr><th class="p-2.5">التاريخ</th><th class="p-2.5">بيان المصروف</th><th class="p-2.5">المبلغ</th><th class="p-2.5">ملاحظات / المصدر</th><th class="p-2.5 text-center">تعديل / مسح</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        ${list.map(e => {
                            const eid = String(e.id).replace(/'/g, "\\'");
                            return `
                            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td class="p-2.5 font-mono text-[11px] text-slate-500">${e.date || '—'}</td>
                                <td class="p-2.5 font-black">${e.description}</td>
                                <td class="p-2.5 font-mono font-black text-rose-600">${Number(e.amount || 0).toLocaleString()} ج.م</td>
                                <td class="p-2.5 text-[11px] text-slate-500">${e.notes || '—'}</td>
                                <td class="p-2.5 text-center">
                                    <div class="flex items-center justify-center gap-1">
                                        <button type="button" onclick="SheetsSync.openEditExpenseModal('${eid}')" class="btn-press px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-black text-[10px]">✏️ تعديل</button>
                                        <button type="button" onclick="if(SheetsSync.deleteExpense('${eid}')) SheetsSync._renderFinControlBody();" class="btn-press px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px]">🗑️ مسح</button>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('') || `<tr><td colspan="5" class="py-8 text-center text-slate-400">لا توجد مصروفات مسجلة حالياً</td></tr>`}
                    </tbody>
                </table>
            `;
        }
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
