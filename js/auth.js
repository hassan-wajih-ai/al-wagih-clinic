/**
 * منظومة المصادقة، الصلاحيات المتدرجة، اليوزر التجريبي لمرة واحدة، وأوضاع تشغيل المنشآت الطبية
 * نظام الوجيه الطبي المتكامل (Al Wagih Medical ERP)
 *
 * القواعد المعتمدة:
 * 1. كلمة المرور الافتراضية لجميع المستخدمين: 4738 (أو ٤٧٣٨) مع إمكانية تغيير الباسورد من داخل كل يوزر.
 * 2. مدير العيادة (admin): كافة الصلاحيات + المرور الفوري لأي يوزر بدون باسورد + السماح لليوزر التجريبي لمرة واحدة + منح الصلاحيات.
 * 3. مدير الريسبشن (reception_manager): الحجز + تعديل ومسح البيانات وفتح الزيارات للتعديل + إنشاء يوزرات موظفين بدون صلاحيات.
 * 4. المحاسب (accountant): الإدارة المالية والتعاقدات وفصل الشهور + تعديل ومسح البيانات وفتح الزيارات للتعديل + منح صلاحيات اليوزرات.
 * 5. الريسبشن (receptionist): الحجز وتأكيد المواعيد وطباعة الإيصالات بدون مسح أو فتح الزيارات المغلقة.
 * 6. يوزر تجريبي (trial): يعمل لمرة واحدة فقط لتجربة كل السيستم، ويتطلب إذن مدير العيادة لكل تشغيل جديد.
 * 7. أوضاع تشغيل المنشأة (6 أوضاع): مجمع شامل | عيادات فقط | مركز أشعة فقط | معمل تحاليل فقط | عيادات أسنان فقط | صيدلية فقط — بنفس هيكل اليوزرات والصلاحيات.
 */

