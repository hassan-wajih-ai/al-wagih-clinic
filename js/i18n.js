/**
 * نظام الترجمة واللغات المتكامل (i18n Engine v2.0 — عربي ↔ إنجليزي) والوضع الليلي وخدمة الواتساب
 * نظام الوجيه لإدارة العيادات والمراكز الطبية - Al Wagih Clinic Management
 */

const I18N_DICTIONARY = {
    ar: {
        // عام والتنقل
        app_title: "نظام الوجيه لإدارة العيادات والمستشفيات",
        app_subtitle: "نظام سحابي متكامل 100% لإدارة العيادات والمراكز الطبية",
        demo_tag: "نظام المؤسسات متعدد العيادات والفروع",
        login_title: "تسجيل الدخول إلى النظام الطبي",
        login_desc: "أدخل بيانات اعتماد حسابك للدخول إلى لوحة التحكم المخصصة لصلاحياتك",
        email_label: "البريد الإلكتروني أو اسم المستخدم",
        email_placeholder: "manager@alwagih.com أو rec_manager أو reception أو accountant",
        password_label: "كلمة المرور",
        password_placeholder: "أدخل كلمة المرور (الافتراضية: ٤٧٣٨ أو 4738)",
        show_hide_pass: "👁️ إظهار / إخفاء",
        login_btn: "تسجيل الدخول للنظام",
        demo_roles_title: "أدوار الدخول السريع (تجربة النظام بضغطة زر واحدة)",
        demo_roles_desc: "اختر أي رتبة للدخول الفوري وتجربة كافة وظائف النظام بدون كلمة مرور:",
        logout: "تسجيل الخروج",
        dark_mode: "الوضع الليلي",
        light_mode: "الوضع النهاري",
        language: "اللغة",
        switch_lang_btn: "English",
        close: "إغلاق",
        save: "حفظ",
        cancel: "إلغاء",
        delete: "حذف",
        edit: "تعديل",
        actions: "الإجراءات",
        status: "الحالة",
        date: "التاريخ",
        time: "الوقت",
        search: "بحث...",
        loading: "جاري التحميل...",
        confirm: "تأكيد",
        patient_name: "اسم المريض",
        phone: "رقم هاتف المريض (الواتساب)",

        // صفحة الدخول الرئيسية (index.html)
        hero_badge: "منظومة المجمعات الطبية والعيادات والمعامل والأشعة",
        hero_heading: "إدارة شاملة: المعامل (LIS)، الأشعة (RIS)، CRM، HR بالبصمة، والمحاسبة",
        hero_desc: "نظام متكامل يدعم عينات المعمل بالباركود الحراري والقيم المرجعية، قوالب تقارير الأشعة وعارض الصور الرقمية، تعاقدات التأمين (Co-Pay)، وبصمة الحضور والتقارير المالية.",
        feat_lis_title: "المعمل (LIS) والأشعة التشخيصية (RIS)",
        feat_lis_desc: "باركود حراري، قيم حرجة (Panic alerts)، قوالب أشعة جاهزة، وعارض صور رقمي مع إرسال النتيجة بواتساب.",
        feat_acc_title: "إدارة محاسبية حصرية وتدقيق مالي (Audit Trail)",
        feat_acc_desc: "صلاحية تعديل وإلغاء الحركات محصورة بالمحاسب والمدير العام مع توثيق السبب رقابياً.",
        feat_corp_title: "تعاقدات الشركات ونسب التحمل (Co-Pay)",
        feat_corp_desc: "احتساب حصة المريض نقداً ومطالبات الشركات الآجلة وإصدار الفواتير الشهرية.",
        feat_hr_title: "HR بالبصمة، الجزاءات، والمشتريات",
        feat_hr_desc: "حضور وانصراف البصمة الإلكتروني، جزاءات المدير المباشر، وجرد كارت الصنف والموردين.",
        active_users_heading: "المستخدمون الثلاثة المفعّلون للعمل (اضغط لاختيار الحساب):",
        active_users_ready: "مفعّل وجاهز",
        user_manager_title: "1. مدير العيادة",
        user_manager_desc: "كافة الصلاحيات • رؤية الأسعار • طباعة كل شيء • الكتابة على شيت الحجز • إدارة اليوزرات",
        user_rec_title: "2. الريسبشن",
        user_rec_nopass: "⚡ دخول مباشر بدون باسورد",
        user_rec_desc: "الحجز والإجراءات • عمل العيادة • حساب المرضى والإيصالات • الكتابة على شيت الحجز",
        user_doc_title: "3. الطبيب",
        user_doc_desc: "عرض الحجوزات • كتابة وطباعة العلاج والتحاليل والأشعة • كتابة وطباعة التقارير الطبية",
        sheet_linked_label: "مربوط بشيت الحجز المباشر:",
        open_sheet_link: "فتح الشيت ↗",
        new_patient_prompt: "مريض جديد؟",
        new_patient_book_link: "حجز كشف جديد وتأكيد واتساب فوري",
        tv_queue_btn: "شاشة صالة الانتظار والنداء الذكي (TV Queue)",
        pharmacy_pos_btn: "صيدلية المجمع ونقطة البيع (Pharmacy POS)",
        footer_text: "نظام الوجيه لإدارة العيادات والمراكز الطبية (Al Wagih Clinic & Hospital ERP) © 2026 — سحابي متكامل 100%",

        // الأدوار
        role_superadmin: "المدير العام",
        role_admin: "مدير العيادة",
        role_accountant: "المحاسب المالي",
        role_doctor: "الطبيب",
        role_pharmacist: "الصيدلي",
        role_receptionist: "الريسبشن",
        role_patient: "المريض",
        role_queue: "شاشة الانتظار",

        // الإحصائيات العامة
        kpi_crm_leads: "مرضى الـ CRM والمهتمين",
        kpi_attendance: "حضور جهاز البصمة لليوم",
        kpi_suppliers_due: "مستحقات موردي المشتريات",
        kpi_corporate_claims: "مطالبات شركات التأمين",
        kpi_cash_revenue: "نقدية الخزينة (Cash)",
        kpi_waiting_patients: "مرضى بقائمة الانتظار",

        // لوحة الإدارة والأقسام
        tab_crm: "🎯 الـ CRM ومتابعة المرضى والواتساب",
        tab_hr: "👥 الـ HR والبصمة والجزاءات والورديات",
        tab_inventory: "📦 المخازن والجرد الدوري للمواد",
        tab_procurement: "🛒 المشتريات والموردين وفواتير الشراء",
        tab_corporate: "🏢 التعاقدات والشركات ونسب الخصم",
        tab_reports: "📊 مركز التقارير والإحصائيات الشاملة",
        tab_lab: "🔬 قسم المعمل والتحاليل (LIS)",
        tab_radiology: "🩻 قسم الأشعة التشخيصية (RIS)",
        tab_queue: "⏱️ شاشات ونداء الانتظار",
        tab_commissions: "👨‍⚕️ عمولات وتسويات الأطباء",
        tab_pharmacy: "💊 الصيدلية والروشتات الإلكترونية",
        tab_dental_only: "🦷 عيادة الأسنان المستقلة",
        tab_multibranch: "🏢 الفروع والباقات الطبية",
        tab_procedures: "🩺 إجراءات العيادات والخدمات",
        clinic_procedures_title: "إجراءات العيادات التخصصية والتدخلات الطبية",
        tab_diagnostic_centers: "🏢 مراكز الأشعة والمعامل الشريكة",
        lab_catalog_title: "دليل وكتالوج التحاليل الطبية الشامل (LIS)",
        rad_catalog_title: "دليل وفحوصات الأشعة التشخيصية الشامل (RIS)",
        btn_export_lab_catalog: "تصدير دليل التحاليل",
        btn_export_rad_catalog: "تصدير دليل الأشعة",
        btn_export_procedures: "تصدير دليل الإجراءات",
        btn_add_procedure: "+ إضافة إجراء طبي جديد",
        patient_prep_guide: "دليل التحضير وشروط الصيام للمريض",
        branch_management: "إدارة الفروع والتحويلات",
        medical_packages: "باقات الفحص الطبي الشامل",
        branch_referrals: "حركة التحويلات بين الفروع",
        pkg_savings: "توفير",
        btn_add_package: "+ إضافة باقة فحص جديدة",
        btn_export_branches: "تصدير تقرير الفروع",
        btn_export_packages: "تصدير تقرير الباقات",
        btn_send_wa_manual: "💬 إرسال تأكيد الحجز بالواتساب الآن (اختياري)",
        dental_chart_title: "مخطط الأسنان التفاعلي (Odontogram)",
        surgery_suite_title: "جراحة اليوم الواحد والعمليات الصغرى",
        who_checklist: "قائمة التحقق الجراحية الآمنة لـ WHO",
        surgical_consent: "إذن وموافقة العملية الجراحية",
        live_queue_ticket: "تذكرة الانتظار الحية ومتابعة الدور",
        rx_wallet: "محفظة الروشتات وصرف الأدوية",
        pharm_kpi_sales: "مبيعات الصيدلية اليوم",
        pharm_kpi_prescriptions: "روشتات تم صرفها",
        pharm_kpi_low_stock: "أدوية قاربت على النفاد",
        pharm_kpi_expiry_alerts: "تنبيهات الصلاحية (90 يوم)",
        btn_dispense_rx: "صرف الروشتة إلكترونياً",
        btn_add_drug: "إضافة دواء للكتالوج",
        btn_export_pharmacy: "تصدير جرد الصيدلية",
        queue_kpi_total: "إجمالي تذاكر اليوم",
        queue_kpi_completed: "حالات تم فحصها",
        queue_kpi_waiting: "حالات بالانتظار",
        queue_kpi_avg_wait: "متوسط وقت الانتظار",
        comm_kpi_gross: "إجمالي إيراد الأطباء",
        comm_kpi_clinic_share: "حصة المركز والعيادة",
        comm_kpi_net_payout: "صافي مستحقات الأطباء",
        comm_kpi_paid: "تسويات مصروفة هذا الشهر",
        btn_open_tv_queue: "فتح شاشة التلفزيون (TV Screen)",
        btn_voice_call_next: "نداء صوتي للحالة التالية",
        btn_issue_ticket: "إصدار تذكرة انتظار",
        btn_edit_commission_rules: "لائحة نسب العمولات",
        btn_disburse_settlement: "صرف تسوية لطبيب",
        btn_doctor_statement: "كشف حساب الطبيب",
        lab_kpi_total: "إجمالي طلبات التحاليل",
        lab_kpi_pending: "عينات قيد السحب والتحليل",
        lab_kpi_completed: "نتائج مكتملة ومعتمدة",
        lab_kpi_critical: "تنبيهات حرجة (Panic Values)",
        rad_kpi_total: "إجمالي فحوصات الأشعة",
        rad_kpi_pending: "فحوصات بانتظار التقرير",
        rad_kpi_completed: "تقارير معتمدة وموقعة",
        rad_kpi_modalities: "الأجهزة التشخيصية المفعلة",
        btn_new_lab_order: "طلب تحليل معملي جديد",
        btn_new_rad_order: "حجز فحص أشعة جديد",
        btn_print_barcode: "طباعة الباركود",
        btn_enter_results: "إدخال النتائج",
        btn_official_report: "التقرير الطبي الرسمي",
        btn_rad_templates: "قوالب الأشعة الجاهزة",
        btn_view_scans: "استعراض الصور",
        my_medical_results: "نتائجي المخبرية وتقارير الأشعة",
        rep_analytics: "📈 تقرير الإحصائيات ومؤشرات الأداء",
        rep_financial: "💰 تقرير المالية والإيرادات",
        rep_procurement: "🛒 تقرير المشتريات وأوامر التوريد",
        rep_patient_visits: "🩺 تقرير المرضى بالزيارات والإجراءات الطبية",
        tab_audit: "🛡️ الرقابة والتدقيق وحركات النظام",

        // نظام الـ CRM والواتساب
        crm_pipeline_title: "مسار متابعة وتصنيف المرضى (Patient Pipeline)",
        crm_wa_title: "منصة رسائل الواتساب الفورية للعيادة (WhatsApp Studio)",
        crm_callcenter_title: "استوديو الكول سنتر وسجل المكالمات (Call Center)",
        crm_helpdesk_title: "خدمة العملاء وتذاكر الدعم والشكاوى (Help Desk)",
        btn_send_whatsapp: "إرسال عبر واتساب",
        btn_log_call: "تسجيل مكالمة",
        btn_new_ticket: "فتح تذكرة",
        template_reminder: "تذكير بموعد الكشف",
        template_prep: "تعليمات الصيام والتحضير",
        template_followup: "متابعة ما بعد الكشف الطبي",
        template_insurance: "تأكيد نسبة تحمل التأمين والخصم",
        template_custom: "رسالة حرة مخصصة",

        // المواعيد وتأكيد الحجز
        booking_new: "حجز كشف جديد",
        booking_desc: "اختر العيادة، الفرع، الطبيب، وطريقة المحاسبة",
        clinic: "العيادة",
        branch: "الفرع",
        doctor: "الطبيب",
        appointment_date: "تاريخ الموعد",
        payment_method: "طريقة السداد",
        pay_cash: "💵 سداد نقدي مباشر بالعيادة",
        pay_corporate: "🏢 تعاقد شركة / تأمين طبي ونقابات",
        contract_select: "اختر جهة التعاقد / التأمين",
        btn_book_now: "تأكيد وإتمام الحجز",
        booking_success_title: "🎉 تم تأكيد حجز الموعد بنجاح!",
        booking_wa_confirm_prompt: "هل ترغب في إرسال تفاصيل الموعد للمريض عبر الواتساب الآن؟",
        btn_send_wa_confirm: "💬 إرسال رسالة التأكيد عبر واتساب",
        booking_ref: "رقم الحجز المرجعي",

        // تصدير الشيتات
        export_excel: "تصدير شيت إكسل",
        export_pdf: "طباعة تقرير PDF",

        // الحالات
        status_pending: "قيد الانتظار",
        status_confirmed: "مؤكد",
        status_completed: "مكتمل",
        status_cancelled: "ملغي",

        // رسائل الواتساب الجاهزة
        wa_confirm_greeting: "مرحباً أستاذ/ة",
        wa_confirm_body: "تم تأكيد حجز موعدكم بنجاح في عيادات الوجيه التخصصية 🏥",
        wa_confirm_details: "📋 تفاصيل الحجز:",
        wa_confirm_ref: "• رقم الحجز:",
        wa_confirm_doctor: "• الطبيب:",
        wa_confirm_clinic: "• العيادة:",
        wa_confirm_date: "• الموعد:",
        wa_confirm_pay: "• طريقة السداد:",
        wa_confirm_note: "📍 يرجى الحضور قبل الموعد بـ 15 دقيقة لتأكيد الحضور في مكتب الاستقبال. نتمنى لكم دوام الصحة والعافية! 🩺"
    },
    en: {
        // General & Navigation
        app_title: "Al Wagih Hospital & Clinic ERP System",
        app_subtitle: "100% Cloud Multi-Tenant Healthcare & Clinic Suite",
        demo_tag: "Enterprise Multi-Tenant Healthcare System",
        login_title: "Medical System Login Portal",
        login_desc: "Enter your account credentials or choose an active role below",
        email_label: "Email Address or Username",
        email_placeholder: "manager@alwagih.com, rec_manager, reception, or accountant",
        password_label: "Password",
        password_placeholder: "Enter password (default: 4738)",
        show_hide_pass: "👁️ Show / Hide",
        login_btn: "Sign In to System",
        demo_roles_title: "Instant 1-Click Roles",
        demo_roles_desc: "Click any role below for instant access:",
        logout: "Sign Out",
        dark_mode: "Dark Mode",
        light_mode: "Light Mode",
        language: "Language",
        switch_lang_btn: "العربية",
        close: "Close",
        save: "Save",
        cancel: "Cancel",
        delete: "Delete",
        edit: "Edit",
        actions: "Actions",
        status: "Status",
        date: "Date",
        time: "Time",
        search: "Search...",
        loading: "Loading...",
        confirm: "Confirm",
        patient_name: "Patient Name",
        phone: "Patient WhatsApp / Phone",

        // Login Portal (index.html)
        hero_badge: "Medical Polyclinics, Clinics, Labs & Radiology Suite",
        hero_heading: "All-in-One ERP: Lab (LIS), Radiology (RIS), CRM, Biometric HR & Finance",
        hero_desc: "Integrated cloud platform supporting thermal barcode lab sampling, reference ranges, radiology templates & viewer, insurance co-pay contracts, biometric attendance, and live financial reporting.",
        feat_lis_title: "Laboratory (LIS) & Diagnostic Radiology (RIS)",
        feat_lis_desc: "Thermal barcodes, critical panic alerts, structured radiology templates, digital scan viewer, and WhatsApp result delivery.",
        feat_acc_title: "Exclusive Financial Control & Audit Trail",
        feat_acc_desc: "Overrides and cancellations are strictly restricted to Accountant & Clinic Manager with full audit logging.",
        feat_corp_title: "Corporate Contracts & Insurance Co-Pay",
        feat_corp_desc: "Automatic patient cash split, corporate deferred claims, and monthly billing statements.",
        feat_hr_title: "Biometric HR, Penalties & Procurement",
        feat_hr_desc: "Electronic fingerprint attendance, manager penalties, stock cards, and supplier payables.",
        active_users_heading: "3 Activated Production Users (Click to select):",
        active_users_ready: "Active & Ready",
        user_manager_title: "1. Clinic Manager",
        user_manager_desc: "Full access • View all prices • Print everything • Write to Google Sheet • Manage users",
        user_rec_title: "2. Reception",
        user_rec_nopass: "⚡ Direct Login — No Password",
        user_rec_desc: "Bookings & procedures • Clinic operations • Patient billing & receipts • Write to Google Sheet",
        user_doc_title: "3. Doctor",
        user_doc_desc: "View bookings • Write & print prescriptions, labs & radiology • Official Medical Reports",
        sheet_linked_label: "Connected to Live Booking Sheet:",
        open_sheet_link: "Open Sheet ↗",
        new_patient_prompt: "New patient?",
        new_patient_book_link: "Book a new visit with instant WhatsApp confirmation",
        tv_queue_btn: "Waiting Room Smart TV Queue",
        pharmacy_pos_btn: "Clinic Pharmacy & POS",
        footer_text: "Al Wagih Clinic & Hospital ERP System © 2026 — 100% Cloud Integrated",

        // Roles
        role_superadmin: "Super Admin",
        role_admin: "Clinic Manager",
        role_accountant: "Financial Manager",
        role_doctor: "Doctor",
        role_pharmacist: "Pharmacist",
        role_receptionist: "Receptionist",
        role_patient: "Patient",
        role_queue: "Queue Screen",

        // KPIs
        kpi_crm_leads: "CRM Patients & Leads",
        kpi_attendance: "Biometric Attendance Today",
        kpi_suppliers_due: "Procurement Payables Due",
        kpi_corporate_claims: "Insurance & Corporate Claims",
        kpi_cash_revenue: "Cash Register Revenue",
        kpi_waiting_patients: "Patients in Waiting List",

        // Admin Tabs
        tab_crm: "🎯 Medical CRM & WhatsApp Studio",
        tab_hr: "👥 HR, Biometrics, Penalties & Shifts",
        tab_inventory: "📦 Inventory & Periodic Stocktaking",
        tab_procurement: "🛒 Procurement & Supplier Bills",
        tab_corporate: "🏢 Corporate Contracts & Discounts",
        tab_reports: "📊 Reports & Analytics Hub",
        tab_lab: "🔬 Laboratory Information (LIS)",
        tab_radiology: "🩻 Radiology Information (RIS)",
        tab_queue: "⏱️ Smart Waiting Queue & TV",
        tab_commissions: "👨‍⚕️ Doctor Commissions & Splits",
        tab_pharmacy: "💊 Pharmacy & E-Prescriptions",
        tab_surgery_dental: "🦷 Day Surgery & Dental Suite",
        dental_chart_title: "Interactive Dental Odontogram",
        surgery_suite_title: "Day Surgery & Minor Procedures",
        who_checklist: "WHO Safe Surgery Checklist",
        surgical_consent: "Surgical Consent Form",
        live_queue_ticket: "Live Waiting Queue Ticket",
        rx_wallet: "My E-Prescription Wallet",
        pharm_kpi_sales: "Today's Pharmacy Sales",
        pharm_kpi_prescriptions: "Dispensed E-Prescriptions",
        pharm_kpi_low_stock: "Low Stock Items",
        pharm_kpi_expiry_alerts: "Expiry Alerts (< 90 Days)",
        btn_dispense_rx: "Dispense E-Prescription",
        btn_add_drug: "Add Drug to Formulary",
        btn_export_pharmacy: "Export Pharmacy Excel",
        queue_kpi_total: "Today's Total Tickets",
        queue_kpi_completed: "Completed Consultations",
        queue_kpi_waiting: "Currently Waiting",
        queue_kpi_avg_wait: "Average Wait Time",
        comm_kpi_gross: "Gross Doctor Revenue",
        comm_kpi_clinic_share: "Clinic Share",
        comm_kpi_net_payout: "Net Doctor Payouts",
        comm_kpi_paid: "Disbursed This Month",
        btn_open_tv_queue: "Open TV Queue Display",
        btn_voice_call_next: "Voice Call Next Patient",
        btn_issue_ticket: "Issue Queue Ticket",
        btn_edit_commission_rules: "Commission Rules",
        btn_disburse_settlement: "Disburse Settlement",
        btn_doctor_statement: "Doctor Statement",
        lab_kpi_total: "Total Lab Orders",
        lab_kpi_pending: "Pending Samples",
        lab_kpi_completed: "Verified & Approved",
        lab_kpi_critical: "Panic / Critical Alerts",
        rad_kpi_total: "Total Radiology Studies",
        rad_kpi_pending: "Pending Reports",
        rad_kpi_completed: "Approved & Signed",
        rad_kpi_modalities: "Active Modalities",
        btn_new_lab_order: "New Lab Order",
        btn_new_rad_order: "New Radiology Order",
        btn_print_barcode: "Print Barcode",
        btn_enter_results: "Enter Results",
        btn_official_report: "Official Medical Report",
        btn_rad_templates: "Radiology Templates",
        btn_view_scans: "View Scans",
        my_medical_results: "My Lab & Radiology Results",
        rep_analytics: "📈 Analytics & Clinic Statistics Report",
        rep_financial: "💰 Financial & Revenue Statement",
        rep_procurement: "🛒 Procurement & Purchase Orders",
        rep_patient_visits: "🩺 Patient Visits & Medical Procedures",
        tab_audit: "🛡️ Financial Audit & Security Logs",
        tab_multibranch: "🏢 Branches & Medical Packages",
        tab_procedures: "🩺 Clinic Procedures & Services",
        clinic_procedures_title: "Specialty Clinic Procedures & Interventions",
        tab_diagnostic_centers: "🏢 Diagnostic Centers & Partner Labs",
        lab_catalog_title: "Comprehensive Laboratory Directory (LIS)",
        rad_catalog_title: "Comprehensive Radiology Directory (RIS)",
        btn_export_lab_catalog: "Export Lab Catalog",
        btn_export_rad_catalog: "Export Radiology Catalog",
        btn_export_procedures: "Export Procedures Catalog",
        btn_add_procedure: "+ Add New Procedure",
        patient_prep_guide: "Patient Preparation & Fasting Guide",
        branch_management: "Multi-Branch Management",
        medical_packages: "Comprehensive Medical Packages",
        branch_referrals: "Inter-Branch Patient Referrals",
        pkg_savings: "Savings",
        btn_add_package: "+ Add Medical Package",
        btn_export_branches: "Export Branches Report",
        btn_export_packages: "Export Packages Report",
        btn_send_wa_manual: "💬 Send WhatsApp Confirmation Now (Optional)",

        // CRM & WhatsApp
        crm_pipeline_title: "Patient Journey Pipeline & Classification",
        crm_wa_title: "Clinic Direct WhatsApp Messenger (Studio)",
        crm_callcenter_title: "Call Center Studio & Inbound/Outbound Log",
        crm_helpdesk_title: "Customer Service & Help Desk Tickets",
        btn_send_whatsapp: "Send via WhatsApp",
        btn_log_call: "Log Call",
        btn_new_ticket: "Open Ticket",
        template_reminder: "Appointment Reminder",
        template_prep: "Fasting & Prep Instructions",
        template_followup: "Post-Consultation Follow-Up",
        template_insurance: "Insurance Co-Pay Confirmation",
        template_custom: "Custom Text Message",

        // Appointments & Booking
        booking_new: "Book New Appointment",
        booking_desc: "Select clinic, branch, doctor, and payment method",
        clinic: "Clinic",
        branch: "Branch",
        doctor: "Doctor",
        appointment_date: "Appointment Date",
        payment_method: "Payment Method",
        pay_cash: "💵 Direct Cash at Clinic",
        pay_corporate: "🏢 Corporate Insurance / Syndicates",
        contract_select: "Select Insurance Provider",
        btn_book_now: "Confirm & Book Now",
        booking_success_title: "🎉 Appointment Confirmed Successfully!",
        booking_wa_confirm_prompt: "Would you like to send appointment confirmation details via WhatsApp now?",
        btn_send_wa_confirm: "💬 Send Confirmation via WhatsApp",
        booking_ref: "Booking Reference #",

        // Export
        export_excel: "Export to Excel",
        export_pdf: "Print PDF Report",

        // Statuses
        status_pending: "Pending",
        status_confirmed: "Confirmed",
        status_completed: "Completed",
        status_cancelled: "Cancelled",

        // WhatsApp Confirmation Message
        wa_confirm_greeting: "Dear",
        wa_confirm_body: "Your appointment has been successfully confirmed at Al Wagih Specialized Clinics 🏥",
        wa_confirm_details: "📋 Appointment Details:",
        wa_confirm_ref: "• Reference #:",
        wa_confirm_doctor: "• Doctor:",
        wa_confirm_clinic: "• Clinic:",
        wa_confirm_date: "• Date & Time:",
        wa_confirm_pay: "• Payment:",
        wa_confirm_note: "📍 Please arrive 15 minutes before your scheduled appointment time to complete reception check-in. Wishing you great health! 🩺"
    }
};

