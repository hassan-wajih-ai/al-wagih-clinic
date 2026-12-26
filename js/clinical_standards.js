/**
 * محرك المعايير الطبية والجدولة الذكية للخليج والأسواق الدولية (Clinical Standards Engine v4.16)
 * يشمل:
 * 1. التكويد الطبي القياسي ICD-10-CM/AM للتشخيص + أكواد الخدمات CPT/SBS (متوافق مع نفيس NPHIES وملفي ونابض وتأمينات الخليج)
 * 2. إقرارات موافقة المريض بالتوقيع الإلكتروني الحي (HTML5 Canvas Touch/Mouse Digital Consent) ثنائية اللغة + طباعة A4 رسمية
 * 3. محرك المواعيد الزمنية الذكي للطبيب (Time Slots 15/20/30/45/60 دقيقة) + مانع تضارب الحجوزات التلقائي (Zero Double-Booking Guard)
 */

const ClinicalStandards = {
    CONSENTS_KEY: 'alwagih_digital_consents_v1',
    SLOT_CFG_KEY: 'alwagih_time_slot_config_v1',

    // =========================================================================
    // 1. قاموس التكويد الطبي القياسي ICD-10 (أكثر 60 تشخيصاً استخداماً في العيادات والمراكز)
    // =========================================================================
    ICD10_CATALOG: [
        // عظام وعلاج طبيعي وتأهيل
        { code: 'M54.5', ar: 'ألم أسفل الظهر (Low Back Pain)', en: 'Low back pain', cat: 'عظام وعلاج طبيعي' },
        { code: 'M54.2', ar: 'ألم الفقرات العنقية (الرقبة)', en: 'Cervicalgia (Neck pain)', cat: 'عظام وعلاج طبيعي' },
        { code: 'M51.26', ar: 'انزلاق غضروفي قطني', en: 'Lumbar intervertebral disc displacement', cat: 'عظام وعلاج طبيعي' },
        { code: 'M50.20', ar: 'انزلاق غضروفي عنقي', en: 'Cervical disc displacement', cat: 'عظام وعلاج طبيعي' },
        { code: 'M54.3', ar: 'عرق النسا (التهاب العصب الوركي)', en: 'Sciatica', cat: 'عظام وعلاج طبيعي' },
        { code: 'M17.9', ar: 'خشونة مفصل الركبة', en: 'Osteoarthritis of knee, unspecified', cat: 'عظام وعلاج طبيعي' },
        { code: 'M75.1', ar: 'تمزق/التهاب أوتار الكتف (Rotator Cuff)', en: 'Rotator cuff tear or rupture', cat: 'عظام وعلاج طبيعي' },
        { code: 'M75.0', ar: 'تيبّس الكتف المتجمد (Frozen Shoulder)', en: 'Adhesive capsulitis of shoulder', cat: 'عظام وعلاج طبيعي' },
        { code: 'M77.1', ar: 'التهاب مرفق التنس (Tennis Elbow)', en: 'Lateral epicondylitis', cat: 'عظام وعلاج طبيعي' },
        { code: 'M72.2', ar: 'التهاب اللفافة الأخمصية (شوكة كعب القدم)', en: 'Plantar fascial fibromatosis', cat: 'عظام وعلاج طبيعي' },
        { code: 'S83.5', ar: 'إصابة/تمزق الرباط الصليبي للركبة', en: 'Sprain of cruciate ligament of knee', cat: 'عظام وعلاج طبيعي' },
        { code: 'S93.4', ar: 'التواء الكاحل', en: 'Sprain of ankle', cat: 'عظام وعلاج طبيعي' },
        { code: 'M25.56', ar: 'ألم مفصل الركبة', en: 'Pain in knee', cat: 'عظام وعلاج طبيعي' },
        { code: 'M62.83', ar: 'تشنج عضلي حاد', en: 'Muscle spasm', cat: 'عظام وعلاج طبيعي' },
        { code: 'Z96.65', ar: 'تأهيل ما بعد تغيير مفصل الركبة', en: 'Post knee joint replacement rehabilitation', cat: 'عظام وعلاج طبيعي' },
        // باطنة وقلب وغدد
        { code: 'I10', ar: 'ارتفاع ضغط الدم الأساسي', en: 'Essential (primary) hypertension', cat: 'باطنة وقلب' },
        { code: 'E11.9', ar: 'السكري من النوع الثاني بدون مضاعفات', en: 'Type 2 diabetes mellitus without complications', cat: 'باطنة وقلب' },
        { code: 'E10.9', ar: 'السكري من النوع الأول', en: 'Type 1 diabetes mellitus without complications', cat: 'باطنة وقلب' },
        { code: 'E03.9', ar: 'قصور الغدة الدرقية', en: 'Hypothyroidism, unspecified', cat: 'باطنة وقلب' },
        { code: 'E78.5', ar: 'ارتفاع دهون وكوليسترول الدم', en: 'Hyperlipidemia, unspecified', cat: 'باطنة وقلب' },
        { code: 'E55.9', ar: 'نقص فيتامين د (Vitamin D Deficiency)', en: 'Vitamin D deficiency, unspecified', cat: 'باطنة وقلب' },
        { code: 'D50.9', ar: 'أنيميا نقص الحديد', en: 'Iron deficiency anemia, unspecified', cat: 'باطنة وقلب' },
        { code: 'K21.9', ar: 'ارتجاع المريء (GERD)', en: 'Gastro-esophageal reflux disease', cat: 'باطنة وقلب' },
        { code: 'K29.7', ar: 'التهاب المعدة', en: 'Gastritis, unspecified', cat: 'باطنة وقلب' },
        { code: 'K58.9', ar: 'متلازمة القولون العصبي (IBS)', en: 'Irritable bowel syndrome', cat: 'باطنة وقلب' },
        { code: 'J06.9', ar: 'التهاب حاد بالجهاز التنفسي العلوي (نزلة برد)', en: 'Acute upper respiratory infection', cat: 'باطنة وصدر' },
        { code: 'J20.9', ar: 'التهاب شعبي حاد', en: 'Acute bronchitis, unspecified', cat: 'باطنة وصدر' },
        { code: 'J45.9', ar: 'ربو شعبي / حساسية صدر', en: 'Asthma, unspecified', cat: 'باطنة وصدر' },
        { code: 'I20.9', ar: 'ذبحة صدرية مستقرة / ألم صدري', en: 'Angina pectoris, unspecified', cat: 'باطنة وقلب' },
        { code: 'I48.91', ar: 'رجفان أذيني', en: 'Unspecified atrial fibrillation', cat: 'باطنة وقلب' },
        { code: 'N39.0', ar: 'التهاب المسالك البولية (UTI)', en: 'Urinary tract infection', cat: 'باطنة ومسالك' },
        // أطفال وأنف وأذن وعين
        { code: 'J03.9', ar: 'التهاب اللوزتين الحاد', en: 'Acute tonsillitis, unspecified', cat: 'أطفال وأنف وأذن' },
        { code: 'H66.9', ar: 'التهاب الأذن الوسطى', en: 'Otitis media, unspecified', cat: 'أطفال وأنف وأذن' },
        { code: 'A09', ar: 'نزلة معوية وإسهال حاد', en: 'Infectious gastroenteritis and colitis', cat: 'أطفال وأنف وأذن' },
        { code: 'J30.9', ar: 'حساسية الأنف والجيوب الأنفية', en: 'Allergic rhinitis, unspecified', cat: 'أطفال وأنف وأذن' },
        { code: 'J01.9', ar: 'التهاب الجيوب الأنفية الحاد', en: 'Acute sinusitis, unspecified', cat: 'أطفال وأنف وأذن' },
        { code: 'H10.9', ar: 'التهاب ملتحمة العين (رمد)', en: 'Unspecified conjunctivitis', cat: 'عيون' },
        { code: 'H52.1', ar: 'قصر النظر (Myopia)', en: 'Myopia', cat: 'عيون' },
        // مخ وأعصاب
        { code: 'G43.9', ar: 'الصداع النصفي (الشقيقة)', en: 'Migraine, unspecified', cat: 'مخ وأعصاب' },
        { code: 'G44.2', ar: 'صداع توتري', en: 'Tension-type headache', cat: 'مخ وأعصاب' },
        { code: 'G56.0', ar: 'متلازمة النفق الرسغي (Carpal Tunnel)', en: 'Carpal tunnel syndrome', cat: 'مخ وأعصاب' },
        { code: 'G51.0', ar: 'شلل العصب السابع (Bell Palsy)', en: 'Bell palsy', cat: 'مخ وأعصاب' },
        { code: 'I69.3', ar: 'تأهيل ما بعد الجلطة الدماغية', en: 'Sequelae of cerebral infarction', cat: 'مخ وأعصاب' },
        // أسنان
        { code: 'K02.9', ar: 'تسوس الأسنان', en: 'Dental caries, unspecified', cat: 'أسنان' },
        { code: 'K04.0', ar: 'التهاب عصب السن (Pulpitis)', en: 'Pulpitis', cat: 'أسنان' },
        { code: 'K05.1', ar: 'التهاب اللثة المزمن', en: 'Chronic gingivitis', cat: 'أسنان' },
        { code: 'K04.7', ar: 'خراج جذور الأسنان', en: 'Periapical abscess without sinus', cat: 'أسنان' },
        { code: 'K01.1', ar: 'ضرس عقل مدفون', en: 'Impacted teeth', cat: 'أسنان' },
        // جلدية وتجميل
        { code: 'L70.0', ar: 'حب الشباب (Acne Vulgaris)', en: 'Acne vulgaris', cat: 'جلدية' },
        { code: 'L20.9', ar: 'إكزيما / التهاب الجلد التأتبي', en: 'Atopic dermatitis, unspecified', cat: 'جلدية' },
        { code: 'L40.0', ar: 'الصدفية', en: 'Psoriasis vulgaris', cat: 'جلدية' },
        { code: 'L65.9', ar: 'تساقط الشعر', en: 'Nonscarring hair loss, unspecified', cat: 'جلدية' },
        // نساء وتوليد
        { code: 'Z34.9', ar: 'متابعة حمل طبيعي', en: 'Encounter for supervision of normal pregnancy', cat: 'نساء وتوليد' },
        { code: 'N92.6', ar: 'اضطراب الدورة الشهرية', en: 'Irregular menstruation, unspecified', cat: 'نساء وتوليد' },
        { code: 'E28.2', ar: 'تكيس المبايض (PCOS)', en: 'Polycystic ovarian syndrome', cat: 'نساء وتوليد' },
        // فحص عام
        { code: 'Z00.00', ar: 'فحص طبي عام دوري للبالغين', en: 'General adult medical examination', cat: 'فحص عام' },
        { code: 'Z01.89', ar: 'فحص ومتابعة طبية خاصة', en: 'Encounter for other specified special examinations', cat: 'فحص عام' },
        { code: 'R51.9', ar: 'صداع غير محدد', en: 'Headache, unspecified', cat: 'فحص عام' },
        { code: 'R50.9', ar: 'ارتفاع درجة الحرارة (حمى)', en: 'Fever, unspecified', cat: 'فحص عام' },
        { code: 'R53.83', ar: 'إرهاق ووهن عام', en: 'Other fatigue', cat: 'فحص عام' }
    ],

    // أكواد الخدمات الطبية القياسية CPT / SBS (مطلوبة للتأمين الصحي في الخليج)
    CPT_CATALOG: [
        { code: '99203', ar: 'كشف طبي جديد (مريض جديد)', en: 'Office/Outpatient Visit — New Patient' },
        { code: '99213', ar: 'كشف متابعة وإعادة فحص', en: 'Office/Outpatient Visit — Follow-up' },
        { code: '99243', ar: 'كشف استشاري متخصص', en: 'Specialist Consultation' },
        { code: '97110', ar: 'جلسة تمارين علاجية وتأهيل حركي', en: 'Therapeutic Exercises (15-30 min)' },
        { code: '97140', ar: 'جلسة علاج يدوي وتعبئة مفاصل', en: 'Manual Therapy Techniques' },
        { code: '97014', ar: 'جلسة تنبيه كهربائي للعضلات', en: 'Electrical Stimulation Therapy' },
        { code: '97035', ar: 'جلسة موجات فوق صوتية علاجية', en: 'Ultrasound Therapy' },
        { code: '97039', ar: 'جلسة ليزر علاجي / موجات تصادمية', en: 'Laser / Shockwave Modality' },
        { code: '93000', ar: 'تخطيط قلب كهربائي (ECG)', en: 'Electrocardiogram (Routine ECG)' },
        { code: '85025', ar: 'تحليل صورة دم كاملة (CBC)', en: 'Complete Blood Count (CBC)' },
        { code: '80053', ar: 'باقة وظائف كبد وكلى وأملاح', en: 'Comprehensive Metabolic Panel' },
        { code: '71046', ar: 'أشعة سينية على الصدر (X-Ray)', en: 'Radiologic Exam, Chest (2 views)' },
        { code: '72148', ar: 'رنين مغناطيسي فقرات قطنية (MRI)', en: 'MRI Lumbar Spine without contrast' },
        { code: 'D0120', ar: 'كشف وفحص أسنان دوري', en: 'Periodic Oral Evaluation' },
        { code: 'D3310', ar: 'علاج جذور وعصب الأسنان', en: 'Endodontic Therapy (Root Canal)' }
    ],

    // =========================================================================
    // 2. قوالب إقرارات موافقة المريض ثنائية اللغة (Digital Consent Templates)
    // =========================================================================
    CONSENT_TEMPLATES: {
        general: {
            key: 'general',
            titleAr: 'إقرار موافقة على الكشف والعلاج الطبي',
            titleEn: 'General Medical Examination & Treatment Consent',
            bodyAr: 'أقر أنا الموقع أدناه بموافقتي الكاملة والطوعية على إجراء الكشف الطبي والفحوصات التشخيصية والخطة العلاجية المقررة من قبل الطبيب المعالج بمركزنا، وقد تم شرح طبيعة الحالة والخيارات العلاجية المتاحة والإجابة على كافة استفساراتي بوضوح تام، كما ألتزم بالإفصاح الكامل عن أي أمراض مزمنة أو حساسية دوائية.',
            bodyEn: 'I, the undersigned, hereby give my full and voluntary consent to undergo medical examination, diagnostic investigations, and prescribed treatment by the attending physician. The nature of my condition, treatment options, and potential risks have been clearly explained to me, and I confirm accurate disclosure of my medical history and allergies.'
        },
        physio: {
            key: 'physio',
            titleAr: 'إقرار موافقة على جلسات العلاج الطبيعي والتأهيل',
            titleEn: 'Physiotherapy & Rehabilitation Sessions Consent',
            bodyAr: 'أوافق على تلقي جلسات العلاج الطبيعي والتأهيل (بما يشمل العلاج اليدوي، التمارين العلاجية، الليزر، الموجات التصادمية أو التنبيه الكهربائي حسب الخطة الطبية). وقد تم توضيح موانع الاستعمال (مثل الحمل أو وجود أجهزة تنظيم ضربات القلب أو شرائح معدنية) وألتزم بإبلاغ الأخصائي فور الشعور بأي ألم غير معتاد.',
            bodyEn: 'I consent to receive physiotherapy and rehabilitation sessions (including manual therapy, therapeutic exercise, laser, shockwave, or electrotherapy as prescribed). Contraindications (such as pregnancy, pacemakers, or metal implants) have been reviewed with me, and I will notify the therapist immediately of any unusual discomfort.'
        },
        procedure: {
            key: 'procedure',
            titleAr: 'إقرار موافقة على إجراء تداخلي / جراحي بسيط / أسنان',
            titleEn: 'Invasive / Minor Surgical / Dental Procedure Consent',
            bodyAr: 'أقر بموافقتي المستنيرة على إجراء التدخل الطبي/الجراحي أو علاج الأسنان الموضح أعلاه تحت التخدير الموضعي إن لزم الأمر. وقد قام الطبيب بشرح خطوات الإجراء والنتائج المتوقعة والمضاعفات المحتملة والبدائل العلاجية وتعليمات ما بعد الإجراء.',
            bodyEn: 'I give my informed consent to perform the above-specified medical, minor surgical, or dental procedure under local anesthesia if required. The physician has explained the procedure steps, expected outcomes, potential risks/complications, alternatives, and post-procedure care instructions.'
        },
        radiology: {
            key: 'radiology',
            titleAr: 'إقرار موافقة على فحص الأشعة التشخيصية / الصبغة',
            titleEn: 'Diagnostic Radiology / Contrast Imaging Consent',
            bodyAr: 'أوافق على إجراء فحص الأشعة التشخيصية المطلوب، وأؤكد عدم وجود حمل (للسيدات) أو حساسية معروفة تجاه الصبغات الطبية أو قصور كلوي حاد، وقد تم شرح خطوات الفحص وتعليمات السلامة الإشعاعية.',
            bodyEn: 'I consent to undergo the requested diagnostic imaging examination. I confirm no known pregnancy (if applicable), contrast media allergy, or severe renal impairment, and I acknowledge receiving radiation safety instructions.'
        },
        custom: {
            key: 'custom',
            titleAr: 'إقرار موافقة طبية مخصص',
            titleEn: 'Custom Medical Consent Form',
            bodyAr: 'أقر أنا الموقع أدناه بموافقتي على الإجراء الطبي الموضح وتفهمي الكامل للتعليمات والشروط الطبية والمالية الخاصة بالمركز.',
            bodyEn: 'I, the undersigned, hereby consent to the specified medical procedure and acknowledge full understanding of the clinical and financial terms.'
        }
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    _norm(s) {
        return String(s || '')
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .toLowerCase()
            .trim();
    },

    searchIcd10(query = '', limit = 12) {
        const q = this._norm(query);
        if (!q) return this.ICD10_CATALOG.slice(0, limit);
        return this.ICD10_CATALOG.filter(item =>
            item.code.toLowerCase().includes(q) ||
            this._norm(item.ar).includes(q) ||
            item.en.toLowerCase().includes(q) ||
            this._norm(item.cat).includes(q)
        ).slice(0, limit);
    },

    searchCpt(query = '', limit = 12) {
        const q = this._norm(query);
        if (!q) return this.CPT_CATALOG.slice(0, limit);
        return this.CPT_CATALOG.filter(item =>
            item.code.toLowerCase().includes(q) ||
            this._norm(item.ar).includes(q) ||
            item.en.toLowerCase().includes(q)
        ).slice(0, limit);
    },

    // =========================================================================
    // نافذة دليل ICD-10 و CPT التفاعلي
    // =========================================================================
    _icdOnSelect: null,
    _icdTab: 'icd10',

    openIcd10Modal(onSelectCallback = null, initialTab = 'icd10') {
        this._icdOnSelect = typeof onSelectCallback === 'function' ? onSelectCallback : null;
        this._icdTab = initialTab === 'cpt' ? 'cpt' : 'icd10';
        document.getElementById('alwagih-icd10-modal')?.remove();

        const m = document.createElement('div');
        m.id = 'alwagih-icd10-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 border-2 border-purple-300 dark:border-purple-800 shadow-2xl flex flex-col max-h-[90vh] text-xs text-slate-800 dark:text-slate-100 space-y-3">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow">🩺</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">دليل التكويد الطبي القياسي (ICD-10 & CPT/SBS) — متوافق مع تأمينات الخليج</h3>
                            <p class="text-[11px] text-slate-500">ابحث بالكود أو بالعربي أو بالإنجليزي لإدراج التشخيص المعتمد (NPHIES / Malaffi / Insurance)</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-icd10-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" id="icd-tab-icd10" onclick="ClinicalStandards._icdTab='icd10'; ClinicalStandards._renderIcdModalList();" class="btn-press px-3.5 py-2 rounded-xl font-black">🧬 أكواد التشخيص (ICD-10)</button>
                    <button type="button" id="icd-tab-cpt" onclick="ClinicalStandards._icdTab='cpt'; ClinicalStandards._renderIcdModalList();" class="btn-press px-3.5 py-2 rounded-xl font-black">🏷️ أكواد الخدمات الطبية (CPT / SBS)</button>
                    <input type="text" id="icd-modal-search" oninput="ClinicalStandards._renderIcdModalList()" placeholder="🔍 ابحث مثلاً: M54.5 أو ضغط أو سكري أو غضروف أو Diabetes أو 97110..." class="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-slate-50 dark:bg-slate-950 font-bold">
                </div>

                <div id="icd-modal-list" class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderIcdModalList();
        setTimeout(() => document.getElementById('icd-modal-search')?.focus(), 60);
    },

    _renderIcdModalList() {
        const t1 = document.getElementById('icd-tab-icd10');
        const t2 = document.getElementById('icd-tab-cpt');
        if (t1 && t2) {
            t1.className = this._icdTab === 'icd10' ? 'btn-press px-3.5 py-2 rounded-xl font-black bg-purple-600 text-white shadow' : 'btn-press px-3.5 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
            t2.className = this._icdTab === 'cpt' ? 'btn-press px-3.5 py-2 rounded-xl font-black bg-teal-600 text-white shadow' : 'btn-press px-3.5 py-2 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
        }
        const q = document.getElementById('icd-modal-search')?.value || '';
        const list = this._icdTab === 'icd10' ? this.searchIcd10(q, 60) : this.searchCpt(q, 40);
        const box = document.getElementById('icd-modal-list');
        if (!box) return;

        if (list.length === 0) {
            box.innerHTML = `<div class="p-8 text-center text-slate-400">لا توجد نتائج مطابقة للبحث</div>`;
            return;
        }
        box.innerHTML = list.map(item => `
            <div class="p-3 hover:bg-purple-50/70 dark:hover:bg-purple-950/30 flex flex-wrap items-center justify-between gap-2 transition">
                <div class="flex items-center gap-2.5 flex-wrap">
                    <span class="px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-mono font-black text-xs border border-purple-200 dark:border-purple-800">${item.code}</span>
                    <div>
                        <div class="font-black text-slate-900 dark:text-white">${item.ar}</div>
                        <div class="text-[11px] text-slate-500 font-mono" dir="ltr">${item.en}${item.cat ? ` • [${item.cat}]` : ''}</div>
                    </div>
                </div>
                <button type="button" onclick="ClinicalStandards._pickCodeFromModal('${item.code}', '${this._icdTab}')" class="btn-press px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-[11px]">
                    ${this._icdOnSelect ? '➕ إدراج بالتشخيص' : '📋 نسخ الكود'}
                </button>
            </div>
        `).join('');
    },

    _pickCodeFromModal(code, tab) {
        const list = tab === 'cpt' ? this.CPT_CATALOG : this.ICD10_CATALOG;
        const item = list.find(x => x.code === code);
        if (!item) return;
        if (this._icdOnSelect) {
            this._icdOnSelect(item);
            document.getElementById('alwagih-icd10-modal')?.remove();
        } else {
            const text = `[${item.code}] ${item.ar} — ${item.en}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).catch(() => {});
            }
            if (typeof Utils !== 'undefined') Utils.showToast(`📋 تم نسخ الكود القياسي: ${item.code} (${item.ar})`, 'success');
        }
    },

    // =========================================================================
    // 3. إقرارات موافقة المريض بالتوقيع الإلكتروني (Digital Consent Canvas)
    // =========================================================================
    getConsents() {
        try {
            const raw = localStorage.getItem(this._k(this.CONSENTS_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (e) {}
        return [];
    },

    saveConsents(list) {
        try { localStorage.setItem(this._k(this.CONSENTS_KEY), JSON.stringify(list)); } catch (e) {}
        return list;
    },

    _sigHasInk: false,
    _consentTab: 'new',

    openConsentModal(ctx = {}) {
        document.getElementById('alwagih-digital-consent-modal')?.remove();
        this._sigHasInk = false;
        this._consentTab = ctx.initialTab === 'archive' ? 'archive' : 'new';

        const pName = ctx.patientName || '';
        const pId = ctx.patientId || '';
        const pPhone = ctx.patientPhone || '';
        const docName = ctx.doctorName || '';
        const procName = ctx.procedureName || '';
        const tplKey = ctx.templateKey || 'general';
        const tpl = this.CONSENT_TEMPLATES[tplKey] || this.CONSENT_TEMPLATES.general;

        const m = document.createElement('div');
        m.id = 'alwagih-digital-consent-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 border-2 border-teal-300 dark:border-teal-800 shadow-2xl flex flex-col max-h-[94vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center text-xl shadow">✍️</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">إقرار موافقة المريض بالتوقيع الإلكتروني (Digital Consent Form — AR / EN)</h3>
                            <p class="text-[11px] text-slate-500">توقيع فوري بالماوس أو اللمس (تابلت الاستقبال) مع أرشفة دائمة وطباعة رسمية ثنائية اللغة A4</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" id="dc-tab-new" onclick="ClinicalStandards._switchConsentTab('new')" class="btn-press px-3 py-1.5 rounded-xl font-black">✍️ توقيع إقرار جديد</button>
                        <button type="button" id="dc-tab-archive" onclick="ClinicalStandards._switchConsentTab('archive')" class="btn-press px-3 py-1.5 rounded-xl font-black">📂 أرشيف الإقرارات (${this.getConsents().length})</button>
                        <button type="button" onclick="document.getElementById('alwagih-digital-consent-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                    </div>
                </div>

                <!-- تبويب إقرار جديد -->
                <div id="dc-panel-new" class="flex-1 overflow-y-auto space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">اسم المريض *</label>
                            <input type="text" id="dc-patient-name" value="${String(pName).replace(/"/g, '&quot;')}" placeholder="الاسم رباعي" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">رقم الهوية / الإقامة / الرقم القومي</label>
                            <input type="text" id="dc-national-id" dir="ltr" placeholder="National ID / Iqama" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">رقم الملف / الهاتف</label>
                            <input type="text" id="dc-patient-phone" dir="ltr" value="${String(pPhone || pId).replace(/"/g, '&quot;')}" placeholder="PID / Phone" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">نوع قالب الإقرار الطبي:</label>
                            <select id="dc-template-select" onchange="ClinicalStandards._applyConsentTemplate(this.value)" class="w-full px-3 py-2 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-950 font-bold">
                                ${Object.values(this.CONSENT_TEMPLATES).map(t => `<option value="${t.key}" ${t.key === tplKey ? 'selected' : ''}>${t.titleAr}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">الطبيب المعالج / المسؤول</label>
                            <input type="text" id="dc-doctor-name" value="${String(docName).replace(/"/g, '&quot;')}" placeholder="اسم الطبيب" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">الإجراء / الخدمة المطلوبة</label>
                            <input type="text" id="dc-procedure-name" value="${String(procName).replace(/"/g, '&quot;')}" placeholder="مثال: جلسات علاج طبيعي / خلع جراحي..." class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1 text-teal-800 dark:text-teal-300">نص الإقرار (عربي):</label>
                            <textarea id="dc-body-ar" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 leading-relaxed">${tpl.bodyAr}</textarea>
                        </div>
                        <div>
                            <label class="block font-bold mb-1 text-sky-800 dark:text-sky-300" dir="ltr">Consent Clause (English):</label>
                            <textarea id="dc-body-en" dir="ltr" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 leading-relaxed">${tpl.bodyEn}</textarea>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                        <div>
                            <label class="block font-bold mb-1">صفة الموقّع (Signer Role):</label>
                            <select id="dc-signer-role" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                                <option value="المريض نفسه / Patient">المريض نفسه / Patient</option>
                                <option value="ولي الأمر / Legal Guardian">ولي الأمر / Legal Guardian</option>
                                <option value="قريب مفوّض / Authorized Relative">قريب مفوّض / Authorized Relative</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">اسم الموقّع (إذا كان غير المريض):</label>
                            <input type="text" id="dc-signer-name" placeholder="يُترك فارغاً إذا كان المريض نفسه" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        </div>
                    </div>

                    <!-- لوحة التوقيع الإلكتروني باللمس والماوس -->
                    <div class="p-3 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border-2 border-dashed border-teal-400 dark:border-teal-700 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="font-black text-teal-900 dark:text-teal-200">✍️ مربع التوقيع الإلكتروني للمريض (ارسم التوقيع بالماوس أو بإصبعك على الشاشة):</span>
                            <button type="button" onclick="ClinicalStandards._clearSignaturePad()" class="btn-press px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-black text-[10px]">🧹 مسح وإعادة التوقيع</button>
                        </div>
                        <canvas id="dc-signature-canvas" width="760" height="160" class="w-full h-36 bg-white rounded-xl border border-slate-300 cursor-crosshair touch-none shadow-inner"></canvas>
                    </div>

                    <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" onclick="ClinicalStandards.saveSignedConsent(false)" class="btn-press px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black shadow">💾 حفظ وأرشفة الإقرار</button>
                        <button type="button" onclick="ClinicalStandards.saveSignedConsent(true)" class="btn-press px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black shadow">💾🖨️ حفظ وطباعة الإقرار A4 ثنائي اللغة</button>
                    </div>
                </div>

                <!-- تبويب أرشيف الإقرارات الموقّعة -->
                <div id="dc-panel-archive" class="hidden flex-1 overflow-y-auto space-y-2"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._initSignatureCanvas();
        this._switchConsentTab(this._consentTab);
    },

    _switchConsentTab(tab) {
        this._consentTab = tab === 'archive' ? 'archive' : 'new';
        const pNew = document.getElementById('dc-panel-new');
        const pArc = document.getElementById('dc-panel-archive');
        const bNew = document.getElementById('dc-tab-new');
        const bArc = document.getElementById('dc-tab-archive');
        if (pNew) pNew.classList.toggle('hidden', this._consentTab !== 'new');
        if (pArc) pArc.classList.toggle('hidden', this._consentTab !== 'archive');
        if (bNew) bNew.className = this._consentTab === 'new' ? 'btn-press px-3 py-1.5 rounded-xl font-black bg-teal-600 text-white shadow' : 'btn-press px-3 py-1.5 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
        if (bArc) {
            const cnt = this.getConsents().length;
            bArc.textContent = `📂 أرشيف الإقرارات (${cnt})`;
            bArc.className = this._consentTab === 'archive' ? 'btn-press px-3 py-1.5 rounded-xl font-black bg-indigo-600 text-white shadow' : 'btn-press px-3 py-1.5 rounded-xl font-bold bg-slate-100 dark:bg-slate-800';
        }
        if (this._consentTab === 'archive') this._renderConsentArchive();
    },

    _applyConsentTemplate(key) {
        const tpl = this.CONSENT_TEMPLATES[key] || this.CONSENT_TEMPLATES.general;
        const ar = document.getElementById('dc-body-ar');
        const en = document.getElementById('dc-body-en');
        if (ar) ar.value = tpl.bodyAr;
        if (en) en.value = tpl.bodyEn;
    },

    _initSignatureCanvas() {
        const canvas = document.getElementById('dc-signature-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        let drawing = false;
        const getPos = (e) => {
            const rect = canvas.getBoundingClientRect();
            const pt = e.touches ? e.touches[0] : e;
            return {
                x: (pt.clientX - rect.left) * (canvas.width / (rect.width || canvas.width)),
                y: (pt.clientY - rect.top) * (canvas.height / (rect.height || canvas.height))
            };
        };
        const start = (e) => {
            e.preventDefault();
            drawing = true;
            this._sigHasInk = true;
            const p = getPos(e);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
        };
        const move = (e) => {
            if (!drawing) return;
            e.preventDefault();
            const p = getPos(e);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
        };
        const end = () => { drawing = false; };

        canvas.addEventListener('mousedown', start);
        canvas.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);
        canvas.addEventListener('touchstart', start, { passive: false });
        canvas.addEventListener('touchmove', move, { passive: false });
        canvas.addEventListener('touchend', end);
    },

    _clearSignaturePad() {
        const canvas = document.getElementById('dc-signature-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        this._sigHasInk = false;
    },

    saveSignedConsent(printAfter = false, programmaticOverride = null) {
        const data = programmaticOverride || {
            patientName: document.getElementById('dc-patient-name')?.value?.trim() || '',
            nationalId: document.getElementById('dc-national-id')?.value?.trim() || '',
            patientPhone: document.getElementById('dc-patient-phone')?.value?.trim() || '',
            templateKey: document.getElementById('dc-template-select')?.value || 'general',
            doctorName: document.getElementById('dc-doctor-name')?.value?.trim() || '',
            procedureName: document.getElementById('dc-procedure-name')?.value?.trim() || '',
            bodyAr: document.getElementById('dc-body-ar')?.value?.trim() || '',
            bodyEn: document.getElementById('dc-body-en')?.value?.trim() || '',
            signerRole: document.getElementById('dc-signer-role')?.value || 'المريض نفسه / Patient',
            signerName: document.getElementById('dc-signer-name')?.value?.trim() || ''
        };

        if (!data.patientName) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ يرجى إدخال اسم المريض أولاً', 'warning');
            return null;
        }
        if (!programmaticOverride && !this._sigHasInk) {
            if (typeof Utils !== 'undefined') Utils.showToast('✍️ يرجى رسم توقيع المريض داخل المربع أولاً', 'warning');
            return null;
        }

        const canvas = document.getElementById('dc-signature-canvas');
        const sigDataUrl = (programmaticOverride && programmaticOverride.signatureDataUrl)
            || (canvas ? canvas.toDataURL('image/png') : '');
        const tpl = this.CONSENT_TEMPLATES[data.templateKey] || this.CONSENT_TEMPLATES.general;
        const now = new Date();
        const verifyHash = 'CNS-' + now.getTime().toString(36).toUpperCase() + '-' + Math.floor(1000 + Math.random() * 9000);

        const rec = {
            id: 'cns_' + Date.now(),
            verifyCode: verifyHash,
            signedAt: now.toISOString(),
            signedDate: now.toISOString().split('T')[0],
            patientName: data.patientName,
            nationalId: data.nationalId || '—',
            patientPhone: data.patientPhone || '—',
            doctorName: data.doctorName || '—',
            procedureName: data.procedureName || tpl.titleAr,
            titleAr: tpl.titleAr,
            titleEn: tpl.titleEn,
            bodyAr: data.bodyAr || tpl.bodyAr,
            bodyEn: data.bodyEn || tpl.bodyEn,
            signerRole: data.signerRole || 'المريض نفسه / Patient',
            signerName: data.signerName || data.patientName,
            signatureDataUrl: sigDataUrl
        };

        const list = this.getConsents();
        list.unshift(rec);
        this.saveConsents(list);

        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'digital_consent_signed',
                entity: 'consent',
                entityId: rec.verifyCode,
                summary: `توقيع إقرار موافقة إلكتروني (${rec.titleAr}) للمريض: ${rec.patientName} — كود التحقق: ${rec.verifyCode}`
            });
        }
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم حفظ وأرشفة الإقرار الموقّع بنجاح (${rec.verifyCode})`, 'success');
        }
        if (printAfter) {
            this.printSignedConsent(rec.id);
        } else {
            this._switchConsentTab('archive');
        }
        return rec;
    },

    deleteConsent(id) {
        const next = this.getConsents().filter(c => c.id !== id);
        this.saveConsents(next);
        this._renderConsentArchive();
        return next;
    },

    _renderConsentArchive() {
        const box = document.getElementById('dc-panel-archive');
        if (!box) return;
        const list = this.getConsents();
        if (list.length === 0) {
            box.innerHTML = `<div class="p-8 text-center text-slate-400 rounded-2xl border border-dashed border-slate-300">لا توجد إقرارات موقّعة محفوظة بعد</div>`;
            return;
        }
        box.innerHTML = list.map(c => `
            <div class="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    ${c.signatureDataUrl ? `<img src="${c.signatureDataUrl}" alt="sig" class="w-20 h-10 object-contain bg-white rounded-lg border border-slate-200 p-0.5">` : ''}
                    <div>
                        <div class="font-black text-slate-900 dark:text-white">${c.patientName} <span class="font-mono text-[10px] text-teal-700">(${c.verifyCode})</span></div>
                        <div class="text-[11px] text-slate-600 dark:text-slate-400">${c.titleAr} • ${c.procedureName} • الطبيب: ${c.doctorName}</div>
                        <div class="text-[10px] text-slate-400 font-mono">التوقيع: ${c.signedDate} • الهوية: ${c.nationalId}</div>
                    </div>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="ClinicalStandards.printSignedConsent('${c.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px]">🖨️ طباعة A4</button>
                    <button type="button" onclick="ClinicalStandards.deleteConsent('${c.id}')" class="btn-press px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-black text-[11px]">🗑️</button>
                </div>
            </div>
        `).join('');
    },

    buildSignedConsentPrintHTML(rec) {
        const cfg = (typeof RegionalTax !== 'undefined') ? RegionalTax.getConfig() : { sellerNameAr: 'مجمع الوجيه الطبي التخصصي', sellerNameEn: 'Al Wagih Medical Center' };
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : null;
        const nameAr = cfg.sellerNameAr || center?.centerName || 'مجمع الوجيه الطبي التخصصي';
        const nameEn = cfg.sellerNameEn || center?.centerNameEn || 'Al Wagih Medical Center';
        const address = center?.address || '—';
        const phone = center?.phone || '—';

        return `
        <div dir="rtl" style="max-width:740px;margin:0 auto;padding:26px;background:#ffffff;color:#0f172a;border:2px solid #0d9488;border-radius:14px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;font-size:12.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0d9488;padding-bottom:12px;margin-bottom:14px;">
                <div>
                    <div style="font-size:18px;font-weight:900;color:#0f766e;">${nameAr}</div>
                    <div style="font-size:13px;font-weight:800;color:#334155;">${nameEn}</div>
                    <div style="font-size:10.5px;color:#64748b;">📍 ${address} • 📞 ${phone}</div>
                </div>
                <div style="text-align:left;">
                    <div style="display:inline-block;padding:5px 12px;background:#f0fdfa;border:1.5px solid #99f6e4;border-radius:8px;font-weight:900;color:#0f766e;">${rec.titleAr}</div>
                    <div style="font-size:11px;font-weight:800;color:#475569;margin-top:3px;">${rec.titleEn}</div>
                    <div style="font-family:monospace;font-size:10px;color:#0369a1;margin-top:2px;">Verify ID: ${rec.verifyCode} • ${rec.signedDate}</div>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;padding:10px 14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;margin-bottom:14px;">
                <div><strong>اسم المريض / Patient:</strong> ${rec.patientName}</div>
                <div><strong>رقم الهوية / National ID:</strong> <span style="font-family:monospace;">${rec.nationalId}</span></div>
                <div><strong>الهاتف / Phone:</strong> <span style="font-family:monospace;">${rec.patientPhone}</span></div>
                <div><strong>الطبيب / Physician:</strong> ${rec.doctorName}</div>
                <div style="grid-column:1 / -1;"><strong>الإجراء الطبي / Procedure:</strong> ${rec.procedureName}</div>
            </div>

            <div style="padding:12px 14px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;line-height:1.9;">
                <div style="font-weight:900;color:#0f766e;margin-bottom:4px;">نص الإقرار والموافقة المستنيرة:</div>
                <div>${rec.bodyAr}</div>
            </div>

            <div dir="ltr" style="padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:16px;line-height:1.75;font-size:12px;">
                <div style="font-weight:900;color:#0369a1;margin-bottom:4px;">Informed Medical Consent Statement:</div>
                <div>${rec.bodyEn}</div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;padding-top:14px;border-top:1.5px dashed #cbd5e1;">
                <div>
                    <div><strong>الموقّع / Signer:</strong> ${rec.signerName} (${rec.signerRole})</div>
                    <div style="font-size:10.5px;color:#64748b;font-family:monospace;margin-top:4px;">Timestamp: ${rec.signedAt}</div>
                </div>
                <div style="text-align:center;">
                    ${rec.signatureDataUrl ? `<img src="${rec.signatureDataUrl}" alt="Patient Signature" style="width:210px;height:75px;object-fit:contain;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:4px;">` : ''}
                    <div style="font-size:10.5px;font-weight:800;color:#334155;margin-top:4px;">توقيع المريض الإلكتروني / Digital Signature</div>
                </div>
            </div>
        </div>`;
    },

    printSignedConsent(id) {
        const rec = this.getConsents().find(c => c.id === id);
        if (!rec) return;
        const html = this.buildSignedConsentPrintHTML(rec);
        if (typeof Utils !== 'undefined' && typeof Utils.openPrintPreview === 'function') {
            Utils.openPrintPreview(`إقرار موافقة موقّع — ${rec.patientName}`, html, '', 'A4');
        }
    },

    // =========================================================================
    // 4. محرك المواعيد الزمنية للطبيب ومنع تضارب الحجوزات (Smart Time-Slots Engine)
    // =========================================================================
    getSlotConfig() {
        const def = { durationMins: 30, startHour: 9, endHour: 22 };
        try {
            const raw = localStorage.getItem(this._k(this.SLOT_CFG_KEY));
            if (raw) return { ...def, ...JSON.parse(raw) };
        } catch (e) {}
        return def;
    },

    setSlotConfig(partial = {}) {
        const next = { ...this.getSlotConfig(), ...partial };
        next.durationMins = [15, 20, 30, 45, 60].includes(Number(next.durationMins)) ? Number(next.durationMins) : 30;
        next.startHour = Math.max(0, Math.min(22, parseInt(next.startHour, 10) || 9));
        next.endHour = Math.max(next.startHour + 1, Math.min(24, parseInt(next.endHour, 10) || 22));
        try { localStorage.setItem(this._k(this.SLOT_CFG_KEY), JSON.stringify(next)); } catch (e) {}
        return next;
    },

    generateTimeSlots({ startHour = 9, endHour = 22, durationMins = 30 } = {}) {
        const step = Math.max(10, Number(durationMins) || 30);
        const slots = [];
        const startMin = startHour * 60;
        const endMin = endHour * 60;
        for (let m = startMin; m < endMin; m += step) {
            const hh = String(Math.floor(m / 60)).padStart(2, '0');
            const mm = String(m % 60).padStart(2, '0');
            const h12 = ((Math.floor(m / 60) + 11) % 12) + 1;
            const suffix = m >= 720 ? 'م' : 'ص';
            slots.push({ time: `${hh}:${mm}`, labelAr: `${h12}:${mm} ${suffix}` });
        }
        return slots;
    },

    _getAllAppointmentsForSlots(passedList = null) {
        if (Array.isArray(passedList)) return passedList;
        if (typeof ReceptionistApp !== 'undefined' && Array.isArray(ReceptionistApp.appointments)) {
            return ReceptionistApp.appointments;
        }
        if (typeof ClinicLists !== 'undefined' && typeof ClinicLists.getAllAppointments === 'function') {
            return ClinicLists.getAllAppointments();
        }
        return [];
    },

    getDoctorDaySlotStatus({ doctorName, date, appointments = null, durationMins = null, startHour = null, endHour = null }) {
        const cfg = this.getSlotConfig();
        const slots = this.generateTimeSlots({
            startHour: startHour !== null ? startHour : cfg.startHour,
            endHour: endHour !== null ? endHour : cfg.endHour,
            durationMins: durationMins !== null ? durationMins : cfg.durationMins
        });
        const list = this._getAllAppointmentsForSlots(appointments);
        const normDoc = this._norm(doctorName);
        const targetDate = String(date || '').slice(0, 10);

        const bookedMap = {};
        for (let i = 0; i < list.length; i++) {
            const a = list[i];
            if (!a || a.status === 'cancelled' || a.status === 'voided') continue;
            const aDate = String(a.date || '').slice(0, 10);
            if (targetDate && aDate !== targetDate) continue;
            const aDoc = this._norm(a.exam_doctor || a.doctor_name || a.supervising_doctor || '');
            if (normDoc && aDoc && aDoc !== normDoc) continue;
            const t = String(a.time_slot || '').slice(0, 5);
            if (t) {
                bookedMap[t] = {
                    apptId: a.id,
                    bookingCode: a.booking_code || a.id,
                    patientName: a.patient ? a.patient.full_name : (a.patient_name || 'مريض')
                };
            }
        }

        return slots.map(s => {
            const hit = bookedMap[s.time];
            return {
                time: s.time,
                labelAr: s.labelAr,
                available: !hit,
                bookedBy: hit ? hit.patientName : null,
                bookingCode: hit ? hit.bookingCode : null,
                apptId: hit ? hit.apptId : null
            };
        });
    },

    checkBookingConflict({ doctorName, date, time, appointments = null, excludeApptId = null }) {
        const targetDate = String(date || '').slice(0, 10);
        const targetTime = String(time || '').slice(0, 5);
        const normDoc = this._norm(doctorName);
        if (!targetDate || !targetTime || !normDoc) {
            return { hasConflict: false, conflictingApt: null, nextFreeSlot: null };
        }
        const list = this._getAllAppointmentsForSlots(appointments);
        const hit = list.find(a => {
            if (!a || a.status === 'cancelled' || a.status === 'voided') return false;
            if (excludeApptId && String(a.id) === String(excludeApptId)) return false;
            const aDate = String(a.date || '').slice(0, 10);
            const aTime = String(a.time_slot || '').slice(0, 5);
            const aDoc = this._norm(a.exam_doctor || a.doctor_name || '');
            return aDate === targetDate && aTime === targetTime && aDoc === normDoc;
        });

        if (!hit) return { hasConflict: false, conflictingApt: null, nextFreeSlot: null };

        const daySlots = this.getDoctorDaySlotStatus({ doctorName, date: targetDate, appointments: list });
        const nextFree = daySlots.find(s => s.available && s.time > targetTime) || daySlots.find(s => s.available) || null;
        return {
            hasConflict: true,
            conflictingApt: hit,
            nextFreeSlot: nextFree ? nextFree.time : null
        };
    },

    renderInlineSlotGrid(containerId, { doctorName, date, selectedTime = '', inputId = 'modal-time' }) {
        const box = document.getElementById(containerId);
        if (!box) return;
        if (!date || !doctorName) {
            box.innerHTML = `<div class="text-[10px] text-slate-400">اختر التاريخ والطبيب لعرض الأوقات المتاحة والمحجوزة</div>`;
            return;
        }
        const slots = this.getDoctorDaySlotStatus({ doctorName, date });
        const freeCount = slots.filter(s => s.available).length;
        const bookedCount = slots.length - freeCount;

        box.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-1 mb-1.5 text-[10px]">
                <span class="font-black text-slate-700 dark:text-slate-200">⏱️ المواعيد الزمنية لـ (${doctorName}) يوم <span class="font-mono">${date}</span>:</span>
                <span class="font-bold"><span class="text-emerald-700">🟢 متاح: ${freeCount}</span> • <span class="text-rose-600">🔴 محجوز: ${bookedCount}</span></span>
            </div>
            <div class="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                ${slots.map(s => {
                    const isSel = selectedTime && s.time === String(selectedTime).slice(0, 5);
                    if (!s.available) {
                        return `<span title="محجوز لـ: ${s.bookedBy}" class="px-2 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-mono line-through cursor-not-allowed">🔴 ${s.labelAr}</span>`;
                    }
                    return `<button type="button" onclick="ClinicalStandards._pickInlineSlot('${inputId}', '${s.time}', '${containerId}')" class="px-2 py-1 rounded-lg text-[10px] font-mono font-black transition ${isSel ? 'bg-sky-600 text-white shadow ring-2 ring-sky-300' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white'}">${s.labelAr}</button>`;
                }).join('')}
            </div>
        `;
    },

    _pickInlineSlot(inputId, timeVal, containerId) {
        const inp = document.getElementById(inputId);
        if (inp) {
            inp.value = timeVal;
            inp.dispatchEvent(new Event('change'));
        }
        if (typeof ReceptionistApp !== 'undefined' && typeof ReceptionistApp.refreshModalTimeSlots === 'function') {
            ReceptionistApp.refreshModalTimeSlots();
        }
    },

    openTimeSlotStudioModal(prefill = {}) {
        document.getElementById('alwagih-timeslot-studio-modal')?.remove();
        const cfg = this.getSlotConfig();
        const today = prefill.date || (typeof ReceptionistApp !== 'undefined' && ReceptionistApp.wcSelectedDate) || new Date().toISOString().split('T')[0];

        // تجميع أسماء الأطباء من دليل الأطباء أو العيادات أو الحجوزات
        const docSet = new Set();
        if (typeof ClinicLists !== 'undefined') {
            (ClinicLists.getDoctorsRegistry() || []).forEach(d => d.name && docSet.add(d.name));
            (ClinicLists.getClinics() || []).forEach(c => c.doctorName && docSet.add(c.doctorName));
        }
        this._getAllAppointmentsForSlots().forEach(a => {
            if (a.exam_doctor) docSet.add(a.exam_doctor);
            else if (a.doctor_name) docSet.add(a.doctor_name);
        });
        const doctors = Array.from(docSet);
        const selDoc = prefill.doctorName || doctors[0] || '';

        const m = document.createElement('div');
        m.id = 'alwagih-timeslot-studio-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[72] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-5 sm:p-6 border-2 border-sky-300 dark:border-sky-800 shadow-2xl flex flex-col max-h-[92vh] text-xs text-slate-800 dark:text-slate-100 space-y-3.5">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow">⏱️</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">جدول المواعيد الزمنية للأطباء (Time Slots & Conflict Prevention)</h3>
                            <p class="text-[11px] text-slate-500">توزيع المواعيد كل 15 / 20 / 30 / 45 / 60 دقيقة ومنع تضارب حجز مريضين في نفس الدقيقة عند نفس الطبيب</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-timeslot-studio-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shrink-0">
                    <div>
                        <label class="block font-bold mb-1">الطبيب:</label>
                        <input type="text" id="ts-doctor-input" list="ts-doctors-datalist" value="${String(selDoc).replace(/"/g, '&quot;')}" oninput="ClinicalStandards._renderTimeSlotStudioGrid()" placeholder="اختر أو اكتب اسم الطبيب" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                        <datalist id="ts-doctors-datalist">${doctors.map(d => `<option value="${d}">`).join('')}</datalist>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">التاريخ:</label>
                        <input type="date" id="ts-date-input" value="${today}" onchange="ClinicalStandards._renderTimeSlotStudioGrid()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">مدة الموعد (Slot):</label>
                        <select id="ts-duration-select" onchange="ClinicalStandards.setSlotConfig({ durationMins: Number(this.value) }); ClinicalStandards._renderTimeSlotStudioGrid();" class="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 font-bold">
                            ${[15, 20, 30, 45, 60].map(v => `<option value="${v}" ${cfg.durationMins === v ? 'selected' : ''}>كل ${v} دقيقة</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold mb-1">ساعات العمل:</label>
                        <div class="flex items-center gap-1">
                            <input type="number" id="ts-start-hr" min="0" max="22" value="${cfg.startHour}" onchange="ClinicalStandards.setSlotConfig({ startHour: this.value }); ClinicalStandards._renderTimeSlotStudioGrid();" class="w-full px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center font-bold">
                            <span>←</span>
                            <input type="number" id="ts-end-hr" min="1" max="24" value="${cfg.endHour}" onchange="ClinicalStandards.setSlotConfig({ endHour: this.value }); ClinicalStandards._renderTimeSlotStudioGrid();" class="w-full px-2 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono text-center font-bold">
                        </div>
                    </div>
                </div>

                <div id="ts-studio-grid" class="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2"></div>
            </div>
        `;
        document.body.appendChild(m);
        this._renderTimeSlotStudioGrid();
    },

    _renderTimeSlotStudioGrid() {
        const box = document.getElementById('ts-studio-grid');
        if (!box) return;
        const doc = document.getElementById('ts-doctor-input')?.value?.trim() || '';
        const date = document.getElementById('ts-date-input')?.value || new Date().toISOString().split('T')[0];
        const slots = this.getDoctorDaySlotStatus({ doctorName: doc, date });

        box.innerHTML = slots.map(s => {
            if (!s.available) {
                return `
                    <div class="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-center">
                        <div class="font-mono font-black text-rose-700 dark:text-rose-300">🔴 ${s.labelAr}</div>
                        <div class="text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate mt-1" title="${s.bookedBy}">${s.bookedBy}</div>
                        <div class="text-[9px] font-mono text-slate-400">${s.bookingCode || 'محجوز'}</div>
                    </div>`;
            }
            const safeDoc = doc.replace(/'/g, "\\'");
            return `
                <button type="button" onclick="ClinicalStandards._bookFromTimeSlotStudio('${safeDoc}', '${date}', '${s.time}')" class="btn-press p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-600 hover:text-white border border-emerald-200 dark:border-emerald-800 text-center transition group">
                    <div class="font-mono font-black text-emerald-800 dark:text-emerald-200 group-hover:text-white">🟢 ${s.labelAr}</div>
                    <div class="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 group-hover:text-emerald-100 mt-1">متاح — اضغط للحجز</div>
                </button>`;
        }).join('');
    },

    _bookFromTimeSlotStudio(doc, date, time) {
        document.getElementById('alwagih-timeslot-studio-modal')?.remove();
        const openBtn = document.getElementById('btn-open-booking-modal');
        if (openBtn) openBtn.click();
        setTimeout(() => {
            const tInp = document.getElementById('modal-time');
            if (tInp) tInp.value = time;
            if (typeof ReceptionistApp !== 'undefined') {
                if (ReceptionistApp.setCalendarValue) ReceptionistApp.setCalendarValue('modal', 'modal-date', date);
                const docSel = document.getElementById('modal-doctor-select');
                if (docSel && doc) {
                    const match = Array.from(docSel.options).find(o => o.value === doc);
                    if (match) docSel.value = doc;
                }
                if (ReceptionistApp.refreshModalTimeSlots) ReceptionistApp.refreshModalTimeSlots();
            }
            if (typeof Utils !== 'undefined') Utils.showToast(`⏱️ تم اختيار الموعد المتاح (${time}) يوم ${date}`, 'info');
        }, 80);
    }
};

if (typeof window !== 'undefined') {
    window.ClinicalStandards = ClinicalStandards;
}
