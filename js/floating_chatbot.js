/**
 * دليل وتعليمات التشغيل المرتبة لكل مستخدم (Role-Based Operational SOP Guide v2.0)
 * يحل محل المساعد الذكي العائم ويقدّم خطوات تشغيل واضحة ومرتّبة (1 ← 2 ← 3...) حسب دور كل يوزر
 * مع إمكانية طباعة ورقة تعليمات التشغيل لكل قسم وإخفاء/إظهار الزر بحرية.
 */
(function () {
    if (typeof window === 'undefined') return;

    const SOP_GUIDES = {
        receptionist: {
            title: 'تعليمات تشغيل موظف الاستقبال والريسبشن',
            icon: '🛎️',
            color: 'teal',
            steps: [
                { title: 'فتح سجل المرضى أو تسجيل المريض', desc: 'اضغط «📋 سجل المرضى» بالأعلى للتأكد هل المريض مسجل مسبقاً (بالاسم أو الموبايل أو الرقم القومي) لمنع التكرار، أو أضف مريضاً جديداً وحدد نوع التعاقد (كاش أو شركة).' },
                { title: 'إضافة الحجز في قائمة العيادات (كشف ومتابعة / جلسات)', desc: 'اختر «قائمة حجز كشف ومتابعة» أو «قائمة حجز جلسات»، حدد اليوم والعيادة، واختر التاريخ (اختياري: يوم/شهر/سنة أو بدون تاريخ)، ثم أدخل السعر يدوياً واضغط «➕ حجز في القائمة».' },
                { title: 'تأكيد الحجز فقط (✅ تأكيد الحجز)', desc: 'عند حضور المريض أو اتصاله لتأكيد الموعد اضغط أيقونة «✅ تأكيد الحجز» ليظهر فوراً في لوحة الطبيب وشاشة صالة الانتظار TV.' },
                { title: 'طباعة الإيصال فقط (🧾 طباعة الإيصال)', desc: 'اضغط أيقونة «🧾 طباعة الإيصال» لطباعة إيصال السداد مباشرة بدون فتح نوافذ إضافية (أو استخدم «💰 محاسبة» إذا أردت إضافة خصم بصلاحية مدير أو سداد جزئي).' },
                { title: 'تحويل مريض الكشف لعمل الجلسات (🔄 تحويل للجلسات)', desc: 'بعد انتهاء الكشف إذا احتاج المريض جلسات، اضغط «🔄 تحويل للجلسات» بجانب اسمه ليُرحّل تلقائياً إلى قائمة الجلسات بسعر يدوي وتاريخ اختياري.' },
                { title: 'إقفال وتسليم الوردية (Shift Closing)', desc: 'في نهاية الوردية افتح «🔐 إقفال الوردية»، راجع تفصيل الكاش والفيزا والمحافظ والمرتجعات، أدخل الجرد الفعلي بالدرج واطبع تقرير تسليم الخزنة.' }
            ]
        },
        doctor: {
            title: 'تعليمات تشغيل الطبيب وغرفة الكشف',
            icon: '🩺',
            color: 'purple',
            steps: [
                { title: 'اختيار المريض من قائمة الانتظار', desc: 'ابحث باسم المريض أو رقم الـ ID في القائمة الجانبية واضغط «🩺 اختيار المريض وبدء الكشف».' },
                { title: 'مراجعة تنبيهات الأمان الطبي', desc: 'انتبه لشريط التحذير الأحمر/البرتقالي في أعلى الشاشة للتأكد من الحساسيات الدوائية والأمراض المزمنة قبل كتابة أي دواء.' },
                { title: 'تسجيل الشكوى والتشخيص والروشتة', desc: 'اكتب التشخيص، أضف الأدوية من الدليل مع الجرعات (مع فحص التداخلات الدوائية تلقائياً)، واطبع الروشتة أو أرسلها PDF على واتساب.' },
                { title: 'طلب تحاليل معمل أو أشعة (LIS / RIS)', desc: 'اضغط «🔬 طلب تحاليل» أو «🩻 طلب أشعة» (من الكتالوج أو كتابة نص حر) ليصل الطلب تلقائياً لقسم المعمل أو الأشعة.' },
                { title: 'تحويل مريض الكشف لعمل جلسات', desc: 'إذا احتاج المريض جلسات علاج طبيعي أو تأهيل اضغط «🔄 تحويل المريض لعمل جلسات» لتحديد عدد الجلسات والعيادة المستهدفة مباشرة.' },
                { title: 'إنهاء الزيارة وطباعة التقرير الطبي', desc: 'اضغط حفظ وإنهاء الزيارة لتحديث حالة المريض وإتاحة التقرير الطبي والروشتة في ملفه الموحد.' }
            ]
        },
        admin: {
            title: 'تعليمات تشغيل مدير العيادة والإدارة العليا',
            icon: '🏥',
            color: 'indigo',
            steps: [
                { title: 'إعداد الفروع والمستخدمين والصلاحيات', desc: 'من «🧭 صلاحياتي وأدواتي» افتح إدارة الفروع المعزولة أو المستخدمين لإنشاء حساب لكل موظف بصلاحيات محددة ومعزولة لكل فرع.' },
                { title: 'تحديد أسعار الإجراءات والتعاقدات يدوياً', desc: 'افتح «💰 الأسعار والإجراءات» و«🤝 التعاقدات» لإضافة أسعار خدماتك يدوياً أو تركها للإدخال اليدوي عند الحجز.' },
                { title: 'إضافة الموظفين والمخازن والمشتريات (أو استيراد إكسل)', desc: 'استخدم أزرار «➕ إضافة» أو «📥 استيراد من شيت إكسل» داخل تبويبات الموارد البشرية والمخازن والمشتريات و«📋 سجل المرضى».' },
                { title: 'متابعة مؤشرات الأداء والإيرادات (KPIs)', desc: 'افتح «📈 لوحة مؤشرات الأداء» لمتابعة إيراد كل قسم، نسبة الكاش مقابل التعاقدات، الغياب، وزمن الانتظار ونتائج المعمل والأشعة.' },
                { title: 'مراجعة مستحقات الأطباء وسجل التدقيق', desc: 'افتح «🩺 نسب ومستحقات الأطباء» و«🛡️ سجل التدقيق Audit Log» لمراقبة كل خصم أو مرتجع أو تعديل أو إقفال وردية.' },
                { title: 'أخذ نسخة احتياطية مشفّرة دورياً', desc: 'من «🔐 خزنة النسخ الاحتياطي» قم بتصدير نسخة مشفرة AES-256 لحفظ بيانات المركز بأمان تام.' }
            ]
        },
        accountant: {
            title: 'تعليمات تشغيل المحاسب المالي والمطالبات',
            icon: '💼',
            color: 'emerald',
            steps: [
                { title: 'مراجعة تحصيلات الورديات ومطابقة الخزنة', desc: 'راجع تقارير إقفال ورديات الاستقبال (كاش + فيزا + إنستاباي) وتحقق من مطابقة الجرد الفعلي للخزنة.' },
                { title: 'اعتماد الخصومات والمرتجعات', desc: 'كل خصم أو مرتجع يظهر موثّقاً بالسبب والموظف في «🛡️ سجل التدقيق Audit Log».' },
                { title: 'تسجيل المصروفات التشغيلية والمشتريات', desc: 'أضف مصروفات المركز اليومية وراجع فواتير التوريد المعتمدة من قسم المشتريات والمخازن.' },
                { title: 'إصدار مطالبات شركات التأمين والتعاقدات', desc: 'افتح «🏢 المطالبات والمرفوضات» لتجميع فواتير كل شركة في مطالبة شهرية وتسجيل التحصيل أو أسباب الرفض.' },
                { title: 'احتساب صافي دخل ومستحقات الأطباء', desc: 'افتح «🩺 نسب ومستحقات الأطباء» لحساب صافي مستحقات كل طبيب (كاش + تعاقد) تلقائياً بدون إكسل خارجي وطباعة كشف الصرف.' }
            ]
        },
        lab: {
            title: 'تعليمات تشغيل معمل التحاليل (LIS)',
            icon: '🔬',
            color: 'cyan',
            steps: [
                { title: 'استلام طلبات التحاليل الواردة من الأطباء', desc: 'تظهر الطلبات الجديدة تلقائياً في طابور المعمل مع اسم المريض والسن والنوع والتحاليل المطلوبة.' },
                { title: 'سحب العينة وإصدار الباركود', desc: 'اضغط «🧪 تم سحب العينة» لتوليد رقم عينة/باركود وبدء حساب زمن إخراج النتيجة (TAT).' },
                { title: 'بدء التحليل وإدخال النتائج بالمعدلات المرجعية', desc: 'غيّر الحالة إلى «قيد التحليل»، وأدخل النتائج لتُقارن تلقائياً بالمعدل المرجعي حسب السن والنوع.' },
                { title: 'اعتماد النتيجة وإرسال رابط/QR للمريض', desc: 'اضغط «✅ اعتماد النتيجة» لتظهر فوراً في بوابة المريض وملف الطبيب، ثم أرسل رابط النتيجة أو QR عبر واتساب.' }
            ]
        },
        radiology: {
            title: 'تعليمات تشغيل قسم الأشعة (RIS)',
            icon: '🩻',
            color: 'violet',
            steps: [
                { title: 'استلام طلب الأشعة وجدولة الجهاز', desc: 'اختر الجهاز (X-Ray / CT / MRI / Ultrasound) والموعد مع تنبيه تلقائي لمنع تضارب الحجوزات على نفس الجهاز.' },
                { title: 'إجراء الفحص ورفع رابط صور DICOM', desc: 'بعد التصوير أرفق رابط الـ DICOM Viewer أو صور الفحص داخل الطلب.' },
                { title: 'كتابة التقرير من القوالب الجاهزة', desc: 'اختر قالب التقرير الطبي المناسب، عدّل الملاحظات، واضغط «✅ اعتماد التقرير».' },
                { title: 'مشاركة النتيجة مع المريض والطبيب', desc: 'أرسل رابط/QR التقرير للمريض عبر واتساب مع حساب زمن الإخراج (TAT) تلقائياً.' }
            ]
        },
        pharmacist: {
            title: 'تعليمات تشغيل الصيدلية وصرف الروشتات',
            icon: '💊',
            color: 'emerald',
            steps: [
                { title: 'استقبال الروشتات الإلكترونية من الأطباء', desc: 'راجع قائمة الروشتات الواردة وتأكد من اسم المريض والجرعات الموصوفة.' },
                { title: 'فحص التداخلات الدوائية والبدائل', desc: 'تحقق من عدم وجود تعارض دوائي أو حساسية مسجلة في ملف المريض.' },
                { title: 'صرف الدواء وخصم الرصيد وإصدار الفاتورة', desc: 'أكد الصرف ليُخصم تلقائياً من رصيد الصيدلية وتُطبع الفاتورة.' },
                { title: 'متابعة النواقص وتواريخ الصلاحية (FEFO)', desc: 'راجع تنبيهات قرب الانتهاء والحد الأدنى وأرسل طلب شراء للمخزن عند الحاجة.' }
            ]
        },
        dentist: {
            title: 'تعليمات تشغيل عيادة الأسنان',
            icon: '🦷',
            color: 'sky',
            steps: [
                { title: 'اختيار المريض من قائمة الانتظار', desc: 'افتح ملف المريض وتأكد من السجل الطبي والحساسيات قبل بدء الإجراء.' },
                { title: 'تحديد الأسنان على مخطط الأسنان (Odontogram)', desc: 'سجّل الحالة والخطة العلاجية لكل سن مع التكلفة المتفق عليها.' },
                { title: 'تسجيل الجلسة والروشتة وأشعة البانوراما', desc: 'سجل ما تم تنفيذه في الجلسة واطلب أشعة أو روشتة عند الحاجة ثم احفظ وانهِ الزيارة.' }
            ]
        },
        hr: {
            title: 'تعليمات تشغيل الموارد البشرية (HR)',
            icon: '👥',
            color: 'sky',
            steps: [
                { title: 'إضافة الموظفين والأطباء أو استيرادهم من إكسل', desc: 'اضغط «➕ إضافة موظف» أو «📥 استيراد من شيت إكسل» لإدخال بيانات الفريق والرواتب الأساسية.' },
                { title: 'تسجيل الحضور والانصراف والبصمة اليومية', desc: 'حدّث سجل الحضور والانصراف والإجازات والتأخيرات يومياً.' },
                { title: 'إضافة الحوافز أو الخصومات والجزاءات', desc: 'سجّل أي مكافأة أو خصم بالسبب ليُحتسب تلقائياً في صافي الراتب.' },
                { title: 'اعتماد وطباعة كشف المرتبات الشهري', desc: 'راجع صافي المستحقات واطبع قسيمة الراتب (Payslip) أو صدّر الكشف للمحاسب.' }
            ]
        },
        warehouse: {
            title: 'تعليمات تشغيل المخازن والعهدة',
            icon: '📦',
            color: 'amber',
            steps: [
                { title: 'إضافة الأصناف والمستلزمات أو استيراد إكسل', desc: 'سجّل كل صنف برقم التشغيلة وتاريخ الصلاحية والحد الأدنى للطلب (أو استوردها دفعة واحدة من إكسل).' },
                { title: 'استلام التوريدات الواردة من المشتريات (GRN)', desc: 'طابق الكميات المستلمة وأكد إضافتها للمخزن مع تحديث الصلاحية.' },
                { title: 'صرف المستلزمات للعيادات والأقسام (FEFO)', desc: 'اصرف دائماً الأقرب انتهاءً للصلاحية وسجّل اسم القسم المستلم.' },
                { title: 'إرسال طلبات النواقص والجرد الدوري', desc: 'راقب تنبيهات النقص وقرب الانتهاء وأرسل طلبات شراء فورية لقسم المشتريات، ونفّذ الجرد الدوري.' }
            ]
        },
        purchasing: {
            title: 'تعليمات تشغيل المشتريات والموردين',
            icon: '🛒',
            color: 'orange',
            steps: [
                { title: 'مراجعة طلبات الاحتياج والنواقص من المخزن', desc: 'افتح قائمة طلبات الشراء الواردة من المخزن أو أنشئ طلب شراء يدوي أو استورد الأصناف من إكسل.' },
                { title: 'تسجيل الموردين ومقارنة عروض الأسعار (RFQ)', desc: 'أضف الموردين وسجّل عروض الأسعار ثم اضغط ترسية لأفضل عرض.' },
                { title: 'إصدار وطباعة أمر الشراء (PO)', desc: 'أنشئ أمر الشراء الرسمي واطبعه للمورد.' },
                { title: 'تأكيد الاستلام وترحيل المصروف للحسابات', desc: 'عند وصول البضاعة أكد الاستلام ليضاف الرصيد للمخزن وتُسجل الفاتورة في الحسابات.' }
            ]
        },
        callcenter: {
            title: 'تعليمات تشغيل الكول سنتر وخدمة العملاء',
            icon: '🎧',
            color: 'cyan',
            steps: [
                { title: 'تسجيل المكالمة أو الاستفسار الوارد', desc: 'أدخل اسم المتصل ورقم الهاتف ومصدر الحملة والعيادة المطلوبة.' },
                { title: 'إنشاء حجز مبدئي وتحويله للاستقبال', desc: 'حدد الطبيب والموعد والسعر اليدوي (إن وُجد) واحفظ الحجز ليظهر فوراً في طابور تأكيد الحجوزات بالاستقبال.' },
                { title: 'متابعة العملاء المحتملين (Leads) وتأكيد المواعيد', desc: 'تواصل عبر واتساب قبل الموعد لتقليل الغياب (No-Show) وسجل تقييمات رضا المرضى بعد الزيارة.' }
            ]
        },
        patient: {
            title: 'دليل المريض — الحجز واستلام النتائج',
            icon: '🧑',
            color: 'teal',
            steps: [
                { title: 'حجز موعد جديد أونلاين', desc: 'أدخل اسمك ورقم موبايلك واختر العيادة والطبيب والموعد المناسب.' },
                { title: 'متابعة نتائج التحاليل والأشعة', desc: 'افتح تبويب النتائج أو امسح كود الـ QR المرسل على واتساب لمشاهدة وطباعة نتيجتك فور اعتمادها.' },
                { title: 'الاحتفاظ برقم ملفك (Patient ID)', desc: 'استخدم رقم ملفك أو موبايلك في الزيارات القادمة لتسريع الدخول والاستقبال.' }
            ]
        }
    };

    const ROLE_LABELS = {
        receptionist: '🛎️ الاستقبال والريسبشن',
        doctor: '🩺 الطبيب وغرفة الكشف',
        admin: '🏥 مدير العيادة والإدارة',
        accountant: '💼 المحاسب المالي',
        lab: '🔬 معمل التحاليل LIS',
        radiology: '🩻 قسم الأشعة RIS',
        pharmacist: '💊 الصيدلية',
        dentist: '🦷 عيادة الأسنان',
        hr: '👥 الموارد البشرية HR',
        warehouse: '📦 المخازن',
        purchasing: '🛒 المشتريات والموردين',
        callcenter: '🎧 الكول سنتر',
        patient: '🧑 بوابة المريض'
    };

    function detectRoleKey() {
        const p = (window.location.pathname || '').replace(/\\/g, '/').toLowerCase();
        const m = p.match(/\/dashboards\/([^/]+)(?:\/|$)/);
        const page = m ? m[1] : '';
        if (page === 'receptionist') return 'receptionist';
        if (page === 'doctor') return 'doctor';
        if (page === 'admin' || page === 'superadmin') return 'admin';
        if (page === 'accountant') return 'accountant';
        if (page === 'lab') return 'lab';
        if (page === 'radiology') return 'radiology';
        if (page === 'pharmacy') return 'pharmacist';
        if (page === 'dentist') return 'dentist';
        if (page === 'hr') return 'hr';
        if (page === 'warehouse') return 'warehouse';
        if (page === 'purchasing') return 'purchasing';
        if (page === 'callcenter') return 'callcenter';
        if (page === 'patient') return 'patient';
        try {
            const prof = typeof Auth !== 'undefined' && Auth.getCurrentProfile ? Auth.getCurrentProfile() : null;
            if (prof && prof.role) {
                if (prof.role.includes('reception')) return 'receptionist';
                if (prof.role.includes('callcenter')) return 'callcenter';
                if (prof.role === 'superadmin' || prof.role === 'branch_manager') return 'admin';
                if (SOP_GUIDES[prof.role]) return prof.role;
            }
        } catch (e) {}
        return 'receptionist';
    }

    const SOPWidget = {
        _currentKey: 'receptionist',
        _hiddenKey: 'alwagih_sop_fab_hidden_v1',

        _checkKey(roleKey) {
            return `alwagih_sop_checks_${roleKey}_v1`;
        },

        _getChecks(roleKey) {
            try { return JSON.parse(localStorage.getItem(this._checkKey(roleKey)) || '{}') || {}; } catch (e) { return {}; }
        },

        _toggleCheck(roleKey, idx) {
            const c = this._getChecks(roleKey);
            c[idx] = !c[idx];
            try { localStorage.setItem(this._checkKey(roleKey), JSON.stringify(c)); } catch (e) {}
            this.renderSteps(roleKey);
        },

        _resetChecks(roleKey) {
            try { localStorage.removeItem(this._checkKey(roleKey)); } catch (e) {}
            this.renderSteps(roleKey);
        },

        init() {
            const run = () => this.mount();
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
            else run();
        },

        mount() {
            if (document.getElementById('alwagih-floating-chatbot-container')) return;
            const path = (window.location.pathname || '').toLowerCase();
            if (path.includes('/dashboards/queue')) return;

            this._currentKey = detectRoleKey();
            const isHiddenFab = localStorage.getItem(this._hiddenKey) === 'true';

            const container = document.createElement('div');
            container.id = 'alwagih-floating-chatbot-container';
            container.className = 'fixed bottom-4 left-4 z-40 font-sans';
            container.dir = 'rtl';

            container.innerHTML = `
                <!-- نافذة تعليمات التشغيل المرتبة -->
                <div id="alwagih-sop-window" class="hidden flex flex-col w-[360px] sm:w-[420px] max-w-[94vw] h-[540px] max-h-[84vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden mb-3">
                    <div class="p-4 bg-gradient-to-l from-slate-900 via-indigo-900 to-teal-800 text-white flex items-center justify-between gap-2 shrink-0">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span id="alwagih-sop-icon" class="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center text-lg shrink-0">📖</span>
                            <div class="min-w-0">
                                <h4 id="alwagih-sop-title" class="text-xs font-black leading-tight truncate">تعليمات التشغيل المرتبة</h4>
                                <p class="text-[10px] text-sky-200 mt-0.5">خطوات العمل اليومية بالترتيب (1 ← 2 ← 3)</p>
                            </div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="window.AlWagihSOP.printGuide()" title="طباعة ورقة تعليمات التشغيل" class="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold">🖨️ طباعة</button>
                            <button type="button" onclick="window.AlWagihSOP.toggle(false)" class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-xs font-bold">✕</button>
                        </div>
                    </div>

                    <!-- اختيار دور المستخدم (للتدريب والمراجعة) -->
                    <div class="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                        <select id="alwagih-sop-role-select" onchange="window.AlWagihSOP.switchRole(this.value)" class="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100">
                            ${Object.keys(ROLE_LABELS).map(k => `<option value="${k}" ${k === this._currentKey ? 'selected' : ''}>${ROLE_LABELS[k]}</option>`).join('')}
                        </select>
                        <button type="button" onclick="window.AlWagihSOP._resetChecks(window.AlWagihSOP._currentKey)" class="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold" title="إعادة تعيين علامات الإنجاز">↺ تصفير</button>
                    </div>

                    <!-- خطوات التشغيل المرتبة -->
                    <div id="alwagih-sop-steps-body" class="flex-1 p-3.5 space-y-2.5 overflow-y-auto text-xs bg-white dark:bg-slate-900"></div>

                    <!-- تذييل مختصر -->
                    <div class="px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 shrink-0">
                        <span id="alwagih-sop-progress">0 / 0 خطوات منجزة</span>
                        <button type="button" onclick="window.AlWagihSOP.hideFab()" class="text-rose-500 hover:underline font-bold">إخفاء الزر العائم</button>
                    </div>
                </div>

                <!-- زر عائم أنيق لتعليمات التشغيل -->
                <div id="alwagih-sop-fab-wrap" class="${isHiddenFab ? 'hidden' : 'flex'} items-center gap-1.5">
                    <button type="button" id="alwagih-chatbot-toggle-btn" onclick="window.AlWagihSOP.toggle()" class="btn-press flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-black text-xs shadow-lg border border-slate-700/60 transition">
                        <span class="text-sm">📖</span>
                        <span>تعليمات التشغيل</span>
                    </button>
                    <button type="button" onclick="window.AlWagihSOP.hideFab()" title="إخفاء الزر (يمكنك فتحه من قائمة صلاحياتي وأدواتي)" class="w-7 h-7 rounded-full bg-white/90 dark:bg-slate-800 text-slate-500 hover:text-rose-600 shadow border border-slate-200 dark:border-slate-700 text-[10px] font-bold flex items-center justify-center">✕</button>
                </div>
            `;

            document.body.appendChild(container);
            this.renderSteps(this._currentKey);
        },

        switchRole(roleKey) {
            this._currentKey = SOP_GUIDES[roleKey] ? roleKey : 'receptionist';
            const sel = document.getElementById('alwagih-sop-role-select');
            if (sel) sel.value = this._currentKey;
            this.renderSteps(this._currentKey);
        },

        renderSteps(roleKey) {
            const guide = SOP_GUIDES[roleKey] || SOP_GUIDES.receptionist;
            const checks = this._getChecks(roleKey);
            const iconEl = document.getElementById('alwagih-sop-icon');
            const titleEl = document.getElementById('alwagih-sop-title');
            const bodyEl = document.getElementById('alwagih-sop-steps-body');
            const progEl = document.getElementById('alwagih-sop-progress');

            if (iconEl) iconEl.textContent = guide.icon;
            if (titleEl) titleEl.textContent = guide.title;

            let doneCount = 0;
            if (bodyEl) {
                bodyEl.innerHTML = guide.steps.map((st, idx) => {
                    const checked = Boolean(checks[idx]);
                    if (checked) doneCount++;
                    return `
                        <div onclick="window.AlWagihSOP._toggleCheck('${roleKey}', ${idx})" class="cursor-pointer p-3 rounded-2xl border transition ${checked ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800' : 'bg-slate-50/80 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 hover:border-indigo-300'}">
                            <div class="flex items-start gap-2.5">
                                <span class="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-black ${checked ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'}">${checked ? '✓' : (idx + 1)}</span>
                                <div class="min-w-0 flex-1">
                                    <div class="font-black text-slate-900 dark:text-white ${checked ? 'line-through opacity-75' : ''}">${st.title}</div>
                                    <p class="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">${st.desc}</p>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
            if (progEl) progEl.textContent = `تمت مراجعة ${doneCount} من ${guide.steps.length} خطوات`;
        },

        toggle(forceState) {
            if (!document.getElementById('alwagih-floating-chatbot-container')) this.mount();
            const win = document.getElementById('alwagih-sop-window');
            if (!win) return;
            const shouldOpen = typeof forceState === 'boolean' ? forceState : win.classList.contains('hidden');
            win.classList.toggle('hidden', !shouldOpen);
            if (shouldOpen) {
                this.renderSteps(this._currentKey);
            }
        },

        openForCurrentRole() {
            if (!document.getElementById('alwagih-floating-chatbot-container')) this.mount();
            const fab = document.getElementById('alwagih-sop-fab-wrap');
            if (fab) { fab.classList.remove('hidden'); fab.classList.add('flex'); }
            try { localStorage.setItem(this._hiddenKey, 'false'); } catch (e) {}
            this.switchRole(detectRoleKey());
            this.toggle(true);
        },

        hideFab() {
            const fab = document.getElementById('alwagih-sop-fab-wrap');
            const win = document.getElementById('alwagih-sop-window');
            if (win) win.classList.add('hidden');
            if (fab) { fab.classList.add('hidden'); fab.classList.remove('flex'); }
            try { localStorage.setItem(this._hiddenKey, 'true'); } catch (e) {}
            if (typeof Utils !== 'undefined') Utils.showToast('📖 تم إخفاء زر تعليمات التشغيل — يمكنك فتحه أي وقت من «🧭 صلاحياتي وأدواتي»', 'info');
        },

        printGuide() {
            const guide = SOP_GUIDES[this._currentKey] || SOP_GUIDES.receptionist;
            const hdr = (typeof CenterBranding !== 'undefined' && CenterBranding.buildPrintHeaderHTML)
                ? CenterBranding.buildPrintHeaderHTML(guide.title, 'دليل خطوات التشغيل اليومية المرتبة (SOP)')
                : `<h2 style="text-align:center;">${guide.icon} ${guide.title}</h2>`;
            const html = `
                ${hdr}
                <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;">
                    ${guide.steps.map((st, idx) => `
                        <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:10px 14px;background:#f8fafc;">
                            <div style="font-weight:900;font-size:13px;color:#0f172a;margin-bottom:4px;">الخطوة ${idx + 1}: ${st.title}</div>
                            <div style="font-size:12px;color:#334155;line-height:1.7;">${st.desc}</div>
                        </div>
                    `).join('')}
                </div>
            `;
            if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
                Utils.openPrintPreview(guide.title, html);
            }
        }
    };

    window.AlWagihSOP = SOPWidget;
    window.AlWagihChatbot = SOPWidget;
    SOPWidget.init();
})();