/**
 * قاموس الترجمة التلقائية الشاملة لكل شاشات ولوحات النظام (عربي → إنجليزي)
 * يضمن ترجمة 100% من الأزرار، العناوين، الجداول، النوافذ، والبيانات الحية عند التحويل للإنجليزية
 */
const AR_TO_EN_PHRASES = [
    // أسماء العيادة والعناوين الرئيسية
    ["مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي", "Physio Expert Center — Physical Therapy & Sports Rehab"],
    ["مركز فيزيو إكسبيرت", "Physio Expert Center"],
    ["مجمع الوجيه الطبي التخصصي", "Al Wagih Specialized Medical Center"],
    ["نظام الوجيه لإدارة العيادات والمراكز الطبية", "Al Wagih Clinic & Medical Center ERP"],
    ["نظام الوجيه الطبي", "Al Wagih Medical System"],
    ["بوابة تسجيل الدخول", "Login Portal"],
    ["لوحة الاستقبال والريسبشن", "Receptionist Dashboard"],
    ["لوحة المحاسب المالي والرقابة", "Financial Manager & Audit Dashboard"],
    ["لوحة الطبيب", "Doctor Dashboard"],
    ["لوحة مدير العيادة", "Clinic Manager Dashboard"],
    ["شاشة الانتظار والنداء الآلي الذكي", "Smart Waiting Queue & Voice Call Display"],
    ["الإسكندرية، سموحة", "Alexandria, Smouha"],

    // شريط وأزرار مدير العيادة والريسبشن والمدير المالي
    ["صلاحيات مدير العيادة الشاملة — مربوط مباشرة بشيت جوجل (phyiso vist)", "Clinic Manager Full Command — Live Google Sheet Sync (phyiso vist)"],
    ["رؤية كافة الأسعار • طباعة شاملة • الكتابة والتسميع المباشر على شيت الحجز • إدارة اليوزرات الـ 3", "Full Pricing Visibility • Master Printing • Direct Google Sheet Write • Manage 3 Active Users"],
    ["الربط المباشر بشيت الحجوزات (Google Sheet — phyiso vist)", "Live Google Sheet Booking Sync (phyiso vist)"],
    ["أي حجز حالة أو إجراء أو تحديث حساب مريض تقومين به هنا يتم تسميعه في", "Any booking, procedure, or patient balance update recorded here syncs directly to"],
    ["بشيت جوجل (صلاحية الريسبشن ومدير العيادة فقط).", "in Google Sheets (Receptionist & Clinic Manager only)."],
    ["مركز القيادة للمدير المالي — مربوط لحظياً بشيت جوجل", "Financial Manager Command Center — Live Google Sheet Sync"],
    ["شاملة كافة الإيرادات والمصروفات اليومية والتفصيلية من شيت جوجل", "Includes all daily & itemized revenues and expenses from Google Sheets"],
    ["مكتب الاستقبال والحجوزات وحساب المرضى وطباعة الإيصالات", "Reception, Bookings, Patient Billing & Receipt Printing"],
    ["عيادة الكشف الطبي والروشتة والتقارير الرسمية", "Clinical Examination, Prescriptions & Official Medical Reports"],
    ["نظام شاشات الانتظار والنداء الصوتي الذكي (Smart TV Queue Display)", "Smart TV Waiting Queue & Voice Call System"],

    // أزرار سريعة وأيقونات لوحة المدير (12 أيقونة)
    ["إدارة الأسعار والإجراءات والفحوصات", "Manage Prices, Procedures & Exams"],
    ["الأسعار والإجراءات والفحوصات", "Prices, Procedures & Exams"],
    ["مركز إدارة الأسعار والإجراءات والفحوصات (إضافة • تعديل • حذف • حفظ)", "Pricing, Procedures & Exams Center (Add • Edit • Delete • Save)"],
    ["كل تعديل أو إضافة تحفظها هنا تنعكس فوراً في شاشات مدير العيادة والريسبشن والطبيب", "Every edit or addition saved here immediately updates Manager, Reception & Doctor"],
    ["حفظ كافة التعديلات", "Save All Changes"],
    ["إجراءات العيادة والريسبشن", "Clinic & Reception Procedures"],
    ["إجراءات العيادات التخصصية", "Specialty Clinic Procedures"],
    ["فحوصات التحاليل الطبية", "Medical Lab Tests"],
    ["فحوصات الأشعة", "Radiology Exams"],
    ["إضافة إجراء / فحص جديد", "Add New Procedure / Exam"],
    ["إضافة إجراء وسعر جديد للعيادة", "Add New Clinic Procedure & Price"],
    ["إضافة إجراء تخصصي جديد", "Add New Specialty Procedure"],
    ["إضافة فحص تحليل طبي جديد", "Add New Lab Test"],
    ["إضافة فحص أشعة جديد", "Add New Radiology Exam"],
    ["حفظ في النظام", "Save to System"],
    ["حفظ / تعديل / حذف", "Save / Edit / Delete"],
    ["استعادة الأسعار الافتراضية لهذا القسم", "Reset Section to Default Prices"],
    ["ابحث باسم الإجراء أو الفحص أو الكود...", "Search by procedure, exam name, or code..."],
    ["حجز حالة على الشيت", "Book Case to Sheet"],
    ["تسجيل مصروف يومي", "Record Daily Expense"],
    ["إدارة اليوزرات الـ 3", "Manage 3 Users"],
    ["إعداد شيت جوجل", "Google Sheet Setup"],
    ["شاشة الريسبشن", "Reception Screen"],
    ["شاشة الطبيب", "Doctor Screen"],
    ["المدير المالي", "Financial Manager"],
    ["الـ 5 أنظمة الذكية", "5 Enterprise Systems"],
    ["التحاليل (200+)", "Lab Tests (200+)"],
    ["الأشعة (170+)", "Radiology (170+)"],
    ["إجراءات الشيت", "Sheet Procedures"],
    ["طباعة شاملة", "Master Print"],
    ["لوحة مدير العيادة", "Clinic Manager Panel"],
    ["مدير العيادة", "Clinic Manager"],
    ["لوحة الإدارة", "Admin Panel"],

    // أزرار سريعة وأيقونات لوحة الريسبشن (8 أيقونات)
    ["قوائم العيادات (سبت-خميس)", "Weekly Clinics (Sat-Thu)"],
    ["قوائم حجز العيادات الأسبوعية (السبت ← الخميس) — كشف ومتابعة وجلسات", "Weekly Clinic Rosters (Sat–Thu) — Exam/Follow-Up & Sessions"],
    ["إنشاء عيادة لطبيب ليوم معين", "Create Doctor Clinic for Day"],
    ["قائمة حجز كشف ومتابعة", "Exam & Follow-Up List"],
    ["قائمة حجز جلسات", "Sessions Booking List"],
    ["تاريخ اليوم المختار:", "Selected Date:"],
    ["مزامنة قائمة العيادة للشيت", "Sync Clinic Roster to Sheet"],
    ["حجز وتسميع بالشيت", "Book & Sync to Sheet"],
    ["تأكيد الحجز", "Confirm Booking"],
    ["تأكيد الحجز والإيصال", "Confirm & Receipt"],
    ["ID المريض", "Patient ID"],
    ["رقم ID المريض:", "Patient ID:"],
    ["ابحث باسم المريض أو رقم الـ ID أو الهاتف...", "Search by patient name, ID, or phone..."],
    ["كل القوائم", "All Lists"],
    ["كل الأيام (سبت-خميس)", "All Days (Sat-Thu)"],
    ["حجز وإجراء جديد", "New Booking & Procedure"],
    ["طباعة إيصال فوري", "Instant Receipt Print"],
    ["عليهم متبقي مالي", "Balance Due"],
    ["تحديث من الشيت", "Refresh from Sheet"],
    ["سحب الحالات من الشيت", "Pull Cases from Sheet"],
    ["مزامنة وإعداد الكتابة على الشيت", "Sync & Sheet Write Setup"],
    ["إعداد الشيت", "Sheet Setup"],
    ["طباعة كشف اليوم", "Print Daily Schedule"],
    ["تقفيل الوردية", "Close Shift"],
    ["شاشة الانتظار TV", "TV Queue Display"],
    ["شاشة صالة الانتظار", "Waiting Room TV"],
    ["إغلاق الوردية (Excel)", "Close Shift (Excel)"],
    ["تقفيل الوردية والطباعة", "Shift Closeout & Print"],
    ["مطابقة الخزينة وحساب المرضى", "Treasury & Patient Accounts Reconciliation"],
    ["إضافة حجز جديد", "Add New Booking"],
    ["فتح الشيت ↗", "Open Sheet ↗"],
    ["فتح الشيت", "Open Sheet"],
    ["متصل بالقراءة الحية", "Live Read Connected"],

    // خانة طباعة الإيصال الفوري للريسبشن
    ["خانة طباعة الإيصال الفوري للريسبشن بعد محاسبة المريض", "Instant Post-Payment Receipt Printing Station"],
    ["اختر الحالة التي حاسبت للتو أو اضغط زر «💰🧾 محاسبة وإيصال» من الجدول لطباعة الإيصال فوراً", "Select a paid patient or click 'Checkout & Receipt' in the table to print immediately"],
    ["اختر المريض / آخر مريض قام بالمحاسبة:", "Select Patient / Last Paid Case:"],
    ["حجم ورق الإيصال:", "Receipt Paper Format:"],
    ["إيصال حراري 80mm", "80mm Thermal Receipt"],
    ["إيصال رسمي A4", "Official A4 Receipt"],
    ["طباعة الإيصال الآن", "Print Receipt Now"],
    ["جاهز للطباعة", "Ready to Print"],
    ["محاسبة وإيصال", "Checkout & Receipt"],
    ["حفظ ومحاسبة وطباعة الإيصال فوراً", "Save, Checkout & Print Receipt Now"],
    ["تأكيد المحاسبة وطباعة الإيصال الآن", "Confirm Payment & Print Receipt Now"],

    // الإيرادات والمصروفات اليومية والمالية
    ["ملخص الإيرادات والمصروفات اليومية", "Daily Revenue & Expenses Summary"],
    ["إجمالي الإيرادات والمصروفات يومياً (من الشيت)", "Daily Total Revenues & Expenses (Live from Sheet)"],
    ["متابعة يومية دقيقة للإيراد والمصروف وصافي الربح لكل يوم عمل", "Accurate daily tracking of revenue, expenses, and net profit"],
    ["سجل المصروفات التفصيلية (من الورقة1 R:U)", "Itemized Expenses Ledger (Sheet1 R:U)"],
    ["شامل المرتبات، السبونسر، المستلزمات، الصيانة، وكافة المصروفات المسجلة", "Includes salaries, ads, supplies, maintenance & all recorded expenses"],
    ["إيراد اليوم", "Today's Revenue"],
    ["مصروفات اليوم", "Today's Expenses"],
    ["صافي اليوم", "Today's Net"],
    ["إجمالي الشيت:", "Sheet Totals:"],
    ["إجمالي الإيرادات", "Total Revenues"],
    ["إجمالي المصروفات", "Total Expenses"],
    ["صافي الربح الشهري", "Monthly Net Profit"],
    ["صافي الربح", "Net Profit"],
    ["رصيد الخزنة الحالي", "Current Treasury Balance"],
    ["رصيد الخزنة", "Treasury Balance"],
    ["مطالبات التعاقدات", "Corporate Claims"],
    ["الحالات / المتوسط", "Cases / Avg"],
    ["المحصل نقداً (الخزينة)", "Cash Collected (Treasury)"],
    ["المدفوع الفعلي من المرضى", "Actual Patient Payments"],
    ["متبقي على المرضى", "Patient Balance Due"],
    ["أرصدة آجلة بحساب المرضى", "Deferred Patient Balances"],
    ["فواتير الشركات والتأمين", "Insurance & Corporate Invoices"],
    ["عمل العيادة والحالات", "Clinic Operations & Cases"],
    ["حالات مؤكدة ومنفذة / الإجمالي", "Confirmed & Completed / Total"],
    ["الإيراد اليومي", "Daily Revenue"],
    ["المصروف اليومي", "Daily Expense"],
    ["بيان المصروف", "Expense Description"],
    ["طباعة التقرير المالي", "Print Financial Report"],
    ["مزامنة الشيت", "Sync Sheet"],
    ["+ مصروف", "+ Expense"],
    ["اليومية المالية", "Financial Journal"],
    ["التقرير المالي الشامل", "Full Financial Report"],
    ["الاستقبال مقفل من التعديل المالي", "Reception locked from financial overrides"],
    ["دفتر الحركات المالية اليومية وسلطة التعديل والإلغاء", "Daily Financial Ledger & Override Authority"],
    ["صلاحية حصرية للمحاسب والمدير العام لتعديل قيمة أو إلغاء كشف مع توثيق السبب رقابياً", "Exclusive Accountant & Manager authority to adjust or cancel with audit logging"],
    ["إصدار الفواتير التعاقدية ومطالبات الشركات للتحصيل", "Corporate Claims & Contract Invoicing"],
    ["تجميع مطالبات كشوفات أي شركة بنهاية الشهر أو اليوم واستخراج كشف حساب رسمي معتمد للتسليم والتحصيل", "Aggregate corporate claims and generate official billing statements"],
    ["استخراج مطالبة Excel", "Export Claim Excel"],
    ["طباعة فاتورة رسمية PDF", "Print Official Invoice PDF"],
    ["سجل التدقيق والرقابة المالية (Financial Audit Trail)", "Financial Audit Trail"],
    ["سجل غير قابل للتعديل يوثق كل حركة إلغاء أو تعديل مالي واسم المصرح بها وسبب الإلغاء", "Immutable audit log recording every override, cancellation, actor, and reason"],
    ["تصدير السجل الرقابي (Excel)", "Export Audit Log (Excel)"],
    ["فاتورة تحصيل (مريض / كاش)", "Collection Invoice (Patient / Cash)"],
    ["مطالبة وفاتورة شركات", "Corporate Claim & Invoice"],
    ["فواتير ومطالبات التحصيل", "Collection Invoices & Claims"],
    ["تقرير يومي / شهري مخصص", "Custom Daily / Monthly Report"],
    ["طباعة فاتورة تحصيل للفلتر الحالي", "Print Collection Invoice for Filter"],
    ["تحصيل وتعديل", "Collect & Edit"],
    ["استوديو فواتير ومطالبات التحصيل الرسمية (باسم المريض أو الشركة — كاش / تعاقدات)", "Official Collection Invoices & Claims Studio (Patient / Corporate)"],
    ["طباعة فورمة فاتورة / مطالبة التحصيل", "Print Official Collection Form"],
    ["طباعة تقرير يومي أو شهري مخصص (المصروفات + الحالات + الجلسات + الكشوفات + المتابعات)", "Custom Daily / Monthly Report (Expenses, Cases, Sessions, Exams & Follow-Ups)"],
    ["تقرير يومي", "Daily Report"],
    ["تقرير شهري", "Monthly Report"],
    ["فترة مخصصة", "Custom Range"],
    ["إجمالي السجل بالكامل", "Full Ledger Summary"],
    ["عدد الجلسات", "Sessions Count"],
    ["عدد الكشوفات", "Exams Count"],
    ["عدد المتابعات", "Follow-Ups Count"],
    ["عدد الاستشارات", "Consultations Count"],
    ["طباعة التقرير الرسمي الآن (A4)", "Print Official Report Now (A4)"],
    ["تفصيل أشهر السنة (12 شهر)", "12-Month Yearly Breakdown"],
    ["فصل ومقارنة أشهر السنة بالكامل (يناير ← ديسمبر)", "Full 12-Month Breakdown (Jan – Dec)"],
    ["نسخ احتياطي آمن (مجاني)", "Free Secure Backup Vault"],
    ["نسخ احتياطي آمن", "Secure Backup Vault"],
    ["خزنة التخزين والنسخ الاحتياطي الآمن (مجاني 100% — على جهازك + سحابتك)", "100% Free Secure Backup & Local Storage Vault (PC + Cloud)"],
    ["تنزيل نسخة مشفّرة AES-256", "Download AES-256 Encrypted Backup"],
    ["حفظ في مجلد على الجهاز (PC / USB)", "Save to Device Folder (PC / USB)"],
    ["تنزيل نسخة كاملة (.json)", "Download Full Backup (.json)"],
    ["أخذ لقطة محلية فورية", "Take Instant Local Snapshot"],
    ["اختيار ملف للاستعادة", "Choose Backup File to Restore"],
    ["طباعة سنوي (12 شهر)", "Print 12-Month Annual"],
    ["تقرير الشهر", "Month Report"],
    ["إدارة التعاقدات والخصم والتحصيل", "Contracts, Discounts & Collection"],
    ["التعاقدات والخصم والتحصيل", "Contracts, Discounts & Collection"],
    ["إضافة/تعديل التعاقدات والخصم", "Add / Edit Contracts & Discounts"],
    ["الأسعار والإجراءات والفحوصات والجرد", "Prices, Procedures, Exams & Inventory"],
    ["الجرد والمخزون الطبي", "Medical Inventory & Stocktaking"],
    ["التعاقدات والخصم", "Contracts & Discounts"],
    ["الجرد والمخزون", "Inventory & Stocktaking"],
    ["حفظ وتعميم على السيستم", "Save & Sync System-Wide"],
    ["حفظ كل التعديلات", "Save All Changes"],
    ["إدارة الفروع (إضافة / تفعيل فرع)", "Manage Branches (Add / Activate)"],
    ["إدارة الفروع المعزولة وإضافة فرع جديد (مدير العيادة والمحاسب)", "Isolated Branches Manager & Add New Branch (Manager & Accountant)"],
    ["إضافة وتفعيل فرع جديد ببيانات وحسابات منفصلة تماماً:", "Add & Activate New Branch with 100% Isolated Data & Accounts:"],
    ["إضافة وتفعيل فرع جديد", "Add & Activate New Branch"],
    ["إضافة وتفعيل الفرع الآن", "Add & Activate Branch Now"],
    ["الفرع الرئيسي — سموحة", "Main Branch — Smouha"],
    ["الفرع النشط حالياً", "Currently Active Branch"],
    ["الدخول لهذا الفرع", "Switch to This Branch"],
    ["فرع", "Branch"],
    ["تفعيل", "Activate"],
    ["إيقاف", "Deactivate"],
    ["مفعّل", "Active"],
    ["موقوف", "Inactive"],
    ["فرع نشط", "Active Branch"],
    ["فرع مسجل", "Registered Branch"],
    ["بيانات وحسابات معزولة 100%", "100% Isolated Data & Accounts"],
    ["كل فرع بحسابات منفصلة تماماً", "Each branch has completely separate accounts"],
    ["بوابة طبيب الأسنان المستقلة", "Standalone Dentist Portal"],
    ["سيستم المعمل والتحاليل المستقل (LIS)", "Standalone Laboratory System (LIS)"],
    ["سيستم طبيب الأسنان المستقل", "Standalone Dentist System"],
    ["سيستم المعمل المستقل (LIS)", "Standalone Lab System (LIS)"],
    ["عيادة الأسنان المستقلة", "Standalone Dental Clinic"],
    ["نظام الوجيه الطبي", "Al Wagih Medical System"],
    ["مركز فيزيو إكسبيرت", "Physio Expert Center"],
    ["مخطط الأسنان والخطة العلاجية", "Dental Chart & Treatment Plan"],
    ["طلب أشعة", "Radiology Request"],
    ["طلب علاج (الروشتة)", "Medication Prescription"],
    ["طلب معمل (تحاليل)", "Lab Tests Request"],
    ["تقرير طبي أسنان", "Dental Medical Report"],
    ["استقبال وحجز التحاليل", "Lab Reception & Booking"],
    ["سحب العينات والباركود", "Sample Collection & Barcodes"],
    ["إدخال وطباعة النتائج", "Result Entry & Print"],
    ["إيرادات وحسابات المعمل", "Lab Revenue & Financials"],
    ["اسم المركز (في السيستم والمطبوعات):", "Center Name (System & Printouts):"],
    ["حفظ الاسم", "Save Name"],
    ["تفاصيل الهوية", "Identity Details"],
    ["إدارة المرضى 360° والباقات", "Patients EMR 360° & Packages"],
    ["ملفات المرضى 360° والباقات", "Patients EMR 360° & Packages"],
    ["الموارد البشرية HR والرواتب", "HR & Monthly Payroll"],
    ["رواتب HR وعمولات الأطباء", "HR Payroll & Doctor Commissions"],
    ["الغرف والباقات المتكررة", "Rooms & Recurring Sessions"],
    ["توزيع الغرف والباقات المتكررة والانتظار", "Rooms, Recurring Sessions & Waitlist"],
    ["المخازن والصرف والجرد", "Warehouses, Issuance & Stocktaking"],
    ["المخازن والمشتريات", "Warehouses & Procurement"],
    ["سيستم الأشعة المستقل (RIS)", "Standalone Radiology System (RIS)"],
    ["سيستم الأشعة التشخيصية (RIS مستقل)", "Standalone Radiology System (RIS)"],
    ["سيستم الأشعة", "Radiology System"],
    ["مخزن المعمل", "Lab Warehouse"],
    ["مخزن الأشعة", "Radiology Warehouse"],

    // لوحة الطبيب (Doctor)
    ["قائمة حجوزات وانتظار اليوم", "Today's Bookings & Waiting List"],
    ["مرضى بالانتظار", "Patients Waiting"],
    ["تحديث الحجوزات", "Refresh Bookings"],
    ["غرفة الفحص والملاحظات الطبية", "Examination Chamber & Clinical Notes"],
    ["تحديث حالة الزيارة وتسجيل التشخيص والروشتة", "Update visit status, record diagnosis & prescriptions"],
    ["المريض الحالي في غرفة الكشف:", "Current Patient in Exam Room:"],
    ["— لم يتم استدعاء مريض بعد —", "— No Patient Called Yet —"],
    ["اختر مريضاً من قائمة الانتظار لبدء الكشف", "Select a patient from the waiting list to begin exam"],
    ["نداء المريض صوتياً وشاشة TV", "Voice Call Patient & TV Display"],
    ["فحوصات وخدمات العيادة:", "Clinical Orders & Services:"],
    ["طلب تحاليل طبية (200 فحص)", "Order Lab Tests (200+)"],
    ["طلب أشعة (170 فحص صبغة/عادي)", "Order Radiology (170+ Contrast/Plain)"],
    ["إجراءات العيادات (82 إجراء)", "Clinic Procedures (82)"],
    ["سحب العينات وباركود الأنابيب", "Sample Collection & Tube Barcodes"],
    ["طباعة الروشتة (A4 / حراري)", "Print Prescription (A4 / Thermal)"],
    ["كتابة وطباعة تقرير طبي", "Write & Print Medical Report"],
    ["نتائج الفحوصات السابقة", "Previous Test Results"],
    ["الكشف العام والروشتة", "General Exam & Rx"],
    ["التقارير الطبية الرسمية وطباعتها", "Official Medical Reports & Print"],
    ["مخطط الأسنان التفاعلي", "Interactive Dental Chart"],
    ["جراحة اليوم الواحد", "Day Surgery"],
    ["التشخيص الطبي (Diagnosis)", "Clinical Diagnosis"],
    ["سجل التشخيص والأعراض الملاحظة...", "Record clinical diagnosis & observed symptoms..."],
    ["الروشتة الإلكترونية وفاحص التداخلات الدوائية", "E-Prescription & Drug Interaction Checker"],
    ["متصل بصيدلية المجمع لحظياً", "Live Synced with Clinic Pharmacy"],
    ["مستحقاتي وعمولاتي", "My Commissions"],
    ["د. طبيب العيادة", "Dr. Attending Physician"],
    ["مسؤول الاستقبال", "Receptionist"],

    // جدول الحالات والفلاتر والبحث
    ["بحث فوري باسم المريض أو الهاتف أو كود الحجز أو الإجراء...", "Instant search by patient name, phone, booking code, or procedure..."],
    ["عرض كافة الحالات", "Show All Cases"],
    ["حالات الشيت", "Sheet Cases"],
    ["إيراد ومصروف يومي", "Daily Rev & Exp"],
    ["سجل المصروفات", "Expenses Log"],
    ["الأطباء والإجراءات", "Doctors & Procedures"],
    ["رقم الحركة", "Ref #"],
    ["كود الحجز", "Booking Code"],
    ["اسم المريض", "Patient Name"],
    ["المريض", "Patient"],
    ["الهاتف", "Phone"],
    ["الطبيب", "Doctor"],
    ["طبيب الكشف", "Exam Doctor"],
    ["الطبيب المشرف", "Supervising Doctor"],
    ["الإجراء", "Procedure"],
    ["التاريخ", "Date"],
    ["الوقت", "Time"],
    ["طريقة السداد", "Payment Method"],
    ["القيمة الأصلية", "Original Amount"],
    ["الخصم", "Discount"],
    ["المدفوع كاش", "Paid Cash"],
    ["المدفوع", "Paid"],
    ["المتبقي", "Balance Due"],
    ["مطالبة الشركة", "Corporate Claim"],
    ["المبلغ", "Amount"],
    ["ملاحظات", "Notes"],
    ["الحالة", "Status"],
    ["إجراء المحاسب", "Accountant Action"],
    ["إجراءات", "Actions"],
    ["الإجراءات", "Actions"],

    // شاشة الانتظار TV
    ["الآن في غرف الكشف (Now Serving)", "Now Serving in Exam Rooms"],
    ["تحديث نداء آلي فوري", "Instant Live Auto-Refresh"],
    ["تحكم شاشة الصالة:", "TV Hall Controls:"],
    ["نداء صوتي للحالة التالية", "Voice Call Next Patient"],
    ["متبقي من الوردية:", "Shift Remaining:"],

    // المساعد الذكي العائم (Chatbot)
    ["المساعد الطبي الذكي", "Smart Medical Assistant"],
    ["مساعد الوجيه الذكي", "Al Wagih AI Assistant"],
    ["متصل 24/7 للرد الفوري", "Online 24/7 Instant Reply"],
    ["مساعد الاستقبال", "Reception AI Assistant"],
    ["أسئلة شائعة وسريعة:", "Quick FAQ Prompts:"],
    ["مواعيد العيادات", "Clinic Hours"],
    ["شروط صيام التحاليل", "Lab Fasting Rules"],
    ["تعليمات أشعة الصبغة", "Contrast Scan Prep"],
    ["تأكيد الحجز (صفر غياب)", "Confirm Booking (Zero No-Show)"],
    ["اكتب استفسارك هنا...", "Type your question here..."],

    // الأنظمة الـ 5 الإدارية المتقدمة
    ["نظام تدفق المرضى وأتمتة الاستقبال «صفر غياب»", "Zero No-Show Patient Flow & Reception Automation"],
    ["مركز القيادة المالية ودورة الإيرادات", "Financial Command Center & Revenue Cycle (RCM)"],
    ["محرك المخزون الذكي وجدولة الموظفين", "Smart Inventory Engine & Demand-Based Staffing"],
    ["المخطط الاستراتيجي للتوسع والنمو السنوي", "Annual Strategic Expansion & Growth Masterplan"],
    ["نظام التشغيل الرقمي الشامل للعيادة 360°", "Clinic 360° Digital Operating System"],
    ["بروتوكول خصوصية البيانات", "Data Privacy Protocol (PII)"],
    ["عرض العائد على الاستثمار", "ROI Executive Deck"],
    ["عرض المراجعة المالية", "Financial Review Deck"],
    ["حاسبة نقطة التعادل", "Break-Even Calculator"],
    ["خطة العمل الربع سنوية", "Quarterly Executive Plan"],
    ["خريطة حوكمة الذكاء الاصطناعي", "AI Governance Map"],
    ["تجهيز خطاب اعتراض", "Generate Appeal Letter"],
    ["جاري تحميل الإيرادات والمصروفات اليومية...", "Loading daily revenues & expenses..."],
    ["جاري تحميل المصروفات من الشيت...", "Loading expenses from Sheet..."],
    ["جاري قراءة كافة الإيرادات والمصروفات من الشيت...", "Syncing all revenues & expenses from Google Sheet..."],
    ["قيد الانتظار", "Pending"],
    ["مؤكد / بالعيادة", "Confirmed / In Clinic"],
    ["مؤكد", "Confirmed"],
    ["مكتمل", "Completed"],
    ["ملغي", "Cancelled"],
    ["ملغى", "Cancelled"],
    ["جاري الكشف", "In Progress"],
    ["تسجيل الخروج", "Sign Out"],
    ["خروج", "Sign Out"],
    ["إغلاق", "Close"],
    ["حفظ", "Save"],
    ["إلغاء", "Cancel"],
    ["طباعة", "Print"],
    ["ليلي", "Dark"],
    ["نهاري", "Light"],
    ["ج.م", "EGP"]
];