const Auth = {
    USERS_STORAGE_KEY: 'alwagih_active_users_v2',
    PW_4738_POLICY_KEY: 'alwagih_pw_4738_policy_v3',
    TRIAL_STATE_KEY: 'alwagih_trial_access_state_v1',
    MANAGER_MASTER_KEY: 'alwagih_manager_master_session_v1',
    FACILITY_MODE_KEY: 'alwagih_facility_operating_mode_v1',
    VISIT_AUDIT_KEY: 'alwagih_visit_privileges_audit_v1',
    DEPT_TASKS_KEY: 'alwagih_department_tasks_v1',

    ROLE_ROUTES: {
        admin: 'dashboards/admin/index.html',
        superadmin: 'dashboards/superadmin/index.html',
        branch_manager: 'dashboards/admin/index.html',
        trial: 'dashboards/admin/index.html',
        reception_manager: 'dashboards/receptionist/index.html',
        receptionist: 'dashboards/receptionist/index.html',
        callcenter_manager: 'dashboards/callcenter/index.html',
        callcenter: 'dashboards/callcenter/index.html',
        hr: 'dashboards/hr/index.html',
        purchasing: 'dashboards/purchasing/index.html',
        warehouse: 'dashboards/warehouse/index.html',
        accountant: 'dashboards/accountant/index.html',
        doctor: 'dashboards/doctor/index.html',
        dentist: 'dashboards/dentist/index.html',
        lab: 'dashboards/lab/index.html',
        radiology: 'dashboards/radiology/index.html',
        pharmacist: 'dashboards/pharmacy/index.html',
        patient: 'dashboards/patient/index.html'
    },

    ROLE_DEPARTMENTS: {
        admin: {
            deptKey: 'admin', deptName: 'الإدارة العليا للمنشأة', subUserRole: 'receptionist', sampleJob: 'مساعد إداري', canCreateDeptUsers: true,
            tasks: [
                'مراجعة مؤشرات الإيرادات والمصروفات وصافي الربح اليومي لجميع الفروع',
                'اعتماد ومنح صلاحيات المستخدمين الجدد المنشأين من مديري الأقسام',
                'اعتماد التعاقدات الجديدة وتحديث قوائم أسعار الكشوفات والفحوصات',
                'مراجعة نسب إشغال العيادات وتقارير الكول سنتر ومعدلات الحضور',
                'التحقق من النسخ الاحتياطي المشفّر وسلامة قاعدة البيانات السحابية'
            ]
        },
        branch_manager: {
            deptKey: 'admin', deptName: 'إدارة الفرع المعزول', subUserRole: 'receptionist', sampleJob: 'موظف استقبال بالفرع', canCreateDeptUsers: true,
            tasks: [
                'متابعة الإيرادات اليومية وإقفال ورديات الاستقبال ومطابقة الخزنة بالفرع',
                'اعتماد الخصومات والمرتجعات وإلغاء الفواتير ومراجعة سجل التدقيق Audit Log',
                'مراجعة مستحقات ونسب أطباء الفرع اليومية والشهرية',
                'إنشاء حسابات لموظفي الفرع بصلاحيات معزولة'
            ]
        },
        reception_manager: {
            deptKey: 'reception', deptName: 'قسم الريسبشن والاستقبال', subUserRole: 'receptionist', sampleJob: 'موظف استقبال وريسبشن', canCreateDeptUsers: true,
            tasks: [
                'توزيع ورديات موظفي الاستقبال ومراجعة قوائم العيادات الأسبوعية (السبت — الخميس)',
                'مراجعة طلبات تعديل أو إلغاء الحجوزات وفتح الزيارات المغلقة للتعديل عند الحاجة',
                'مطابقة إيصالات التحصيل اليومية وتقفيل خزينة ورديات الاستقبال',
                'متابعة الحجوزات المحوّلة من قسم الكول سنتر وتأكيد تسكين الغرف الـ 18',
                'إنشاء حسابات لموظفي الريسبشن الجدد ورفعها للاعتماد من المدير أو المحاسب'
            ]
        },
        receptionist: {
            deptKey: 'reception', deptName: 'قسم الريسبشن والاستقبال', subUserRole: 'receptionist', sampleJob: 'موظف استقبال', canCreateDeptUsers: false,
            tasks: [
                'استقبال المرضى وتسجيل الحجوزات في قوائم الكشف والمتابعة والجلسات برقم ID المريض',
                'تأكيد حضور المرضى وتفعيل شاشة صالة الانتظار والنداء الصوتي',
                'تحصيل قيمة الكشف أو حصة التعاقد وطباعة الإيصال الرسمي للمريض',
                'إرسال تأكيد الحجز عبر واتساب وتحديث سجل العيادة اللحظي',
                'تسليم تقرير تقفيل الوردية اليومي لمدير الريسبشن والمحاسب'
            ]
        },
        callcenter_manager: {
            deptKey: 'callcenter', deptName: 'قسم الكول سنتر وخدمة العملاء (CRM)', subUserRole: 'callcenter', sampleJob: 'أخصائي كول سنتر وخدمة عملاء', canCreateDeptUsers: true,
            tasks: [
                'توزيع قوائم الاتصال اليومية وتأكيدات مواعيد الغد على موظفي الكول سنتر',
                'مراقبة مؤشرات أداء الفريق (عدد المكالمات، نسبة التحويل لحجز فعلي، زمن الاستجابة)',
                'مراجعة وحل شكاوى المرضى وتعديل أو فتح التذاكر والحجوزات الهاتفية المغلقة',
                'متابعة حملات التسويق الرقمي (Leads) وتحليل أسباب الاعتذار أو الغياب (No-Show)',
                'إنشاء حسابات لموظفي الكول سنتر الجدد وإسناد المهام اليومية لهم'
            ]
        },
        callcenter: {
            deptKey: 'callcenter', deptName: 'قسم الكول سنتر وخدمة العملاء (CRM)', subUserRole: 'callcenter', sampleJob: 'موظف كول سنتر', canCreateDeptUsers: false,
            tasks: [
                'استقبال المكالمات الواردة والرد على استفسارات الأسعار ومواعيد الأطباء والتعاقدات',
                'تسجيل الحجوزات الهاتفية وتحويلها لحظياً لشاشة الريسبشن مع تعليمات التحضير',
                'الاتصال بقائمة مواعيد الغد لتأكيد الحضور وتقليل نسبة الغياب (Zero No-Show)',
                'التواصل مع العملاء المحتملين (CRM Leads) من إعلانات السوشيال ميديا وتحويلهم لحجوزات',
                'إجراء مكالمات ما بعد الزيارة لقياس رضا المرضى (NPS) وتسجيل أي ملاحظات أو شكاوى'
            ]
        },
        hr: {
            deptKey: 'hr', deptName: 'قسم الموارد البشرية وشؤون العاملين (HR)', subUserRole: 'hr', sampleJob: 'أخصائي موارد بشرية وبصمة', canCreateDeptUsers: true,
            tasks: [
                'مراجعة سجل الحضور والانصراف بالبصمة البيومترية والتأخيرات والإضافي يومياً',
                'تحديث ملفات وعقود الأطباء والتمريض والفنيين والإداريين ومواعيد الشفتات',
                'اعتماد طلبات الإجازات والأذونات وتسجيل السلف والمكافآت والجزاءات الإدارية',
                'إعداد ومراجعة مسير الرواتب الشهري وحساب نسب وعمولات الأطباء وإصدار قسائم القبض',
                'إنشاء حسابات لموظفي قسم الموارد البشرية ومتابعة مهام شؤون العاملين'
            ]
        },
        purchasing: {
            deptKey: 'purchasing', deptName: 'قسم المشتريات والتعاقدات الموردة', subUserRole: 'purchasing', sampleJob: 'أخصائي مشتريات وموردين', canCreateDeptUsers: true,
            tasks: [
                'مراجعة طلبات الاحتياج والشراء (PR) الواردة من المخازن الأربعة والأقسام الطبية',
                'طلب ومقارنة عروض الأسعار (RFQ) من الموردين المعتمدين لاختيار أفضل سعر وجودة',
                'إصدار وطباعة أوامر الشراء الرسمية (Purchase Orders) ومتابعة مواعيد التوريد',
                'مطابقة فواتير الموردين مع أذون الاستلام الفعلي بالمخازن (3-Way Match)',
                'تحديث سجل الموردين وأرصدة الدفعات وإنشاء حسابات لموظفي قسم المشتريات'
            ]
        },
        warehouse: {
            deptKey: 'warehouse', deptName: 'قسم المخازن والإمداد الطبي', subUserRole: 'warehouse', sampleJob: 'أمين مخزن طبي', canCreateDeptUsers: true,
            tasks: [
                'فحص واستلام التوريدات الواردة بإذن إضافة رسمي (GRN) وتسجيل رقم التشغيلة والصلاحية',
                'صرف المستلزمات والكواشف للعيادات والأسنان والمعمل والأشعة بسياسة FEFO',
                'مراقبة الأصناف التي وصلت لحد إعادة الطلب وإرسال طلب شراء فوري لقسم المشتريات',
                'متابعة تواريخ الصلاحية القريبة لمنع الهالك وإجراء الجرد الدوري للمخازن الأربعة',
                'إنشاء حسابات لأمناء المخازن الفرعية وتوزيع مهام الجرد والاستلام'
            ]
        },
        accountant: {
            deptKey: 'accounting', deptName: 'قسم الحسابات والإدارة المالية', subUserRole: 'accountant', sampleJob: 'محاسب مالي ومطالبات', canCreateDeptUsers: true,
            tasks: [
                'مراجعة الإيرادات والمصروفات اليومية ومطابقة خزينة الاستقبال والأقسام',
                'إصدار فواتير ومطالبات تحصيل شركات التأمين والنقابات ومتابعة السداد',
                'مراجعة تقارير فصل الشهور الـ 12 وقائمة الدخل وتكلفة المستلزمات والرواتب',
                'اعتماد ومنح الصلاحيات لحسابات الموظفين الجدد وتدقيق سجل التعديلات المالي'
            ]
        },
        doctor: {
            deptKey: 'clinics', deptName: 'القسم الطبي والعيادات التخصصية', subUserRole: 'doctor', sampleJob: 'طبيب مقيم / مساعد عيادة', canCreateDeptUsers: true,
            tasks: [
                'مراجعة قائمة حالات اليوم والاطلاع على الملف الطبي الموحّد EMR 360° لكل مريض',
                'تسجيل التشخيص والعلامات الحيوية وكتابة الروشتة الإلكترونية المعتمدة',
                'إرسال طلبات التحاليل والأشعة إلكترونياً ومتابعة نتائج الفحوصات',
                'إصدار وطباعة التقارير الطبية الرسمية وتوصيات المتابعة'
            ]
        },
        dentist: {
            deptKey: 'dental', deptName: 'قسم عيادات وجراحة طب الأسنان', subUserRole: 'dentist', sampleJob: 'طبيب أسنان / مساعد أسنان', canCreateDeptUsers: true,
            tasks: [
                'تحديث مخطط الأسنان التفاعلي (32 سن FDI) وتوثيق خطة العلاج لكل حالة',
                'إصدار طلبات أشعة البانوراما (OPG) والمقطعية ثلاثية الأبعاد (CBCT)',
                'كتابة وطباعة روشتة الأسنان وطلب تحاليل السيولة والسكر قبل الجراحة'
            ]
        },
        lab: {
            deptKey: 'lab', deptName: 'قسم المعمل والتحاليل الطبية (LIS)', subUserRole: 'lab', sampleJob: 'أخصائي / فني تحاليل طبية', canCreateDeptUsers: true,
            tasks: [
                'سحب وترميز العينات بالباركود الحراري والتأكد من أنابيب السحب وشروط الصيام',
                'إدخال ومراجعة نتائج التحاليل ومراقبة تنبيهات Delta Check والقيم الحرجة PANIC',
                'اعتماد وطباعة التقرير المجمّع الموحد A4 ومتابعة التحاليل المحوّلة Outsource'
            ]
        },
        radiology: {
            deptKey: 'radiology', deptName: 'قسم الأشعة التشخيصية (RIS)', subUserRole: 'radiology', sampleJob: 'أخصائي / فني أشعة تشخيصية', canCreateDeptUsers: true,
            tasks: [
                'مراجعة طلبات التصوير الإشعاعي وتطبيق بروتوكول أمان الصبغة الإلزامي (Creatinine)',
                'تنفيذ الفحوصات (CT, MRI, X-Ray, Ultrasound) وإرفاق الصور التشخيصية',
                'كتابة واعتماد التقارير الإشعاعية بالقوالب الجاهزة وتسليمها للمريض والطبيب'
            ]
        },
        pharmacist: {
            deptKey: 'pharmacy', deptName: 'قسم الصيدلية الإكلينيكية (POS)', subUserRole: 'pharmacist', sampleJob: 'صيدلي / مساعد صيدلي', canCreateDeptUsers: true,
            tasks: [
                'استقبال وصرف الروشتات الإلكترونية ومراجعة فاحص التداخلات الدوائية والجرعات',
                'إدارة نقطة البيع POS وطباعة ملصقات الجرعات ومراقبة تواريخ صلاحية الأدوية'
            ]
        },
        trial: {
            deptKey: 'admin', deptName: 'جولة استكشاف وتجربة النظام', subUserRole: 'receptionist', sampleJob: 'موظف تجريبي', canCreateDeptUsers: false,
            tasks: [
                'استكشاف بوابات العيادات والأسنان والمعمل والأشعة والكول سنتر وHR والمشتريات والمخازن'
            ]
        }
    },

    FACILITY_MODES: {
        poly: {
            key: 'poly',
            editionSlug: 'hospital',
            icon: '🏥',
            shortLabel: 'نظام المستشفيات الشامل (HIS)',
            title: 'نظام المستشفيات الشامل — AL WAGIH HOSPITAL HIS 360°',
            subtitle: 'خريطة الأسرة وتسكين المرضى • الطوارئ ER • العمليات والمناظير • العيادات • المعمل LIS • الأشعة RIS • الصيدلية • 4 مخازن وموردين • HR والحسابات',
            managerLabel: 'مدير المستشفى / المجمع',
            recMgrLabel: 'مدير الاستقبال والتسكين',
            recLabel: 'الاستقبال وحجز العيادات',
            accLabel: 'المدير المالي والمحاسب',
            specialistRoles: ['doctor', 'dentist', 'lab', 'radiology', 'pharmacist'],
            color: 'sky'
        },
        clinics_only: {
            key: 'clinics_only',
            editionSlug: 'clinics',
            icon: '🩺',
            shortLabel: 'نظام المراكز والعيادات',
            title: 'نظام المراكز الطبية والعيادات — AL WAGIH POLYCLINIC ERP',
            subtitle: 'إدارة العيادات التخصصية، الحجز الأونلاين QR، نظام الدور Q-System، طلب أشعة ومعمل وعلاج، الباقات والـ CRM، المحاسبة وHR',
            managerLabel: 'مدير مركز العيادات',
            recMgrLabel: 'مدير ريسبشن العيادات',
            recLabel: 'ريسبشن العيادات',
            accLabel: 'محاسب العيادات والتعاقدات',
            specialistRoles: ['doctor'],
            specialistCustomLabel: 'طبيب العيادة المعالج (طلب أشعة + معمل + علاج)',
            color: 'teal'
        },
        radiology_only: {
            key: 'radiology_only',
            editionSlug: 'radiology',
            icon: '🩻',
            shortLabel: 'نظام مراكز الأشعة (RIS)',
            title: 'نظام مراكز الأشعة التشخيصية — AL WAGIH RIS PRO',
            subtitle: 'منظومة متكاملة لمركز الأشعة (+170 فحص CT/MRI/X-Ray/سونار) وجدولة الأجهزة وأمان الصبغة وDICOM والحسابات والمخازن وHR',
            managerLabel: 'مدير مركز الأشعة',
            recMgrLabel: 'مدير ريسبشن الأشعة',
            recLabel: 'ريسبشن وحجز الأشعة',
            accLabel: 'محاسب مركز الأشعة والتعاقدات',
            specialistRoles: ['radiology'],
            specialistCustomLabel: 'طبيب / استشاري الأشعة (RIS)',
            color: 'purple'
        },
        lab_only: {
            key: 'lab_only',
            editionSlug: 'lab',
            icon: '🔬',
            shortLabel: 'نظام معامل التحاليل (LIS)',
            title: 'نظام معامل التحاليل المتطور — AL WAGIH LIS PRO',
            subtitle: 'منظومة متكاملة لمعمل التحاليل (+200 تحليل)، سحب العينات بالباركود، TAT وDelta Check والقيم الحرجة وبوابة النتائج QR والكواشف والحسابات',
            managerLabel: 'مدير معمل التحاليل',
            recMgrLabel: 'مدير ريسبشن المعمل',
            recLabel: 'ريسبشن واستقبال العينات',
            accLabel: 'محاسب المعمل والتعاقدات',
            specialistRoles: ['lab'],
            specialistCustomLabel: 'طبيب / أخصائي التحاليل (LIS)',
            color: 'indigo'
        },
        dental_only: {
            key: 'dental_only',
            editionSlug: 'dental',
            icon: '🦷',
            shortLabel: 'نظام عيادات الأسنان',
            title: 'نظام عيادات ومراكز طب الأسنان — AL WAGIH DENTAL PRO',
            subtitle: 'مخطط 32 سن (FDI) • كافة تخصصات وإجراءات الأسنان • تتبع معمل التركيبات • طلب أشعة OPG/CBCT ومعمل وعلاج • صور قبل وبعد • المحاسبة وHR',
            managerLabel: 'مدير مركز الأسنان',
            recMgrLabel: 'مدير ريسبشن الأسنان',
            recLabel: 'ريسبشن وحجز الأسنان',
            accLabel: 'محاسب مركز الأسنان والتعاقدات',
            specialistRoles: ['dentist'],
            specialistCustomLabel: 'طبيب وجراح الأسنان (Dental Pro)',
            color: 'cyan'
        },
        pharmacy_only: {
            key: 'pharmacy_only',
            editionSlug: 'pharmacy',
            icon: '💊',
            shortLabel: 'نظام الصيدليات المتكامل',
            title: 'نظام الصيدليات والتوريدات المتكامل — AL WAGIH PHARMACY ERP',
            subtitle: 'نقطة بيع سريعة POS • صرف الروشتات • فاحص التداخلات • التوريدات والموردين ومرتجع الشراء • صلاحية FEFO • الخزنة وZATCA وHR',
            managerLabel: 'مدير الصيدلية',
            recMgrLabel: 'مشرف المبيعات والكاشير',
            recLabel: 'استقبال وكاشير الصيدلية',
            accLabel: 'محاسب الصيدلية والموردين',
            specialistRoles: ['pharmacist'],
            specialistCustomLabel: 'الصيدلي ونقطة البيع والتوريدات (POS)',
            color: 'emerald'
        },
        derma_only: {
            key: 'derma_only',
            editionSlug: 'derma',
            icon: '✨',
            shortLabel: 'نظام عيادات الجلدية والليزر',
            title: 'نظام عيادات الجلدية والليزر والتجميل — AL WAGIH DERMA PRO',
            subtitle: 'كافة تخصصات وإجراءات الجلدية • جلسات الليزر • الفيلر والبوتوكس ومخطط الوجه • صور قبل وبعد • باقات الجلسات • طلب معمل وأشعة وعلاج • CRM والحسابات',
            managerLabel: 'مدير مركز الجلدية والليزر',
            recMgrLabel: 'مدير استقبال الجلدية',
            recLabel: 'ريسبشن وحجز الجلسات',
            accLabel: 'محاسب مركز الجلدية والباقات',
            specialistRoles: ['doctor'],
            specialistCustomLabel: 'طبيب وأخصائي الجلدية والليزر (Derma Pro)',
            color: 'pink'
        },
        physio_only: {
            key: 'physio_only',
            editionSlug: 'physio',
            icon: '⚡',
            shortLabel: 'نظام العلاج الطبيعي والتأهيل',
            title: 'نظام مراكز العلاج الطبيعي والتأهيل — AL WAGIH PHYSIO PRO',
            subtitle: 'كافة تخصصات العلاج الطبيعي • تقييم VAS وROM وMMT • الأجهزة العلاجية • باقات الجلسات بخصم آلي • طلب أشعة وتحليل وعلاج • نسب الأخصائيين والحسابات',
            managerLabel: 'مدير مركز العلاج الطبيعي',
            recMgrLabel: 'مدير استقبال الجلسات',
            recLabel: 'ريسبشن وحجز جلسات التأهيل',
            accLabel: 'محاسب مركز العلاج الطبيعي',
            specialistRoles: ['doctor'],
            specialistCustomLabel: 'استشاري وأخصائي العلاج الطبيعي (Physio Pro)',
            color: 'amber'
        }
    },

    DEFAULT_ACTIVE_USERS: [
        {
            id: 'usr_clinic_manager',
            username: 'manager',
            email: 'manager@alwagih.com',
            aliases: ['manager', 'admin', 'مدير العيادة', 'مدير عيادة', 'مدير', 'admin@clinic.com', 'admin@alwagih.com', 'superadmin@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير العيادة',
            role: 'admin',
            role_label: 'مدير العيادة',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'الإدارة العليا' },
            permissions: {
                fullAccess: true,
                canViewPrices: true,
                canPrintAll: true,
                canWriteSheet: true,
                canReadSheet: true,
                canManageUsers: true,
                canGrantPermissions: true,
                canEditRecords: true,
                canDeleteRecords: true,
                canReopenVisits: true,
                canApproveTrial: true,
                canBypassUserPasswords: true,
                canBook: true,
                canManageClinicOps: true,
                canBillPatients: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'كافة الصلاحيات • تعديل ومسح وفتح الزيارات • منح الصلاحيات • تفعيل التجريبي • المرور لأي يوزر بدون باسورد'
        },
        {
            id: 'usr_branch_manager',
            username: 'branch_manager',
            email: 'branch@alwagih.com',
            aliases: ['branch', 'branch_manager', 'مدير فرع', 'مدير الفرع'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير الفرع',
            role: 'branch_manager',
            role_label: 'مدير فرع (RBAC)',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            assignedBranchId: 'br_main',
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'الفرع الرئيسي' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canEditRecords: true,
                canDeleteRecords: true,
                canReopenVisits: true,
                canApproveDiscounts: true,
                canApproveRefunds: true,
                canCreatePendingUsers: true,
                canViewAuditLog: true
            },
            permissionsSummary: 'إدارة الفرع المعزول • اعتماد الخصومات والمرتجعات • إقفال الورديات • نسب الأطباء • سجل التدقيق Audit Log'
        },
        {
            id: 'usr_reception_manager',
            username: 'rec_manager',
            email: 'rec.manager@alwagih.com',
            aliases: ['rec_manager', 'rec.manager', 'reception_manager', 'مدير الريسبشن', 'مدير الرسبشن', 'مشرف الريسبشن', 'مدير الاستقبال'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير الريسبشن',
            role: 'reception_manager',
            role_label: 'مدير الريسبشن',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'إدارة الاستقبال والحجوزات' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintAll: false,
                canPrintReceipts: true,
                canWriteSheet: true,
                canReadSheet: true,
                canCreatePendingUsers: true,
                canManageUsers: false,
                canGrantPermissions: false,
                canEditRecords: true,
                canDeleteRecords: true,
                canReopenVisits: true,
                canBook: true,
                canManageClinicOps: true,
                canBillPatients: true,
                canPrescribe: false,
                canOrderLab: false,
                canOrderRad: false,
                canWriteMedicalReport: false
            },
            permissionsSummary: 'تعديل ومسح البيانات • فتح الزيارات للتعديل • إنشاء يوزرات موظفين (بدون صلاحيات) • الحجز والإيصالات والشيت'
        },
        {
            id: 'usr_receptionist',
            username: 'reception',
            email: 'reception@alwagih.com',
            aliases: ['reception', 'receptionist', 'الريسبشن', 'الرسبشن', 'ريسبشن', 'رسبشن', 'الاستقبال', 'استقبال', 'receptionist@clinic.com', 'rec@alwagih.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'الريسبشن',
            role: 'receptionist',
            role_label: 'الريسبشن',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'مكتب الاستقبال والحجوزات' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintAll: false,
                canPrintReceipts: true,
                canWriteSheet: true,
                canReadSheet: true,
                canManageUsers: false,
                canGrantPermissions: false,
                canEditRecords: false,
                canDeleteRecords: false,
                canReopenVisits: false,
                canBook: true,
                canManageClinicOps: true,
                canBillPatients: true,
                canPrescribe: false,
                canOrderLab: false,
                canOrderRad: false,
                canWriteMedicalReport: false
            },
            permissionsSummary: 'الحجز وتأكيد المواعيد • إنشاء قوائم العيادات • حساب المرضى وطباعة الإيصالات (بدون مسح أو فتح الزيارات المغلقة)'
        },
        {
            id: 'usr_accountant',
            username: 'accountant',
            email: 'accountant@alwagih.com',
            aliases: ['accountant', 'acc', 'المحاسب', 'محاسب', 'المدير المالي', 'الحسابات', 'accountant@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'المحاسب والمدير المالي',
            role: 'accountant',
            role_label: 'المحاسب',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'الإدارة المالية والتعاقدات' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintAll: true,
                canPrintReceipts: true,
                canWriteSheet: true,
                canReadSheet: true,
                canManageUsers: true,
                canGrantPermissions: true,
                canEditRecords: true,
                canDeleteRecords: true,
                canReopenVisits: true,
                canBook: false,
                canManageClinicOps: true,
                canBillPatients: true
            },
            permissionsSummary: 'الحسابات والتعاقدات وفصل الشهور • تعديل ومسح البيانات وفتح الزيارات للتعديل • منح وتفعيل صلاحيات اليوزرات'
        },
        {
            id: 'usr_doctor',
            username: 'doctor',
            email: 'doctor@alwagih.com',
            aliases: ['doctor', 'doc', 'الطبيب', 'طبيب', 'طبيب العيادات', 'الدكتور', 'دكتور', 'doctor@clinic.com', 'doc@alwagih.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'طبيب العيادات',
            role: 'doctor',
            role_label: 'طبيب العيادات',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي التخصصي' },
            branches: { name: 'عيادة الكشف الطبي' },
            permissions: {
                fullAccess: false,
                canViewPrices: false,
                canPrintAll: false,
                canPrintClinical: true,
                canWriteSheet: false,
                canReadSheet: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'رؤية الحجوزات وملف المريض • كتابة وطباعة الروشتة والتحاليل والأشعة والتقارير الطبية'
        },
        {
            id: 'usr_dentist',
            username: 'dentist',
            email: 'dentist@alwagih.com',
            aliases: ['dentist', 'dental', 'طبيب الأسنان', 'طبيب اسنان', 'اسنان', 'الأسنان', 'dentist@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'طبيب الأسنان',
            role: 'dentist',
            role_label: 'طبيب الأسنان',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الأسنان' },
            branches: { name: 'بوابة طب الأسنان' },
            permissions: {
                fullAccess: false,
                canViewPrices: false,
                canPrintClinical: true,
                canReadSheet: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'مخطط الأسنان التفاعلي 32 سن • طلب أشعة الأسنان • روشتة الأسنان • طلب تحاليل وتقارير'
        },
        {
            id: 'usr_lab',
            username: 'lab',
            email: 'lab@alwagih.com',
            aliases: ['lab', 'laboratory', 'المعمل', 'معمل', 'التحاليل', 'مدير المعمل', 'lab@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'أخصائي المعمل والتحاليل (LIS)',
            role: 'lab',
            role_label: 'المعمل والتحاليل',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — المعمل' },
            branches: { name: 'بوابة المعمل LIS Pro' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canPrintClinical: true,
                canReadSheet: true
            },
            permissionsSummary: 'حجز واستقبال التحاليل • باركود العينات • التقرير المجمّع وDelta Check والقيم الحرجة'
        },
        {
            id: 'usr_radiology',
            username: 'radiology',
            email: 'radiology@alwagih.com',
            aliases: ['radiology', 'rad', 'الأشعة', 'اشعة', 'قسم الأشعة', 'radiology@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'استشاري الأشعة التشخيصية (RIS)',
            role: 'radiology',
            role_label: 'الأشعة التشخيصية',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الأشعة' },
            branches: { name: 'بوابة الأشعة RIS' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canPrintClinical: true,
                canReadSheet: true
            },
            permissionsSummary: 'استقبال فحوصات الأشعة • بروتوكول أمان الصبغة • قوالب التقارير وإرفاق الصور'
        },
        {
            id: 'usr_pharmacist',
            username: 'pharmacy',
            email: 'pharmacy@alwagih.com',
            aliases: ['pharmacy', 'pharmacist', 'الصيدلي', 'الصيدلية', 'صيدلي', 'صيدلية', 'pharmacist@clinic.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'الصيدلي الإكلينيكي',
            role: 'pharmacist',
            role_label: 'الصيدلية ونقطة البيع',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الصيدلية' },
            branches: { name: 'الصيدلية الداخلية POS' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canPrintClinical: true,
                canReadSheet: true
            },
            permissionsSummary: 'صرف الروشتات الإلكترونية • فاحص التداخلات الدوائية • نقطة البيع POS وتنبيهات الصلاحية'
        },
        {
            id: 'usr_callcenter_manager',
            username: 'cc_manager',
            email: 'cc.manager@alwagih.com',
            aliases: ['cc_manager', 'cc.manager', 'callcenter_manager', 'مدير الكول سنتر', 'مدير كول سنتر', 'مشرف الكول سنتر'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير الكول سنتر وخدمة العملاء',
            role: 'callcenter_manager',
            role_label: 'مدير الكول سنتر',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الكول سنتر' },
            branches: { name: 'إدارة الكول سنتر وCRM' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canReadSheet: true,
                canWriteSheet: true,
                canBook: true,
                canEditRecords: true,
                canDeleteRecords: true,
                canReopenVisits: true,
                canCreatePendingUsers: true
            },
            permissionsSummary: 'إدارة الكول سنتر وCRM • توزيع المكالمات ومؤشرات الأداء • تعديل ومسح وفتح التذاكر والحجوزات • إنشاء يوزرات القسم'
        },
        {
            id: 'usr_callcenter',
            username: 'callcenter',
            email: 'callcenter@alwagih.com',
            aliases: ['callcenter', 'cc', 'الكول سنتر', 'كول سنتر', 'خدمة العملاء', 'موظف الكول سنتر'],
            password: '4738',
            requirePassword: true,
            full_name: 'موظف الكول سنتر وخدمة العملاء',
            role: 'callcenter',
            role_label: 'الكول سنتر (CRM)',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الكول سنتر' },
            branches: { name: 'وحدة الاتصال والحجز الهاتفي' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canReadSheet: true,
                canWriteSheet: true,
                canBook: true,
                canEditRecords: false,
                canDeleteRecords: false,
                canReopenVisits: false
            },
            permissionsSummary: 'المكالمات الواردة والصادرة • الحجز الهاتفي المباشر للريسبشن • تأكيد مواعيد الغد • متابعة العملاء والشكاوى'
        },
        {
            id: 'usr_hr',
            username: 'hr',
            email: 'hr@alwagih.com',
            aliases: ['hr', 'human_resources', 'الموارد البشرية', 'موارد بشرية', 'شؤون العاملين', 'مدير الموارد البشرية'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير الموارد البشرية (HR)',
            role: 'hr',
            role_label: 'الموارد البشرية (HR)',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — الموارد البشرية' },
            branches: { name: 'إدارة الموارد البشرية والرواتب' },
            permissions: {
                fullAccess: false,
                canManageHR: true,
                canCreatePendingUsers: true,
                canPrintReceipts: true
            },
            permissionsSummary: 'ملفات الموظفين والأطباء والتمريض • البصمة والحضور والإجازات • الجزاءات والسلف • مسير الرواتب ونسب الأطباء • إنشاء يوزرات القسم'
        },
        {
            id: 'usr_purchasing',
            username: 'purchasing',
            email: 'purchasing@alwagih.com',
            aliases: ['purchasing', 'procurement', 'المشتريات', 'مشتريات', 'مدير المشتريات', 'التوريدات'],
            password: '4738',
            requirePassword: true,
            full_name: 'مسؤول المشتريات والتعاقدات الموردة',
            role: 'purchasing',
            role_label: 'قسم المشتريات',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — المشتريات' },
            branches: { name: 'إدارة المشتريات والموردين' },
            permissions: {
                fullAccess: false,
                canManagePurchasing: true,
                canViewPrices: true,
                canCreatePendingUsers: true,
                canPrintReceipts: true
            },
            permissionsSummary: 'سجل الموردين • طلبات الاحتياج من المخازن • مقارنة عروض الأسعار RFQ • أوامر الشراء الرسمية PO وفواتير التوريد • إنشاء يوزرات القسم'
        },
        {
            id: 'usr_warehouse',
            username: 'warehouse',
            email: 'warehouse@alwagih.com',
            aliases: ['warehouse', 'inventory', 'المخازن', 'مخازن', 'مدير المخازن', 'أمين المخزن'],
            password: '4738',
            requirePassword: true,
            full_name: 'مدير المخازن والإمداد الطبي',
            role: 'warehouse',
            role_label: 'قسم المخازن',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            clinics: { name: 'مجمع الوجيه الطبي — المخازن' },
            branches: { name: 'إدارة المخازن الفرعية الأربعة' },
            permissions: {
                fullAccess: false,
                canManageWarehouse: true,
                canViewPrices: true,
                canCreatePendingUsers: true,
                canPrintReceipts: true
            },
            permissionsSummary: 'إدارة الـ 4 مخازن الفرعية • أذون الاستلام GRN والتشغيلات • الصرف الداخلي FEFO • الجرد الفعلي وطلبات الشراء للنواقص • إنشاء يوزرات القسم'
        },
        {
            id: 'usr_trial_demo',
            username: 'trial',
            email: 'trial@alwagih.com',
            aliases: ['trial', 'demo', 'تجريبي', 'يوزر تجريبي', 'تجربة', 'ديمو', 'demo@alwagih.com'],
            password: '4738',
            requirePassword: true,
            full_name: 'يوزر تجريبي (تجربة النظام)',
            role: 'trial',
            role_label: 'يوزر تجريبي (مرة واحدة)',
            active: true,
            permissionsGranted: true,
            isSystemCore: true,
            isOneTimeTrial: true,
            clinics: { name: 'بيئة العرض والتجربة — نظام الوجيه' },
            branches: { name: 'جلسة تجريبية لمرة واحدة' },
            permissions: {
                fullAccess: true,
                canViewPrices: true,
                canPrintAll: true,
                canReadSheet: true,
                canWriteSheet: false,
                canEditRecords: true,
                canDeleteRecords: false,
                canReopenVisits: true,
                canBook: true,
                canBillPatients: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'تجربة شاملة لكل شاشات السيستم لمرة واحدة فقط • يتطلب إذن مدير العيادة لإعادة التشغيل مرة أخرى'
        }
    ],

    normalizeDigits(val) {
        return String(val || '')
            .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
            .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    },

    // =========================================================================
    // محرك وضع تشغيل المنشأة (6 أوضاع تشغيل بنفس هيكل اليوزرات والصلاحيات)
    // =========================================================================
    getFacilityModeState() {
        try {
            const raw = localStorage.getItem(this.FACILITY_MODE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && this.FACILITY_MODES[parsed.mode]) return parsed;
            }
        } catch (e) {}
        return { mode: 'poly', lockedByManager: false, updatedAt: new Date().toISOString() };
    },

    getFacilityMode() {
        const st = this.getFacilityModeState();
        return this.FACILITY_MODES[st.mode] || this.FACILITY_MODES.poly;
    },

    setFacilityMode(modeKey, lockMode = null) {
        if (!this.FACILITY_MODES[modeKey]) return;
        const cur = this.getFacilityModeState();
        if (cur.lockedByManager && lockMode === null && !this.isClinicManagerMaster()) {
            const prof = this.getCurrentProfile();
            if (!prof || prof.role !== 'admin') {
                if (typeof Utils !== 'undefined') Utils.showToast('🔒 وضع المنشأة مثبت حالياً بواسطة مدير العيادة', 'warning');
                return;
            }
        }
        const next = {
            mode: modeKey,
            lockedByManager: lockMode !== null ? Boolean(lockMode) : cur.lockedByManager,
            updatedAt: new Date().toISOString()
        };
        localStorage.setItem(this.FACILITY_MODE_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('alwagih_facility_mode_changed', { detail: next }));
        if (typeof this.applyFacilityModeToLoginPage === 'function') {
            this.applyFacilityModeToLoginPage();
        }
        if (typeof Utils !== 'undefined') {
            const info = this.FACILITY_MODES[modeKey];
            Utils.showToast(`${info.icon} تم تفعيل وضع: ${info.title}`, 'success');
        }
    },

    // =========================================================================
    // محرك اليوزر التجريبي لمرة واحدة فقط (One-Time Trial Quota Engine)
    // =========================================================================
    getTrialState() {
        try {
            const raw = localStorage.getItem(this.TRIAL_STATE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.allowedRuns === 'number') return parsed;
            }
        } catch (e) {}
        const init = {
            allowedRuns: 1,
            usedCount: 0,
            activeSessionToken: null,
            lastLoginAt: null,
            lastGrantedAt: new Date().toISOString(),
            lastGrantedBy: 'الإعداد الأولي (مسموح بمرة واحدة)',
            history: []
        };
        localStorage.setItem(this.TRIAL_STATE_KEY, JSON.stringify(init));
        return init;
    },

    saveTrialState(st) {
        localStorage.setItem(this.TRIAL_STATE_KEY, JSON.stringify(st));
        return st;
    },

    grantSingleTrialRun() {
        const prof = this.getCurrentProfile();
        const isMgr = this.isClinicManagerMaster() || (prof && (prof.role === 'admin' || prof.role === 'superadmin'));
        if (!isMgr) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ هذه الصلاحية حصرية لمدير العيادة فقط', 'error');
            return null;
        }
        const st = this.getTrialState();
        st.allowedRuns = 1; // دائماً مرة واحدة فقط في كل سماح
        st.activeSessionToken = null;
        st.lastGrantedAt = new Date().toISOString();
        st.lastGrantedBy = (prof && prof.full_name) || 'مدير العيادة';
        st.history = st.history || [];
        st.history.unshift({
            action: 'منح إذن تشغيل لمرة واحدة فقط',
            by: st.lastGrantedBy,
            at: new Date().toLocaleString('ar-EG')
        });
        st.history = st.history.slice(0, 20);
        this.saveTrialState(st);
        // تأكد أيضاً أن حساب التجريبي نشط
        this.updateUser('usr_trial_demo', { active: true });
        if (typeof Utils !== 'undefined') {
            Utils.showToast('✅ تم السماح لليوزر التجريبي بالتشغيل لمرة واحدة فقط!', 'success');
        }
        this.refreshGovernanceBadges();
        return st;
    },

    revokeTrialRun() {
        const st = this.getTrialState();
        st.allowedRuns = 0;
        st.activeSessionToken = null;
        st.history = st.history || [];
        st.history.unshift({
            action: 'إيقاف / سحب إذن اليوزر التجريبي',
            by: 'مدير العيادة',
            at: new Date().toLocaleString('ar-EG')
        });
        this.saveTrialState(st);
        sessionStorage.removeItem('alwagih_trial_tab_token');
        if (typeof Utils !== 'undefined') {
            Utils.showToast('🔒 تم قفل اليوزر التجريبي فوراً — لن يفتح إلا بإذن جديد', 'info');
        }
        this.refreshGovernanceBadges();
        return st;
    },

    // =========================================================================
    // إدارة المستخدمين وترحيل سياسة كلمة المرور الموحدة 4738
    // =========================================================================
    getUsers() {
        let users = null;
        try {
            const stored = localStorage.getItem(this.USERS_STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length >= 3) {
                    users = parsed;
                }
            }
        } catch (e) {}

        if (!users) {
            users = JSON.parse(JSON.stringify(this.DEFAULT_ACTIVE_USERS));
            localStorage.setItem(this.PW_4738_POLICY_KEY, 'done');
            this.saveUsers(users);
            return users;
        }

        let changed = false;
        // ضمان وجود جميع المستخدمين الأساسيين الجدد (مدير الريسبشن، المحاسب، الصيدلي، اليوزر التجريبي، إلخ)
        this.DEFAULT_ACTIVE_USERS.forEach(def => {
            const existing = users.find(u => u.id === def.id || (u.isSystemCore !== false && u.role === def.role && def.role !== 'receptionist'));
            if (!existing) {
                users.push(JSON.parse(JSON.stringify(def)));
                changed = true;
            } else {
                const mergedAliases = Array.from(new Set([...(existing.aliases || []), ...(def.aliases || [])]));
                if (!existing.aliases || mergedAliases.length !== existing.aliases.length) {
                    existing.aliases = mergedAliases;
                    changed = true;
                }
                if (existing.permissionsGranted === undefined) {
                    existing.permissionsGranted = true;
                    changed = true;
                }
                if (def.isSystemCore) {
                    existing.permissions = { ...(def.permissions || {}), ...(existing.permissions || {}) };
                    // ضمان صلاحيات التعديل والمسح وفتح الزيارات لمدير الريسبشن والمحاسب ومدير العيادة
                    if (['admin', 'reception_manager', 'callcenter_manager', 'accountant'].includes(existing.role)) {
                        existing.permissions.canEditRecords = true;
                        existing.permissions.canDeleteRecords = true;
                        existing.permissions.canReopenVisits = true;
                    }
                    if (existing.role === 'receptionist' && existing.isSystemCore !== false) {
                        existing.permissions.canEditRecords = false;
                        existing.permissions.canDeleteRecords = false;
                        existing.permissions.canReopenVisits = false;
                    }
                }
            }
        });

        // تطبيق سياسة توحيد كلمة المرور 4738 مرة واحدة لجميع اليوزرات مع حفظ أي تعديل لاحق
        if (localStorage.getItem(this.PW_4738_POLICY_KEY) !== 'done') {
            users.forEach(u => {
                u.password = '4738';
                u.requirePassword = true;
            });
            localStorage.setItem(this.PW_4738_POLICY_KEY, 'done');
            changed = true;
        }

        if (changed) this.saveUsers(users);
        return users;
    },

    saveUsers(users) {
        try {
            localStorage.setItem(this.USERS_STORAGE_KEY, JSON.stringify(users));
        } catch (e) {}
    },

    updateUser(userId, updates) {
        const users = this.getUsers();
        const idx = users.findIndex(u => u.id === userId);
        if (idx === -1) return null;
        if (updates.password !== undefined) {
            updates.password = this.normalizeDigits(updates.password).trim();
        }
        users[idx] = { ...users[idx], ...updates };
        this.saveUsers(users);

        const current = this.getCurrentProfile();
        if (current && current.id === userId) {
            const safeProfile = { ...users[idx] };
            delete safeProfile.password;
            localStorage.setItem('alwagih_profile', JSON.stringify(safeProfile));
        }
        return users[idx];
    },

    // إنشاء حسابات موظفين جدد في القسم التابع للمستخدم (بدون صلاحيات مفعلة لحين اعتماد مدير العيادة أو المحاسب)
    canCreateDepartmentStaff() {
        const prof = this.getCurrentProfile();
        if (!prof) return false;
        if (this.isClinicManagerMaster()) return true;
        const dInfo = this.ROLE_DEPARTMENTS[prof.role];
        return Boolean((dInfo && dInfo.canCreateDeptUsers) || (prof.permissions && prof.permissions.canCreatePendingUsers));
    },

    createPendingStaffUser({ fullName, identifier, jobTitle, password, departmentName, suggestedRole, assignedBranchId }) {
        const creator = this.getCurrentProfile();
        if (!creator || !this.canCreateDepartmentStaff()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ إنشاء الحسابات متاح فقط لمديري ومسؤولي الأقسام', 'error');
            return { error: 'unauthorized' };
        }
        const dInfo = this.ROLE_DEPARTMENTS[creator.role] || this.ROLE_DEPARTMENTS.reception_manager;
        const deptLabel = String(departmentName || dInfo.deptName || 'قسم التشغيل').trim();
        const sugRole = String(suggestedRole || dInfo.subUserRole || 'receptionist').trim();
        const branchId = assignedBranchId || (typeof BranchManager !== 'undefined' && BranchManager.getActiveBranchId ? BranchManager.getActiveBranchId() : 'br_main');
        const branchObj = (typeof BranchManager !== 'undefined' && BranchManager.getBranches) ? BranchManager.getBranches().find(b => b.id === branchId) : null;

        const cleanName = String(fullName || '').trim();
        let cleanLogin = String(identifier || '').toLowerCase().trim();
        if (!cleanName || !cleanLogin) {
            return { error: 'يرجى إدخال اسم الموظف واسم الدخول' };
        }
        const username = cleanLogin.includes('@') ? cleanLogin.split('@')[0] : cleanLogin;
        const email = cleanLogin.includes('@') ? cleanLogin : `${cleanLogin}@alwagih.com`;

        if (this.findUserByLogin(email) || this.findUserByLogin(username)) {
            return { error: `اسم الدخول (${cleanLogin}) مستخدم بالفعل` };
        }

        const cleanPass = this.normalizeDigits(password || '4738').trim() || '4738';
        const newUser = {
            id: 'usr_staff_' + Date.now() + '_' + Math.floor(Math.random() * 900 + 100),
            username,
            email,
            aliases: [username, email, cleanName],
            password: cleanPass,
            requirePassword: true,
            full_name: cleanName,
            job_title: String(jobTitle || dInfo.sampleJob || 'موظف بالقسم').trim(),
            department_name: deptLabel,
            suggested_role: sugRole,
            role: 'pending_staff',
            role_label: `بانتظار التفعيل (${deptLabel})`,
            active: true,
            isSystemCore: false,
            permissionsGranted: false,
            assignedBranchId: branchId,
            assignedBranchName: branchObj ? branchObj.name : 'الفرع الرئيسي',
            createdBy: creator.full_name || creator.role_label,
            createdByRole: creator.role,
            createdAt: new Date().toISOString(),
            clinics: { name: 'نظام الوجيه الطبي' },
            branches: { name: deptLabel },
            permissions: {
                fullAccess: false,
                canViewPrices: false,
                canPrintReceipts: false,
                canWriteSheet: false,
                canReadSheet: false,
                canEditRecords: false,
                canDeleteRecords: false,
                canReopenVisits: false,
                canBook: false,
                canBillPatients: false,
                canPrescribe: false
            },
            permissionsSummary: `⏳ تابع لـ (${deptLabel}) — بانتظار اعتماد ومنح الصلاحيات من مدير العيادة أو المحاسب`
        };

        const users = this.getUsers();
        users.push(newUser);
        this.saveUsers(users);
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'user_rbac',
                entity: 'user',
                entityId: newUser.username,
                summary: `إنشاء حساب موظف جديد: ${newUser.full_name} (${newUser.username}) مقيد بفرع ${newUser.assignedBranchName}`
            });
        }
        return { user: newUser };
    },

    // منح وتعديل صلاحيات المستخدمين (حصرياً لمدير العيادة والمحاسب فقط!)
    grantUserPermissions(userId, { targetRole, roleLabel, permissions, active = true }) {
        const actor = this.getCurrentProfile();
        const isAllowed = this.isClinicManagerMaster() || (actor && ['admin', 'superadmin', 'accountant'].includes(actor.role));
        if (!isAllowed) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ منح الصلاحيات حصري لمدير العيادة والمحاسب فقط!', 'error');
            return null;
        }
        // المحاسب لا يعدل حساب مدير العيادة الرئيسي
        const users = this.getUsers();
        const target = users.find(u => u.id === userId);
        if (!target) return null;
        if (target.role === 'admin' && actor && actor.role === 'accountant' && !this.isClinicManagerMaster()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ لا يمكن تعديل صلاحيات مدير العيادة الأعلى', 'error');
            return null;
        }

        const summaryParts = [];
        if (permissions.canBook) summaryParts.push('الحجز والمواعيد');
        if (permissions.canBillPatients) summaryParts.push('التحصيل والإيصالات');
        if (permissions.canViewPrices) summaryParts.push('رؤية الأسعار');
        if (permissions.canEditRecords) summaryParts.push('تعديل البيانات');
        if (permissions.canDeleteRecords) summaryParts.push('مسح البيانات');
        if (permissions.canReopenVisits) summaryParts.push('فتح الزيارات للتعديل');
        if (permissions.canWriteSheet) summaryParts.push('مزامنة الشيت');
        if (permissions.canPrescribe) summaryParts.push('الروشتة والفحوصات');

        const hasAnyPerm = Object.values(permissions || {}).some(Boolean) || (targetRole && targetRole !== 'pending_staff');
        return this.updateUser(userId, {
            role: targetRole || 'receptionist',
            role_label: roleLabel || target.role_label,
            permissions,
            permissionsGranted: Boolean(hasAnyPerm),
            grantedBy: (actor && actor.full_name) || 'مدير العيادة',
            grantedAt: new Date().toISOString(),
            active: Boolean(active),
            permissionsSummary: summaryParts.length > 0 ? summaryParts.join(' • ') : 'صلاحيات مخصصة معتمدة'
        });
    },

    deleteCustomUser(userId) {
        const actor = this.getCurrentProfile();
        const isAllowed = this.isClinicManagerMaster() || (actor && ['admin', 'superadmin', 'accountant'].includes(actor.role));
        if (!isAllowed) return false;
        const users = this.getUsers();
        const target = users.find(u => u.id === userId);
        if (!target || target.isSystemCore) return false;
        this.saveUsers(users.filter(u => u.id !== userId));
        return true;
    },

    getPendingPermissionsCount() {
        return this.getUsers().filter(u => u.permissionsGranted === false).length;
    },

    // =========================================================================
    // مرور مدير العيادة لأي يوزر بدون باسورد (Manager Master Pass-Through)
    // =========================================================================
    isClinicManagerMaster() {
        try {
            const raw = localStorage.getItem(this.MANAGER_MASTER_KEY);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            return Boolean(parsed && parsed.active === true);
        } catch (e) {
            return false;
        }
    },

    setClinicManagerMaster(active) {
        if (active) {
            localStorage.setItem(this.MANAGER_MASTER_KEY, JSON.stringify({
                active: true,
                managerId: 'usr_clinic_manager',
                startedAt: new Date().toISOString()
            }));
        } else {
            localStorage.removeItem(this.MANAGER_MASTER_KEY);
        }
    },

    managerSwitchToUser(identifierOrRole) {
        const cur = this.getCurrentProfile();
        if (!this.isClinicManagerMaster() && (!cur || (cur.role !== 'admin' && cur.role !== 'superadmin'))) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ ميزة المرور بدون باسورد متاحة لمدير العيادة فقط', 'error');
            return null;
        }
        this.setClinicManagerMaster(true);
        const users = this.getUsers();
        const target = users.find(u => u.id === identifierOrRole || u.role === identifierOrRole || u.email === identifierOrRole);
        if (!target) return null;

        const safeProfile = { ...target };
        delete safeProfile.password;
        safeProfile.logged_in_at = new Date().toISOString();
        safeProfile.impersonatedByManager = target.role !== 'admin';

        localStorage.setItem('alwagih_profile', JSON.stringify(safeProfile));
        localStorage.setItem('alwagih_auth_session', 'active');
        // عزل المستخدم على الفرع المخصص له تلقائياً عند تسجيل الدخول
        if (safeProfile.assignedBranchId && typeof BranchManager !== 'undefined') {
            localStorage.setItem(BranchManager.ACTIVE_BRANCH_KEY, safeProfile.assignedBranchId);
        }
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'user_rbac',
                entity: 'session',
                entityId: safeProfile.username || safeProfile.id,
                summary: `تسجيل دخول: ${safeProfile.full_name} (${safeProfile.role_label})`
            });
        }

        if (typeof Utils !== 'undefined') {
            Utils.showToast(`👑 مرور مباشر كمدير عيادة إلى حساب: ${safeProfile.full_name} (بدون باسورد)`, 'success');
        }
        this.redirectByRole(safeProfile.role);
        return safeProfile;
    },

    returnToClinicManager() {
        if (!this.isClinicManagerMaster()) return;
        return this.managerSwitchToUser('usr_clinic_manager');
    },

    findUserByLogin(identifier) {
        const key = (identifier || '').toLowerCase().trim();
        if (!key) return null;
        const users = this.getUsers();
        return users.find(u =>
            (u.email && u.email.toLowerCase() === key) ||
            (u.username && u.username.toLowerCase() === key) ||
            (Array.isArray(u.aliases) && u.aliases.some(a => a.toLowerCase() === key))
        ) || null;
    },

    getRelativePath(targetPath) {
        const p = (window.location.pathname || '').replace(/\\/g, '/');
        if (/\/dashboards\/[^/]+\//i.test(p)) return `../../${targetPath}`;
        if (/\/dashboards\/[^/]+$/i.test(p)) return `../${targetPath}`;
        return `./${targetPath}`;
    },

    // =========================================================================
    // تسجيل الدخول والتحقق من اليوزر التجريبي وحسابات الموظفين الجديدة
    // =========================================================================
    async login(email, password) {
        const normalized = (email || '').toLowerCase().trim();
        const rawPass = (password || '').trim();
        const normalizedPass = this.normalizeDigits(rawPass);

        const isEn = typeof I18n !== 'undefined' && I18n.currentLang === 'en';
        if (!normalized) {
            if (typeof Utils !== 'undefined') Utils.showToast(isEn ? 'Please enter username or email' : 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم', 'warning');
            return null;
        }

        if (typeof SecurityShield !== 'undefined') {
            const rate = SecurityShield.checkLoginRateLimit();
            if (!rate.allowed) {
                if (typeof Utils !== 'undefined') Utils.showToast(`🔒 تم قفل تسجيل الدخول مؤقتاً للحماية — أعد المحاولة بعد ${rate.remainingSeconds} ثانية`, 'error');
                return null;
            }
        }

        const matchedUser = this.findUserByLogin(normalized);
        if (!matchedUser) {
            if (typeof Utils !== 'undefined') Utils.showToast('❌ الحساب غير موجود! اختر أحد الحسابات المفعّلة من القائمة', 'error');
            return null;
        }

        if (!matchedUser.active) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ هذا الحساب موقوف حالياً. يرجى مراجعة مدير العيادة أو المحاسب لتفعيله.', 'error');
            return null;
        }

        // فحص الحسابات المنشأة بواسطة مدير الريسبشن والتي لم تُمنح صلاحيات بعد
        if (matchedUser.permissionsGranted === false || matchedUser.role === 'pending_staff') {
            if (typeof Utils !== 'undefined') {
                Utils.showToast('⏳ هذا الحساب بدون صلاحيات حالياً — يرجى مراجعة «مدير العيادة» أو «المحاسب» لمنح الصلاحيات وتفعيله.', 'warning');
            }
            return null;
        }

        // السماح لمدير العيادة بالمرور لأي حساب بدون باسورد إذا كانت جلسة المدير مفعّلة
        const managerBypass = this.isClinicManagerMaster() && matchedUser.role !== 'admin';

        const storedPassNorm = this.normalizeDigits(matchedUser.password || '');
        const needsPassword = !managerBypass && Boolean(matchedUser.requirePassword !== false && storedPassNorm.length > 0);
        if (needsPassword) {
            if (!normalizedPass) {
                if (typeof Utils !== 'undefined') Utils.showToast('🔑 يرجى إدخال كلمة المرور (الافتراضية: 4738)', 'warning');
                return null;
            }
            if (storedPassNorm !== normalizedPass && matchedUser.password !== rawPass) {
                if (typeof SecurityShield !== 'undefined') {
                    const fail = SecurityShield.recordLoginFailure(normalized);
                    if (fail.locked) {
                        if (typeof Utils !== 'undefined') Utils.showToast(`🔒 تم قفل الدخول مؤقتاً (${SecurityShield.LOCK_SECONDS} ثانية) بعد ${fail.count} محاولات خاطئة للحماية!`, 'error');
                        return null;
                    }
                }
                if (typeof Utils !== 'undefined') Utils.showToast('❌ كلمة المرور غير صحيحة! يرجى التأكد وإعادة المحاولة.', 'error');
                return null;
            }
        }
        if (typeof SecurityShield !== 'undefined') SecurityShield.resetLoginFailures();

        // فحص صارم لليوزر التجريبي (يعمل لمرة واحدة فقط!)
        if (matchedUser.role === 'trial' || matchedUser.isOneTimeTrial) {
            const trialSt = this.getTrialState();
            if (trialSt.allowedRuns <= 0) {
                this.showTrialBlockedDialog();
                return null;
            }
            // استهلاك المرة الواحدة فوراً عند تسجيل الدخول
            const token = 'trial_tok_' + Date.now();
            trialSt.allowedRuns = 0;
            trialSt.usedCount = (trialSt.usedCount || 0) + 1;
            trialSt.activeSessionToken = token;
            trialSt.lastLoginAt = new Date().toISOString();
            trialSt.history = trialSt.history || [];
            trialSt.history.unshift({
                action: `بدء الجلسة التجريبية رقم #${trialSt.usedCount} (استُنفدت المرة الواحدة)`,
                by: 'زائر تجريبي',
                at: new Date().toLocaleString('ar-EG')
            });
            this.saveTrialState(trialSt);
            sessionStorage.setItem('alwagih_trial_tab_token', token);
        }

        // إذا سجل مدير العيادة دخوله بكلمة المرور → تفعيل صلاحية المرور السريع لأي يوزر بدون باسورد
        if (matchedUser.role === 'admin' || matchedUser.role === 'superadmin') {
            this.setClinicManagerMaster(true);
        }

        const safeProfile = { ...matchedUser };
        delete safeProfile.password;
        safeProfile.logged_in_at = new Date().toISOString();
        safeProfile.impersonatedByManager = Boolean(managerBypass);

        localStorage.setItem('alwagih_profile', JSON.stringify(safeProfile));
        localStorage.setItem('alwagih_auth_session', 'active');
        // عزل المستخدم على الفرع المخصص له تلقائياً عند تسجيل الدخول
        if (safeProfile.assignedBranchId && typeof BranchManager !== 'undefined') {
            localStorage.setItem(BranchManager.ACTIVE_BRANCH_KEY, safeProfile.assignedBranchId);
        }
        if (typeof AuditLog !== 'undefined') {
            AuditLog.log({
                action: 'user_rbac',
                entity: 'session',
                entityId: safeProfile.username || safeProfile.id,
                summary: `تسجيل دخول: ${safeProfile.full_name} (${safeProfile.role_label})`
            });
        }

        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ أهلاً بك يا ${safeProfile.full_name} — جاري فتح لوحة ${safeProfile.role_label}...`, 'success');
        }
        this.redirectByRole(safeProfile.role);
        return { user: { id: safeProfile.id, email: safeProfile.email }, profile: safeProfile };
    },

    showTrialBlockedDialog() {
        if (typeof Utils !== 'undefined') {
            Utils.showToast('🔒 انتهت صلاحية اليوزر التجريبي (يعمل لمرة واحدة فقط) — يجب السماح من مدير العيادة!', 'error');
        }
        let dlg = document.getElementById('alwagih-trial-blocked-modal');
        if (dlg) dlg.remove();
        dlg = document.createElement('div');
        dlg.id = 'alwagih-trial-blocked-modal';
        dlg.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        dlg.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border-2 border-amber-400 shadow-2xl text-center space-y-4">
                <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-3xl">🔒</div>
                <h3 class="text-lg font-black text-slate-900 dark:text-white">اليوزر التجريبي يعمل لمرة واحدة فقط</h3>
                <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    تم استنفاد مرة التشغيل المسموحة لليوزر التجريبي.<br>
                    لإعادة فتح التجربة <strong>لمرة واحدة جديدة</strong>، يجب الدخول بحساب <strong>«مدير العيادة»</strong> والضغط على أيقونة <strong>(🎟️ السماح لليوزر التجريبي لمرة واحدة)</strong>.
                </p>
                <div class="flex items-center justify-center gap-2 pt-2">
                    <button type="button" onclick="document.getElementById('alwagih-trial-blocked-modal').remove(); Auth.quickLogin('admin');" class="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-md">👑 دخول مدير العيادة للتفعيل</button>
                    <button type="button" onclick="document.getElementById('alwagih-trial-blocked-modal').remove();" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold">إغلاق</button>
                </div>
            </div>
        `;
        document.body.appendChild(dlg);
    },

    quickLogin(roleOrId) {
        const users = this.getUsers();
        const target = users.find(u => u.id === roleOrId || u.role === roleOrId);
        if (!target) return;

        if (!target.active) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ هذا الحساب موقوف حالياً من قِبل مدير العيادة', 'error');
            return;
        }

        // إذا كان مدير العيادة مسجلاً للدخول حالياً → مرور فوري بدون باسورد لأي يوزر!
        if (this.isClinicManagerMaster() && target.role !== 'trial') {
            this.managerSwitchToUser(target.id);
            return;
        }

        // فحص مسبق لليوزر التجريبي إذا كان مستنفداً
        if (target.role === 'trial' && this.getTrialState().allowedRuns <= 0) {
            this.showTrialBlockedDialog();
            return;
        }

        const emailInput = document.getElementById('email');
        const passInput = document.getElementById('password');
        if (emailInput && passInput) {
            emailInput.value = target.email;
            passInput.value = '';
            passInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            passInput.focus();
            passInput.classList.add('ring-4', 'ring-sky-400/50');
            setTimeout(() => passInput.classList.remove('ring-4', 'ring-sky-400/50'), 1400);
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`✅ تم اختيار (${target.full_name}) — أدخل كلمة المرور (الافتراضية: 4738) واضغط دخول`, 'info');
            }
        }
    },

    getCurrentProfile() {
        try {
            const stored = localStorage.getItem('alwagih_profile');
            if (!stored) return null;
            const parsed = JSON.parse(stored);
            const users = this.getUsers();
            const liveUser = users.find(u => u.id === parsed.id) || users.find(u => u.isSystemCore && u.role === parsed.role);
            if (liveUser) {
                return {
                    ...parsed,
                    active: liveUser.active,
                    full_name: liveUser.full_name,
                    role: liveUser.role,
                    role_label: liveUser.role_label,
                    permissionsGranted: liveUser.permissionsGranted,
                    permissions: liveUser.permissions
                };
            }
            return parsed;
        } catch (e) {
            return null;
        }
    },

    hasPermission(permName) {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        if (profile.role === 'admin' || profile.role === 'superadmin') return true;
        return Boolean(profile.permissions && profile.permissions[permName]);
    },

    // صلاحية التعديل على الإجراءات والزيارات حتى بعد الحساب (متاحة للريسبشن ومدير الريسبشن والمحاسب والمدير مع توثيق كامل في سجل التدقيق)
    canModifyVisits() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        if (['admin', 'superadmin', 'branch_manager', 'reception_manager', 'receptionist', 'accountant'].includes(profile.role)) return true;
        return Boolean(profile.permissions && (profile.permissions.canEditRecords || profile.permissions.canReopenVisits));
    },

    canDeleteVisits() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        if (['admin', 'superadmin', 'reception_manager', 'accountant'].includes(profile.role)) return true;
        return Boolean(profile.permissions && profile.permissions.canDeleteRecords);
    },

    canGrantUserPermissions() {
        const profile = this.getCurrentProfile();
        if (this.isClinicManagerMaster()) return true;
        if (!profile) return false;
        return ['admin', 'superadmin', 'accountant'].includes(profile.role);
    },

    canWriteSheet() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        return ['admin', 'superadmin', 'reception_manager', 'receptionist', 'accountant', 'callcenter_manager', 'callcenter', 'trial'].includes(profile.role) || this.hasPermission('canWriteSheet') || this.hasPermission('canBook');
    },

    canViewPrices() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        if (profile.role === 'doctor') return false;
        return ['admin', 'superadmin', 'reception_manager', 'receptionist', 'accountant', 'trial'].includes(profile.role) || this.hasPermission('canViewPrices');
    },

    logVisitPrivilegeAction(actionType, recordCode, details) {
        try {
            const prof = this.getCurrentProfile();
            const logs = JSON.parse(localStorage.getItem(this.VISIT_AUDIT_KEY) || '[]');
            logs.unshift({
                id: 'va_' + Date.now(),
                timestamp: new Date().toLocaleString('ar-EG'),
                action_type: actionType,
                record_code: recordCode,
                authorized_by: prof ? `${prof.full_name} (${prof.role_label})` : 'مسؤول معتمد',
                details: details || ''
            });
            localStorage.setItem(this.VISIT_AUDIT_KEY, JSON.stringify(logs.slice(0, 150)));
        } catch (e) {}
    },

    redirectByRole(role) {
        const route = this.ROLE_ROUTES[role] || this.ROLE_ROUTES.admin;
        const targetUrl = this.getRelativePath(route);
        setTimeout(() => {
            window.location.href = targetUrl;
        }, 200);
    },

    async protectRoute(allowedRoles = []) {
        if (!window.db && typeof initSupabase === 'function') initSupabase();

        const profile = this.getCurrentProfile();
        const isSessionActive = localStorage.getItem('alwagih_auth_session') === 'active';

        if (!profile || !isSessionActive || profile.active === false || profile.permissionsGranted === false) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast('🔒 يرجى تسجيل الدخول أولاً بأحد الحسابات المفعّلة', 'warning');
            }
            if (window.location.pathname.includes('/dashboards/')) {
                setTimeout(() => { window.location.href = this.getRelativePath('index.html'); }, 350);
            }
            return null;
        }

        // التحقق من جلسة اليوزر التجريبي النشطة (تستمر خلال الجلسة الواحدة فقط وتنتهي فور الخروج أو إغلاق التبويب)
        if (profile.role === 'trial') {
            const trialSt = this.getTrialState();
            const tabTok = sessionStorage.getItem('alwagih_trial_tab_token');
            if (!tabTok || !trialSt.activeSessionToken || tabTok !== trialSt.activeSessionToken) {
                localStorage.removeItem('alwagih_profile');
                localStorage.removeItem('alwagih_auth_session');
                if (window.location.pathname.includes('/dashboards/')) {
                    window.location.href = this.getRelativePath('index.html');
                }
                return null;
            }
            this.injectGovernanceBar();
            return { user: { id: profile.id, email: profile.email }, profile };
        }

        // مدير العيادة ومدير الفرع لهما حق الوصول الشامل لشاشات فرعهما
        if (profile.role === 'admin' || profile.role === 'superadmin' || profile.role === 'branch_manager') {
            this.injectGovernanceBar();
            return { user: { id: profile.id, email: profile.email }, profile };
        }

        // السماح لمدير الريسبشن والمحاسب بدخول شاشة الاستقبال، ولمدير الكول سنتر بدخول الكول سنتر
        const expandedAllowed = [...allowedRoles];
        if (expandedAllowed.includes('receptionist')) {
            if (!expandedAllowed.includes('reception_manager')) expandedAllowed.push('reception_manager');
            if (!expandedAllowed.includes('accountant')) expandedAllowed.push('accountant');
        }
        if (expandedAllowed.includes('callcenter')) {
            if (!expandedAllowed.includes('callcenter_manager')) expandedAllowed.push('callcenter_manager');
            if (!expandedAllowed.includes('accountant')) expandedAllowed.push('accountant');
        }

        if (expandedAllowed.length > 0 && !expandedAllowed.includes(profile.role)) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`⛔ غير مصرح لحساب (${profile.role_label}) بالدخول لهذه الشاشة — جاري إعادتك للوحتك`, 'error');
            }
            this.redirectByRole(profile.role);
            return null;
        }

        this.injectGovernanceBar();
        return { user: { id: profile.id, email: profile.email }, profile };
    },

    async logout() {
        const prof = this.getCurrentProfile();
        if (prof && prof.role === 'trial') {
            const st = this.getTrialState();
            st.activeSessionToken = null;
            this.saveTrialState(st);
            sessionStorage.removeItem('alwagih_trial_tab_token');
        }
        // إذا ضغط مدير العيادة تسجيل خروج كامل ننهي جلسة المرور السريع
        this.setClinicManagerMaster(false);
        localStorage.removeItem('alwagih_profile');
        localStorage.removeItem('alwagih_auth_session');
        window.location.href = this.getRelativePath('index.html');
    },

    // =========================================================================
    // ربط الحوكمة والصلاحيات بالأيقونة الموحدة في الشريط العلوي (RoleCommandMenu)
    // =========================================================================
    injectGovernanceBar() {
        if (typeof document === 'undefined') return;
        const run = () => {
            const prof = this.getCurrentProfile();
            if (!prof || !window.location.pathname.includes('/dashboards/')) return;

            // إزالة أي شريط علوي أسود قديم ومنع التكرار
            document.getElementById('alwagih-universal-gov-bar')?.remove();

            // إخفاء رابط مدير العيادة الثابت إن لم يكن المستخدم مدير عيادة
            if (prof.role !== 'admin' && prof.role !== 'superadmin' && !this.isClinicManagerMaster()) {
                document.querySelectorAll('a[href*="../admin/index.html"]').forEach(a => a.classList.add('hidden'));
            }

            // تفعيل الأيقونة الموحدة في الشريط العلوي لكل يوزر (تفتح منها كل الصلاحيات والاحتياجات)
            if (typeof RoleCommandMenu !== 'undefined' && typeof RoleCommandMenu.mount === 'function') {
                RoleCommandMenu.mount();
                return;
            }

            // تحميل تلقائي لملف RoleCommandMenu إن لم يكن مُدرجاً بالصفحة
            if (!document.getElementById('alwagih-rcm-auto-script')) {
                const sc = document.createElement('script');
                sc.id = 'alwagih-rcm-auto-script';
                sc.src = this.getRelativePath('js/role_command_menu.js');
                sc.onload = () => { if (typeof RoleCommandMenu !== 'undefined') RoleCommandMenu.mount(); };
                document.body.appendChild(sc);
            }
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', run);
        } else {
            run();
        }
    },

    refreshGovernanceBadges() {
        if (typeof RoleCommandMenu !== 'undefined' && typeof RoleCommandMenu.mount === 'function') {
            RoleCommandMenu.mount();
        }
        const trialBtn = document.getElementById('gov-trial-permit-btn');
        if (trialBtn) {
            const st = this.getTrialState();
            trialBtn.className = `px-2.5 py-1 rounded-lg ${st.allowedRuns > 0 ? 'bg-emerald-700 hover:bg-emerald-600 text-white' : 'bg-amber-500 hover:bg-amber-400 text-slate-950'} font-black transition shadow-sm`;
            trialBtn.textContent = `🎟️ التجريبي: ${st.allowedRuns > 0 ? 'مسموح (1)' : 'مغلق — اضغط للسماح مرة واحدة'}`;
        }
        const pendBadge = document.getElementById('gov-pending-users-badge');
        if (pendBadge) {
            const c = this.getPendingPermissionsCount();
            pendBadge.textContent = `${c} جديد`;
            pendBadge.classList.toggle('hidden', c <= 0);
        }
    },

    // 1. نافذة تغيير كلمة المرور الخاصة بالمستخدم الحالي (متاحة في كل يوزر)
    openChangeMyPasswordModal() {
        const prof = this.getCurrentProfile();
        if (!prof) return;
        const users = this.getUsers();
        const fullUser = users.find(u => u.id === prof.id || (prof.username && u.username === prof.username) || (prof.email && u.email === prof.email) || u.role === prof.role);
        if (!fullUser) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ لم يتم العثور على سجل الحساب لتغيير كلمة المرور', 'warning');
            return;
        }

        document.getElementById('alwagih-change-pw-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-change-pw-modal';
        m.className = 'fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h3 class="text-base font-black text-slate-900 dark:text-white">🔑 تغيير كلمة المرور — ${prof.full_name}</h3>
                    <button type="button" onclick="document.getElementById('alwagih-change-pw-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>
                <div class="space-y-3 text-xs">
                    ${!this.isClinicManagerMaster() ? `
                        <div>
                            <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">كلمة المرور الحالية</label>
                            <input type="password" id="my-old-pw" placeholder="أدخل كلمة المرور الحالية" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                        </div>
                    ` : `<div class="p-2.5 rounded-xl bg-sky-50 text-sky-800 font-bold">👑 وضع مدير العيادة: يمكنك تعيين كلمة المرور الجديدة مباشرة.</div>`}
                    <div>
                        <label class="block font-bold text-slate-700 dark:text-slate-300 mb-1">كلمة المرور الجديدة</label>
                        <input type="text" id="my-new-pw" placeholder="اكتب كلمة المرور الجديدة..." class="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                    </div>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button type="button" onclick="Auth.submitChangeMyPassword()" class="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow">💾 حفظ كلمة المرور الجديدة</button>
                    <button type="button" onclick="document.getElementById('alwagih-change-pw-modal').remove()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">إلغاء</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    submitChangeMyPassword() {
        const prof = this.getCurrentProfile();
        const fullUser = this.getUsers().find(u => u.id === prof?.id || (prof?.username && u.username === prof.username) || (prof?.email && u.email === prof.email) || u.role === prof?.role);
        if (!fullUser) return;

        if (!this.isClinicManagerMaster()) {
            const oldIn = this.normalizeDigits(document.getElementById('my-old-pw')?.value || '').trim();
            if (oldIn !== this.normalizeDigits(fullUser.password || '')) {
                if (typeof Utils !== 'undefined') Utils.showToast('❌ كلمة المرور الحالية غير صحيحة', 'error');
                return;
            }
        }
        const newPw = this.normalizeDigits(document.getElementById('my-new-pw')?.value || '').trim();
        if (!newPw || newPw.length < 3) {
            if (typeof Utils !== 'undefined') Utils.showToast('يرجى إدخال كلمة مرور لا تقل عن 3 حروف أو أرقام', 'warning');
            return;
        }
        this.updateUser(fullUser.id, { password: newPw, requirePassword: true });
        document.getElementById('alwagih-change-pw-modal')?.remove();
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تم تغيير وحفظ كلمة المرور الخاصة بك بنجاح!', 'success');
    },

    // 2. نافذة مرور مدير العيادة لأي يوزر بدون باسورد (أو تنقل التجريبي خلال جلسته الوحيدة)
    openQuickSwitchUserModal() {
        const prof = this.getCurrentProfile();
        const isTrial = prof && prof.role === 'trial';
        const isMgr = this.isClinicManagerMaster() || (prof && (prof.role === 'admin' || prof.role === 'superadmin'));
        if (!isMgr && !isTrial) return;

        const users = this.getUsers().filter(u => u.active && u.permissionsGranted !== false && u.role !== 'trial');
        document.getElementById('alwagih-switch-user-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-switch-user-modal';
        m.className = 'fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">${isTrial ? '🧭 استكشاف جميع بوابات السيستم (الجلسة التجريبية)' : '👑 المرور المباشر لأي يوزر بدون باسورد (صلاحية مدير العيادة)'}</h3>
                        <p class="text-[11px] text-slate-500 mt-0.5">${isTrial ? 'تنقّل بحرية لتجربة كافة الشاشات خلال جلستك التجريبية الواحدة' : 'اضغط على أي مستخدم للدخول الفوري إلى شاشته بدون طلب كلمة المرور'}</p>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-switch-user-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    ${users.map(u => `
                        <button type="button" onclick="${isTrial ? `window.location.href=Auth.getRelativePath(Auth.ROLE_ROUTES['${u.role}']||'dashboards/admin/index.html')` : `Auth.managerSwitchToUser('${u.id}')`}"
                            class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-slate-800 text-right transition flex items-center justify-between gap-2">
                            <div>
                                <div class="font-black text-slate-900 dark:text-white">${u.full_name}</div>
                                <div class="text-[10px] text-slate-500 font-mono">${u.email} • ${u.role_label}</div>
                            </div>
                            <span class="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-black shrink-0">دخول فوري ←</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    // 3. نافذة تحكم مدير العيادة في اليوزر التجريبي (السماح لمرة واحدة فقط في كل مرة)
    openTrialControlModal() {
        const st = this.getTrialState();
        const trialUser = this.getUsers().find(u => u.id === 'usr_trial_demo') || { email: 'trial@alwagih.com', password: '4738' };
        document.getElementById('alwagih-trial-ctrl-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-trial-ctrl-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h3 class="text-base font-black text-slate-900 dark:text-white">🎟️ التحكم في اليوزر التجريبي (لمرة واحدة فقط)</h3>
                    <button type="button" onclick="document.getElementById('alwagih-trial-ctrl-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>

                <div class="p-4 rounded-2xl ${st.allowedRuns > 0 ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-rose-50 border border-rose-200 text-rose-900'} space-y-1.5 text-xs">
                    <div class="font-black text-sm">
                        الحالة الحالية: ${st.allowedRuns > 0 ? '🟢 مسموح بالتشغيل لمرة واحدة قادمة فقط' : '🔴 مستنفد / مغلق (يتطلب سماح مدير العيادة)'}
                    </div>
                    <div>بيانات دخول التجريبي: <code class="font-mono font-bold bg-white/80 px-2 py-0.5 rounded">${trialUser.email}</code> (أو <code class="font-mono font-bold">trial</code>) • الباسورد: <code class="font-mono font-bold">${trialUser.password || '4738'}</code></div>
                    <div>إجمالي مرات التجربة السابقة: <strong>${st.usedCount || 0} مرة</strong></div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button type="button" onclick="Auth.grantSingleTrialRun(); Auth.openTrialControlModal();"
                        class="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition">
                        ✅ السماح بالتشغيل لمرة واحدة فقط
                    </button>
                    <button type="button" onclick="Auth.revokeTrialRun(); Auth.openTrialControlModal();"
                        class="py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md transition">
                        🔒 قفل / سحب الإذن فوراً
                    </button>
                </div>

                ${(st.history && st.history.length > 0) ? `
                    <div class="border-t border-slate-100 dark:border-slate-800 pt-3">
                        <div class="text-[11px] font-black text-slate-600 mb-1.5">سجل تفعيلات وجلسات اليوزر التجريبي:</div>
                        <div class="max-h-36 overflow-y-auto space-y-1 text-[11px]">
                            ${st.history.map(h => `<div class="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 flex justify-between"><span>${h.action}</span><span class="font-mono text-slate-400">${h.at}</span></div>`).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
        document.body.appendChild(m);
    },

    // 4-أ. نافذة مهام العمل اليومية لليوزر والقسم التابع له + إسناد مهام لموظفي القسم
    getDepartmentTasksList(deptKey, roleKey) {
        const storageKey = (typeof BranchManager !== 'undefined' && BranchManager.storageKey)
            ? BranchManager.storageKey(`${this.DEPT_TASKS_KEY}_${deptKey}_${roleKey}`)
            : `${this.DEPT_TASKS_KEY}_${deptKey}_${roleKey}`;
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (e) {}
        const dInfo = this.ROLE_DEPARTMENTS[roleKey] || this.ROLE_DEPARTMENTS.admin;
        const seeded = (dInfo.tasks || []).map((t, i) => ({
            id: `tsk_def_${i + 1}`,
            title: t,
            assignee: 'مهمة أساسية بالقسم',
            done: false,
            isOfficial: true
        }));
        localStorage.setItem(storageKey, JSON.stringify(seeded));
        return seeded;
    },

    saveDepartmentTasksList(deptKey, roleKey, list) {
        const storageKey = (typeof BranchManager !== 'undefined' && BranchManager.storageKey)
            ? BranchManager.storageKey(`${this.DEPT_TASKS_KEY}_${deptKey}_${roleKey}`)
            : `${this.DEPT_TASKS_KEY}_${deptKey}_${roleKey}`;
        localStorage.setItem(storageKey, JSON.stringify(list));
    },

    openDepartmentTasksModal() {
        const prof = this.getCurrentProfile();
        if (!prof) return;
        const dInfo = this.ROLE_DEPARTMENTS[prof.role] || this.ROLE_DEPARTMENTS.admin;
        const tasks = this.getDepartmentTasksList(dInfo.deptKey, prof.role);
        const deptStaff = this.getUsers().filter(u => u.role === prof.role || u.role === dInfo.subUserRole || u.department_name === dInfo.deptName);
        const doneCount = tasks.filter(t => t.done).length;

        document.getElementById('alwagih-dept-tasks-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-dept-tasks-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">📋 مهام العمل اليومية — ${prof.full_name} (${dInfo.deptName})</h3>
                        <p class="text-[11px] text-slate-500 mt-0.5">إنجاز المهام اليومية: <strong class="text-teal-600">${doneCount} من ${tasks.length}</strong> • يمكنك متابعة وإضافة مهام لموظفي قسمك</p>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-dept-tasks-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>

                <div class="space-y-2 text-xs">
                    ${tasks.map(t => `
                        <div class="p-3 rounded-2xl border ${t.done ? 'border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'} flex items-center justify-between gap-2">
                            <label class="flex items-start gap-2.5 cursor-pointer flex-1">
                                <input type="checkbox" ${t.done ? 'checked' : ''} onchange="Auth.toggleDeptTaskDone('${t.id}')" class="w-4 h-4 mt-0.5 rounded text-teal-600">
                                <div>
                                    <div class="font-bold ${t.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}">${t.title}</div>
                                    <div class="text-[10px] text-slate-500 mt-0.5">👤 المسند إليه: ${t.assignee || prof.full_name} ${t.isOfficial ? '• <span class="text-teal-600 font-bold">مهمة قياسية للقسم</span>' : ''}</div>
                                </div>
                            </label>
                            ${!t.isOfficial ? `<button type="button" onclick="Auth.deleteDeptTask('${t.id}')" class="text-rose-500 hover:text-rose-700 font-bold px-2">🗑️</button>` : ''}
                        </div>
                    `).join('')}
                </div>

                <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                    <div class="font-black text-slate-800 dark:text-slate-200">➕ إضافة / إسناد مهمة جديدة في (${dInfo.deptName}):</div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input type="text" id="new-dept-task-title" placeholder="اكتب تفاصيل المهمة اليومية للموظف أو القسم..." class="sm:col-span-7 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                        <select id="new-dept-task-assignee" class="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                            <option value="كل موظفي القسم">كل موظفي القسم</option>
                            ${deptStaff.map(s => `<option value="${s.full_name}">${s.full_name}</option>`).join('')}
                        </select>
                        <button type="button" onclick="Auth.addCustomDeptTask()" class="sm:col-span-2 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black">إضافة</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    toggleDeptTaskDone(taskId) {
        const prof = this.getCurrentProfile();
        if (!prof) return;
        const dInfo = this.ROLE_DEPARTMENTS[prof.role] || this.ROLE_DEPARTMENTS.admin;
        const list = this.getDepartmentTasksList(dInfo.deptKey, prof.role);
        const item = list.find(x => x.id === taskId);
        if (item) item.done = !item.done;
        this.saveDepartmentTasksList(dInfo.deptKey, prof.role, list);
        this.openDepartmentTasksModal();
    },

    addCustomDeptTask() {
        const prof = this.getCurrentProfile();
        if (!prof) return;
        const title = document.getElementById('new-dept-task-title')?.value.trim();
        const assignee = document.getElementById('new-dept-task-assignee')?.value || prof.full_name;
        if (!title) return;
        const dInfo = this.ROLE_DEPARTMENTS[prof.role] || this.ROLE_DEPARTMENTS.admin;
        const list = this.getDepartmentTasksList(dInfo.deptKey, prof.role);
        list.push({ id: 'tsk_' + Date.now(), title, assignee, done: false, isOfficial: false });
        this.saveDepartmentTasksList(dInfo.deptKey, prof.role, list);
        this.openDepartmentTasksModal();
    },

    deleteDeptTask(taskId) {
        const prof = this.getCurrentProfile();
        if (!prof) return;
        const dInfo = this.ROLE_DEPARTMENTS[prof.role] || this.ROLE_DEPARTMENTS.admin;
        const list = this.getDepartmentTasksList(dInfo.deptKey, prof.role).filter(x => x.id !== taskId);
        this.saveDepartmentTasksList(dInfo.deptKey, prof.role, list);
        this.openDepartmentTasksModal();
    },

    // 4-ب. نافذة إنشاء يوزرات لموظفي القسم التابع للمستخدم الحالي
    openCreateStaffUsersModal() {
        const prof = this.getCurrentProfile();
        const isMgrOrAcc = this.isClinicManagerMaster() || (prof && ['admin', 'superadmin', 'accountant'].includes(prof.role));
        const dInfo = (prof && this.ROLE_DEPARTMENTS[prof.role]) || this.ROLE_DEPARTMENTS.reception_manager;
        const allCustom = this.getUsers().filter(u => !u.isSystemCore);
        const myCreated = isMgrOrAcc ? allCustom : allCustom.filter(u => u.createdByRole === prof?.role || u.department_name === dInfo.deptName);

        document.getElementById('alwagih-create-staff-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-create-staff-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">👥 إنشاء حسابات لموظفي (${dInfo.deptName})</h3>
                        <p class="text-[11px] text-amber-700 dark:text-amber-400 font-bold mt-0.5">⚠️ تُنشأ حسابات موظفي قسمك بدون صلاحيات مفعّلة، ويقوم «مدير العيادة» أو «المحاسب» باعتماد وتفعيل الصلاحيات.</p>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-create-staff-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>

                <div id="staff-bulk-rows" class="space-y-2.5">
                    ${[1, 2].map(n => `
                        <div class="staff-new-row grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                            <div class="sm:col-span-4">
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">اسم الموظف بالقسم #${n}</label>
                                <input type="text" class="st-name w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" placeholder="مثال: محمد حسن">
                            </div>
                            <div class="sm:col-span-3">
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">اسم الدخول / اليوزر</label>
                                <input type="text" class="st-login w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" placeholder="${dInfo.deptKey}_staff${n}">
                            </div>
                            <div class="sm:col-span-3">
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">المسمى الوظيفي بالقسم</label>
                                <input type="text" class="st-job w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" value="${dInfo.sampleJob}">
                            </div>
                            <div class="sm:col-span-2">
                                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">الباسورد</label>
                                <input type="text" class="st-pass w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" value="4738">
                            </div>
                        </div>
                    `).join('')}
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onclick="Auth.appendStaffRowInput()" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-bold">
                        ➕ إضافة صف موظف آخر بالقسم
                    </button>
                    <button type="button" onclick="Auth.submitBulkStaffUsers()" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md">
                        💾 إنشاء يوزرات القسم وإرسالها لاعتماد الصلاحيات
                    </button>
                </div>

                <div class="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                    <div class="text-xs font-black text-slate-700 dark:text-slate-200">موظفو القسم المسجلون (${myCreated.length}):</div>
                    ${myCreated.length === 0 ? `<div class="text-xs text-slate-400 py-3 text-center">لم يتم إنشاء حسابات موظفين إضافية في هذا القسم بعد.</div>` : `
                        <div class="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                            ${myCreated.map(u => `
                                <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <strong>${u.full_name}</strong> <span class="font-mono text-sky-600">(${u.username})</span>
                                        <span class="text-[10px] text-slate-500">• ${u.job_title || ''} • ${u.department_name || ''}</span>
                                    </div>
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black ${u.permissionsGranted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                                        ${u.permissionsGranted ? `✅ مفعّل (${u.role_label})` : '⏳ بانتظار منح الصلاحيات (المدير / المحاسب)'}
                                    </span>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    appendStaffRowInput() {
        const box = document.getElementById('staff-bulk-rows');
        if (!box) return;
        const n = box.querySelectorAll('.staff-new-row').length + 1;
        const div = document.createElement('div');
        div.className = 'staff-new-row grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs';
        div.innerHTML = `
            <div class="sm:col-span-4"><label class="block text-[10px] font-bold text-slate-500 mb-0.5">اسم الموظف #${n}</label><input type="text" class="st-name w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" placeholder="اسم الموظف"></div>
            <div class="sm:col-span-3"><label class="block text-[10px] font-bold text-slate-500 mb-0.5">اسم الدخول</label><input type="text" class="st-login w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" placeholder="staff${n}"></div>
            <div class="sm:col-span-3"><label class="block text-[10px] font-bold text-slate-500 mb-0.5">المسمى / القسم</label><input type="text" class="st-job w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" placeholder="موظف استقبال"></div>
            <div class="sm:col-span-2"><label class="block text-[10px] font-bold text-slate-500 mb-0.5">الباسورد</label><input type="text" class="st-pass w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" value="4738"></div>
        `;
        box.appendChild(div);
    },

    submitBulkStaffUsers() {
        const rows = document.querySelectorAll('#staff-bulk-rows .staff-new-row');
        let created = 0;
        const errors = [];
        rows.forEach(r => {
            const fullName = r.querySelector('.st-name')?.value.trim();
            const identifier = r.querySelector('.st-login')?.value.trim();
            const jobTitle = r.querySelector('.st-job')?.value.trim();
            const password = r.querySelector('.st-pass')?.value.trim() || '4738';
            if (!fullName && !identifier) return;
            const res = this.createPendingStaffUser({ fullName, identifier, jobTitle, password });
            if (res.user) created++;
            else if (res.error) errors.push(res.error);
        });
        if (created > 0) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`✅ تم إنشاء (${created}) حساب بدون صلاحيات — بانتظار منح الصلاحيات من مدير العيادة أو المحاسب`, 'success');
            }
            this.refreshGovernanceBadges();
            this.openCreateStaffUsersModal();
        } else if (errors.length > 0) {
            if (typeof Utils !== 'undefined') Utils.showToast(`⚠️ ${errors[0]}`, 'warning');
        } else {
            if (typeof Utils !== 'undefined') Utils.showToast('يرجى إدخال بيانات موظف واحد على الأقل', 'warning');
        }
    },

    // 5. نافذة مدير العيادة والمحاسب فقط: منح وتعديل الصلاحيات وإدارة كلمات المرور
    openPermissionsGovernanceModal() {
        if (!this.canGrantUserPermissions()) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ منح الصلاحيات حصري لمدير العيادة والمحاسب فقط!', 'error');
            return;
        }
        const actor = this.getCurrentProfile();
        const isMgr = this.isClinicManagerMaster() || (actor && (actor.role === 'admin' || actor.role === 'superadmin'));
        const users = this.getUsers();

        const roleOptions = [
            { val: 'pending_staff', label: '⏳ بدون صلاحيات (معلّق)' },
            { val: 'receptionist', label: '📋 ريسبشن (حجز وإيصالات)' },
            { val: 'reception_manager', label: '🗂️ مدير ريسبشن (تعديل ومسح وفتح الزيارات)' },
            { val: 'callcenter', label: '🎧 موظف كول سنتر وخدمة عملاء (CRM)' },
            { val: 'callcenter_manager', label: '📞 مدير الكول سنتر (إدارة الفريق وتعديل التذاكر)' },
            { val: 'hr', label: '👥 الموارد البشرية والرواتب (HR)' },
            { val: 'purchasing', label: '🛒 المشتريات والموردين وأوامر الشراء (PO)' },
            { val: 'warehouse', label: '📦 المخازن والإمداد الطبي (GRN / FEFO)' },
            { val: 'accountant', label: '💼 محاسب (مالية وتعاقدات ومنح صلاحيات)' },
            { val: 'doctor', label: '🩺 طبيب عيادات' },
            { val: 'dentist', label: '🦷 طبيب أسنان' },
            { val: 'lab', label: '🧪 أخصائي معمل (LIS)' },
            { val: 'radiology', label: '🩻 أخصائي أشعة (RIS)' },
            { val: 'pharmacist', label: '💊 صيدلي (POS)' }
        ];

        document.getElementById('alwagih-perms-gov-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-perms-gov-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">🛡️ مركز إدارة المستخدمين ومنح الصلاحيات (حصري لمدير العيادة والمحاسب)</h3>
                        <p class="text-[11px] text-slate-500">تفعيل حسابات الموظفين الجدد المنشأة من مدير الريسبشن، تحديد الصلاحيات الدقيقة، وتحديث كلمات المرور</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="Auth.openCreateStaffUsersModal()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black">➕ إضافة مستخدم جديد</button>
                        <button type="button" onclick="document.getElementById('alwagih-perms-gov-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold text-lg px-2">✕</button>
                    </div>
                </div>

                <div class="space-y-3">
                    ${users.map(u => {
                        const lockedForAcc = u.role === 'admin' && !isMgr;
                        const p = u.permissions || {};
                        return `
                        <div class="p-4 rounded-2xl border ${u.permissionsGranted === false ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/20' : (u.active ? 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40' : 'border-rose-300 bg-rose-50/40')} space-y-3 text-xs">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="font-black text-sm text-slate-900 dark:text-white">${u.full_name}</span>
                                    <span class="font-mono text-sky-600 bg-sky-50 dark:bg-slate-900 px-2 py-0.5 rounded-lg">${u.email} (${u.username})</span>
                                    ${u.permissionsGranted === false ? `<span class="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px]">⏳ جديد بدون صلاحيات (أنشأه: ${u.createdBy || 'مدير الريسبشن'})</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">${u.role_label}</span>`}
                                </div>
                                <div class="flex items-center gap-2">
                                    ${isMgr && u.role !== 'trial' ? `<button type="button" onclick="Auth.managerSwitchToUser('${u.id}')" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black">🚀 دخول مباشر بدون باسورد</button>` : ''}
                                    ${!u.isSystemCore ? `<button type="button" onclick="if(confirm('حذف هذا الحساب نهائياً؟')){Auth.deleteCustomUser('${u.id}');Auth.openPermissionsGovernanceModal();Auth.refreshGovernanceBadges();}" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-[10px] font-bold">🗑️ حذف</button>` : ''}
                                </div>
                            </div>

                            ${lockedForAcc ? `<div class="text-[11px] text-slate-500">👑 حساب مدير العيادة الرئيسي محمي بصلاحيات كاملة.</div>` : `
                            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                                <div class="sm:col-span-3">
                                    <label class="block text-[10px] font-bold text-slate-500 mb-0.5">الاسم المعروض</label>
                                    <input type="text" id="gp-name-${u.id}" value="${u.full_name}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                                </div>
                                <div class="sm:col-span-4">
                                    <label class="block text-[10px] font-bold text-slate-500 mb-0.5">البوابة / الدور الوظيفي</label>
                                    ${u.role === 'admin' || u.role === 'trial' ? `<input type="text" disabled value="${u.role_label}" class="w-full px-2.5 py-1.5 rounded-xl border bg-slate-100 text-slate-500">` : `
                                    <select id="gp-role-${u.id}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold">
                                        ${roleOptions.map(ro => {
                                            const activeVal = (u.role === 'pending_staff' && u.suggested_role) ? u.suggested_role : u.role;
                                            return `<option value="${ro.val}" ${activeVal === ro.val ? 'selected' : ''}>${ro.label}</option>`;
                                        }).join('')}
                                    </select>`}
                                </div>
                                <div class="sm:col-span-2">
                                    <label class="block text-[10px] font-bold text-slate-500 mb-0.5">كلمة المرور</label>
                                    <input type="text" id="gp-pass-${u.id}" value="${u.password || '4738'}" class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold">
                                </div>
                                <div class="sm:col-span-1 flex items-center pb-1.5">
                                    <label class="flex items-center gap-1 cursor-pointer font-bold">
                                        <input type="checkbox" id="gp-act-${u.id}" ${u.active ? 'checked' : ''} class="w-4 h-4">
                                        <span>نشط</span>
                                    </label>
                                </div>
                                <div class="sm:col-span-2">
                                    <button type="button" onclick="Auth.saveUserGovernanceRow('${u.id}')" class="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-sm">
                                        ✅ حفظ ومنح الصلاحية
                                    </button>
                                </div>
                            </div>

                            ${(u.role !== 'admin' && u.role !== 'trial') ? `
                            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                                <label class="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"><input type="checkbox" id="gp-book-${u.id}" ${p.canBook ? 'checked' : ''}><span>الحجز والمواعيد</span></label>
                                <label class="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"><input type="checkbox" id="gp-bill-${u.id}" ${p.canBillPatients ? 'checked' : ''}><span>التحصيل والإيصالات</span></label>
                                <label class="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"><input type="checkbox" id="gp-price-${u.id}" ${p.canViewPrices ? 'checked' : ''}><span>رؤية الأسعار</span></label>
                                <label class="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"><input type="checkbox" id="gp-sheet-${u.id}" ${p.canWriteSheet ? 'checked' : ''}><span>الكتابة على الشيت</span></label>
                                <label class="flex items-center gap-1.5 bg-sky-50/70 dark:bg-slate-900 p-2 rounded-xl border border-sky-200 dark:border-slate-700 cursor-pointer font-bold text-sky-900 dark:text-sky-300"><input type="checkbox" id="gp-edit-${u.id}" ${p.canEditRecords ? 'checked' : ''}><span>✏️ تعديل البيانات</span></label>
                                <label class="flex items-center gap-1.5 bg-rose-50/70 dark:bg-slate-900 p-2 rounded-xl border border-rose-200 dark:border-slate-700 cursor-pointer font-bold text-rose-900 dark:text-rose-300"><input type="checkbox" id="gp-del-${u.id}" ${p.canDeleteRecords ? 'checked' : ''}><span>🗑️ مسح البيانات</span></label>
                                <label class="flex items-center gap-1.5 bg-amber-50/70 dark:bg-slate-900 p-2 rounded-xl border border-amber-200 dark:border-slate-700 cursor-pointer font-bold text-amber-900 dark:text-amber-300"><input type="checkbox" id="gp-reopen-${u.id}" ${p.canReopenVisits ? 'checked' : ''}><span>🔓 فتح الزيارات للتعديل</span></label>
                                <label class="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"><input type="checkbox" id="gp-rx-${u.id}" ${p.canPrescribe ? 'checked' : ''}><span>الروشتة والفحوصات</span></label>
                            </div>
                            ` : ''}
                            `}
                        </div>`;
                    }).join('')}
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    saveUserGovernanceRow(userId) {
        const users = this.getUsers();
        const u = users.find(x => x.id === userId);
        if (!u) return;

        const newName = document.getElementById(`gp-name-${userId}`)?.value.trim() || u.full_name;
        const newPass = this.normalizeDigits(document.getElementById(`gp-pass-${userId}`)?.value || '4738').trim() || '4738';
        const isActive = document.getElementById(`gp-act-${userId}`) ? document.getElementById(`gp-act-${userId}`).checked : true;

        if (u.role === 'admin' || u.role === 'trial') {
            this.updateUser(userId, { full_name: newName, password: newPass, requirePassword: true, active: isActive });
            if (typeof Utils !== 'undefined') Utils.showToast(`✅ تم تحديث بيانات (${newName}) بنجاح`, 'success');
            this.openPermissionsGovernanceModal();
            return;
        }

        const roleSel = document.getElementById(`gp-role-${userId}`);
        const targetRole = roleSel ? roleSel.value : u.role;
        const roleLabelsMap = {
            pending_staff: 'بدون صلاحيات (معلّق)',
            receptionist: 'الريسبشن',
            reception_manager: 'مدير الريسبشن',
            callcenter: 'الكول سنتر (CRM)',
            callcenter_manager: 'مدير الكول سنتر',
            hr: 'الموارد البشرية (HR)',
            purchasing: 'قسم المشتريات',
            warehouse: 'قسم المخازن',
            accountant: 'المحاسب',
            doctor: 'طبيب العيادات',
            dentist: 'طبيب الأسنان',
            lab: 'المعمل والتحاليل',
            radiology: 'الأشعة التشخيصية',
            pharmacist: 'الصيدلية ونقطة البيع'
        };

        const perms = {
            ...(u.permissions || {}),
            canBook: Boolean(document.getElementById(`gp-book-${userId}`)?.checked),
            canBillPatients: Boolean(document.getElementById(`gp-bill-${userId}`)?.checked),
            canViewPrices: Boolean(document.getElementById(`gp-price-${userId}`)?.checked),
            canWriteSheet: Boolean(document.getElementById(`gp-sheet-${userId}`)?.checked),
            canEditRecords: Boolean(document.getElementById(`gp-edit-${userId}`)?.checked),
            canDeleteRecords: Boolean(document.getElementById(`gp-del-${userId}`)?.checked),
            canReopenVisits: Boolean(document.getElementById(`gp-reopen-${userId}`)?.checked),
            canPrescribe: Boolean(document.getElementById(`gp-rx-${userId}`)?.checked),
            canPrintReceipts: Boolean(document.getElementById(`gp-bill-${userId}`)?.checked),
            canReadSheet: true
        };

        this.updateUser(userId, { full_name: newName, password: newPass, requirePassword: true });
        this.grantUserPermissions(userId, {
            targetRole,
            roleLabel: roleLabelsMap[targetRole] || u.role_label,
            permissions: perms,
            active: isActive
        });

        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم اعتماد ومنح الصلاحيات لحساب (${newName}) بنجاح!`, 'success');
        }
        this.refreshGovernanceBadges();
        this.openPermissionsGovernanceModal();
    },

    // 6. نافذة اختيار وتثبيت وضع تشغيل المنشأة (عيادات فقط | أشعة فقط | معمل فقط | أسنان فقط | صيدلية فقط | شامل)
    openFacilityModeModal() {
        const curState = this.getFacilityModeState();
        document.getElementById('alwagih-fmode-modal')?.remove();
        const m = document.createElement('div');
        m.id = 'alwagih-fmode-modal';
        m.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4';
        m.innerHTML = `
            <div dir="rtl" class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h3 class="text-base font-black text-slate-900 dark:text-white">🏥 اختيار وضع تشغيل المنشأة الطبية (بنفس هيكل اليوزرات والصلاحيات)</h3>
                        <p class="text-[11px] text-slate-500 mt-0.5">شغّل السيستم كمجمع شامل أو خصّصه بضغطة زر ليعمل كسيستم مستقل لمركز عيادات فقط أو أشعة فقط أو معمل فقط أو أسنان فقط أو صيدلية فقط</p>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-fmode-modal').remove()" class="text-slate-400 hover:text-slate-700 font-bold">✕</button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    ${Object.values(this.FACILITY_MODES).map(fm => {
                        const slug = fm.editionSlug || 'hospital';
                        const pubLink = (typeof EditionManager !== 'undefined') ? EditionManager.getPublicLink(slug) : `https://al-wagih-clinic.vercel.app/${slug}`;
                        return `
                        <div class="p-4 rounded-2xl border-2 text-right transition ${curState.mode === fm.key ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30 shadow-md' : 'border-slate-200 dark:border-slate-700 hover:border-sky-400'} space-y-2 flex flex-col justify-between">
                            <button type="button" onclick="Auth.setFacilityMode('${fm.key}'); Auth.openFacilityModeModal();" class="text-right space-y-1 w-full">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-black text-sm text-slate-900 dark:text-white">${fm.icon} ${fm.shortLabel}</span>
                                    ${curState.mode === fm.key ? `<span class="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-black">نشط ✓</span>` : ''}
                                </div>
                                <p class="text-[11px] text-slate-500 leading-relaxed">${fm.subtitle}</p>
                            </button>
                            <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                <span class="font-mono text-[10px] text-sky-700 dark:text-sky-300 truncate" dir="ltr">/${slug}</span>
                                <button type="button" onclick="typeof EditionManager!=='undefined' && EditionManager.copyEditionLink('${slug}', event)" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white text-[10px] font-black transition shrink-0" title="${pubLink}">🔗 نسخ رابط العميل</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>

                <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label class="flex items-center gap-2 font-bold cursor-pointer">
                        <input type="checkbox" ${curState.lockedByManager ? 'checked' : ''} onchange="Auth.setFacilityMode('${curState.mode}', this.checked)" class="w-4 h-4">
                        <span>🔒 تثبيت وضع المنشأة على الصفحة الرئيسية (يمنع تغييره من خارج حساب مدير العيادة)</span>
                    </label>
                    <button type="button" onclick="document.getElementById('alwagih-fmode-modal').remove(); location.reload();" class="px-4 py-2 rounded-xl bg-sky-600 text-white font-black">تطبيق وتحديث</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
    },

    // تحديث واجهة الصفحة الرئيسية (index.html) ديناميكياً حسب وضع تشغيل المنشأة المختار
    applyFacilityModeToLoginPage() {
        const box = document.getElementById('facility-mode-users-container');
        if (!box) return;
        const fMode = this.getFacilityMode();
        const fState = this.getFacilityModeState();
        const trialSt = this.getTrialState();
        const isMgrMaster = this.isClinicManagerMaster();

        // تحديث أزرار اختيار وضع المنشأة في أعلى صفحة الدخول
        document.querySelectorAll('[data-fmode-btn]').forEach(btn => {
            const k = btn.getAttribute('data-fmode-btn');
            const active = k === fMode.key;
            btn.className = active
                ? 'btn-press px-3 py-2 rounded-2xl text-xs font-black bg-teal-600 text-white shadow-md border-2 border-teal-400 transition flex items-center gap-1.5'
                : 'btn-press px-3 py-2 rounded-2xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5';
        });

        const titleEl = document.getElementById('fmode-live-title');
        const subEl = document.getElementById('fmode-live-subtitle');
        const lockEl = document.getElementById('fmode-lock-indicator');
        if (titleEl) titleEl.textContent = `${fMode.icon} ${fMode.title}`;
        if (subEl) subEl.textContent = fMode.subtitle;
        if (lockEl) lockEl.classList.toggle('hidden', !fState.lockedByManager);

        // إظهار/إخفاء الاختصارات التخصصية السفلية حسب وضع المنشأة
        document.querySelectorAll('[data-fmode-portal]').forEach(el => {
            const p = el.getAttribute('data-fmode-portal');
            const show = fMode.key === 'poly' || fMode.specialistRoles.includes(p);
            el.classList.toggle('hidden', !show);
        });

        const users = this.getUsers();
        const doctorCardIcon = fMode.key === 'derma_only' ? '✨' : (fMode.key === 'physio_only' ? '⚡' : '🩺');
        const doctorCardDesc = fMode.key === 'derma_only'
            ? 'كافة تخصصات الجلدية • سجل جلسات الليزر والفيلر والبوتوكس • قبل وبعد • طلب أشعة ومعمل وعلاج'
            : (fMode.key === 'physio_only'
                ? 'كافة تخصصات العلاج الطبيعي • بطاقة تقييم VAS/ROM/MMT • الأجهزة والباقات • طلب أشعة وتحليل وعلاج'
                : 'الكشف الطبي • الروشتة الإلكترونية (+124 دواء) • طلبات الأشعة والمعمل والتقارير');

        const specialistCards = [
            { role: 'doctor', icon: doctorCardIcon, label: fMode.specialistCustomLabel || 'طبيب العيادات', desc: doctorCardDesc, color: 'purple' },
            { role: 'dentist', icon: '🦷', label: fMode.key === 'dental_only' ? fMode.specialistCustomLabel : 'طبيب الأسنان (بوابة مستقلة)', desc: 'مخطط الأسنان 32 سن • 8 تخصصات أسنان ومعمل التركيبات • أشعة OPG/CBCT ومعمل وعلاج', color: 'cyan' },
            { role: 'lab', icon: '🧪', label: fMode.key === 'lab_only' ? fMode.specialistCustomLabel : 'المعمل والتحاليل (LIS Pro)', desc: '+200 تحليل • باركود الأنابيب • التقرير المجمّع وDelta Check والقيم الحرجة وQR', color: 'indigo' },
            { role: 'radiology', icon: '🩻', label: fMode.key === 'radiology_only' ? fMode.specialistCustomLabel : 'الأشعة التشخيصية (RIS)', desc: '+170 فحص CT/MRI/X-Ray/سونار • جدولة الأجهزة وأمان الصبغة • قوالب التقارير وDICOM', color: 'purple' },
            { role: 'pharmacist', icon: '💊', label: fMode.key === 'pharmacy_only' ? fMode.specialistCustomLabel : 'الصيدلية والتوريدات (POS)', desc: 'صرف الروشتات الإلكترونية • فاحص التداخلات • التوريدات والموردين ومرتجع الشراء وFEFO', color: 'emerald' }
        ].filter(sc => fMode.specialistRoles.includes(sc.role));

        // تحديث رابط النسخة المستقلة وعنوان الصفحة حسب النسخة المختارة
        const slug = fMode.editionSlug || 'hospital';
        const copyEditionBtn = document.getElementById('fmode-copy-edition-link');
        if (copyEditionBtn) {
            copyEditionBtn.setAttribute('data-edition-slug', slug);
            const lbl = copyEditionBtn.querySelector('[data-copy-lbl]');
            if (lbl) lbl.textContent = `نسخ رابط النسخة (/${slug})`;
        }

        const coreRows = [
            { id: 'usr_clinic_manager', role: 'admin', icon: '👑', label: `1. ${fMode.managerLabel}`, desc: 'كافة الصلاحيات • الأسعار والتقارير • المرور لأي يوزر بدون باسورد • تفعيل التجريبي', email: 'manager@alwagih.com', badge: isMgrMaster ? '👑 جلسة مدير نشطة' : 'كافة الصلاحيات' },
            { id: 'usr_reception_manager', role: 'reception_manager', icon: '🗂️', label: `2. ${fMode.recMgrLabel}`, desc: 'تعديل ومسح البيانات • فتح الزيارات للتعديل • إنشاء يوزرات لموظفي الريسبشن', email: 'rec.manager@alwagih.com', badge: 'تعديل + فتح زيارات' },
            { id: 'usr_receptionist', role: 'receptionist', icon: '📋', label: `3. ${fMode.recLabel}`, desc: 'الحجز وتأكيد المواعيد • إنشاء قوائم العمل • حساب المرضى وطباعة الإيصالات', email: 'reception@alwagih.com', badge: 'الحجز والإيصالات' },
            { id: 'usr_callcenter_manager', role: 'callcenter_manager', icon: '📞', label: `4. مدير الكول سنتر (CRM)`, desc: 'توزيع قوائم الاتصال • مؤشرات الأداء • تعديل وفتح التذاكر والحجوزات • إنشاء يوزرات القسم', email: 'cc.manager@alwagih.com', badge: 'إدارة الكول سنتر' },
            { id: 'usr_callcenter', role: 'callcenter', icon: '🎧', label: `5. موظف الكول سنتر وخدمة العملاء`, desc: 'المكالمات الواردة والصادرة • الحجز الهاتفي للريسبشن • تأكيد مواعيد الغد ومتابعة الشكاوى', email: 'callcenter@alwagih.com', badge: 'الحجز الهاتفي وCRM' },
            { id: 'usr_accountant', role: 'accountant', icon: '💼', label: `6. ${fMode.accLabel}`, desc: 'الإيرادات والتعاقدات وفصل الشهور • تعديل ومسح وفتح الزيارات • منح صلاحيات اليوزرات', email: 'accountant@alwagih.com', badge: 'المالية والصلاحيات' },
            { id: 'usr_hr', role: 'hr', icon: '👥', label: `7. الموارد البشرية (HR)`, desc: 'ملفات الموظفين والأطباء والتمريض • البصمة والإجازات • مسير الرواتب ونسب الأطباء • يوزرات القسم', email: 'hr@alwagih.com', badge: 'شؤون العاملين والرواتب' },
            { id: 'usr_purchasing', role: 'purchasing', icon: '🛒', label: `8. قسم المشتريات والموردين`, desc: 'سجل الموردين • طلبات احتياج المخازن • عروض الأسعار وأوامر الشراء الرسمية PO • يوزرات القسم', email: 'purchasing@alwagih.com', badge: 'المشتريات والتوريد' },
            { id: 'usr_warehouse', role: 'warehouse', icon: '📦', label: `9. قسم المخازن والإمداد الطبي`, desc: 'الـ 4 مخازن الفرعية • أذون الاستلام GRN • الصرف الداخلي FEFO • الجرد وطلبات الشراء • يوزرات القسم', email: 'warehouse@alwagih.com', badge: 'المخازن والجرد' }
        ];

        let stepNum = 10;
        specialistCards.forEach(sc => {
            const u = users.find(x => x.role === sc.role);
            coreRows.push({
                id: u ? u.id : sc.role,
                role: sc.role,
                icon: sc.icon,
                label: `${stepNum++}. ${sc.label}`,
                desc: sc.desc,
                email: u ? u.email : `${sc.role}@alwagih.com`,
                badge: 'بوابة تخصصية'
            });
        });

        // إضافة الموظفين الإضافيين المفعّلين إن وجدوا
        users.filter(u => !u.isSystemCore && u.permissionsGranted && u.active).forEach(cu => {
            coreRows.push({
                id: cu.id,
                role: cu.role,
                icon: '👤',
                label: `${stepNum++}. ${cu.full_name} (${cu.role_label})`,
                desc: cu.permissionsSummary || 'حساب موظف معتمد',
                email: cu.username,
                badge: 'موظف معتمد'
            });
        });

        // اليوزر التجريبي لمرة واحدة دائماً في الأسفل بوضوح
        coreRows.push({
            id: 'usr_trial_demo',
            role: 'trial',
            icon: '🎟️',
            label: `${stepNum}. يوزر تجريبي (تجربة كل السيستم لمرة واحدة)`,
            desc: trialSt.allowedRuns > 0
                ? 'متاح الآن للتجربة لمرة واحدة فقط — يُقفل تلقائياً بعدها حتى يسمح مدير العيادة'
                : '🔒 مستنفد حالياً — يتطلب موافقة (مدير العيادة) للتشغيل مرة واحدة جديدة',
            email: 'trial@alwagih.com',
            badge: trialSt.allowedRuns > 0 ? '🟢 متاح (مرة واحدة)' : '🔴 يتطلب إذن المدير',
            isTrialCard: true
        });

        box.innerHTML = coreRows.map(r => `
            <button type="button" onclick="Auth.quickLogin('${r.id}')"
                class="btn-press w-full text-start p-3 ${r.isTrialCard ? (trialSt.allowedRuns > 0 ? 'bg-amber-900/40 hover:bg-amber-600/90 border-amber-500/60' : 'bg-rose-950/50 hover:bg-rose-900/70 border-rose-500/50') : 'bg-slate-800/90 hover:bg-sky-600/90 border-slate-700 hover:border-sky-400'} text-white rounded-2xl border transition flex items-start justify-between gap-2 shadow-sm group">
                <div class="space-y-0.5">
                    <div class="font-black text-xs flex items-center gap-1.5 flex-wrap">
                        <span>${r.icon}</span>
                        <span>${r.label}</span>
                        <span class="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-white/10 text-sky-200 border border-white/15">${isMgrMaster && !r.isTrialCard ? '⚡ مرور المدير بدون باسورد' : r.badge}</span>
                    </div>
                    <div class="text-[10px] text-slate-300 group-hover:text-white">${r.desc}</div>
                </div>
                <span class="font-mono text-[10px] px-2 py-1 rounded-lg bg-slate-950/60 text-sky-300 shrink-0">${r.email}</span>
            </button>
        `).join('');
    }
};

window.Auth = Auth;
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('facility-mode-users-container')) {
        Auth.applyFacilityModeToLoginPage();
    }
});
