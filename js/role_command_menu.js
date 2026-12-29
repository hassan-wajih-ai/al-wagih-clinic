/**
 * قائمة الصلاحيات والاحتياجات الموحدة في الشريط العلوي (Unified Top-Bar Role Command Menu v1.0)
 * أيقونة واحدة منظّمة في الشريط العلوي لكل يوزر في النظام تفتح منها كافة صلاحياته ومهامه وأدواته
 * بدلاً من تكدس الأزرار داخل الصفحات (خاصة المحاسب ومدير العيادات والريسبشن).
 */

const RoleCommandMenu = {
    _isOpen: false,
    _searchQuery: '',
    _mounted: false,

    _getCurrentDashboardKey() {
        const p = (window.location.pathname || '').replace(/\\/g, '/').toLowerCase();
        const m = p.match(/\/dashboards\/([^/]+)(?:\/|$)/);
        return m ? m[1] : 'home';
    },

    _rel(path) {
        if (typeof Auth !== 'undefined' && typeof Auth.getRelativePath === 'function') {
            return Auth.getRelativePath(path);
        }
        const p = (window.location.pathname || '').replace(/\\/g, '/');
        if (/\/dashboards\/[^/]+\//i.test(p)) return `../../${path}`;
        if (/\/dashboards\/[^/]+$/i.test(p)) return `../${path}`;
        return `./${path}`;
    },

    _go(path, newTab = false) {
        const url = this._rel(path);
        if (newTab) window.open(url, '_blank');
        else window.location.href = url;
    },

    _run(fn) {
        this.close();
        try {
            if (typeof fn === 'function') fn();
        } catch (err) {
            console.error('RoleCommandMenu action error:', err);
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ تعذر تنفيذ الإجراء: ' + (err.message || err), 'error');
        }
    },

    _getProfile() {
        if (typeof Auth !== 'undefined' && typeof Auth.getCurrentProfile === 'function') {
            return Auth.getCurrentProfile();
        }
        return null;
    },

    /**
     * بناء أقسام وأدوات القائمة بدقة حسب دور وصلاحيات المستخدم النشط والصفحة الحالية
     */
    getSectionsForUser() {
        const page = this._getCurrentDashboardKey();
        const prof = this._getProfile();
        const role = prof ? prof.role : (page === 'patient' ? 'patient' : (page === 'queue' ? 'queue' : 'guest'));
        const isMgrMaster = (typeof Auth !== 'undefined' && Auth.isClinicManagerMaster && Auth.isClinicManagerMaster()) || role === 'admin' || role === 'superadmin';
        const isTrial = role === 'trial';
        const isAcc = role === 'accountant';
        const canGrant = (typeof Auth !== 'undefined' && Auth.canGrantUserPermissions) ? Auth.canGrantUserPermissions() : (isMgrMaster || isAcc);
        const canCreateStaff = (typeof Auth !== 'undefined' && Auth.canCreateDepartmentStaff) ? Auth.canCreateDepartmentStaff() : false;
        const pendingCount = (typeof Auth !== 'undefined' && Auth.getPendingPermissionsCount) ? Auth.getPendingPermissionsCount() : 0;
        const trialRuns = (typeof Auth !== 'undefined' && Auth.getTrialState) ? Auth.getTrialState().allowedRuns : 0;
        const fMode = (typeof Auth !== 'undefined' && Auth.getFacilityMode) ? Auth.getFacilityMode() : { key: 'poly', icon: '🏥', shortLabel: 'المجمع الشامل', specialistRoles: ['doctor', 'dentist', 'lab', 'radiology', 'pharmacist'] };

        const sheetsOn = (typeof SheetsSync !== 'undefined' && SheetsSync.isIntegrationEnabled) ? SheetsSync.isIntegrationEnabled() : false;
        const sections = [];

        // =====================================================================
        // 1. مدير العيادة / الإدارة العليا (Admin & SuperAdmin & Trial on Admin)
        // =====================================================================
        if (page === 'admin' || role === 'admin' || role === 'superadmin' || (isTrial && page === 'admin')) {
            if (page === 'admin') {
                sections.push({
                    title: '⚡ العمليات اليومية والحجوزات والتشغيل',
                    color: 'teal',
                    items: [
                        { icon: '➕', label: 'حجز حالة / إجراء جديد', desc: 'تسجيل حالة جديدة في سجل العيادة المباشر', action: () => typeof ClinicAdminApp !== 'undefined' && ClinicAdminApp.openAdminSheetBookingModal() },
                        { icon: '💸', label: 'تسجيل مصروف يومي', desc: 'إضافة مصروف مباشر في سجل المصروفات التشغيلية', action: () => typeof ClinicAdminApp !== 'undefined' && ClinicAdminApp.openAddExpenseModal() },
                        { icon: '🧑‍⚕️', label: 'إدارة المرضى 360° والباقات', desc: 'السجل الموحد والباقات والأرشيف', action: () => typeof PatientEMR360 !== 'undefined' && PatientEMR360.openModal() },
                        { icon: '📅', label: 'الغرف والباقات المتكررة', desc: 'توزيع الغرف وقوائم الانتظار والباقات', action: () => typeof SmartBooking !== 'undefined' && SmartBooking.openBookingStudioModal('rooms') },
                        { icon: '🔄', label: 'تحديث البيانات الحية', desc: 'تحديث كافة الإيرادات والحالات والمصروفات', action: () => typeof ClinicAdminApp !== 'undefined' && ClinicAdminApp.loadLiveGoogleSheetPanel(true) },
                        { icon: '📅', label: 'الإيراد والمصروف يومياً', desc: 'عرض تفصيل الإيرادات والمصروفات اليومية', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchSheetSubTab('daily'); document.getElementById('admin-live-gsheet-panel')?.scrollIntoView({ behavior: 'smooth' }); } } },
                        { icon: '🩺', label: 'إحصائيات الأطباء والإجراءات', desc: 'توزيع الجلسات والكشوفات حسب الطبيب والإجراء', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchSheetSubTab('doctors_procs'); document.getElementById('admin-live-gsheet-panel')?.scrollIntoView({ behavior: 'smooth' }); } } },
                        { icon: '🔌', label: 'تكامل Google Sheets (اختياري)', desc: 'إضافة اختيارية للربط الخارجي مع شيت جوجل عند الطلب', badge: sheetsOn ? 'مفعّل ✓' : 'اختياري', badgeColor: sheetsOn ? 'emerald' : 'amber', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openSyncModal() }
                    ]
                });

                sections.push({
                    title: '💰 المالية والتسعير والتعاقدات والتقارير',
                    color: 'emerald',
                    items: [
                        { icon: '📥', label: 'استيراد شيت شغل الشهر (إيرادات Excel)', desc: 'رفع شيت إيرادات الشهر ليسمّع في كل النظام والخزنة بدقة', action: () => typeof PatientRegistry !== 'undefined' && PatientRegistry.openExcelImportModal('revenues') },
                        { icon: '📥', label: 'استيراد شيت المصروفات (Excel)', desc: 'رفع شيت المصروفات الشهرية ليُخصم تلقائياً من الربح والخزنة', action: () => typeof PatientRegistry !== 'undefined' && PatientRegistry.openExcelImportModal('expenses') },
                        { icon: '🏦', label: 'معادلة رصيد الخزنة والرصيد الافتتاحي', desc: 'مطابقة الخزنة (الافتتاحي + المحصّل الفعلي − المصروفات)', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openTreasurySettingsModal() },
                        { icon: '📊', label: 'إجراءات اليوم بيومه ومجمّع الأطباء', desc: 'إجراءات كل يوم + عدد حالات كل طبيب (كشف • متابعة • جلسات)', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openDailyProceduresAndDoctorsModal() },
                        { icon: '🌍', label: 'العملة والضريبة الخليجية (VAT / ZATCA QR)', desc: 'تبديل الدولة (مصر/السعودية/الإمارات/الخليج) والضريبة والفاتورة ثنائية اللغة', action: () => typeof RegionalTax !== 'undefined' && RegionalTax.openSettingsModal() },
                        { icon: '⏱️', label: 'جدول المواعيد الزمنية ومنع التضارب (Time Slots)', desc: 'توزيع مواعيد الأطباء كل 15/30/60 دقيقة ومنع تكرار نفس الموعد', action: () => typeof ClinicalStandards !== 'undefined' && ClinicalStandards.openTimeSlotStudioModal() },
                        { icon: '✍️', label: 'إقرارات موافقة المريض بالتوقيع الإلكتروني', desc: 'قوالب إقرارات طبية ثنائية اللغة + توقيع باللمس وطباعة A4', action: () => typeof ClinicalStandards !== 'undefined' && ClinicalStandards.openConsentModal() },
                        { icon: '🧬', label: 'دليل التكويد الطبي (ICD-10 & CPT/SBS)', desc: 'أكواد التشخيص والخدمات المعتمدة لتأمينات الخليج (NPHIES/Malaffi)', action: () => typeof ClinicalStandards !== 'undefined' && ClinicalStandards.openIcd10Modal() },
                        { icon: '🎁', label: 'باقات الجلسات والتقسيط والخصم التلقائي', desc: 'إدارة باقات الجلسات، خصم الجلسة، الأقساط، والإيراد المحقق والمؤجل', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('packages') },
                        { icon: '💬', label: 'مركز CRM (تذكير الغد • استرجاع • تقييم Google)', desc: 'تذكير المواعيد لتقليل الغياب، استرجاع المنقطعين، ورابط تقييم جوجل', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('crm') },
                        { icon: '📱', label: 'ملخص إقفال اليوم للمالك (واتساب)', desc: 'كارت تنفيذي فوري بإيراد اليوم والخزنة وأنجح طبيب جاهز للواتساب', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('owner_digest') },
                        { icon: '🌐', label: 'رابط وبوستر الحجز الأونلاين للمرضى (QR)', desc: 'بوستر QR للطباعة ورابط إنستغرام/واتساب لتوفير عمولات الحجز الوسيطة', action: () => typeof ClinicalPro !== 'undefined' && ClinicalPro.openOnlineBookingPosterModal() },
                        { icon: '💰', label: 'الأسعار والإجراءات والفحوصات', desc: 'إضافة وتعديل وحذف أسعار العيادة والمعمل والأشعة', action: () => typeof CatalogManager !== 'undefined' && CatalogManager.openMasterCatalogModal('sheet_procs') },
                        { icon: '🤝', label: 'إدارة التعاقدات والخصم', desc: 'شركات التأمين والنقابات ونسب التحمل Co-Pay', action: () => typeof CatalogManager !== 'undefined' && CatalogManager.openMasterCatalogModal('contracts') },
                        { icon: '🧾', label: 'فواتير ومطالبات التحصيل', desc: 'استوديو فواتير الكاش ومطالبات الشركات A4', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openCollectionInvoiceModal({ mode: 'cash_patient' }) },
                        { icon: '📊', label: 'تقرير يومي / شهري مخصص', desc: 'تقرير شامل بالمصروفات والحالات والجلسات', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openCustomReportModal('monthly') },
                        { icon: '📅', label: 'تفصيل أشهر السنة (12 شهر)', desc: 'فصل ومقارنة الإيرادات والمصروفات لكل شهر', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openAnnualMonthsBreakdownModal() },
                        { icon: '🩺', label: 'نسب ومستحقات الأطباء (كاش + تعاقد)', desc: 'احتساب فوري لصافي دخل الطبيب (% أو ثابت) بدون إكسل', action: () => typeof DoctorCommissions !== 'undefined' && DoctorCommissions.openModal() },
                        { icon: '🏢', label: 'المطالبات والمرفوضات ولوائح الأسعار', desc: 'تجميع مطالبات التأمين الشهرية والموافقات المسبقة والمرفوضات', action: () => typeof InsuranceClaims !== 'undefined' && InsuranceClaims.openModal('claims') },
                        { icon: '📈', label: 'لوحة مؤشرات الأداء (KPIs & TAT)', desc: 'إيراد الأقسام، كاش vs تعاقد، الغياب No-Show، الانتظار والـ TAT', action: () => typeof ExecutiveKPIs !== 'undefined' && ExecutiveKPIs.openModal() },
                        { icon: '🛡️', label: 'سجل التدقيق والرقابة (Audit Log)', desc: 'توثيق كل تعديل وحذف وخصم ومرتجع وإقفال وردية', action: () => typeof AuditLog !== 'undefined' && AuditLog.openModal() },
                        { icon: '🖨️', label: 'طباعة التقرير الشامل والأسعار', desc: 'طباعة كشف الحجوزات والأسعار الرسمي', action: () => typeof ClinicAdminApp !== 'undefined' && ClinicAdminApp.printMasterAdminReport() }
                    ]
                });

                sections.push({
                    title: '🏢 الفروع والموارد البشرية والمخازن والهوية',
                    color: 'sky',
                    items: [
                        { icon: '🏢', label: 'إدارة الفروع المعزولة', desc: 'إضافة وتفعيل الفروع ببيانات منفصلة 100%', action: () => typeof BranchManager !== 'undefined' && BranchManager.openBranchesModal() },
                        { icon: '👥', label: 'الموارد البشرية HR والرواتب', desc: 'ملفات العاملين والبصمة والعمولات والمسيّر', action: () => typeof HRPayroll !== 'undefined' && HRPayroll.openHRModal('staff') },
                        { icon: '📦', label: 'المخازن والصرف والجرد', desc: 'الـ 4 مخازن الفرعية وسياسة FEFO ونواقص الشراء', action: () => typeof WarehouseEngine !== 'undefined' && WarehouseEngine.openWarehouseModal('stock') },
                        { icon: '📋', label: 'الجرد والمخزون الطبي (كتالوج)', desc: 'متابعة أرصدة المستلزمات والحد الأدنى', action: () => typeof CatalogManager !== 'undefined' && CatalogManager.openMasterCatalogModal('inventory') },
                        { icon: '⚙️', label: 'هوية واسم المركز للمطبوعات', desc: 'تعديل اسم المركز والعنوان والهاتف بالروشتات', action: () => typeof CenterBranding !== 'undefined' && CenterBranding.openCenterSettingsModal() },
                        { icon: '🔐', label: 'خزنة النسخ الاحتياطي الآمن', desc: 'تشفير AES-256 وحفظ/استعادة مجانية 100%', action: () => typeof LocalBackup !== 'undefined' && LocalBackup.openBackupVaultModal() },
                        { icon: '🧹', label: 'تصفير شامل للنظام (بداية نظيفة 0)', desc: 'مسح كل السجلات والأرصدة للبدء من الصفر مع حفظ حسابات الدخول', action: () => typeof Utils !== 'undefined' && Utils.resetBranchToCleanZero() }
                    ]
                });

                sections.push({
                    title: '📑 التبويبات والأنظمة الداخلية للوحة المدير',
                    color: 'indigo',
                    items: [
                        { icon: '📇', label: 'إدارة علاقات المرضى (CRM)', desc: 'المتابعات والواتساب وخدمة العملاء', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('crm'); document.getElementById('tab-content-crm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '👆', label: 'البصمة والجزاءات والورديات', desc: 'حضور وانصراف الطاقم وجدول الورديات', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('hr_biometric'); document.getElementById('tab-content-hr_biometric')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '🛒', label: 'المشتريات والموردين', desc: 'فواتير الموردين وأوامر الشراء', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('procurement'); document.getElementById('tab-content-procurement')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '📈', label: 'مركز التقارير والإحصائيات', desc: 'مؤشرات الأداء والرسوم البيانية', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('reports'); document.getElementById('tab-content-reports')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '💰', label: 'نسب وعمولات الأطباء', desc: 'حساب مستحقات الاستشاريين والأخصائيين', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('commissions'); document.getElementById('tab-content-commissions')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '🎯', label: 'نظام صفر غياب (Zero No-Show)', desc: 'قائمة الانتظار الذكية وتقليل الغياب', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('zeroshow'); document.getElementById('tab-content-zeroshow')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '🏦', label: 'مركز القيادة المالية (RCM)', desc: 'قائمة الدخل وأعمار الديون والتدفقات', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('fincommand'); document.getElementById('tab-content-fincommand')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
                        { icon: '🧭', label: 'غرفة القيادة الشاملة 360°', desc: 'ملخص الإغلاق اليومي وحوكمة الذكاء الاصطناعي', action: () => { if (typeof ClinicAdminApp !== 'undefined') { ClinicAdminApp.switchTab('cockpit360'); document.getElementById('tab-content-cockpit360')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } }
                    ]
                });
            }
        }

        // =====================================================================
        // 2. المحاسب والمدير المالي (Accountant) — فقط داخل صفحة المحاسب لمنع ظهور أزرار غير محمّلة بالصفحات الأخرى
        // =====================================================================
        if (page === 'accountant') {
            sections.push({
                title: '🧾 الفوترة والتحصيل والمصروفات اليومية',
                color: 'emerald',
                items: [
                    { icon: '📥', label: 'استيراد شيت شغل الشهر (إيرادات Excel)', desc: 'رفع شيت إيرادات الشهر ليسمّع في المحاسب والمدير والخزنة بدقة', action: () => typeof PatientRegistry !== 'undefined' && PatientRegistry.openExcelImportModal('revenues') },
                    { icon: '📥', label: 'استيراد شيت المصروفات (Excel)', desc: 'رفع شيت مصروفات الشهر ليُخصم تلقائياً من الربح والخزنة', action: () => typeof PatientRegistry !== 'undefined' && PatientRegistry.openExcelImportModal('expenses') },
                    { icon: '🏦', label: 'معادلة رصيد الخزنة والرصيد الافتتاحي', desc: 'حساب دقيق لرصيد الخزنة والدرج والإلكتروني بدقة 100%', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openTreasurySettingsModal() },
                    { icon: '📊', label: 'إجراءات اليوم بيومه ومجمّع الأطباء', desc: 'إجراءات كل يوم + عدد حالات كل طبيب (كشف • متابعة • جلسات)', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openDailyProceduresAndDoctorsModal() },
                    { icon: '🌍', label: 'العملة والضريبة الخليجية (VAT / ZATCA QR)', desc: 'إعدادات ضريبة القيمة المضافة وباركود هيئة الزكاة السعودية والعملات', action: () => typeof RegionalTax !== 'undefined' && RegionalTax.openSettingsModal() },
                    { icon: '🎁', label: 'باقات الجلسات والأقساط (الإيراد المؤجل)', desc: 'متابعة تحصيل الباقات والأقساط والإيراد المحقق والمؤجل', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('packages') },
                    { icon: '📱', label: 'ملخص إقفال اليوم للمالك (واتساب)', desc: 'إرسال تقرير الإيراد والخزنة اليومي للمالك بضغطة زر', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('owner_digest') },
                    { icon: '🧾', label: 'فاتورة تحصيل (مريض / كاش)', desc: 'إصدار وطباعة فاتورة تحصيل رسمية A4', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openCollectionInvoiceModal({ mode: 'cash_patient' }) },
                    { icon: '🏢', label: 'مطالبة وفاتورة شركات', desc: 'تجميع مطالبات شركات التأمين والنقابات', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openCollectionInvoiceModal({ mode: 'corporate_claim' }) },
                    { icon: '💸', label: 'تسجيل مصروف يومي', desc: 'قيد مصروف تشغيلي جديد في الدفتر المالي', action: () => typeof AccountantApp !== 'undefined' && AccountantApp.openAddExpenseModal() },
                    { icon: '📊', label: 'تقرير يومي / شهري مخصص', desc: 'اختيار الفترة والبنود وطباعة التقرير', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openCustomReportModal('monthly') },
                    { icon: '📅', label: 'تفصيل أشهر السنة (12 شهر)', desc: 'مقارنة الإيراد والمصروف وصافي الربح شهرياً', action: () => typeof FinancialBilling !== 'undefined' && FinancialBilling.openAnnualMonthsBreakdownModal() },
                    { icon: '🖨️', label: 'طباعة التقرير المالي الكامل', desc: 'تقرير مالي شامل معتمد للطباعة', action: () => typeof AccountantApp !== 'undefined' && AccountantApp.printFullFinancialReport() },
                    { icon: '📗', label: 'تصدير اليومية المالية Excel', desc: 'تحميل دفتر الحركات المالية ملف Excel', action: () => typeof AccountantApp !== 'undefined' && AccountantApp.exportFinancialLedgerExcel() },
                    { icon: '📑', label: 'تصدير التقرير المالي الشامل', desc: 'ملف Excel شامل بالإيرادات والمصروفات', action: () => typeof AccountantApp !== 'undefined' && AccountantApp.exportComprehensiveFinancialReport() }
                ]
            });

            sections.push({
                title: '💼 التعاقدات والأسعار والرواتب والمخازن والرقابة',
                color: 'sky',
                items: [
                    { icon: '🤝', label: 'إدارة التعاقدات والخصم', desc: 'إضافة وتعديل عقود الشركات ونسب التحمل', action: () => typeof CatalogManager !== 'undefined' && CatalogManager.openMasterCatalogModal('contracts') },
                    { icon: '💰', label: 'الأسعار والإجراءات والفحوصات', desc: 'تحديث لوائح الأسعار والجرد الموحد', action: () => typeof CatalogManager !== 'undefined' && CatalogManager.openMasterCatalogModal('sheet_procs') },
                    { icon: '👥', label: 'رواتب HR وعمولات الأطباء', desc: 'مراجعة مسير الرواتب ونسب الاستشاريين', action: () => typeof HRPayroll !== 'undefined' && HRPayroll.openHRModal('payroll') },
                    { icon: '🩺', label: 'نسب ومستحقات الأطباء (كاش + تعاقد)', desc: 'حساب صافي دخل كل طبيب (كاش + تعاقد) بدقة بدون إكسل', action: () => typeof DoctorCommissions !== 'undefined' && DoctorCommissions.openModal() },
                    { icon: '📑', label: 'المطالبات الشهرية والمرفوضات (P2)', desc: 'تجميع مطالبات شركات التأمين وتسجيل التحصيل وأسباب الرفض', action: () => typeof InsuranceClaims !== 'undefined' && InsuranceClaims.openModal('claims') },
                    { icon: '📈', label: 'لوحة مؤشرات الأداء التنفيذية (KPIs)', desc: 'كاش مقابل تعاقدات، إيراد الأقسام، الغياب و TAT', action: () => typeof ExecutiveKPIs !== 'undefined' && ExecutiveKPIs.openModal() },
                    { icon: '🛡️', label: 'سجل التدقيق والرقابة (Audit Log)', desc: 'مراجعة الخصومات والمرتجعات وإلغاء الفواتير والورديات', action: () => typeof AuditLog !== 'undefined' && AuditLog.openModal() },
                    { icon: '📦', label: 'المخازن والمشتريات', desc: 'مراجعة أرصدة وتكاليف المخازن الأربعة', action: () => typeof WarehouseEngine !== 'undefined' && WarehouseEngine.openWarehouseModal('stock') },
                    { icon: '🏢', label: 'إدارة الفروع المعزولة', desc: 'إضافة وتفعيل الفروع وحساباتها المستقلة', action: () => typeof BranchManager !== 'undefined' && BranchManager.openBranchesModal() },
                    { icon: '📋', label: 'شاشة الزيارات (تعديل/مسح/فتح)', desc: 'صلاحية مراجعة وتعديل وفتح الزيارات المغلقة', action: () => this._go('dashboards/receptionist/index.html') },
                    { icon: '🔄', label: 'تحديث البيانات المالية', desc: 'تحديث أرصدة الخزنة والدفتر والمصروفات', action: () => typeof AccountantApp !== 'undefined' && AccountantApp.loadFinancialData(true) },
                    { icon: '🔌', label: 'تكامل Google Sheets (اختياري)', desc: 'تفعيل أو إيقاف المزامنة الخارجية الاختيارية', badge: sheetsOn ? 'مفعّل ✓' : 'اختياري', badgeColor: sheetsOn ? 'emerald' : 'amber', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openSyncModal() },
                    { icon: '🔐', label: 'نسخ احتياطي آمن (AES-256)', desc: 'حفظ واستعادة نسخة مشفّرة مجانية', action: () => typeof LocalBackup !== 'undefined' && LocalBackup.openBackupVaultModal() },
                    { icon: '🧹', label: 'تصفير شامل للنظام (بداية نظيفة 0)', desc: 'مسح كل السجلات والأرصدة للبدء من الصفر مع حفظ حسابات الدخول', action: () => typeof Utils !== 'undefined' && Utils.resetBranchToCleanZero() }
                ]
            });
        }

        // =====================================================================
        // 3. الاستقبال ومدير الريسبشن (Receptionist & Reception Manager)
        // =====================================================================
        if (page === 'receptionist') {
            sections.push({
                title: '🛎️ الحجوزات وتأكيد المواعيد والمرضى',
                color: 'teal',
                items: [
                    { icon: '✅', label: 'مركز تأكيد الحجوزات (5 مراحل)', desc: 'تأكيد الحجوزات المعلّقة وإدخال المرضى للطبيب', action: () => document.getElementById('rec-booking-pipeline-section')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '➕', label: 'حجز حالة وإجراء جديد', desc: 'تسجيل مريض جديد وتأكيد الحجز في النظام', action: () => document.getElementById('btn-open-booking-modal')?.click() },
                    { icon: '🗓️', label: 'قوائم العيادات (يومي / أسبوعي / شهري)', desc: 'الشريط الجانبي للتاريخ واليوم وحالات كل يوم بيومه', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.scrollToWeeklyClinics() },
                    { icon: '📊', label: 'إجراءات اليوم بيومه ومجمّع الأطباء', desc: 'إجراءات كل يوم + عدد حالات كل طبيب (كشف • متابعة • جلسات)', action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openDailyProceduresAndDoctorsModal() },
                    { icon: '🌍', label: 'العملة والضريبة الخليجية (VAT / ZATCA QR)', desc: 'تبديل العملة وضريبة القيمة المضافة وباركود ZATCA والفاتورة ثنائية اللغة', action: () => typeof RegionalTax !== 'undefined' && RegionalTax.openSettingsModal() },
                    { icon: '⏱️', label: 'جدول المواعيد الزمنية (Time Slots)', desc: 'عرض الأوقات المتاحة والمحجوزة لكل طبيب ومنع التضارب', action: () => typeof ClinicalStandards !== 'undefined' && ClinicalStandards.openTimeSlotStudioModal() },
                    { icon: '✍️', label: 'إقرار موافقة المريض (توقيع إلكتروني)', desc: 'توقيع المريض على تابلت الاستقبال وأرشفة وطباعة الإقرار A4', action: () => typeof ClinicalStandards !== 'undefined' && ClinicalStandards.openConsentModal() },
                    { icon: '🎁', label: 'باقات الجلسات والتقسيط والخصم التلقائي', desc: 'فتح باقة جلسات وخصم كل جلسة وتحصيل الأقساط تلقائياً', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('packages') },
                    { icon: '💬', label: 'مركز CRM (تذكير الغد • استرجاع • تقييم Google)', desc: 'إرسال تذكيرات مواعيد الغد ورسائل استرجاع المرضى ورابط تقييم جوجل', action: () => typeof GrowthCRM !== 'undefined' && GrowthCRM.openStudioModal('crm') },
                    { icon: '🌐', label: 'رابط وبوستر الحجز الأونلاين (QR)', desc: 'طباعة بوستر QR للاستقبال ونسخ رابط الحجز المباشر لمرضى المركز', action: () => typeof ClinicalPro !== 'undefined' && ClinicalPro.openOnlineBookingPosterModal() },
                    { icon: '🧑‍⚕️', label: 'ملفات المرضى 360° والباقات', desc: 'فتح الأرشيف الطبي الموحد وباقات الجلسات', action: () => typeof PatientEMR360 !== 'undefined' && PatientEMR360.openModal() },
                    { icon: '📅', label: 'الغرف والباقات المتكررة والانتظار', desc: 'تسكين الغرف الـ 18 وحجز باقات الجلسات', action: () => typeof SmartBooking !== 'undefined' && SmartBooking.openBookingStudioModal('rooms') },
                    { icon: '💳', label: 'مرضى عليهم متبقي مالي', desc: 'تصفية الجدول على الأرصدة المستحقة فقط', action: () => { const s = document.getElementById('rec-filter-select'); if (s) { s.value = 'balance_due'; typeof ReceptionistApp !== 'undefined' && ReceptionistApp.onSearchChanged(); s.scrollIntoView({ behavior: 'smooth' }); } } },
                    { icon: '📺', label: 'شاشة صالة الانتظار (TV)', desc: 'فتح شاشة النداء الصوتي والدور الحي', action: () => this._go('dashboards/queue/index.html', true) }
                ]
            });

            sections.push({
                title: '🧾 الإيصالات والوردية والتكاملات',
                color: 'emerald',
                items: [
                    { icon: '🧾', label: 'طباعة إيصال فوري بعد المحاسبة', desc: 'الانتقال لمحطة الإيصالات الحرارية وA4', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.scrollToReceiptBox() },
                    { icon: '🖨️', label: 'طباعة كشف حجوزات اليوم', desc: 'نسخة رسمية لجدول الحالات اليومي', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.printDailySchedule() },
                    { icon: '📗', label: 'تقفيل الوردية والخزينة', desc: 'حصر التحصيل النقدي والتعاقدات لنهاية الشيفت', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.openShiftCloseoutModal() },
                    { icon: '🔄', label: 'تحديث قائمة الحالات', desc: 'إعادة قراءة أحدث الحجوزات والتعديلات', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.pullFromGoogleSheet() },
                    { icon: '🔌', label: 'تكامل Google Sheets (اختياري)', desc: 'إضافة اختيارية للربط مع شيت جوجل عند الطلب', badge: sheetsOn ? 'مفعّل ✓' : 'اختياري', badgeColor: sheetsOn ? 'emerald' : 'amber', action: () => typeof ReceptionistApp !== 'undefined' && ReceptionistApp.openGoogleSheetSettings() }
                ]
            });
        }

        // =====================================================================
        // 4. الطبيب المعالج (Doctor)
        // =====================================================================
        if (page === 'doctor') {
            sections.push({
                title: '🩺 أدوات غرفة الكشف والملف الطبي',
                color: 'purple',
                items: [
                    { icon: '🩺', label: 'وضع الكشف والروشتة العام', desc: 'التشخيص والعلامات الحيوية والروشتة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.switchClinicMode('general') },
                    { icon: '🧬', label: 'دليل أكواد التشخيص (ICD-10 & CPT)', desc: 'إدراج كود تشخيص قياسي للتأمين والروشتة ثنائية اللغة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openIcd10Picker() },
                    { icon: '📋', label: 'توثيق SOAP Notes وحاسبة BMI', desc: 'التوثيق السريري القياسي للخليج والعلامات الحيوية وتقرير A4', action: () => typeof ClinicalPro !== 'undefined' && ClinicalPro.openSoapModal() },
                    { icon: '📸', label: 'مقارنة صور قبل وبعد (Before & After)', desc: 'شريط مقارنة تفاعلي لصور المريض قبل وبعد العلاج + طباعة A4', action: () => typeof ClinicalPro !== 'undefined' && ClinicalPro.openBeforeAfterModal() },
                    { icon: '✍️', label: 'إقرار موافقة المريض (Digital Consent)', desc: 'توقيع إلكتروني للمريض وأرشفة الإقرار ثنائي اللغة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openPatientConsentModal() },
                    { icon: '📄', label: 'كتابة وطباعة تقرير طبي', desc: 'نماذج التقارير الطبية الرسمية والإجازات', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.switchClinicMode('report') },
                    { icon: '🦷', label: 'وضع عيادة الأسنان المدمج', desc: 'مخطط الأسنان التفاعلي', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.switchClinicMode('dental') },
                    { icon: '🏥', label: 'وضع عمليات اليوم الواحد', desc: 'توثيق الجراحات الصغرى والتخدير', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.switchClinicMode('surgery') },
                    { icon: '🧑‍⚕️', label: 'ملف المريض الموحد 360°', desc: 'التاريخ المرضي والزيارات والنتائج السابقة', action: () => typeof PatientEMR360 !== 'undefined' && PatientEMR360.openModal(typeof DoctorApp !== 'undefined' && DoctorApp.activeAppointment ? DoctorApp.activeAppointment.patient_id : null) },
                    { icon: '🔬', label: 'طلب تحاليل معمل (LIS)', desc: 'اختيار من 200+ تحليل وإرسال للمعمل', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openOrderLabModal() },
                    { icon: '🩻', label: 'طلب أشعة تشخيصية (RIS)', desc: 'اختيار من 170+ فحص أشعة وإرسال للقسم', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openOrderRadModal() },
                    { icon: '⚡', label: 'طلب إجراء / جلسة طبية', desc: 'إضافة إجراء علاجي أو جلسة من كتالوج العيادة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openOrderProcedureModal() },
                    { icon: '📂', label: 'نتائج وسجل تحاليل وأشعة المريض', desc: 'استعراض تقارير المعمل والأشعة السابقة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openPatientHistoryResultsModal() },
                    { icon: '🩸', label: 'مركز سحب العينات والباركود', desc: 'متابعة العينات المطلوبة للمريض', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openSamplingHubModal() },
                    { icon: '🖨️', label: 'طباعة الروشتة الحالية', desc: 'معاينة وطباعة الروشتة A4 / A5', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openPrintPrescriptionModal('a4') },
                    { icon: '🔊', label: 'نداء المريض صوتياً وTV', desc: 'استدعاء المريض الحالي على شاشة الصالة', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.callActivePatientVoice() },
                    { icon: '🔄', label: 'تحديث قائمة حجوزات اليوم', desc: 'جلب أحدث حالات الانتظار من الريسبشن والشيت', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.refreshBookingsFromSheet() },
                    { icon: '💰', label: 'مستحقاتي وعمولاتي', desc: 'متابعة كشوفات ونسب الطبيب', action: () => typeof DoctorApp !== 'undefined' && DoctorApp.openMyCommissionsModal() },
                    { icon: '📺', label: 'شاشة صالة الانتظار TV', desc: 'عرض شاشة الانتظار في تبويب جديد', action: () => this._go('dashboards/queue/index.html', true) }
                ]
            });
        }

        // =====================================================================
        // 5. طبيب الأسنان المستقل (Dentist)
        // =====================================================================
        if (page === 'dentist') {
            sections.push({
                title: '🦷 محطة وأدوات طبيب الأسنان',
                color: 'cyan',
                items: [
                    { icon: '🦷', label: 'مخطط الأسنان (32 سن FDI)', desc: 'توثيق حالة الأسنان وخطة العلاج', action: () => typeof DentistApp !== 'undefined' && DentistApp.switchTab('chart') },
                    { icon: '🩻', label: 'طلب أشعة أسنان (OPG / CBCT)', desc: 'إصدار وطباعة طلبات الأشعة', action: () => typeof DentistApp !== 'undefined' && DentistApp.switchTab('rad') },
                    { icon: '💊', label: 'روشتة وعلاج الأسنان', desc: 'وصف وطباعة الأدوية والجرعات', action: () => typeof DentistApp !== 'undefined' && DentistApp.switchTab('rx') },
                    { icon: '🔬', label: 'طلب تحاليل معمل قبل الإجراء', desc: 'باقات السيولة والسكر وصورة الدم', action: () => typeof DentistApp !== 'undefined' && DentistApp.switchTab('lab') },
                    { icon: '📄', label: 'تقرير طبي أسنان رسمي', desc: 'إعداد وطباعة تقرير الحالة', action: () => typeof DentistApp !== 'undefined' && DentistApp.switchTab('report') },
                    { icon: '🧑‍⚕️', label: 'ملف المريض الموحد 360°', desc: 'تاريخ المريض الكامل بالمركز', action: () => typeof PatientEMR360 !== 'undefined' && PatientEMR360.openModal(typeof DentistApp !== 'undefined' && DentistApp.activePatient ? DentistApp.activePatient.patient_id : null) },
                    { icon: '🔬', label: 'فتح سيستم المعمل (LIS)', desc: 'متابعة تحاليل المرضى المحوّلين', action: () => this._go('dashboards/lab/index.html') },
                    { icon: '🩻', label: 'فتح سيستم الأشعة (RIS)', desc: 'متابعة صور البانوراما وCBCT', action: () => this._go('dashboards/radiology/index.html') }
                ]
            });
        }

        // =====================================================================
        // 6. المعمل (Lab LIS)
        // =====================================================================
        if (page === 'lab') {
            sections.push({
                title: '🔬 مراحل تشغيل المعمل (LIS Pro)',
                color: 'indigo',
                items: [
                    { icon: '📋', label: 'استقبال وحجز التحاليل', desc: 'حجز Walk-In واستقبال تحويلات العيادات', action: () => typeof LabApp !== 'undefined' && LabApp.switchTab('reception') },
                    { icon: '🩸', label: 'سحب العينات والباركود الحراري', desc: 'تأكيد السحب وطباعة ملصقات الأنابيب', action: () => typeof LabApp !== 'undefined' && LabApp.switchTab('sampling') },
                    { icon: '🧪', label: 'إدخال واعتماد وطباعة النتائج', desc: 'التقرير المجمّع وDelta Check وPANIC', action: () => typeof LabApp !== 'undefined' && LabApp.switchTab('results') },
                    { icon: '📚', label: 'دليل وأسعار التحاليل (+200)', desc: 'استعراض وتحديث أسعار وشروط الفحوصات', action: () => typeof LabApp !== 'undefined' && LabApp.switchTab('catalog') },
                    { icon: '💰', label: 'إيرادات وحسابات المعمل', desc: 'متابعة تحصيل وإيرادات المعمل', action: () => typeof LabApp !== 'undefined' && LabApp.switchTab('finance') },
                    { icon: '📦', label: 'مخزن الكواشف ومستلزمات المعمل', desc: 'الأنابيب والكواشف وتواريخ الصلاحية', action: () => typeof WarehouseEngine !== 'undefined' && WarehouseEngine.openWarehouseModal('stock') },
                    { icon: '📗', label: 'تصدير سجل المعمل Excel/CSV', desc: 'تحميل كافة طلبات ونتائج المعمل', action: () => typeof LabApp !== 'undefined' && LabApp.exportLabExcel() }
                ]
            });
        }

        // =====================================================================
        // 7. الأشعة (Radiology RIS)
        // =====================================================================
        if (page === 'radiology') {
            sections.push({
                title: '🩻 مراحل تشغيل الأشعة (RIS)',
                color: 'purple',
                items: [
                    { icon: '📋', label: 'استقبال وحجز الأشعة', desc: 'تسجيل الفحوصات وفحص أمان الصبغة', action: () => typeof RadiologyApp !== 'undefined' && RadiologyApp.switchTab('reception') },
                    { icon: '📝', label: 'كتابة التقارير وقوالب الأشعة', desc: 'قوالب جاهزة وإرفاق الصور وطباعة التقرير', action: () => typeof RadiologyApp !== 'undefined' && RadiologyApp.switchTab('reporting') },
                    { icon: '📚', label: 'دليل وأسعار الأشعة (+170)', desc: 'أجهزة CT / MRI / X-Ray / سونار / أسنان', action: () => typeof RadiologyApp !== 'undefined' && RadiologyApp.switchTab('catalog') },
                    { icon: '💰', label: 'حسابات وإيرادات الأشعة', desc: 'متابعة تحصيل فحوصات الأشعة', action: () => typeof RadiologyApp !== 'undefined' && RadiologyApp.switchTab('finance') },
                    { icon: '📦', label: 'مخزن الأشعة والصبغات', desc: 'متابعة الأفلام والصبغات والمستهلكات', action: () => typeof WarehouseEngine !== 'undefined' && WarehouseEngine.openWarehouseModal('stock') },
                    { icon: '📗', label: 'تصدير سجل الأشعة Excel/CSV', desc: 'تحميل سجل الفحوصات بالكامل', action: () => typeof RadiologyApp !== 'undefined' && RadiologyApp.exportRadExcel() }
                ]
            });
        }

        // =====================================================================
        // 8. الصيدلية (Pharmacy POS)
        // =====================================================================
        if (page === 'pharmacy') {
            sections.push({
                title: '💊 أدوات الصيدلية ونقطة البيع (POS)',
                color: 'emerald',
                items: [
                    { icon: '🩺', label: 'صرف الروشتات الإلكترونية', desc: 'استقبال وصرف روشتات العيادات لحظياً', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.switchSubView('dispense') },
                    { icon: '💊', label: 'كتالوج ومخزون الأدوية', desc: 'أرصدة الصيدلية وتنبيهات الصلاحية', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.switchSubView('inventory') },
                    { icon: '⚠️', label: 'فاحص التداخلات الدوائية', desc: 'التحقق الإكلينيكي من أمان الروشتة', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.switchSubView('interactions') },
                    { icon: '📊', label: 'سجل الفواتير والمبيعات', desc: 'مراجعة فواتير اليوم ومبيعات الكاش والشركات', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.switchSubView('history') },
                    { icon: '➕', label: 'إضافة دواء جديد للمخزون', desc: 'تسجيل صنف دوائي وسعره وتشغيلته', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.openAddDrugModal() },
                    { icon: '⚡', label: 'بيع مباشر سريع (OTC)', desc: 'إصدار فاتورة بيع مباشر بدون روشتة', action: () => typeof PharmacyApp !== 'undefined' && PharmacyApp.openOTCSaleModal() },
                    { icon: '📺', label: 'شاشة صالة الانتظار TV', desc: 'فتح شاشة الانتظار', action: () => this._go('dashboards/queue/index.html', true) }
                ]
            });
        }

        // =====================================================================
        // 9. الكول سنتر وخدمة العملاء (Call Center & CRM)
        // =====================================================================
        if (page === 'callcenter') {
            sections.push({
                title: '🎧 أدوات الكول سنتر وخدمة العملاء (CRM)',
                color: 'teal',
                items: [
                    { icon: '📞', label: 'المكالمات والحجز الهاتفي', desc: 'تسجيل مكالمة وتحويل الحجز للريسبشن فوراً', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.switchTab('calls') },
                    { icon: '🗓️', label: 'تأكيد مواعيد الغد (صفر غياب)', desc: 'الاتصال بالمرضى وتأكيد الحضور', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.switchTab('confirmations') },
                    { icon: '🎯', label: 'متابعة عملاء الإعلانات (Leads)', desc: 'تحويل العملاء المحتملين لحجوزات فعلية', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.switchTab('leads') },
                    { icon: '🎫', label: 'الشكاوى وتقييم ما بعد الزيارة', desc: 'فتح ومتابعة التذاكر وقياس رضا المرضى', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.switchTab('tickets') },
                    { icon: '📊', label: 'مؤشرات الأداء ودليل الأسعار', desc: 'إحصائيات الفريق وأسعار الخدمات للرد السريع', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.switchTab('team') },
                    { icon: '🖨️', label: 'طباعة تقرير الكول سنتر اليومي', desc: 'ملخص المكالمات والحجوزات والتأكيدات', action: () => typeof CallCenterApp !== 'undefined' && CallCenterApp.printDailyReport() }
                ]
            });
        }

        // =====================================================================
        // 10. الموارد البشرية (HR)
        // =====================================================================
        if (page === 'hr') {
            sections.push({
                title: '👥 وحدات الموارد البشرية والرواتب (HR)',
                color: 'sky',
                items: [
                    { icon: '👨‍⚕️', label: 'ملفات الأطباء والتمريض والموظفين', desc: 'سجل العاملين والعقود والشيفتات', action: () => typeof HRPortalApp !== 'undefined' && HRPortalApp.switchTab('staff') },
                    { icon: '⏱️', label: 'البصمة والحضور والإجازات', desc: 'تسجيل ومراجعة البصمة والتأخيرات', action: () => typeof HRPortalApp !== 'undefined' && HRPortalApp.switchTab('attendance') },
                    { icon: '⚖️', label: 'السلف والمكافآت والجزاءات', desc: 'اعتماد الخصومات والحوافز الإدارية', action: () => typeof HRPortalApp !== 'undefined' && HRPortalApp.switchTab('adjustments') },
                    { icon: '💵', label: 'مسيّر الرواتب وعمولات الأطباء', desc: 'احتساب الصافي وطباعة قسائم القبض', action: () => typeof HRPortalApp !== 'undefined' && HRPortalApp.switchTab('payroll') }
                ]
            });
        }

        // =====================================================================
        // 11. المشتريات (Purchasing)
        // =====================================================================
        if (page === 'purchasing') {
            sections.push({
                title: '🛒 دورة المشتريات والموردين (PO / RFQ)',
                color: 'emerald',
                items: [
                    { icon: '🧾', label: 'أوامر الشراء الرسمية (PO)', desc: 'إصدار الأوامر وترحيل الاستلام للمخازن', action: () => typeof PurchasingApp !== 'undefined' && PurchasingApp.switchTab('orders') },
                    { icon: '📥', label: 'طلبات احتياج ونواقص المخازن (PR)', desc: 'تحويل نواقص المخازن لأوامر شراء مباشرة', action: () => typeof PurchasingApp !== 'undefined' && PurchasingApp.switchTab('reqs') },
                    { icon: '🏢', label: 'سجل الموردين والشركات', desc: 'إضافة وتحديث بيانات الموردين وشروط السداد', action: () => typeof PurchasingApp !== 'undefined' && PurchasingApp.switchTab('suppliers') },
                    { icon: '⚖️', label: 'مقارنة عروض الأسعار (RFQ)', desc: 'المفاضلة بين 3 موردين وترسية أقل سعر', action: () => typeof PurchasingApp !== 'undefined' && PurchasingApp.switchTab('rfq') },
                    { icon: '📦', label: 'الانتقال لبوابة المخازن الأربعة', desc: 'مراجعة الأرصدة الفعلية والاستلامات', action: () => this._go('dashboards/warehouse/index.html') }
                ]
            });
        }

        // =====================================================================
        // 12. المخازن (Warehouse)
        // =====================================================================
        if (page === 'warehouse') {
            sections.push({
                title: '📦 منظومة المخازن الأربعة (FEFO / GRN)',
                color: 'amber',
                items: [
                    { icon: '🏭', label: 'أرصدة المخازن الأربعة والصلاحية', desc: 'الرئيسي • العيادات • الأسنان • المعمل والأشعة', action: () => typeof WarehousePortalApp !== 'undefined' && WarehousePortalApp.switchTab('stock') },
                    { icon: '📥', label: 'إذن إضافة وتوريد جديد (GRN)', desc: 'استلام التوريدات برقم التشغيلة والصلاحية', action: () => typeof WarehousePortalApp !== 'undefined' && WarehousePortalApp.switchTab('in') },
                    { icon: '📤', label: 'إذن صرف داخلي للأقسام (FEFO)', desc: 'صرف الأقرب انتهاءً للعيادات والمعمل', action: () => typeof WarehousePortalApp !== 'undefined' && WarehousePortalApp.switchTab('out') },
                    { icon: '📋', label: 'الجرد الفعلي وسجل الحركات', desc: 'مطابقة الجرد الدوري ومراجعة الصادر والوارد', action: () => typeof WarehousePortalApp !== 'undefined' && WarehousePortalApp.switchTab('audit') },
                    { icon: '📤', label: 'إرسال النواقص لقسم المشتريات', desc: 'تحويل الأصناف تحت حد الطلب تلقائياً للمشتريات', action: () => typeof WarehousePortalApp !== 'undefined' && WarehousePortalApp.sendLowStockToPurchasing() },
                    { icon: '🖨️', label: 'طباعة كشف النواقص وطلب الشراء', desc: 'طباعة قائمة الأصناف الحرجة', action: () => typeof WarehouseEngine !== 'undefined' && WarehouseEngine.printAutoPurchaseOrder() },
                    { icon: '🛒', label: 'الانتقال لبوابة المشتريات', desc: 'متابعة أوامر التوريد الصادرة', action: () => this._go('dashboards/purchasing/index.html') }
                ]
            });
        }

        // =====================================================================
        // 13. الإدارة العليا (SuperAdmin)
        // =====================================================================
        if (page === 'superadmin') {
            sections.push({
                title: '👑 أدوات الإدارة العليا والمنصة (SuperAdmin)',
                color: 'indigo',
                items: [
                    { icon: '➕', label: 'إضافة عيادة / مركز طبي جديد', desc: 'تسجيل عيادة جديدة على المنصة', action: () => document.getElementById('add-clinic-modal')?.classList.remove('hidden') },
                    { icon: '📗', label: 'تصدير سجل العيادات (Excel)', desc: 'تحميل كافة بيانات المنصة والفروع', action: () => typeof SuperAdminApp !== 'undefined' && SuperAdminApp.exportAllClinicsExcel() },
                    { icon: '🏥', label: 'فتح لوحة مدير العيادة الشاملة', desc: 'إدارة التشغيل الكامل للعيادة', action: () => this._go('dashboards/admin/index.html') },
                    { icon: '🛡️', label: 'سجل التدقيق المركزي (Audit Log)', desc: 'مراجعة كافة العمليات الحساسة عبر الفروع', action: () => typeof AuditLog !== 'undefined' && AuditLog.openModal() },
                    { icon: '💼', label: 'فتح بوابة المحاسب المالي', desc: 'الرقابة المالية والتعاقدات', action: () => this._go('dashboards/accountant/index.html') }
                ]
            });
        }

        // =====================================================================
        // 14. بوابة المريض (Patient)
        // =====================================================================
        if (page === 'patient') {
            sections.push({
                title: '🧑‍⚕️ خدمات بوابة المريض الإلكترونية',
                color: 'emerald',
                items: [
                    { icon: '📅', label: 'حجز كشف جديد', desc: 'الانتقال لنموذج حجز موعد جديد', action: () => document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '🎫', label: 'تذكرة الانتظار الحية', desc: 'متابعة رقم دورك الحالي بالعيادة', action: () => document.getElementById('patient-live-ticket-card')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '📋', label: 'مواعيدي السابقة والقادمة', desc: 'استعراض جدول الحجوزات والتقييم', action: () => document.getElementById('patient-appointments-table')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '🔬', label: 'نتائج التحاليل والأشعة', desc: 'متابعة وطباعة تقارير الفحوصات', action: () => document.getElementById('patient-results-table')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '💊', label: 'روشتاتي والأدوية الموصوفة', desc: 'استعراض الوصفات الطبية والجرعات', action: () => document.getElementById('patient-prescriptions-table')?.scrollIntoView({ behavior: 'smooth' }) },
                    { icon: '📺', label: 'شاشة صالة الانتظار TV', desc: 'عرض أدوار العيادات الحالية', action: () => this._go('dashboards/queue/index.html', true) }
                ]
            });
        }

        // =====================================================================
        // 15. شاشة الانتظار (Queue TV)
        // =====================================================================
        if (page === 'queue') {
            sections.push({
                title: '📺 تحكم شاشة الانتظار والنداء الذكي',
                color: 'sky',
                items: [
                    { icon: '🔊', label: 'نداء صوتي للحالة التالية', desc: 'استدعاء الدور القادم بالصوت والجرس', action: () => typeof QueueApp !== 'undefined' && QueueApp.callNextRandom() },
                    { icon: '🔔', label: 'تشغيل رنين الجرس فقط', desc: 'اختبار نغمة التنبيه بالصالة', action: () => typeof QueueApp !== 'undefined' && QueueApp.playChime() },
                    { icon: '🔇', label: 'تبديل كتم / تشغيل الصوت', desc: 'التحكم في النداء الصوتي', action: () => typeof QueueApp !== 'undefined' && QueueApp.toggleMute() },
                    { icon: '⛶', label: 'تفعيل / إنهاء ملء الشاشة', desc: 'عرض تلفزيوني كامل لصالة الانتظار', action: () => typeof QueueApp !== 'undefined' && QueueApp.toggleFullscreen() },
                    { icon: '🏥', label: 'العودة للوحة الإدارة', desc: 'الانتقال للوحة مدير العيادة', action: () => this._go('dashboards/admin/index.html') }
                ]
            });
        }

        // =====================================================================
        // استوديوهات النسخ التخصصية الـ 8 (المستشفى HIS • الأسنان • الجلدية والليزر • العلاج الطبيعي • توريدات الصيدلية)
        // =====================================================================
        if (page !== 'patient' && page !== 'queue') {
            const specItems = [];
            if (fMode.key === 'poly') {
                specItems.push({ icon: '🏥', label: 'مركز تشغيل المستشفيات (الأسرة • الطوارئ • العمليات • التمريض)', desc: 'خريطة 16 سرير وتسكين وخروج • فرز الطوارئ ER • غرف العمليات وCost/Case • سجل التمريض MAR', badge: 'Hospital HIS', badgeColor: 'sky', action: () => this._openSpecialtyStudio('HospitalHIS', 'beds') });
                specItems.push({ icon: '🚨', label: 'الاعتماد العالمي للمستشفيات (فاتورة الخروج • NEWS2 • بنك الدم)', desc: 'فاتورة الإقامة الموحدة + مقياس الإنذار المبكر NEWS2 + بنك الدم Cross-Match (JCI/CBAHI)', badge: 'v5.0 Global', badgeColor: 'emerald', action: () => this._openGlobalV5('HospitalGlobalV5', 'final_bill') });
            }
            if (fMode.key === 'clinics_only' || fMode.key === 'poly' || page === 'doctor' || page === 'receptionist') {
                specItems.push({ icon: '📹', label: 'الاستشارة الأونلاين Telemedicine + الملف العائلي والأمراض المزمنة', desc: 'جلسات فيديو بالدفع المسبق + ربط الأسرة تحت ملف واحد + متابعة السكر والضغط', badge: 'v5.0 Global', badgeColor: 'emerald', action: () => this._openGlobalV5('ClinicsGlobalV5', 'telemed') });
            }
            if (fMode.key === 'lab_only' || page === 'lab' || fMode.key === 'poly') {
                specItems.push({ icon: '📊', label: 'ضبط الجودة Levey-Jennings (ISO 15189) والسحب المنزلي', desc: 'مخطط ضبط الجودة الداخلي وقواعد Westgard + جدولة السحب المنزلي', badge: 'ISO 15189', badgeColor: 'sky', action: () => this._openGlobalV5('LabGlobalV5', 'qc') });
            }
            if (fMode.key === 'radiology_only' || page === 'radiology' || fMode.key === 'poly') {
                specItems.push({ icon: '🎙️', label: 'الإملاء الصوتي للتقارير + عارض صور الأشعة + جرعة الإشعاع', desc: 'كتابة التقارير بالصوت AR/EN + أدوات تكبير وتباين الصور + توثيق DLP/mGy', badge: 'v5.0 Global', badgeColor: 'sky', action: () => this._openGlobalV5('RadiologyGlobalV5', 'voice') });
            }
            if (fMode.key === 'dental_only' || page === 'dentist' || fMode.key === 'poly') {
                specItems.push({ icon: '🦷', label: 'استوديو تخصصات الأسنان الـ 8 ومعمل التركيبات', desc: 'عصب • تركيبات • زراعة • تقويم • لثة • جراحة + تتبع معمل التركيبات + أشعة OPG/CBCT ومعمل وعلاج', badge: 'Dental Pro', badgeColor: 'sky', action: () => this._openSpecialtyStudio('DentalPro', 'specialties') });
                specItems.push({ icon: '👶', label: 'أسنان الأطفال (20) + اللثة 6-Point + جواز الزراعة والتعقيم', desc: 'مخطط لبني FDI 51–85 + قياس الجيوب اللثوية + Implant Passport وسجل الأوتوكلاف', badge: 'v5.0 Global', badgeColor: 'emerald', action: () => this._openGlobalV5('DentalGlobalV5', 'pedo') });
            }
            if (fMode.key === 'derma_only' || page === 'doctor') {
                specItems.push({ icon: '✨', label: 'استوديو الجلدية والليزر والفيلر والبوتوكس', desc: 'كافة تخصصات الجلدية • سجل جلسات الليزر (الجهاز/النبضات) • حقن الفيلر والبوتوكس • طلب أشعة ومعمل وعلاج', badge: 'Derma Pro', badgeColor: 'rose', action: () => this._openSpecialtyStudio('DermaLaserPro', 'laser') });
                specItems.push({ icon: '🗺️', label: 'خريطة الوجه التفاعلية SVG + عداد نبضات الليزر والسرنجات', desc: 'تحديد نقاط الفيلر والبوتوكس على رسم الوجه + خصم آلي لسرنجات الحقن وعمر لمبة الليزر', badge: 'v5.0 Global', badgeColor: 'rose', action: () => this._openGlobalV5('DermaGlobalV5', 'face_map') });
            }
            if (fMode.key === 'physio_only' || page === 'doctor') {
                specItems.push({ icon: '⚡', label: 'استوديو العلاج الطبيعي والتأهيل (VAS • ROM • MMT)', desc: 'تخصصات العلاج الطبيعي • بطاقة التقييم السريري والأجهزة (Shockwave/Laser/TENS) • طلب أشعة وتحليل وعلاج', badge: 'Physio Pro', badgeColor: 'amber', action: () => this._openSpecialtyStudio('PhysioRehabPro', 'assess') });
                specItems.push({ icon: '📈', label: 'خريطة الألم SVG + منحنى التحسن VAS/ROM + التمارين المنزلية HEP', desc: 'توثيق الألم على رسم الجسم + شهادة تحسن بالرسم البياني + إرسال التمارين واتساب', badge: 'v5.0 Global', badgeColor: 'amber', action: () => this._openGlobalV5('PhysioGlobalV5', 'body_map') });
            }
            if (fMode.key === 'pharmacy_only' || page === 'pharmacy' || page === 'purchasing' || page === 'warehouse' || fMode.key === 'poly') {
                specItems.push({ icon: '🚚', label: 'توريدات الصيدلية والموردين ومرتجع الشراء', desc: 'فواتير التوريد بالباتش والصلاحية، تحديث مخزون الصيدلية آلياً، مرتجع الموردين، وكشف حساب A4', badge: 'التوريدات', badgeColor: 'emerald', action: () => this._openSpecialtyStudio('PharmacySuppliersPro', 'supply') });
                specItems.push({ icon: '🧬', label: 'البيع بالشريط/القرص + البديل الدوائي الذكي + رادار الهالك والولاء', desc: 'خصم كسري دقيق + اقتراح البدائل بنفس المادة الفعالة + نقاط ولاء وكاش باك', badge: 'v5.0 Global', badgeColor: 'emerald', action: () => this._openGlobalV5('PharmacyGlobalV5', 'fractional') });
            }
            if (specItems.length) {
                sections.unshift({
                    title: '⭐ الاستوديوهات التخصصية للنسخة النشطة',
                    color: 'indigo',
                    items: specItems
                });
            }
        }

        // =====================================================================
        // طباعة التقرير اليومي والإحصائية اليومية (تأكيد فقط / حجز جلسات اليوم / الكل) — متاح لكل يوزر!
        // =====================================================================
        if (page !== 'patient' && page !== 'queue') {
            sections.unshift({
                title: '🖨️ طباعة التقرير اليومي والإحصائية اليومية',
                color: 'emerald',
                items: [
                    { icon: '✅', label: 'التقرير اليومي الشامل (حالات التأكيد فقط)', desc: 'اختيار وطباعة التقرير والإحصائية اليومية للحالات المؤكدة فقط (A4 / حراري 80mm / Excel)', badge: 'التأكيد فقط', badgeColor: 'emerald', action: () => this._openDailyReportCenter('confirmed_only') },
                    { icon: '⚡', label: 'طباعة تقرير حجز جلسات اليوم', desc: 'كشف وإحصائية جلسات اليوم فقط (محجوز + مؤكد) بالاسم والعيادة والطبيب والمبلغ', badge: 'جلسات اليوم', badgeColor: 'sky', action: () => this._openDailyReportCenter('sessions_today') }
                ]
            });
        }

        // =====================================================================
        // سجل المرضى الموحد واستيراد إكسل (مشترك ومتاح في كل شاشة بالنظام!)
        // =====================================================================
        if (page !== 'queue') {
            sections.unshift({
                title: '📋 سجل المرضى الموحد واستيراد شيت إكسل',
                color: 'teal',
                items: [
                    { icon: '📋', label: 'سجل المرضى الموحد', desc: 'نقل وإدارة بيانات المرضى: الاسم، السن، العنوان، التعاقد (كاش/شركة)', action: () => this._openPatientRegistry('list') },
                    { icon: '📥', label: 'استيراد بيانات المرضى من شيت إكسل', desc: 'ارفع ملف Excel (.xlsx / .csv) وسيقرأ السيستم بيانات المرضى تلقائياً', action: () => this._openPatientRegistry('import') }
                ]
            });
        }

        // =====================================================================
        // قسم الحوكمة والصلاحيات والمهام وحساب المستخدم (مشترك ومخصّص لكل يوزر!)
        // =====================================================================
        if (prof && page !== 'patient' && page !== 'queue') {
            const govItems = [
                { icon: '📋', label: 'مهام اليوزر والقسم اليومية', desc: 'قائمة المهام القياسية وإسناد مهام للموظفين', action: () => typeof Auth !== 'undefined' && Auth.openDepartmentTasksModal() }
            ];

            if (!isTrial) {
                govItems.push({ icon: '🔑', label: 'تغيير كلمة المرور الخاصة بي', desc: 'تحديث كلمة السر بأمان لحسابك الحالي', action: () => typeof Auth !== 'undefined' && Auth.openChangeMyPasswordModal() });
            }

            if (canCreateStaff) {
                govItems.push({ icon: '👥', label: 'إضافة يوزرات لموظفي القسم', desc: 'إنشاء حسابات جديدة للقسم (تُفعّل من المدير/المحاسب)', action: () => typeof Auth !== 'undefined' && Auth.openCreateStaffUsersModal() });
            }

            if (canGrant) {
                govItems.push({
                    icon: '🛡️',
                    label: 'إدارة اليوزرات ومنح الصلاحيات',
                    desc: pendingCount > 0 ? `يوجد (${pendingCount}) حساب جديد بانتظار التفعيل!` : 'تفعيل الحسابات وتحديد الصلاحيات بدقة',
                    badge: pendingCount > 0 ? `${pendingCount} جديد` : null,
                    badgeColor: 'rose',
                    action: () => typeof Auth !== 'undefined' && Auth.openPermissionsGovernanceModal()
                });
            }

            if (isMgrMaster || isTrial) {
                govItems.push({
                    icon: '🚀',
                    label: isTrial ? 'تجربة باقي شاشات السيستم' : 'المرور لأي يوزر (بدون باسورد)',
                    desc: isTrial ? 'استكشف جميع البوابات خلال جلستك التجريبية' : 'دخول فوري كمدير عيادة لأي حساب ومراجعة شغله',
                    action: () => typeof Auth !== 'undefined' && Auth.openQuickSwitchUserModal()
                });
            }

            if (isMgrMaster) {
                govItems.push({
                    icon: '🎟️',
                    label: 'التحكم في اليوزر التجريبي (مرة واحدة)',
                    desc: trialRuns > 0 ? 'مسموح بالتشغيل لمرة واحدة قادمة' : 'مغلق حالياً — اضغط للسماح بمرة واحدة',
                    badge: trialRuns > 0 ? 'مفتوح (1)' : 'مغلق',
                    badgeColor: trialRuns > 0 ? 'emerald' : 'amber',
                    action: () => typeof Auth !== 'undefined' && Auth.openTrialControlModal()
                });
                govItems.push({
                    icon: '🏥',
                    label: `وضع تشغيل المنشأة (${fMode.shortLabel})`,
                    desc: 'التبديل بين الأنظمة الـ 8 المستقلة أو نسخ رابط أي نسخة للبيع المباشر',
                    action: () => typeof Auth !== 'undefined' && Auth.openFacilityModeModal()
                });
                govItems.push({
                    icon: '🔗',
                    label: `نسخ رابط النسخة المستقلة (/${fMode.editionSlug || 'hospital'})`,
                    desc: 'نسخ الرابط المباشر للعميل لفتح هذا النظام فقط بكل مميزات الوجيه',
                    badge: 'رابط بيع',
                    badgeColor: 'emerald',
                    action: () => {
                        const slug = fMode.editionSlug || 'hospital';
                        if (typeof EditionManager !== 'undefined') EditionManager.copyEditionLink(slug);
                        else if (navigator.clipboard) navigator.clipboard.writeText(`https://al-wagih-clinic.vercel.app/${slug}`);
                    }
                });
            }

            if (isMgrMaster || isAcc) {
                govItems.push({
                    icon: '💼',
                    label: 'تعديل ومسح الإيرادات والمصروفات (في كل اليوزرات)',
                    desc: 'صلاحية مدير العيادات ومدير الحسابات لتعديل أو مسح أي إيراد أو مصروف في أي قسم/يوزر',
                    badge: 'مالي شامل',
                    badgeColor: 'rose',
                    action: () => typeof SheetsSync !== 'undefined' && SheetsSync.openFinancialControlModal('revenues')
                });
            }

            govItems.push({
                icon: '🖨️',
                label: 'ربط وإعداد الطابعات (حراري + ورقي / شبكة)',
                desc: 'ربط طابعة الإيصالات الحرارية (80mm/58mm) والورقية (A4/A5) عبر الشبكة والنت',
                action: () => {
                    if (typeof PrinterManager !== 'undefined') PrinterManager.openSettingsModal('thermal');
                    else if (!document.getElementById('alwagih-pm-auto-script')) {
                        const sc = document.createElement('script');
                        sc.id = 'alwagih-pm-auto-script';
                        sc.src = this._rel('js/printer_manager.js?v=20261224v9');
                        sc.onload = () => { if (typeof PrinterManager !== 'undefined') PrinterManager.openSettingsModal('thermal'); };
                        document.body.appendChild(sc);
                    }
                }
            });

            govItems.push({
                icon: '🛡️',
                label: 'مركز الأمان وحماية النظام (Security Shield)',
                desc: 'القفل التلقائي للشاشة، حماية كلمات المرور، النسخ المشفر AES-256، وسجل التدقيق',
                action: () => {
                    if (typeof SecurityShield !== 'undefined') SecurityShield.openModal();
                    else if (!document.getElementById('alwagih-sec-auto-script')) {
                        const sc = document.createElement('script');
                        sc.id = 'alwagih-sec-auto-script';
                        sc.src = this._rel('js/security_shield.js?v=20261224v9');
                        sc.onload = () => { if (typeof SecurityShield !== 'undefined') SecurityShield.openModal(); };
                        document.body.appendChild(sc);
                    }
                }
            });

            govItems.push({
                icon: '📖',
                label: 'تعليمات وخطوات التشغيل المرتبة (SOP)',
                desc: 'خطوات العمل اليومية بالترتيب (1 ← 2 ← 3) حسب دورك مع إمكانية طباعتها',
                action: () => {
                    if (typeof AlWagihSOP !== 'undefined' && typeof AlWagihSOP.openForCurrentRole === 'function') {
                        AlWagihSOP.openForCurrentRole();
                    } else if (!document.getElementById('alwagih-sop-auto-script')) {
                        const sc = document.createElement('script');
                        sc.id = 'alwagih-sop-auto-script';
                        sc.src = this._rel('js/floating_chatbot.js?v=20261224v9');
                        sc.onload = () => { if (typeof AlWagihSOP !== 'undefined') AlWagihSOP.openForCurrentRole(); };
                        document.body.appendChild(sc);
                    }
                }
            });

            sections.push({
                title: '🛡️ حوكمة الصلاحيات والمهام وحسابي',
                color: 'slate',
                items: govItems
            });
        }

        // تنقل سريع للمحاسب بين البوابات المصرّح له بمراجعتها
        if (isAcc && !isMgrMaster) {
            const accPortals = [
                { key: 'accountant', icon: '💼', label: 'لوحة المحاسب المالي', path: 'dashboards/accountant/index.html' },
                { key: 'receptionist', icon: '🛎️', label: 'الريسبشن والزيارات', path: 'dashboards/receptionist/index.html' },
                { key: 'purchasing', icon: '🛒', label: 'المشتريات PO', path: 'dashboards/purchasing/index.html' },
                { key: 'warehouse', icon: '📦', label: 'المخازن FEFO', path: 'dashboards/warehouse/index.html' },
                { key: 'hr', icon: '👥', label: 'الموارد البشرية والرواتب', path: 'dashboards/hr/index.html' },
                { key: 'callcenter', icon: '🎧', label: 'الكول سنتر CRM', path: 'dashboards/callcenter/index.html' }
            ];
            sections.push({
                title: '🧭 البوابات المصرّح للمحاسب بمراجعتها',
                color: 'emerald',
                compact: true,
                items: accPortals.map(p => ({
                    icon: p.icon,
                    label: p.label,
                    active: p.key === page,
                    action: () => this._go(p.path)
                }))
            });
        }

        // =====================================================================
        // التنقل السريع بين بوابات الأقسام (لمدير العيادة / السوبر أدمن / التجريبي)
        // =====================================================================
        if (isMgrMaster || isTrial) {
            const portals = [
                { key: 'admin', icon: '👑', label: 'مدير العيادة', path: 'dashboards/admin/index.html' },
                { key: 'accountant', icon: '💼', label: 'المحاسب المالي', path: 'dashboards/accountant/index.html' },
                { key: 'receptionist', icon: '🛎️', label: 'الريسبشن', path: 'dashboards/receptionist/index.html' },
                { key: 'callcenter', icon: '🎧', label: 'الكول سنتر CRM', path: 'dashboards/callcenter/index.html' },
                { key: 'hr', icon: '👥', label: 'الموارد البشرية', path: 'dashboards/hr/index.html' },
                { key: 'purchasing', icon: '🛒', label: 'المشتريات PO', path: 'dashboards/purchasing/index.html' },
                { key: 'warehouse', icon: '📦', label: 'المخازن FEFO', path: 'dashboards/warehouse/index.html' },
                { key: 'doctor', icon: '🩺', label: 'الطبيب', path: 'dashboards/doctor/index.html', spec: 'doctor' },
                { key: 'dentist', icon: '🦷', label: 'الأسنان', path: 'dashboards/dentist/index.html', spec: 'dentist' },
                { key: 'lab', icon: '🔬', label: 'المعمل LIS', path: 'dashboards/lab/index.html', spec: 'lab' },
                { key: 'radiology', icon: '🩻', label: 'الأشعة RIS', path: 'dashboards/radiology/index.html', spec: 'radiology' },
                { key: 'pharmacy', icon: '💊', label: 'الصيدلية POS', path: 'dashboards/pharmacy/index.html', spec: 'pharmacist' },
                { key: 'queue', icon: '📺', label: 'شاشة الانتظار TV', path: 'dashboards/queue/index.html', newTab: true },
                { key: 'patient', icon: '🧑‍⚕️', label: 'بوابة المريض', path: 'dashboards/patient/index.html', newTab: true },
                { key: 'superadmin', icon: '🌐', label: 'الإدارة العليا', path: 'dashboards/superadmin/index.html' }
            ].filter(p => !p.spec || fMode.key === 'poly' || (fMode.specialistRoles || []).includes(p.spec));

            sections.push({
                title: '🧭 التنقل السريع بين بوابات النظام',
                color: 'violet',
                compact: true,
                items: portals.map(p => ({
                    icon: p.icon,
                    label: p.label,
                    active: p.key === page,
                    action: () => this._go(p.path, Boolean(p.newTab))
                }))
            });
        }

        return sections;
    },

    _openPatientRegistry(tab = 'list') {
        if (typeof PatientRegistry !== 'undefined' && typeof PatientRegistry.openModal === 'function') {
            PatientRegistry.openModal(tab);
            return;
        }
        if (!document.getElementById('alwagih-pr-auto-script')) {
            const sc = document.createElement('script');
            sc.id = 'alwagih-pr-auto-script';
            sc.src = this._rel('js/patient_registry.js?v=20261224v5');
            sc.onload = () => { if (typeof PatientRegistry !== 'undefined') PatientRegistry.openModal(tab); };
            document.body.appendChild(sc);
        }
    },

    /**
     * حقن الأيقونة الموحدة داخل الشريط العلوي (<header>) لأي لوحة تحكم
     */
    mount() {
        if (typeof document === 'undefined') return;
        const page = this._getCurrentDashboardKey();
        if (page === 'home') return;

        // تحميل سجل المرضى الموحد تلقائياً في كل البوابات إن لم يكن مُدرجاً
        if (typeof PatientRegistry === 'undefined' && !document.getElementById('alwagih-pr-auto-script')) {
            const sc = document.createElement('script');
            sc.id = 'alwagih-pr-auto-script';
            sc.src = this._rel('js/patient_registry.js?v=20261224v9');
            document.body.appendChild(sc);
        }

        // تحميل دليل وتعليمات التشغيل المرتبة (SOP) تلقائياً لكل يوزر
        if (page !== 'queue' && typeof AlWagihSOP === 'undefined' && !document.getElementById('alwagih-sop-auto-script')) {
            const sc2 = document.createElement('script');
            sc2.id = 'alwagih-sop-auto-script';
            sc2.src = this._rel('js/floating_chatbot.js?v=20261224v9');
            document.body.appendChild(sc2);
        }

        // تحميل مدير الطابعات الشبكية ودرع الأمان تلقائياً في كل البوابات
        if (page !== 'queue' && typeof PrinterManager === 'undefined' && !document.getElementById('alwagih-pm-auto-script')) {
            const sc3 = document.createElement('script');
            sc3.id = 'alwagih-pm-auto-script';
            sc3.src = this._rel('js/printer_manager.js?v=20261224v9');
            document.body.appendChild(sc3);
        }
        if (page !== 'queue' && typeof SecurityShield === 'undefined' && !document.getElementById('alwagih-sec-auto-script')) {
            const sc4 = document.createElement('script');
            sc4.id = 'alwagih-sec-auto-script';
            sc4.src = this._rel('js/security_shield.js?v=20261224v9');
            document.body.appendChild(sc4);
        }

        // إزالة شريط الحوكمة الأسود القديم لتوحيد الشريط العلوي ومنع تكدس الصفحات
        document.getElementById('alwagih-universal-gov-bar')?.remove();

        const header = document.querySelector('header');
        if (!header) return;

        // العثور على حاوية أزرار الشريط العلوي (آخر div مباشر داخل الـ container)
        const container = header.querySelector(':scope > div');
        if (!container) return;
        const controlsBox = container.querySelector(':scope > div:last-child');
        if (!controlsBox) return;

        const prof = this._getProfile();
        const isMgrMaster = typeof Auth !== 'undefined' && Auth.isClinicManagerMaster && Auth.isClinicManagerMaster();
        const isTrial = prof && prof.role === 'trial';
        const pendingCount = (typeof Auth !== 'undefined' && Auth.canGrantUserPermissions && Auth.canGrantUserPermissions() && Auth.getPendingPermissionsCount)
            ? Auth.getPendingPermissionsCount()
            : 0;

        // زر العودة السريع لمدير العيادة عند المرور لحساب آخر بدون باسورد
        document.getElementById('rcm-return-manager-btn')?.remove();
        if (isMgrMaster && prof && prof.role !== 'admin' && prof.role !== 'superadmin') {
            const retBtn = document.createElement('button');
            retBtn.id = 'rcm-return-manager-btn';
            retBtn.type = 'button';
            retBtn.onclick = () => Auth.returnToClinicManager();
            retBtn.className = 'btn-press flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-md transition';
            retBtn.innerHTML = '<span>👑</span><span class="hidden md:inline">عودة للمدير ↩</span>';
            controlsBox.insertBefore(retBtn, controlsBox.firstChild);
        }

        // شارة الجلسة التجريبية إذا كان المستخدم تجريبي
        document.getElementById('rcm-trial-badge')?.remove();
        if (isTrial) {
            const tb = document.createElement('span');
            tb.id = 'rcm-trial-badge';
            tb.className = 'px-2.5 py-1 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-black shadow-sm';
            tb.textContent = '🎟️ جلسة تجريبية';
            controlsBox.insertBefore(tb, controlsBox.firstChild);
        }

        // أيقونة «سجل المرضى» المباشرة في الشريط العلوي في كل البوابات
        if (page !== 'queue' && !document.getElementById('rcm-patients-reg-btn')) {
            const prBtn = document.createElement('button');
            prBtn.id = 'rcm-patients-reg-btn';
            prBtn.type = 'button';
            prBtn.onclick = () => this._openPatientRegistry('list');
            prBtn.title = 'سجل المرضى الموحد واستيراد شيت إكسل';
            prBtn.className = 'btn-press flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md shadow-teal-600/20 border border-teal-400/30 transition';
            prBtn.innerHTML = '<span class="text-sm leading-none">📋</span><span>سجل المرضى</span>';
            controlsBox.insertBefore(prBtn, controlsBox.firstChild);
        }

        // إنشاء أو تحديث أيقونة قائمة الصلاحيات والاحتياجات الموحدة
        let btn = document.getElementById('rcm-trigger-btn');
        if (!btn) {
            btn = document.createElement('button');
            btn.id = 'rcm-trigger-btn';
            btn.type = 'button';
            btn.onclick = () => this.toggle();
            btn.title = 'افتح قائمة كافة صلاحياتك وأدواتك واحتياجاتك (Alt+M)';
            btn.className = 'btn-press relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-l from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-black shadow-md shadow-sky-600/25 border border-sky-400/30 transition';
            controlsBox.insertBefore(btn, controlsBox.firstChild);
        }

        const totalTools = this.getSectionsForUser().reduce((sum, s) => sum + (s.items ? s.items.length : 0), 0);
        btn.innerHTML = `
            <span class="text-sm leading-none">🧭</span>
            <span>صلاحياتي وأدواتي</span>
            <span class="px-1.5 py-0.5 rounded-lg bg-white/20 text-[10px] font-mono font-black">${totalTools}</span>
            ${pendingCount > 0 ? `<span id="rcm-pending-dot" class="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black shadow animate-bounce">${pendingCount}</span>` : ''}
        `;

        // إخفاء رابط مدير العيادة الثابت إن لم يكن المستخدم مدير عيادة
        if (prof && prof.role !== 'admin' && prof.role !== 'superadmin' && !isMgrMaster) {
            document.querySelectorAll('a[href*="../admin/index.html"]').forEach(a => a.classList.add('hidden'));
        }

        if (!this._mounted) {
            this._mounted = true;
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this._isOpen) this.close();
                if (e.altKey && (e.key === 'm' || e.key === 'M' || e.key === 'ة')) {
                    e.preventDefault();
                    this.toggle();
                }
            });
        }
    },

    toggle() {
        if (this._isOpen) this.close();
        else this.open();
    },

    open() {
        this._isOpen = true;
        this._searchQuery = '';
        this._renderDrawer();
    },

    close() {
        this._isOpen = false;
        const overlay = document.getElementById('rcm-drawer-overlay');
        if (overlay) overlay.remove();
    },

    onSearch(val) {
        this._searchQuery = String(val || '').toLowerCase().trim();
        this._renderSectionsOnly();
    },

    _renderDrawer() {
        document.getElementById('rcm-drawer-overlay')?.remove();
        const prof = this._getProfile();
        const fMode = (typeof Auth !== 'undefined' && Auth.getFacilityMode) ? Auth.getFacilityMode() : { icon: '🏥', shortLabel: 'المجمع الشامل' };
        const branch = (typeof BranchManager !== 'undefined' && BranchManager.getActiveBranch) ? BranchManager.getActiveBranch() : null;

        const overlay = document.createElement('div');
        overlay.id = 'rcm-drawer-overlay';
        overlay.dir = 'rtl';
        overlay.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex justify-start sm:justify-center items-start pt-14 sm:pt-16 px-2 sm:px-4 pb-6 overflow-y-auto print:hidden';
        overlay.onclick = (e) => { if (e.target === overlay) this.close(); };

        overlay.innerHTML = `
            <div class="w-full max-w-5xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[84vh]">
                <!-- Drawer Header -->
                <div class="bg-gradient-to-l from-slate-900 via-sky-950 to-indigo-950 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-2xl shadow-inner">🧭</div>
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <h3 class="text-sm sm:text-base font-black text-white">قائمة صلاحياتي واحتياجاتي</h3>
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-sky-500/30 text-sky-200 border border-sky-400/40">${prof ? `${prof.full_name} • ${prof.role_label}` : 'بوابة النظام'}</span>
                            </div>
                            <p class="text-[11px] text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                                <span>${fMode.icon} ${fMode.shortLabel}</span>
                                ${branch ? `<span>• 🏢 ${branch.name}</span>` : ''}
                                <span>• اختصار سريع: <kbd class="px-1.5 py-0.5 rounded bg-white/15 font-mono text-[10px]">Alt+M</kbd></span>
                            </p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 w-full sm:w-auto">
                        <div class="relative flex-1 sm:w-64">
                            <input type="text" id="rcm-search-input" oninput="RoleCommandMenu.onSearch(this.value)" placeholder="🔍 ابحث عن أي صلاحية أو أداة..." class="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-400">
                        </div>
                        <button type="button" onclick="RoleCommandMenu.close()" class="w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-600 text-white font-black flex items-center justify-center transition shrink-0" title="إغلاق (Esc)">✕</button>
                    </div>
                </div>

                <!-- Role Permissions Summary Banner -->
                ${prof && prof.permissionsSummary ? `
                <div class="px-4 sm:px-5 py-2 bg-sky-50 dark:bg-sky-950/40 border-b border-sky-100 dark:border-sky-900 text-[11px] text-sky-900 dark:text-sky-200 flex items-center justify-between gap-2 shrink-0">
                    <span><strong>🛡️ ملخص صلاحياتك المعتمدة:</strong> ${prof.permissionsSummary}</span>
                </div>` : ''}

                <!-- Sections Body -->
                <div id="rcm-sections-container" class="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1"></div>

                <!-- Footer -->
                <div class="px-4 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
                    <span>✨ كافة أدواتك وصلاحياتك منظّمة هنا لصفحة عمل هادئة وسريعة</span>
                    <button type="button" onclick="RoleCommandMenu.close()" class="px-3.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 font-bold">إغلاق القائمة</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this._renderSectionsOnly();
        setTimeout(() => document.getElementById('rcm-search-input')?.focus(), 40);
    },

    _renderSectionsOnly() {
        const box = document.getElementById('rcm-sections-container');
        if (!box) return;
        const q = this._searchQuery;
        const sections = this.getSectionsForUser();
        this._boundActions = [];

        const colorMap = {
            teal: 'border-teal-200 dark:border-teal-800/70 bg-teal-50/40 dark:bg-teal-950/20 hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50',
            emerald: 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50',
            sky: 'border-sky-200 dark:border-sky-800/70 bg-sky-50/40 dark:bg-sky-950/20 hover:border-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50',
            indigo: 'border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/20 hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50',
            purple: 'border-purple-200 dark:border-purple-800/70 bg-purple-50/40 dark:bg-purple-950/20 hover:border-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/50',
            cyan: 'border-cyan-200 dark:border-cyan-800/70 bg-cyan-50/40 dark:bg-cyan-950/20 hover:border-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/50',
            amber: 'border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50',
            violet: 'border-violet-200 dark:border-violet-800/70 bg-violet-50/40 dark:bg-violet-950/20 hover:border-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/50',
            slate: 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-sky-400 hover:bg-sky-50/50 dark:hover:bg-slate-800'
        };

        let html = '';
        sections.forEach(sec => {
            const filtered = (sec.items || []).filter(it => {
                if (!q) return true;
                return (it.label || '').toLowerCase().includes(q) || (it.desc || '').toLowerCase().includes(q);
            });
            if (filtered.length === 0) return;

            const cardCls = colorMap[sec.color] || colorMap.slate;

            if (sec.compact) {
                html += `
                    <div class="space-y-2">
                        <h4 class="text-xs font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">${sec.title}</h4>
                        <div class="flex flex-wrap gap-2">
                            ${filtered.map(it => {
                                const idx = this._boundActions.push(it.action) - 1;
                                return `
                                    <button type="button" onclick="RoleCommandMenu._exec(${idx})"
                                        class="btn-press px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${it.active ? 'bg-sky-600 text-white border-sky-600 shadow-sm' : cardCls + ' text-slate-800 dark:text-slate-100'}">
                                        <span>${it.icon}</span>
                                        <span>${it.label}</span>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            } else {
                html += `
                    <div class="space-y-2.5">
                        <h4 class="text-xs font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">${sec.title}</h4>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            ${filtered.map(it => {
                                const idx = this._boundActions.push(it.action) - 1;
                                const badgeCls = it.badgeColor === 'rose'
                                    ? 'bg-rose-500 text-white'
                                    : (it.badgeColor === 'emerald' ? 'bg-emerald-600 text-white' : (it.badgeColor === 'sky' ? 'bg-sky-600 text-white' : 'bg-amber-400 text-slate-950'));
                                return `
                                    <button type="button" onclick="RoleCommandMenu._exec(${idx})"
                                        class="btn-press group text-right p-3 rounded-2xl border transition flex items-start gap-3 shadow-sm ${cardCls}">
                                        <span class="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-lg shrink-0 group-hover:scale-110 transition-transform shadow-sm">${it.icon}</span>
                                        <div class="min-w-0 flex-1">
                                            <div class="flex items-center justify-between gap-1.5">
                                                <span class="text-xs font-black text-slate-900 dark:text-white truncate">${it.label}</span>
                                                ${it.badge ? `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${badgeCls}">${it.badge}</span>` : ''}
                                            </div>
                                            ${it.desc ? `<p class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">${it.desc}</p>` : ''}
                                        </div>
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            }
        });

        box.innerHTML = html || `<div class="py-10 text-center text-xs text-slate-400 font-bold">لا توجد نتائج مطابقة للبحث "${q}"</div>`;
    },

    _openDailyReportCenter(defaultScope = 'confirmed_only') {
        const launch = () => {
            if (typeof DailyReportCenter !== 'undefined' && typeof DailyReportCenter.openModal === 'function') {
                DailyReportCenter.openModal({ defaultScope });
            } else if (typeof Utils !== 'undefined') {
                Utils.showToast('⚠️ جاري تحميل محرك التقارير اليومية...', 'warning');
            }
        };
        if (typeof DailyReportCenter !== 'undefined') {
            launch();
            return;
        }
        if (!document.getElementById('alwagih-drc-auto-script')) {
            const sc = document.createElement('script');
            sc.id = 'alwagih-drc-auto-script';
            sc.src = this._rel('js/daily_report_center.js?v=20261224v22');
            sc.onload = launch;
            document.body.appendChild(sc);
        } else {
            setTimeout(launch, 200);
        }
    },

    _openSpecialtyStudio(engineName, defaultTab) {
        const launch = () => {
            const eng = window[engineName];
            if (eng && typeof eng.openModal === 'function') {
                eng.openModal(defaultTab);
            } else if (typeof Utils !== 'undefined') {
                Utils.showToast('⚠️ جاري تحميل الاستوديو التخصصي...', 'warning');
            }
        };
        if (window[engineName]) {
            launch();
            return;
        }
        if (!document.getElementById('alwagih-spec-auto-script')) {
            const sc = document.createElement('script');
            sc.id = 'alwagih-spec-auto-script';
            sc.src = this._rel('js/specialty_editions_engine.js?v=20261229v25');
            sc.onload = launch;
            document.body.appendChild(sc);
        } else {
            setTimeout(launch, 200);
        }
    },

    _openGlobalV5(engineName, defaultTab) {
        const launch = () => {
            const eng = window[engineName];
            if (eng && typeof eng.openModal === 'function') {
                eng.openModal(defaultTab);
            } else if (typeof Utils !== 'undefined') {
                Utils.showToast('⚠️ جاري تحميل ميزات النسخة العالمية v5.0...', 'warning');
            }
        };
        if (window[engineName]) {
            launch();
            return;
        }
        if (!document.getElementById('alwagih-g5-auto-script')) {
            const sc = document.createElement('script');
            sc.id = 'alwagih-g5-auto-script';
            sc.src = this._rel('js/global_v5_engine.js?v=20261229v25');
            sc.onload = launch;
            document.body.appendChild(sc);
        } else {
            setTimeout(launch, 200);
        }
    },

    _exec(idx) {
        const fn = this._boundActions && this._boundActions[idx];
        this._run(fn);
    }
};

window.RoleCommandMenu = RoleCommandMenu;

if (typeof document !== 'undefined') {
    const autoMount = () => {
        RoleCommandMenu.mount();
        setTimeout(() => RoleCommandMenu.mount(), 350);
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoMount);
    } else {
        autoMount();
    }
}