// ترتيب العبارات من الأطول للأقصر لضمان دقة الترجمة وعدم التداخل
AR_TO_EN_PHRASES.sort((a, b) => b[0].length - a[0].length);

/**
 * مدير الترجمة واللغات (I18n Manager v2.0)
 */
const I18n = {
    currentLang: 'ar',
    _origTextNodes: typeof WeakMap !== 'undefined' ? new WeakMap() : null,
    _origPlaceholders: typeof WeakMap !== 'undefined' ? new WeakMap() : null,
    _origTitles: typeof WeakMap !== 'undefined' ? new WeakMap() : null,
    _origDocTitle: '',
    _observer: null,
    _isApplying: false,
    _mutationTimer: null,

    init() {
        try {
            this.currentLang = localStorage.getItem('alwagih_lang') || 'ar';
        } catch (e) {
            this.currentLang = 'ar';
        }
        if (typeof document !== 'undefined' && document.title && !this._origDocTitle) {
            this._origDocTitle = document.title;
        }
        this.applyLanguage(this.currentLang);
        this.startObserver();
    },

    t(key, fallback = '') {
        const dict = I18N_DICTIONARY[this.currentLang] || I18N_DICTIONARY.ar;
        return dict[key] || fallback || key;
    },

    translateTextToEn(str) {
        if (!str || typeof str !== 'string') return str;
        // إذا لم يكن هناك أي حرف عربي نعيد النص كما هو فوراً
        if (!/[\u0600-\u06FF]/.test(str)) return str;

        let out = str;
        for (let i = 0; i < AR_TO_EN_PHRASES.length; i++) {
            const ar = AR_TO_EN_PHRASES[i][0];
            if (out.indexOf(ar) !== -1) {
                out = out.split(ar).join(AR_TO_EN_PHRASES[i][1]);
                if (!/[\u0600-\u06FF]/.test(out)) break;
            }
        }
        return out;
    },

    _shouldSkipNode(node) {
        if (!node || !node.parentElement) return true;
        const parent = node.parentElement;
        const tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'CODE' || tag === 'PRE') return true;
        if (parent.closest && (parent.closest('[data-i18n]') || parent.closest('.lang-toggle-btn') || parent.closest('.no-auto-i18n'))) return true;
        return false;
    },

    _applyAutoTranslationToRoot(rootEl, lang) {
        if (typeof document === 'undefined' || !rootEl || !document.createTreeWalker) return;

        // 1. ترجمة أو استعادة جميع Text Nodes
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false);
        let node;
        while ((node = walker.nextNode())) {
            if (this._shouldSkipNode(node)) continue;
            const currentVal = node.nodeValue;
            if (!currentVal || !currentVal.trim()) continue;

            if (lang === 'en') {
                if (this._origTextNodes && !this._origTextNodes.has(node)) {
                    this._origTextNodes.set(node, currentVal);
                }
                const orig = (this._origTextNodes && this._origTextNodes.get(node)) || currentVal;
                if (/[\u0600-\u06FF]/.test(orig)) {
                    const translated = this.translateTextToEn(orig);
                    if (translated !== currentVal) {
                        node.nodeValue = translated;
                    }
                }
            } else {
                if (this._origTextNodes && this._origTextNodes.has(node)) {
                    const orig = this._origTextNodes.get(node);
                    if (orig !== currentVal) {
                        node.nodeValue = orig;
                    }
                }
            }
        }

        // 2. ترجمة أو استعادة placeholder و title للعناصر التي لا تحتوي على data-i18n-placeholder / data-i18n-title
        if (rootEl.querySelectorAll) {
            rootEl.querySelectorAll('input[placeholder]:not([data-i18n-placeholder]), textarea[placeholder]:not([data-i18n-placeholder])').forEach(el => {
                if (lang === 'en') {
                    if (this._origPlaceholders && !this._origPlaceholders.has(el)) {
                        this._origPlaceholders.set(el, el.placeholder);
                    }
                    const orig = (this._origPlaceholders && this._origPlaceholders.get(el)) || el.placeholder;
                    if (/[\u0600-\u06FF]/.test(orig)) {
                        el.placeholder = this.translateTextToEn(orig);
                    }
                } else if (this._origPlaceholders && this._origPlaceholders.has(el)) {
                    el.placeholder = this._origPlaceholders.get(el);
                }
            });

            rootEl.querySelectorAll('[title]:not([data-i18n-title])').forEach(el => {
                if (lang === 'en') {
                    if (this._origTitles && !this._origTitles.has(el)) {
                        this._origTitles.set(el, el.title);
                    }
                    const orig = (this._origTitles && this._origTitles.get(el)) || el.title;
                    if (/[\u0600-\u06FF]/.test(orig)) {
                        el.title = this.translateTextToEn(orig);
                    }
                } else if (this._origTitles && this._origTitles.has(el)) {
                    el.title = this._origTitles.get(el);
                }
            });
        }
    },

    startObserver() {
        if (typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body || this._observer) return;
        this._observer = new MutationObserver(() => {
            if (this._isApplying || this.currentLang !== 'en') return;
            clearTimeout(this._mutationTimer);
            this._mutationTimer = setTimeout(() => {
                if (this.currentLang === 'en' && !this._isApplying) {
                    this._isApplying = true;
                    try {
                        this._applyAutoTranslationToRoot(document.body, 'en');
                    } finally {
                        this._isApplying = false;
                    }
                }
            }, 60);
        });
        this._observer.observe(document.body, { childList: true, subtree: true });
    },

    applyLanguage(lang) {
        const normalizedLang = (lang === 'en') ? 'en' : 'ar';
        this.currentLang = normalizedLang;
        try {
            localStorage.setItem('alwagih_lang', normalizedLang);
        } catch (e) {}

        const html = typeof document !== 'undefined' ? document.documentElement : null;
        if (html) {
            html.lang = normalizedLang;
            html.dir = normalizedLang === 'ar' ? 'rtl' : 'ltr';
        }

        if (typeof document === 'undefined') return;

        this._isApplying = true;
        try {
            // تحديث عنوان المتصفح (document.title)
            if (document.title) {
                if (!this._origDocTitle) this._origDocTitle = document.title;
                document.title = normalizedLang === 'en'
                    ? this.translateTextToEn(this._origDocTitle)
                    : this._origDocTitle;
            }

            // 1. تحديث العناصر ذات السمة data-i18n
            if (document.querySelectorAll) {
                document.querySelectorAll('[data-i18n]').forEach(el => {
                    const key = el.getAttribute('data-i18n');
                    const translation = this.t(key);
                    if (translation && translation !== key) {
                        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                            el.placeholder = translation;
                        } else {
                            el.textContent = translation;
                        }
                    }
                });

                // 2. تحديث data-i18n-placeholder
                document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
                    const key = el.getAttribute('data-i18n-placeholder');
                    const translation = this.t(key);
                    if (translation && translation !== key) el.placeholder = translation;
                });

                // 3. تحديث data-i18n-title
                document.querySelectorAll('[data-i18n-title]').forEach(el => {
                    const key = el.getAttribute('data-i18n-title');
                    const translation = this.t(key);
                    if (translation && translation !== key) el.title = translation;
                });

                // 4. تحديث زر تبديل اللغة في كل الصفحات
                const toggleBtns = document.querySelectorAll('.lang-toggle-btn');
                toggleBtns.forEach(btn => {
                    btn.innerHTML = normalizedLang === 'ar'
                        ? '<span class="font-black text-sky-600 dark:text-sky-400">EN</span> <span class="text-xs">English</span>'
                        : '<span class="font-black text-emerald-600 dark:text-emerald-400">ع</span> <span class="text-xs">العربية</span>';
                    btn.title = normalizedLang === 'ar' ? 'Switch to English' : 'التحويل إلى اللغة العربية';
                });
            }

            // 5. الترجمة التلقائية الشاملة لباقي عناصر الصفحة (أو استعادة العربية بدقة)
            if (document.body) {
                this._applyAutoTranslationToRoot(document.body, normalizedLang);
            }

            // 6. تحديث أزرار الثيم لتعكس اللغة الجديدة
            if (typeof ThemeManager !== 'undefined' && ThemeManager.updateToggleButtons) {
                ThemeManager.updateToggleButtons();
            }
        } finally {
            this._isApplying = false;
        }

        // إطلاق حدث تغيير اللغة لتحديث الجداول والرسوم البيانية وهوية العيادة
        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_language_changed', { detail: { lang: normalizedLang } }));
        }
    },

    setLanguage(lang) {
        this.applyLanguage(lang);
    },

    toggleLanguage() {
        const newLang = this.currentLang === 'ar' ? 'en' : 'ar';
        this.applyLanguage(newLang);
        if (typeof Utils !== 'undefined' && Utils.showToast) {
            Utils.showToast(
                newLang === 'ar' ? '✅ تم تحويل النظام بالكامل إلى اللغة العربية' : '✅ Switched entire system to English',
                'info'
            );
        }
    }
};

