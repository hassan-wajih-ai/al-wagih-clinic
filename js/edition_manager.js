/**
 * محرك النسخ المستقلة والروابط المنفصلة للأنظمة الـ 8 (Al Wagih EditionManager v4.21)
 * يتيح تشغيل وبيع كل نظام طبي برابط مستقل وهوية مقفولة على تخصصه فقط مع الاحتفاظ بـ 100% من مميزات Al Wagih Core:
 *   1) /hospital   -> نظام المستشفيات الشامل (HIS)
 *   2) /clinics    -> نظام مراكز ومجمعات العيادات (Polyclinic ERP)
 *   3) /lab        -> نظام معامل التحاليل المتطور (LIS Pro)
 *   4) /radiology  -> نظام مراكز الأشعة التشخيصية (RIS Pro)
 *   5) /pharmacy   -> نظام الصيدليات والتوريدات المتكامل (Pharmacy ERP)
 *   6) /dental     -> نظام عيادات ومراكز طب الأسنان (Dental Pro)
 *   7) /derma      -> نظام عيادات الجلدية والليزر والتجميل (Derma & Laser Pro)
 *   8) /physio     -> نظام مراكز العلاج الطبيعي والتأهيل (Physio & Rehab Pro)
 */

const EditionManager = {
    BASE_PUBLIC_URL: 'https://al-wagih-clinic.vercel.app',

    EDITIONS: {
        hospital: {
            slug: 'hospital',
            modeKey: 'poly',
            icon: '🏥',
            badge: 'شامل 360° ★',
            color: 'sky',
            brandEn: 'AL WAGIH HOSPITAL HIS',
            titleAr: 'نظام المستشفيات الشامل (HIS 360°)',
            shortAr: 'نظام المستشفيات الشامل',
            desc: 'المنظومة الكاملة للمستشفيات: خريطة الأسرة وتسكين المرضى، الطوارئ ER، غرف العمليات والمناظير، التمريض، العيادات، المعمل LIS، الأشعة RIS، الصيدلية، 4 مخازن ومشتريات وموردين، والموارد البشرية والمحاسبة.',
            highlights: ['🛏️ خريطة الأسرة والأقسام الداخلية + الطوارئ ER', '🏥 جدولة غرف العمليات + Cost per Case + التمريض', '🔬 معمل LIS + أشعة RIS + صيدلية + 4 مخازن وموردين', '🌍 ZATCA QR + Q-System + حجز أونلاين + تقارير يومية']
        },
        clinics: {
            slug: 'clinics',
            modeKey: 'clinics_only',
            icon: '🩺',
            badge: 'مراكز وعيادات',
            color: 'teal',
            brandEn: 'AL WAGIH POLYCLINIC ERP',
            titleAr: 'نظام المراكز الطبية ومجمعات العيادات',
            shortAr: 'نظام المراكز والعيادات',
            desc: 'سيستم عيادات كامل يشمل الاستقبال وقوائم العيادات، نظام الدور Q-System، الحجز الأونلاين QR، غرفة الطبيب بطلب أشعة وطلب معمل وروشتة علاج AR/EN، باقات الجلسات، CRM، المحاسبة والإكسل، وHR.',
            highlights: ['🩺 طلب أشعة + طلب معمل + روشتة AR/EN + SOAP & ICD-10', '🌐 حجز أونلاين QR (0% عمولة) + Q-System + Time Slots', '📊 تقارير (التأكيد فقط / جلسات اليوم) + الإكسل والخزنة', '📱 باقات الجلسات + CRM + تقييم Google + ملخص المالك']
        },
        lab: {
            slug: 'lab',
            modeKey: 'lab_only',
            icon: '🔬',
            badge: 'LIS Pro مستقل',
            color: 'indigo',
            brandEn: 'AL WAGIH LAB LIS PRO',
            titleAr: 'نظام معامل التحاليل المتطور (LIS Pro)',
            shortAr: 'نظام معامل التحاليل LIS',
            desc: 'سيستم معمل متكامل ومربوط ببعضه: +200 تحليل بمعدلات مرجعية، باركود حراري وألوان أنابيب السحب، TAT وDelta Check وإنذار القيم الحرجة، بوابة نتائج QR وواتساب، مخزن الكواشف، المحاسبة، ونسب التحويل.',
            highlights: ['🧪 +200 تحليل بمعدلات مرجعية حسب السن والنوع', '🏷️ باركود حراري للعينات + ألوان الأنابيب + تتبع TAT', '🚨 Delta Check + إنذار القيم الحرجة + بوابة نتائج QR', '📦 مخزن الكواشف FEFO + التعاقدات والمحاسبة وHR']
        },
        radiology: {
            slug: 'radiology',
            modeKey: 'radiology_only',
            icon: '🩻',
            badge: 'RIS Pro مستقل',
            color: 'purple',
            brandEn: 'AL WAGIH RADIOLOGY RIS PRO',
            titleAr: 'نظام مراكز الأشعة التشخيصية (RIS Pro)',
            shortAr: 'نظام مراكز الأشعة RIS',
            desc: 'سيستم أشعة متطور ومربوط ببعضه: +170 فحص (MRI / CT / X-Ray / US / Doppler / Echo)، جدولة الأجهزة لمنع التضارب، بروتوكول أمان الصبغة، قوالب تقارير استشاريين وDICOM Viewer، مخزن الأفلام، والمحاسبة.',
            highlights: ['🩻 +170 فحص أشعة + جدولة الأجهزة بدون تضارب', '🛡️ بروتوكول أمان الصبغة (الكرياتينين والصيام والحساسية)', '🖼️ قوالب تقارير جاهزة + روابط DICOM + بوابة نتائج QR', '💰 تعاقدات ومطالبات + نسب الأطباء المحوّلين + ZATCA']
        },
        pharmacy: {
            slug: 'pharmacy',
            modeKey: 'pharmacy_only',
            icon: '💊',
            badge: 'POS + التوريدات',
            color: 'emerald',
            brandEn: 'AL WAGIH PHARMACY ERP',
            titleAr: 'نظام الصيدليات والتوريدات المتكامل (POS)',
            shortAr: 'نظام الصيدليات المتكامل',
            desc: 'سيستم صيدلية كامل بالتوريدات والموردين: نقطة بيع POS بالباركود، صرف الروشتات الإلكترونية، فاحص التداخلات، فواتير الموردين ومرتجع الشراء، صلاحية FEFO والنواقص، تقفيل الورديات، وVAT/ZATCA.',
            highlights: ['⚡ نقطة بيع سريعة POS + صرف روشتات + فاحص تداخلات', '🚚 توريدات وموردين + فواتير شراء + مرتجع وحسابات موردين', '⏳ تتبع الصلاحية FEFO + تنبيه النواقص والرواكد آلياً', '🧾 فاتورة ضريبية ZATCA QR + تقفيل وردية + HR']
        },
        dental: {
            slug: 'dental',
            modeKey: 'dental_only',
            icon: '🦷',
            badge: 'كل تخصصات الأسنان',
            color: 'cyan',
            brandEn: 'AL WAGIH DENTAL PRO',
            titleAr: 'نظام عيادات ومراكز طب الأسنان (Dental Pro)',
            shortAr: 'نظام عيادات الأسنان',
            desc: 'سيستم أسنان متكامل: مخطط 32 سن (FDI)، كل تخصصات وإجراءات الأسنان (عصب، تركيبات، زراعة، تقويم، لثة، أطفال، جراحة، تجميل)، تتبع معمل التركيبات السنية، طلب أشعة OPG/CBCT ومعمل وروشتة علاج، وقبل وبعد.',
            highlights: ['🦷 مخطط 32 سن FDI + 8 تخصصات وإجراءات أسنان شاملة', '🏭 تتبع معامل التركيبات السنية (Shade / بروفة / تسليم)', '🩻 طلب أشعة OPG/CBCT + طلب معمل + روشتة علاج AR/EN', '📸 صور قبل وبعد + خطط علاج وأقساط + حجز QR وCRM']
        },
        derma: {
            slug: 'derma',
            modeKey: 'derma_only',
            icon: '✨',
            badge: 'جلدية وليزر وتجميل',
            color: 'pink',
            brandEn: 'AL WAGIH DERMA & LASER PRO',
            titleAr: 'نظام عيادات الجلدية والليزر والتجميل',
            shortAr: 'نظام الجلدية والليزر',
            desc: 'سيستم جلدية وليزر متكامل: كل تخصصات وإجراءات الجلدية والتجميل، سجل جلسات الليزر (الجهاز/المناطق/النبضات)، سجل الفيلر والبوتوكس ومخطط الوجه، مقارنة صور قبل وبعد، باقات الجلسات، وطلب معمل وأشعة وعلاج.',
            highlights: ['🔦 جلسات الليزر (Candela/Deka/Fluence/البشرة/النبضات)', '💉 الفيلر والبوتوكس (مخطط الوجه • الوحدات • Batch No)', '📸 مقارن صور قبل وبعد + باقات الجلسات والتقسيط الآلي', '🔬 طلب تحاليل جلدية + طلب أشعة + روشتة علاج AR/EN']
        },
        physio: {
            slug: 'physio',
            modeKey: 'physio_only',
            icon: '⚡',
            badge: 'علاج طبيعي وتأهيل',
            color: 'amber',
            brandEn: 'AL WAGIH PHYSIO & REHAB PRO',
            titleAr: 'نظام مراكز العلاج الطبيعي والتأهيل',
            shortAr: 'نظام العلاج الطبيعي',
            desc: 'سيستم علاج طبيعي وتأهيل متكامل: كل تخصصات العلاج الطبيعي (عظام، ملاعب، أعصاب، أطفال، ما بعد الجراحة، تنحيف)، تقييم VAS وROM وMMT، الأجهزة العلاجية، باقات الجلسات، وطلب أشعة وتحليل وروشتة علاج.',
            highlights: ['📊 بطاقة تقييم سريري (مقياس الألم VAS • ROM • MMT)', '🛠️ بروتوكول الأجهزة (Shockwave • Laser • TENS • تمارين)', '🎁 باقات الجلسات (6/12/24 جلسة) بخصم آلي وتنبيه تجديد', '🩻 طلب أشعة MRI/X-Ray + طلب تحاليل + روشتة علاج AR/EN']
        }
    },

    getEditionFromURL() {
        try {
            const params = new URLSearchParams(window.location.search || '');
            const q = (params.get('edition') || '').trim().toLowerCase();
            if (q && this.EDITIONS[q]) return this.EDITIONS[q];
            const pathSeg = (window.location.pathname || '').replace(/^\/+|\/+$/g, '').split('/')[0].toLowerCase();
            if (pathSeg && this.EDITIONS[pathSeg]) return this.EDITIONS[pathSeg];
        } catch (e) {}
        return null;
    },

    getByModeKey(modeKey) {
        return Object.values(this.EDITIONS).find(e => e.modeKey === modeKey) || this.EDITIONS.hospital;
    },

    getActiveEdition() {
        const fromUrl = this.getEditionFromURL();
        if (fromUrl) return fromUrl;
        const modeKey = (typeof Auth !== 'undefined' && Auth.getFacilityMode) ? Auth.getFacilityMode().key : 'poly';
        return this.getByModeKey(modeKey);
    },

    getPublicLink(slug) {
        return `${this.BASE_PUBLIC_URL}/${slug}`;
    },

    copyEditionLink(slug, ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const ed = this.EDITIONS[slug];
        if (!ed) return;
        const url = this.getPublicLink(slug);
        const done = () => {
            if (typeof Utils !== 'undefined' && Utils.showToast) {
                Utils.showToast(`🔗 تم نسخ رابط «${ed.shortAr}»: ${url}`, 'success');
            } else {
                alert(`تم نسخ رابط النظام:\n${url}`);
            }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = url; document.body.appendChild(ta); ta.select();
                document.execCommand('copy'); ta.remove(); done();
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = url; document.body.appendChild(ta); ta.select();
            document.execCommand('copy'); ta.remove(); done();
        }
    }
};

window.EditionManager = EditionManager;