/**
 * مدير الوضع الليلي (Dark Mode Manager)
 */
const ThemeManager = {
    currentTheme: 'light',

    init() {
        const saved = (typeof localStorage !== 'undefined' && localStorage.getItem) ? localStorage.getItem('alwagih_theme') : null;
        if (saved) {
            this.currentTheme = saved;
        } else if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            this.currentTheme = 'dark';
        } else {
            this.currentTheme = 'light';
        }
        this.applyTheme(this.currentTheme);
    },

    updateToggleButtons() {
        if (typeof document === 'undefined' || !document.querySelectorAll) return;
        const isDark = this.currentTheme === 'dark';
        const label = isDark
            ? (typeof I18n !== 'undefined' ? I18n.t('light_mode', 'نهاري') : 'نهاري')
            : (typeof I18n !== 'undefined' ? I18n.t('dark_mode', 'ليلي') : 'ليلي');
        const themeBtns = document.querySelectorAll('.theme-toggle-btn');
        themeBtns.forEach(btn => {
            btn.innerHTML = isDark
                ? `<span class="text-amber-400 text-sm">☀️</span> <span class="text-xs font-semibold hidden sm:inline" data-i18n="light_mode">${label}</span>`
                : `<span class="text-slate-600 dark:text-slate-300 text-sm">🌙</span> <span class="text-xs font-semibold hidden sm:inline" data-i18n="dark_mode">${label}</span>`;
        });
    },

    applyTheme(theme) {
        this.currentTheme = theme;
        if (typeof localStorage !== 'undefined' && localStorage.setItem) {
            localStorage.setItem('alwagih_theme', theme);
        }

        const html = typeof document !== 'undefined' ? document.documentElement : null;
        if (html && html.classList) {
            if (theme === 'dark') {
                html.classList.add('dark');
            } else {
                html.classList.remove('dark');
            }
        }

        this.updateToggleButtons();

        if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
            window.dispatchEvent(new CustomEvent('alwagih_theme_changed', { detail: { theme } }));
        }
    },

    toggleTheme() {
        const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
        this.applyTheme(newTheme);
        if (typeof Utils !== 'undefined' && Utils.showToast) {
            const isEn = typeof I18n !== 'undefined' && I18n.currentLang === 'en';
            const msg = newTheme === 'dark'
                ? (isEn ? 'Dark Mode enabled 🌙' : 'تم تفعيل الوضع الليلي 🌙')
                : (isEn ? 'Light Mode enabled ☀️' : 'تم تفعيل الوضع النهاري ☀️');
            Utils.showToast(msg, 'info');
        }
    }
};

/**
 * خدمة إرسال وتأكيد رسائل الواتساب للحجوزات (WhatsApp Confirmation Engine)
 */
const WhatsAppService = {
    generateConfirmationText(details) {
        const lang = I18n.currentLang;
        const patientName = details.patient_name || details.patientName || (lang === 'en' ? 'Valued Patient' : 'المريض الكريم');
        const doctorName = details.doctor_name || details.doctorName || (lang === 'en' ? 'Clinic Doctor' : 'طبيب العيادة');
        const clinicName = details.clinic_name || details.clinicName || (lang === 'en' ? 'Physio Expert Center — Al Wagih Clinics' : 'مركز فيزيو إكسبيرت — عيادات الوجيه');
        const branchName = details.branch_name || details.branchName || (lang === 'en' ? 'Smouha Main Branch' : 'الفرع الرئيسي — سموحة');
        const date = details.date || new Date().toISOString().split('T')[0];
        const time = details.time_slot || details.time || '14:00';
        const refId = details.id || ('REF-' + Math.floor(100000 + Math.random() * 900000));
        const payType = details.payment_type === 'corporate'
            ? (lang === 'en' ? `Corporate Insurance (${details.contract_name || 'Insurance'})` : `تعاقد شركة (${details.contract_name || 'تأمين طبي'})`)
            : (lang === 'en' ? 'Direct Cash at Clinic' : 'سداد نقدي مباشر (Cash)');

        if (lang === 'en') {
            return `*${I18n.t('wa_confirm_greeting')} ${patientName}*,

${I18n.t('wa_confirm_body')}

${I18n.t('wa_confirm_details')}
${I18n.t('wa_confirm_ref')} *#${refId}*
${I18n.t('wa_confirm_doctor')} ${doctorName}
${I18n.t('wa_confirm_clinic')} ${clinicName} - ${branchName}
${I18n.t('wa_confirm_date')} ${date} @ ${time}
${I18n.t('wa_confirm_pay')} ${payType}

${I18n.t('wa_confirm_note')}`;
        } else {
            return `*${I18n.t('wa_confirm_greeting')} ${patientName}*،

${I18n.t('wa_confirm_body')}

${I18n.t('wa_confirm_details')}
${I18n.t('wa_confirm_ref')} *#${refId}*
${I18n.t('wa_confirm_doctor')} ${doctorName}
${I18n.t('wa_confirm_clinic')} ${clinicName} (${branchName})
${I18n.t('wa_confirm_date')} ${date} الساعة ${time}
${I18n.t('wa_confirm_pay')} ${payType}

${I18n.t('wa_confirm_note')}`;
        }
    },

    openWhatsApp(phone, messageText) {
        let cleanPhone = (phone || '').replace(/[^0-9]/g, '');
        if (cleanPhone.startsWith('01')) {
            cleanPhone = '2' + cleanPhone;
        }
        const encoded = encodeURIComponent(messageText);
        const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;

        this.logToCRM({
            patient_phone: phone || 'غير محدد',
            message: messageText,
            timestamp: new Date().toISOString(),
            status: 'sent'
        });

        window.open(url, '_blank');
    },

    logToCRM(entry) {
        try {
            const key = 'alwagih_crm_communications';
            const logs = JSON.parse(localStorage.getItem(key) || '[]');
            logs.unshift(entry);
            localStorage.setItem(key, JSON.stringify(logs.slice(0, 100)));
        } catch (e) {
            console.error('Failed to log WhatsApp communication', e);
        }
    },

    showBookingConfirmationModal(details) {
        let modal = document.getElementById('booking-whatsapp-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'booking-whatsapp-modal';
            modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in';
            document.body.appendChild(modal);
        }

        const patientName = details.patient_name || details.patientName || (I18n.currentLang === 'en' ? 'Valued Patient' : 'المريض الكريم');
        const phone = details.patient_phone || details.patientPhone || '';
        const doctorName = details.doctor_name || details.doctorName || (I18n.currentLang === 'en' ? 'Clinic Doctor' : 'طبيب العيادة');
        const date = details.date || new Date().toISOString().split('T')[0];
        const time = details.time_slot || details.time || '14:00';
        const refId = details.id || ('REF-' + Math.floor(100000 + Math.random() * 900000));
        const messageText = this.generateConfirmationText(details);

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in relative text-slate-800 dark:text-slate-100">
                <button onclick="document.getElementById('booking-whatsapp-modal').classList.add('hidden')" class="absolute top-4 left-4 sm:top-5 sm:left-5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl font-bold w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition">✕</button>

                <div class="text-center space-y-2">
                    <div class="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center text-3xl mx-auto shadow-inner">
                        ✓
                    </div>
                    <h3 class="text-xl font-black text-slate-900 dark:text-white" data-i18n="booking_success_title">${I18n.t('booking_success_title')}</h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400" data-i18n="booking_wa_confirm_prompt">${I18n.t('booking_wa_confirm_prompt')}</p>
                </div>

                <div class="mt-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                        <span class="text-slate-500 dark:text-slate-400" data-i18n="booking_ref">${I18n.t('booking_ref')}</span>
                        <span class="font-mono font-bold text-sky-600 dark:text-sky-400">#${refId}</span>
                    </div>
                    <div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                        <span class="text-slate-500 dark:text-slate-400" data-i18n="patient_name">${I18n.t('patient_name')}</span>
                        <span class="font-bold">${patientName}</span>
                    </div>
                    <div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
                        <span class="text-slate-500 dark:text-slate-400" data-i18n="doctor">${I18n.t('doctor')}</span>
                        <span class="font-bold">${doctorName}</span>
                    </div>
                    <div class="flex justify-between items-center py-1">
                        <span class="text-slate-500 dark:text-slate-400" data-i18n="appointment_date">${I18n.t('appointment_date')}</span>
                        <span class="font-mono font-bold text-emerald-600 dark:text-emerald-400">${date} - ${time}</span>
                    </div>
                </div>

                <div class="mt-4">
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" data-i18n="phone">${I18n.t('phone')}</label>
                    <input type="tel" id="wa-modal-phone" value="${phone}" placeholder="010xxxxxxxx" class="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500">
                </div>

                <div class="mt-6 flex flex-col sm:flex-row gap-3">
                    <button id="btn-confirm-send-wa" class="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition-all">
                        <span class="text-base">💬</span>
                        <span data-i18n="btn_send_wa_confirm">${I18n.t('btn_send_wa_confirm')}</span>
                    </button>
                    <button onclick="document.getElementById('booking-whatsapp-modal').classList.add('hidden')" class="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold text-xs transition">
                        ${I18n.t('close')}
                    </button>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');

        document.getElementById('btn-confirm-send-wa').onclick = () => {
            const inputPhone = document.getElementById('wa-modal-phone').value.trim() || phone;
            this.openWhatsApp(inputPhone, messageText);
            modal.classList.add('hidden');
            if (typeof Utils !== 'undefined' && Utils.showToast) {
                Utils.showToast(I18n.currentLang === 'ar' ? 'تم فتح واتساب لإرسال رسالة التأكيد 💬' : 'Opening WhatsApp for confirmation 💬', 'success');
            }
        };
    }
};

// تشغيل فوري لإعداد اتجاه اللغة (RTL/LTR) والوضع الليلي قبل اكتمال تحميل الصفحة لتجنب أي وميض
if (typeof window !== 'undefined') {
    try {
        const earlyLang = localStorage.getItem('alwagih_lang') || 'ar';
        I18n.currentLang = earlyLang;
        if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.lang = earlyLang;
            document.documentElement.dir = earlyLang === 'en' ? 'ltr' : 'rtl';
        }
    } catch (e) {}

    ThemeManager.init();
    window.I18n = I18n;
    window.ThemeManager = ThemeManager;
    window.WhatsAppService = WhatsAppService;

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => {
            ThemeManager.init();
            I18n.init();
        });
    }
}
