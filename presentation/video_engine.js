/**
 * محرك فيديو الموشن جرافيك الاحترافي (Full HD 1920x1080) + تصدير وتحميل مباشر لملف الفيديو
 * Al Wagih Medical ERP v4.16 — Light-Theme Motion Graphics Video Studio & MediaRecorder Exporter
 *
 * المميزات:
 * 1. رسوم متحركة حقيقية بسرعة 30–60 إطار/ثانية على Canvas عالي الدقة (ألوان طبية فاتحة ومشرقة)
 * 2. 12 مشهداً احترافياً تغطي كافة أقسام النظام + كل التحديثات الجديدة + مقارنة صريحة مع Odoo و CodeZone و Vezeeta و Clinido
 * 3. موسيقى خلفية هادئة مُولّدة برمجياً (Web Audio API) تُدمج تلقائياً داخل ملف الفيديو المُصدّر
 * 4. تصدير وتحميل مباشر بضغطة زر إلى ملف فيديو حقيقي (MP4 / WebM) بدقة 720p للواتساب أو 1080p للشاشات
 */

const VideoStudio = {
    W: 1920,
    H: 1080,
    canvas: null,
    ctx: null,
    isPlaying: false,
    isExporting: false,
    musicEnabled: true,
    voiceEnabled: false,
    currentTime: 0,
    lastFrameTs: 0,
    rafId: null,
    lastSpokenScene: -1,
    _audioCtx: null,
    _musicTimer: null,
    _audioDest: null,
    _masterGain: null,
    _mediaRecorder: null,
    _exportAborted: false,

    SCENES: [
        {
            id: 1, start: 0, dur: 6.0,
            tag: '01 • البداية',
            title: 'نظام الوجيه الطبي المتكامل',
            subtitleLead: 'أهلاً بك في نظام الوجيه الطبي v4.16:',
            subtitleRest: 'منظومة طبية ومالية شاملة بـ 3 أوضاع تشغيل جاهزة لمصر والسعودية والإمارات والخليج بهوية مركزك.'
        },
        {
            id: 2, start: 6.0, dur: 6.0,
            tag: '02 • الاستقبال والمواعيد',
            title: 'قوائم يومية وشهرية + Time Slots لمنع التضارب',
            subtitleLead: 'في الاستقبال وقوائم العيادات:',
            subtitleRest: 'شريط جانبي للتاريخ يعزل الحجوزات والتأكيدات يوم بيومه، مع جدول Time Slots يمنع تضارب حجز أي طبيب.'
        },
        {
            id: 3, start: 12.0, dur: 5.5,
            tag: '03 • التوقيع الإلكتروني',
            title: 'إقرار موافقة المريض بالتوقيع الإلكتروني الحي',
            subtitleLead: 'إقرار موافقة المريض الرقمي:',
            subtitleRest: '5 قوالب طبية ثنائية اللغة يوقّع عليها المريض باللمس أو الماوس مع أرشفة فورية وطباعة رسمية A4.'
        },
        {
            id: 4, start: 17.5, dur: 6.0,
            tag: '04 • الطبيب و ICD-10',
            title: 'ملف 360° • أكواد ICD-10 • روشتة ثنائية اللغة',
            subtitleLead: 'داخل غرفة الطبيب:',
            subtitleRest: 'قاموس ICD-10 و CPT المعتمد لتأمينات الخليج، وروشتة ذكية ثنائية اللغة (عربي + English) بفاحص تداخلات.'
        },
        {
            id: 5, start: 23.5, dur: 5.0,
            tag: '05 • طب الأسنان',
            title: 'بوابة طب الأسنان المستقلة (32 سن FDI)',
            subtitleLead: 'ولعيادات ومراكز طب الأسنان:',
            subtitleRest: 'مخطط تفاعلي لـ 32 سن لتوثيق العصب والحشو والزراعة، وطلب أشعة بانوراما و CBCT وخطة علاج متكاملة.'
        },
        {
            id: 6, start: 28.5, dur: 6.0,
            tag: '06 • المعمل والأشعة',
            title: 'معامل LIS Pro (200+ تحليل) وأشعة RIS (170+ فحص)',
            subtitleLead: 'في المعمل والأشعة التشخيصية:',
            subtitleRest: 'باركود حراري وDelta Check وبوابة نتائج بالـ QR للمعمل، وبروتوكول أمان الصبغة و DICOM Viewer للأشعة.'
        },
        {
            id: 7, start: 34.5, dur: 6.5,
            tag: '07 • الجاهزية الخليجية',
            title: '8 عملات • ضريبة VAT • باركود ZATCA QR رسمي',
            subtitleLead: 'جاهز للبيع في السعودية والإمارات والخليج:',
            subtitleRest: '8 عملات خليجية ودولية، ضريبة VAT بدقة، وفاتورة ضريبية ثنائية اللغة بباركود ZATCA QR يعمل Offline 100%.'
        },
        {
            id: 8, start: 41.0, dur: 6.0,
            tag: '08 • المحاسبة والإكسل',
            title: 'استيراد شيت الشهر إكسل + مجمّع الأطباء + الخزنة',
            subtitleLead: 'في المركز المالي والمحاسبة:',
            subtitleRest: 'ارفع شيت الشهر إكسل ليطلعلك إجراءات اليوم بيومه ومجمّع حالات كل طبيب (كشف/متابعة/جلسات) ورصيد الخزنة بالقرش.'
        },
        {
            id: 9, start: 47.0, dur: 5.0,
            tag: '09 • الموارد البشرية',
            title: 'شيت البصمة Excel • الرواتب • نسب الأطباء',
            subtitleLead: 'في الموارد البشرية والرواتب:',
            subtitleRest: 'ارفع شيت البصمة لإصدار مسير الرواتب آلياً، واحسب نسب ومستحقات كل طبيب (كاش + تعاقد) بدون إكسل خارجي.'
        },
        {
            id: 10, start: 52.0, dur: 5.0,
            tag: '10 • المخازن والأمان',
            title: '4 مخازن FEFO • فروع معزولة 100% • تشفير AES-256',
            subtitleLead: 'المخازن والصيدلية والفروع المعزولة:',
            subtitleRest: '4 مخازن بسياسة صلاحية FEFO، عزل تام بين الفروع، سجل تدقيق Audit Log، وأيقونة صلاحيات موحدة لكل يوزر.'
        },
        {
            id: 11, start: 57.0, dur: 7.5,
            tag: '11 • مقارنة السوق',
            title: 'لماذا «الوجيه» يتفوّق على Odoo و CodeZone و Vezeeta؟',
            subtitleLead: 'مقارنة صريحة بأشهر أنظمة السوق:',
            subtitleRest: 'أسرع وأسهل من Odoo، أوفر بـ 50%–70% وأمرن خليجياً من CodeZone، وأشمل بالكامل من Vezeeta و Clinido!'
        },
        {
            id: 12, start: 64.5, dur: 5.5,
            tag: '12 • الختام',
            title: 'جرّب النظام الحي الآن بهوية مركزك',
            subtitleLead: 'نظام الوجيه الطبي المتكامل — Al Wagih Medical ERP:',
            subtitleRest: 'افتح الرابط الحي al-wagih-clinic.vercel.app الآن وانقل إدارة مركزك أو مستشفاك لمستوى عالمي!'
        }
    ],

    get totalDuration() {
        const last = this.SCENES[this.SCENES.length - 1];
        return last.start + last.dur;
    },

    init(canvasId = 'promoCanvas') {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.canvas.width = this.W;
        this.canvas.height = this.H;
        this.ctx = this.canvas.getContext('2d');
        this.renderAt(0);
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!this.isPlaying) this.renderAt(this.currentTime);
            });
        }
    },

    // =========================================================================
    // دوال الرسوم والانسيابية (Easing & Vector Primitives)
    // =========================================================================
    easeOutCubic(x) { const t = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - t, 3); },
    easeOutBack(x) { const t = Math.max(0, Math.min(1, x)); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    clamp01(x) { return Math.max(0, Math.min(1, x)); },

    rr(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    },

    drawCard(ctx, x, y, w, h, r = 24, opts = {}) {
        ctx.save();
        if (opts.shadow !== false) {
            ctx.shadowColor = opts.shadowColor || 'rgba(15, 23, 42, 0.075)';
            ctx.shadowBlur = opts.shadowBlur || 28;
            ctx.shadowOffsetY = opts.shadowY || 10;
        }
        this.rr(ctx, x, y, w, h, r);
        ctx.fillStyle = opts.bg || '#ffffff';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        if (opts.border !== false) {
            ctx.lineWidth = opts.borderWidth || 2;
            ctx.strokeStyle = opts.borderColor || '#dce8ec';
            ctx.stroke();
        }
        ctx.restore();
    },

    drawPill(ctx, text, cx, cy, opts = {}) {
        ctx.save();
        ctx.font = opts.font || '800 20px "Cairo", "Segoe UI", Tahoma, sans-serif';
        const tw = ctx.measureText(text).width;
        const px = opts.px || 22;
        const h = opts.h || 42;
        const w = tw + px * 2;
        this.rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
        ctx.fillStyle = opts.bg || '#e6f7f5';
        ctx.fill();
        if (opts.borderColor) {
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = opts.borderColor;
            ctx.stroke();
        }
        ctx.fillStyle = opts.color || '#0f766e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        ctx.fillText(text, cx, cy + 1);
        ctx.restore();
    },

    drawLogoCross(ctx, cx, cy, size, pulse = 0) {
        ctx.save();
        if (pulse > 0) {
            ctx.beginPath();
            ctx.arc(cx, cy, size * (0.68 + 0.14 * Math.sin(pulse * 4)), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(13, 148, 136, 0.12)';
            ctx.fill();
        }
        this.drawCard(ctx, cx - size / 2, cy - size / 2, size, size, size * 0.28, {
            bg: '#ffffff', borderColor: '#0d9488', borderWidth: 3, shadowColor: 'rgba(13,148,136,0.18)', shadowBlur: 24
        });
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = size * 0.13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy - size * 0.26);
        ctx.lineTo(cx, cy + size * 0.26);
        ctx.moveTo(cx - size * 0.26, cy);
        ctx.lineTo(cx + size * 0.26, cy);
        ctx.stroke();
        ctx.restore();
    },

    // =========================================================================
    // خلفية الاستوديو الفاتحة المتحركة + الهيدر + شريط الترجمة السفلي
    // =========================================================================
    drawStudioBackground(ctx, t) {
        const g = ctx.createLinearGradient(0, 0, 0, this.H);
        g.addColorStop(0, '#fafefe');
        g.addColorStop(1, '#eef7f9');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.W, this.H);

        // Animated floating light pastel orbs
        const orb1X = 1620 + Math.sin(t * 0.5) * 60;
        const orb1Y = 170 + Math.cos(t * 0.4) * 35;
        const g1 = ctx.createRadialGradient(orb1X, orb1Y, 20, orb1X, orb1Y, 440);
        g1.addColorStop(0, 'rgba(13, 148, 136, 0.13)');
        g1.addColorStop(1, 'rgba(13, 148, 136, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, this.W, this.H);

        const orb2X = 280 + Math.cos(t * 0.45) * 70;
        const orb2Y = 860 + Math.sin(t * 0.55) * 40;
        const g2 = ctx.createRadialGradient(orb2X, orb2Y, 20, orb2X, orb2Y, 480);
        g2.addColorStop(0, 'rgba(2, 132, 199, 0.11)');
        g2.addColorStop(1, 'rgba(2, 132, 199, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, this.W, this.H);

        // Subtle medical grid
        ctx.save();
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.055)';
        ctx.lineWidth = 1;
        for (let x = 0; x < this.W; x += 96) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke();
        }
        for (let y = 0; y < this.H; y += 96) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke();
        }
        // Decorative light + symbols
        ctx.font = '700 32px "Cairo", sans-serif';
        ctx.fillStyle = 'rgba(13, 148, 136, 0.16)';
        ctx.fillText('+', 64, 150 + Math.sin(t) * 6);
        ctx.fillText('+', 1848, 490 + Math.cos(t) * 6);
        ctx.fillText('+', 70, 840 + Math.cos(t * 0.8) * 6);
        ctx.fillText('+', 1840, 810 + Math.sin(t * 0.8) * 6);
        ctx.restore();
    },

    drawTopChrome(ctx, scene, t, globalPct) {
        // Top thin gradient progress bar
        ctx.fillStyle = 'rgba(13, 148, 136, 0.12)';
        ctx.fillRect(0, 0, this.W, 7);
        const pg = ctx.createLinearGradient(this.W, 0, 0, 0);
        pg.addColorStop(0, '#0284c7');
        pg.addColorStop(0.5, '#0d9488');
        pg.addColorStop(1, '#059669');
        ctx.fillStyle = pg;
        ctx.fillRect(this.W * (1 - globalPct), 0, this.W * globalPct, 7);

        if (scene.id === 1 || scene.id === 12) return;

        // Right Brand Header
        this.drawLogoCross(ctx, 1816, 62, 54, 0);
        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = '900 26px "Cairo", "Segoe UI", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText('نظام الوجيه الطبي المتكامل — Al Wagih ERP', 1774, 63);

        // Animated Live ECG Heartbeat Divider in Center
        const ecgX = 760, ecgW = 390, ecgY = 62;
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.45)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ecgX, ecgY);
        ctx.lineTo(ecgX + 130, ecgY);
        ctx.lineTo(ecgX + 145, ecgY - 18);
        ctx.lineTo(ecgX + 158, ecgY + 20);
        ctx.lineTo(ecgX + 170, ecgY - 11);
        ctx.lineTo(ecgX + 182, ecgY);
        ctx.lineTo(ecgX + ecgW, ecgY);
        ctx.stroke();
        // Animated glowing pulse dot traveling along ECG
        const dotX = ecgX + ((t * 140) % ecgW);
        ctx.beginPath();
        ctx.arc(dotX, ecgY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#0d9488';
        ctx.fill();

        // Left Scene Tag Pill
        this.drawPill(ctx, scene.tag, 200, 62, {
            bg: 'rgba(255,255,255,0.95)', borderColor: 'rgba(13,148,136,0.35)',
            color: '#0f766e', font: '800 20px "Cairo", sans-serif', h: 46, px: 24
        });
        ctx.restore();
    },

    drawSubtitleBar(ctx, scene, localT) {
        const alpha = this.easeOutCubic(localT * 2.5);
        const yOff = (1 - alpha) * 16;
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawCard(ctx, 110, 932 + yOff, 1700, 88, 22, {
            bg: 'rgba(255,255,255,0.97)',
            borderColor: 'rgba(13,148,136,0.36)',
            borderWidth: 2.2,
            shadowBlur: 24
        });
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const full = `${scene.subtitleLead}  ${scene.subtitleRest}`;
        ctx.font = '800 23.5px "Cairo", "Segoe UI", Tahoma, sans-serif';
        ctx.fillStyle = '#1e293b';
        ctx.fillText(full, 960, 977 + yOff, 1620);
        ctx.restore();
    },

    drawSplitRightChecklist(ctx, eyebrow, titleLine1, titleLine2, desc, bullets, localT) {
        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';

        const p0 = this.easeOutCubic(localT * 2.4);
        ctx.globalAlpha = p0;
        ctx.font = '800 23px "Cairo", sans-serif';
        ctx.fillStyle = '#0d9488';
        ctx.fillText(eyebrow, 1836, 152 + (1 - p0) * 18);

        ctx.font = '900 46px "Cairo", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(titleLine1, 1836, 192 + (1 - p0) * 18);
        if (titleLine2) {
            ctx.fillText(titleLine2, 1836, 250 + (1 - p0) * 18);
        }

        const descY = titleLine2 ? 320 : 265;
        ctx.font = '600 22px "Cairo", sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText(desc, 1836, descY, 800);

        const activeIdx = Math.min(bullets.length - 1, Math.floor(localT / 1.7));
        let curY = descY + 56;
        for (let i = 0; i < bullets.length; i++) {
            const p = this.easeOutCubic((localT - 0.25 * i) * 2.1);
            if (p <= 0) continue;
            const isAct = i === activeIdx;
            const xShift = (1 - p) * 32 + (isAct ? -8 : 0);
            ctx.save();
            ctx.globalAlpha = p;
            this.drawCard(ctx, 1020 + xShift, curY, 816, 102, 20, {
                bg: isAct ? '#ffffff' : 'rgba(255,255,255,0.88)',
                borderColor: isAct ? '#0d9488' : '#dce8ec',
                borderWidth: isAct ? 2.8 : 1.8,
                shadowColor: isAct ? 'rgba(13,148,136,0.16)' : 'rgba(15,23,42,0.04)'
            });
            // Check badge
            ctx.beginPath();
            ctx.arc(1796 + xShift, curY + 51, 20, 0, Math.PI * 2);
            ctx.fillStyle = isAct ? '#0d9488' : '#e6f7f5';
            ctx.fill();
            ctx.font = '900 20px "Cairo", sans-serif';
            ctx.fillStyle = isAct ? '#ffffff' : '#0d9488';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✓', 1796 + xShift, curY + 52);

            // Bullet text (auto 2-line wrap)
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.font = '700 20.5px "Cairo", sans-serif';
            ctx.fillStyle = '#0f172a';
            this._drawWrappedRTL(ctx, bullets[i], 1756 + xShift, curY + 51, 710, 29);
            ctx.restore();
            curY += 120;
        }
        ctx.restore();
    },

    _drawWrappedRTL(ctx, text, rightX, centerY, maxW, lineH) {
        const words = String(text || '').split(' ');
        const lines = [];
        let cur = '';
        for (let i = 0; i < words.length; i++) {
            const test = cur ? `${cur} ${words[i]}` : words[i];
            if (ctx.measureText(test).width > maxW && cur) {
                lines.push(cur);
                cur = words[i];
            } else {
                cur = test;
            }
        }
        if (cur) lines.push(cur);
        const startY = centerY - ((lines.length - 1) * lineH) / 2;
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], rightX, startY + i * lineH);
        }
    },

    drawUIRow(ctx, x, y, w, h, rightText, leftTag, opts = {}) {
        this.drawCard(ctx, x, y, w, h, 14, {
            bg: opts.hl ? '#f0fdfa' : '#f8fbfc',
            borderColor: opts.hl ? '#0d9488' : '#e5eff2',
            borderWidth: opts.hl ? 2 : 1.4,
            shadow: false
        });
        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = opts.font || '700 19px "Cairo", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(rightText, x + w - 18, y + h / 2, w - 210);

        if (leftTag) {
            this.drawPill(ctx, leftTag, x + 96, y + h / 2, {
                bg: opts.tagBg || '#e6f7f5',
                color: opts.tagColor || '#0f766e',
                font: '800 15.5px "Cairo", sans-serif',
                h: 32, px: 14
            });
        }
        ctx.restore();
    },

    // =========================================================================
    // رسم المشاهد الـ 12 بالرسوم المتحركة (Scenes 1..12)
    // =========================================================================
    renderAt(timeSec) {
        if (!this.ctx) return;
        const ctx = this.ctx;
        const total = this.totalDuration;
        const t = Math.max(0, Math.min(total - 0.001, timeSec));
        this.currentTime = t;

        let scene = this.SCENES[0];
        for (let i = 0; i < this.SCENES.length; i++) {
            const s = this.SCENES[i];
            if (t >= s.start && t < s.start + s.dur) { scene = s; break; }
        }
        const localT = t - scene.start;
        const globalPct = t / total;

        // Smooth scene fade-in / fade-out transition
        const fadeIn = this.clamp01(localT / 0.35);
        const fadeOut = this.clamp01((scene.dur - localT) / 0.25);
        const sceneAlpha = Math.min(fadeIn, scene.id === 12 ? 1 : fadeOut);

        this.drawStudioBackground(ctx, t);
        this.drawTopChrome(ctx, scene, t, globalPct);

        ctx.save();
        ctx.globalAlpha = sceneAlpha;
        switch (scene.id) {
            case 1: this._scene01Hero(ctx, localT, t); break;
            case 2: this._scene02ReceptionSlots(ctx, localT); break;
            case 3: this._scene03DigitalConsent(ctx, localT); break;
            case 4: this._scene04DoctorIcd10(ctx, localT); break;
            case 5: this._scene05Dentistry(ctx, localT); break;
            case 6: this._scene06LabRad(ctx, localT); break;
            case 7: this._scene07GulfZatca(ctx, localT, t); break;
            case 8: this._scene08FinanceExcel(ctx, localT); break;
            case 9: this._scene09HrCommissions(ctx, localT, t); break;
            case 10: this._scene10WarehouseSecurity(ctx, localT); break;
            case 11: this._scene11Competitors(ctx, localT); break;
            case 12: this._scene12Finale(ctx, localT, t); break;
        }
        ctx.restore();

        this.drawSubtitleBar(ctx, scene, localT);
        this._syncUI(scene, globalPct);
    },

    _scene01Hero(ctx, lt, t) {
        const pLogo = this.easeOutBack(lt * 2.0);
        this.drawLogoCross(ctx, 960, 128, 92 * Math.min(1, pLogo), t);

        this.drawPill(ctx, '🏥 الإصدار الاحترافي v4.16 — جاهز لمصر والسعودية والإمارات والكويت والخليج', 960, 218, {
            bg: '#ffffff', borderColor: '#0d9488', color: '#0f766e', font: '800 21px "Cairo", sans-serif', h: 46, px: 28
        });

        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 66px "Cairo", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText('نظام الوجيه الطبي المتكامل', 960, 294);
        ctx.font = '600 26px "Cairo", sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText('3 أوضاع تشغيل مرنة (عيادات ومراكز • مستشفى شامل • معمل وأشعة مستقل) — بهوية وشعار منشأتك', 960, 360);
        ctx.restore();

        const cards = [
            { ico: '🛎️', t: 'الاستقبال، العيادات، و Time Slots', d: 'شريط جانبي يومي/شهري معزول يوم بيومه، منع تضارب الحجز، وتوقيع إلكتروني' },
            { ico: '🩺', t: 'الأطباء، الأسنان، و ICD-10', d: 'ملف مريض 360°، أكواد ICD-10 & CPT، روشتة ثنائية اللغة، ومخطط 32 سن' },
            { ico: '🔬', t: 'المعامل (LIS) والأشعة (RIS)', d: '200+ تحليل بباركود وDelta Check، 170+ فحص أشعة، وبوابة نتائج بالـ QR' },
            { ico: '🌍', t: 'الجاهزية الخليجية (VAT & ZATCA)', d: '8 دول وعملات، ضريبة VAT بدقة، وباركود هيئة الزكاة السعودية Offline' },
            { ico: '📊', t: 'المحاسبة، الإكسل، والخزنة بالقرش', d: 'رفع شيت الشهر إكسل، إجراءات اليوم بيومه، ومجمّع حالات كل طبيب' },
            { ico: '🏢', t: 'الموارد البشرية، المخازن، والفروع', d: 'شيت البصمة والمرتبات، 4 مخازن FEFO، فروع معزولة 100%، وتشفير AES-256' }
        ];

        for (let i = 0; i < cards.length; i++) {
            const p = this.easeOutCubic((lt - 0.25 - i * 0.14) * 2.2);
            if (p <= 0) continue;
            const col = i % 3;
            const row = Math.floor(i / 3);
            const w = 560, h = 192, gap = 28;
            const totalW = w * 3 + gap * 2;
            const x = (this.W - totalW) / 2 + (2 - col) * (w + gap);
            const y = 428 + row * (h + 24) + (1 - p) * 28;
            const isHL = lt > 2.6 || i < 3;

            ctx.save();
            ctx.globalAlpha = p;
            this.drawCard(ctx, x, y, w, h, 22, {
                bg: isHL ? '#ffffff' : '#f8fbfc',
                borderColor: isHL ? '#0d9488' : '#dce8ec',
                borderWidth: isHL ? 2.4 : 1.6
            });
            // Icon badge
            this.drawCard(ctx, x + w - 82, y + 26, 58, 58, 16, { bg: '#e6f7f5', border: false, shadow: false });
            ctx.font = '28px "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(cards[i].ico, x + w - 53, y + 57);

            ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
            ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
            ctx.fillText(cards[i].t, x + w - 98, y + 32);
            ctx.font = '600 17.5px "Cairo", sans-serif'; ctx.fillStyle = '#64748b';
            this._drawWrappedRTL(ctx, cards[i].d, x + w - 98, y + 112, 435, 28);
            ctx.restore();
        }
    },

    _scene02ReceptionSlots(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '02. الاستقبال، القوائم اليومية، والمواعيد الذكية',
            'قوائم حجز يومية وشهرية',
            'ومنع تلقائي لتضارب المواعيد',
            'تنظيم كامل في ساعات الذروة بعزل صارم لحالات كل يوم على حدة',
            [
                'شريط جانبي للتاريخ (يومي • أسبوعي • شهري) يعرض عيادات وحجوزات كل يوم بيومه فقط',
                'فصل تام بين حالات الحجز وحالات التأكيد داخل كل عيادة + سجل مرضى موحّد باستيراد Excel',
                'جدول مواعيد زمنية للأطباء (Time Slots 15–60 دقيقة) مع مانع تلقائي لتضارب الحجز'
            ],
            lt
        );

        // Left Top Card: Interactive Monthly Calendar + Day Isolation
        const p1 = this.easeOutCubic(lt * 2.2);
        ctx.save();
        ctx.globalAlpha = p1;
        this.drawCard(ctx, 84, 152 + (1 - p1) * 24, 880, 336, 24, { borderColor: lt < 3 ? '#0d9488' : '#dce8ec', borderWidth: lt < 3 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🗓️ الشريط الجانبي للتقويم الشهري وعزل الحالات «يوم بيومه»', 936, 194);
        this.drawPill(ctx, 'يومي • أسبوعي • شهري', 214, 194, { bg: '#e6f7f5', color: '#0f766e' });

        this.drawUIRow(ctx, 114, 232, 820, 62, '📅 السبت 26 ديسمبر — عيادة الباطنة (حجز: 4 • مؤكد: 12)', 'معزول ليوم 26 ✓', { hl: true, tagBg: '#d1fae5', tagColor: '#059669' });

        // Animated calendar cells 1..14
        const activeDay = lt > 2.2 ? 26 : 25;
        for (let d = 0; d < 14; d++) {
            const dayNum = 17 + d;
            const col = d % 7;
            const row = Math.floor(d / 7);
            const cx = 114 + (6 - col) * 118;
            const cy = 314 + row * 78;
            const isSel = dayNum === activeDay;
            this.drawCard(ctx, cx, cy, 108, 66, 14, {
                bg: isSel ? '#0d9488' : '#f8fbfc',
                borderColor: isSel ? '#0f766e' : '#e2edf0',
                shadow: isSel, shadowColor: 'rgba(13,148,136,0.28)'
            });
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '900 20px "Cairo", monospace';
            ctx.fillStyle = isSel ? '#ffffff' : '#0f172a';
            ctx.fillText(String(dayNum), cx + 54, cy + 25);
            ctx.font = '700 12px "Cairo", sans-serif';
            ctx.fillStyle = isSel ? '#ccfbf1' : '#64748b';
            ctx.fillText(isSel ? '4 حجز • 12 مؤكد' : (dayNum % 2 === 0 ? '6 حالات' : 'متاح'), cx + 54, cy + 49);
        }
        ctx.restore();

        // Left Bottom Card: Smart Doctor Time-Slots Grid
        const p2 = this.easeOutCubic((lt - 0.6) * 2.2);
        ctx.save();
        ctx.globalAlpha = p2;
        this.drawCard(ctx, 84, 514 + (1 - p2) * 24, 880, 354, 24, { borderColor: lt >= 3 ? '#0d9488' : '#dce8ec', borderWidth: lt >= 3 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('⏱️ جدول المواعيد الزمنية للأطباء (Time Slots) — صفر تضارب', 936, 556);
        this.drawPill(ctx, 'كل 30 دقيقة', 180, 556, { bg: '#e0f2fe', color: '#0284c7' });

        const slots = [
            { t: '01:00 م', free: true }, { t: '01:30 م', free: false, p: 'أحمد حسن' },
            { t: '02:00 م', free: true }, { t: '02:30 م', free: false, p: 'منى علي' },
            { t: '03:00 م', free: true }, { t: '03:30 م', free: true },
            { t: '04:00 م', free: false, p: 'خالد سامي' }, { t: '04:30 م', free: true }
        ];
        for (let i = 0; i < slots.length; i++) {
            const col = i % 4, row = Math.floor(i / 4);
            const sx = 114 + (3 - col) * 208;
            const sy = 598 + row * 94;
            const s = slots[i];
            const highlightPick = i === 2 && lt > 3.2;
            this.drawCard(ctx, sx, sy, 194, 78, 16, {
                bg: highlightPick ? '#0284c7' : (s.free ? '#ecfdf5' : '#fef2f2'),
                borderColor: highlightPick ? '#0369a1' : (s.free ? '#6ee7b7' : '#fca5a5'),
                borderWidth: highlightPick ? 2.5 : 1.6, shadow: highlightPick
            });
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '900 19px "Cairo", monospace';
            ctx.fillStyle = highlightPick ? '#ffffff' : (s.free ? '#047857' : '#b91c1c');
            ctx.fillText((s.free ? '🟢 ' : '🔴 ') + s.t, sx + 97, sy + 28);
            ctx.font = '700 14px "Cairo", sans-serif';
            ctx.fillStyle = highlightPick ? '#e0f2fe' : (s.free ? '#059669' : '#991b1b');
            ctx.fillText(highlightPick ? 'تم اختيار الموعد ✓' : (s.free ? 'متاح للحجز' : s.p), sx + 97, sy + 56);
        }
        this.drawUIRow(ctx, 114, 792, 820, 56, '🛡️ مانع التضارب التلقائي: ينبّه الاستقبال ويقترح أقرب موعد متاح فوراً', 'نشط 100%', { hl: true });
        ctx.restore();
    },

    _scene03DigitalConsent(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '03. إقرار موافقة المريض بالتوقيع الإلكتروني (جديد v4.16)',
            'توقيع المريض على الشاشة',
            'وأرشفة قانونية ثنائية اللغة',
            'لا مزيد من الأوراق الضائعة — إقرارات طبية رسمية موقّعة ومؤرشفة في ملف المريض',
            [
                '5 قوالب طبية جاهزة (كشف وعلاج عام • جلسات تأهيل • إجراء جراحي/أسنان • أشعة بالصبغة • مخصص)',
                'توقيع إلكتروني حي بالماوس أو اللمس (تابلت الاستقبال) مع الهوية الوطنية وصفة الموقّع',
                'كود تحقق فريد (CNS-Verify) + سجل تدقيق Audit Log + طباعة فورية A4 ثنائية اللغة AR/EN'
            ],
            lt
        );

        // Left Full Consent Document Card with LIVE Animated Signature!
        const p = this.easeOutCubic(lt * 2.2);
        ctx.save();
        ctx.globalAlpha = p;
        this.drawCard(ctx, 96, 152 + (1 - p) * 24, 856, 718, 26, { borderColor: '#0d9488', borderWidth: 2.6 });

        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '900 24px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('✍️ إقرار موافقة المريض المستنيرة — Informed Medical Consent', 920, 198);
        this.drawPill(ctx, 'ثنائي اللغة AR/EN', 214, 198, { bg: '#f3e8ff', color: '#7c3aed' });

        this.drawUIRow(ctx, 128, 240, 792, 58, '👤 المريض: خالد عبد الله العتيبي • الهوية: 1094827165', 'مؤكد الهوية', { hl: true });
        this.drawUIRow(ctx, 128, 310, 792, 58, '🩺 الإجراء: برنامج جلسات علاج طبيعي وتأهيل حركي', 'د. أحمد الشناوي', { tagBg: '#e0f2fe', tagColor: '#0284c7' });

        // Bilingual Clauses box
        this.drawCard(ctx, 128, 384, 792, 190, 18, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
        ctx.font = '700 17.5px "Cairo", sans-serif'; ctx.fillStyle = '#1e293b';
        this._drawWrappedRTL(ctx, 'أقر أنا الموقع أدناه بموافقتي الكاملة والطوعية على إجراء الفحص والخطة العلاجية المقررة بعد شرح كافة التفاصيل والتعليمات الطبية.', 898, 434, 745, 30);
        ctx.direction = 'ltr'; ctx.textAlign = 'left';
        ctx.font = '600 15.5px "Segoe UI", sans-serif'; ctx.fillStyle = '#475569';
        ctx.fillText('I hereby give my full informed consent to undergo the prescribed examination and therapy plan.', 152, 514, 745);
        ctx.fillText('All medical instructions, options, and safety protocols have been clearly explained to me.', 152, 540, 745);

        // LIVE Animated Signature Pad Canvas!
        this.drawCard(ctx, 128, 594, 792, 184, 18, { bg: '#f0fdfa', borderColor: '#0d9488', borderWidth: 2, shadow: false });
        ctx.direction = 'rtl'; ctx.textAlign = 'right';
        ctx.font = '800 17px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('✍️ مربع التوقيع الإلكتروني المباشر (Touch / Mouse Canvas):', 898, 622);

        this.drawCard(ctx, 152, 646, 744, 114, 14, { bg: '#ffffff', borderColor: '#cbd5e1', shadow: false });

        // Animated signature curve drawn progressively from lt=1.0 to lt=3.6
        const sigProg = this.clamp01((lt - 0.8) / 2.6);
        const pts = [
            [790, 725], [760, 682], [732, 728], [700, 695], [665, 722],
            [628, 672], [595, 730], [552, 692], [510, 718], [462, 680],
            [420, 720], [360, 706], [295, 714], [240, 705]
        ];
        const totalSegs = pts.length - 1;
        const drawnFloat = sigProg * totalSegs;
        ctx.save();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 0; i < totalSegs; i++) {
            if (drawnFloat >= i + 1) {
                ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
            } else if (drawnFloat > i) {
                const f = drawnFloat - i;
                ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
                break;
            }
        }
        ctx.stroke();
        ctx.restore();

        // Verification stamp pops in once signed
        if (sigProg >= 0.95) {
            const sp = this.easeOutBack((lt - 3.3) * 3);
            ctx.save();
            ctx.globalAlpha = this.clamp01(sp);
            this.drawPill(ctx, '✅ تم التوقيع والأرشفة • كود التحقق: CNS-8492-VERIFIED', 524, 822, {
                bg: '#d1fae5', borderColor: '#059669', color: '#065f46', font: '900 18px "Cairo", sans-serif', h: 46, px: 24
            });
            ctx.restore();
        }
        ctx.restore();
    },

    _scene04DoctorIcd10(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '04. شاشة الطبيب والتكويد القياسي (ICD-10 & CPT)',
            'ملف مريض 360° وتكويد ICD-10',
            'وروشتة طبية ثنائية اللغة',
            'متوافق تماماً مع معايير شركات التأمين في مصر والسعودية (نفيس NPHIES) والإمارات',
            [
                'قاموس مدمج لأشهر 60 كود تشخيص ICD-10 و 15 كود خدمة CPT/SBS مع اقتراح فوري أثناء الكتابة',
                'روشتة طبية ذكية ثنائية اللغة (عربي + English) بمقاس A4 وحراري 80mm وفاحص التداخلات الدوائية',
                'تحويل فوري لطلبات المعمل والأشعة والعمليات مع متابعة تاريخ المريض وطباعة التقارير الطبية'
            ],
            lt
        );

        const p1 = this.easeOutCubic(lt * 2.2);
        ctx.save();
        ctx.globalAlpha = p1;
        this.drawCard(ctx, 84, 152, 880, 340, 24, { borderColor: lt < 3 ? '#7c3aed' : '#dce8ec', borderWidth: lt < 3 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🧬 التكويد الطبي القياسي (ICD-10 & CPT/SBS)', 936, 194);
        this.drawPill(ctx, 'NPHIES & Malaffi Ready', 222, 194, { bg: '#f3e8ff', color: '#7c3aed' });

        this.drawUIRow(ctx, 114, 236, 820, 68, '[M54.5] ألم أسفل الظهر — Low Back Pain', 'ICD-10 ✓', { hl: true, tagBg: '#f3e8ff', tagColor: '#7c3aed' });
        this.drawUIRow(ctx, 114, 316, 820, 68, '[I10] ارتفاع ضغط الدم — Essential Hypertension', 'ICD-10', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 396, 820, 68, '[97110] جلسة تمارين علاجية وتأهيل حركي', 'CPT / SBS', { tagBg: '#d1fae5', tagColor: '#059669' });
        ctx.restore();

        const p2 = this.easeOutCubic((lt - 0.5) * 2.2);
        ctx.save();
        ctx.globalAlpha = p2;
        this.drawCard(ctx, 84, 516, 880, 354, 24, { borderColor: lt >= 3 ? '#0d9488' : '#dce8ec', borderWidth: lt >= 3 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('℞ الروشتة الطبية الرسمية / Official Medical Prescription', 936, 558);
        this.drawPill(ctx, '🌐 عربي + EN', 194, 558, { bg: '#e6f7f5', color: '#0f766e' });

        this.drawUIRow(ctx, 114, 602, 820, 64, '1. Amlodipine 5mg — 1 Tab Daily / قرص يومياً بعد الإفطار', 'آمن دوائياً ✓', { tagBg: '#d1fae5', tagColor: '#059669' });
        this.drawUIRow(ctx, 114, 678, 820, 64, '2. Celecoxib 200mg — 1 Cap PM / كبسولة مساءً لمدة 7 أيام', 'فاحص التداخلات', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 754, 820, 64, '🖨️ طباعة فورية A4 / 80mm / PDF + 💬 إرسال مباشر على واتساب', 'بضغطة زر', { hl: true });
        ctx.restore();
    },

    _scene05Dentistry(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '05. بوابة عيادات ومراكز طب الأسنان',
            'مخطط 32 سن تفاعلي (FDI)',
            'وأشعة بانوراما وخطة علاج',
            'منظومة طب أسنان مستقلة مدمجة بالكامل تغنيك عن أي برنامج خارجي',
            [
                'مخطط أسنان رقمي لـ 32 سن (FDI) لتوثيق التسوس والحشو وعلاج العصب والتركيبات والزراعة',
                'طلب أشعة البانوراما (OPG) والمقطعية ثلاثية الأبعاد (CBCT) بضغطة زر',
                'خطة علاج وتسعير مفصل لكل سن + روشتات أسنان جاهزة وتحاليل السيولة والسكر'
            ],
            lt
        );

        this.drawCard(ctx, 84, 160, 880, 410, 24, { borderColor: '#0d9488', borderWidth: 2.5 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🦷 مخطط الأسنان الرقمي (FDI Odontogram — 32 سن)', 936, 204);
        this.drawPill(ctx, 'تفاعلي بالكامل', 190, 204, { bg: '#e6f7f5', color: '#0f766e' });

        const upper = [
            { n: '18' }, { n: '17' }, { n: '16', s: 'عصب', bg: '#fef2f2', bd: '#ef4444', c: '#b91c1c' },
            { n: '15' }, { n: '14', s: 'حشو', bg: '#eff6ff', bd: '#3b82f6', c: '#1d4ed8' }, { n: '13' }, { n: '12' }, { n: '11' }
        ];
        const lower = [
            { n: '48' }, { n: '47' }, { n: '46', s: 'زراعة', bg: '#f0fdfa', bd: '#0d9488', c: '#0f766e' },
            { n: '45' }, { n: '44' }, { n: '43', s: 'طربوش', bg: '#fefce8', bd: '#eab308', c: '#a16207' }, { n: '42' }, { n: '41' }
        ];
        const drawArch = (arr, y0) => {
            for (let i = 0; i < arr.length; i++) {
                const tx = 114 + i * 104;
                const item = arr[i];
                const pop = this.easeOutBack((lt - 0.12 * i) * 2.5);
                ctx.save();
                ctx.globalAlpha = this.clamp01(pop);
                this.drawCard(ctx, tx, y0, 94, 118, 16, {
                    bg: item.bg || '#f8fafc', borderColor: item.bd || '#cbd5e1', borderWidth: item.s ? 2.4 : 1.5, shadow: Boolean(item.s)
                });
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.font = '900 22px "Cairo", monospace'; ctx.fillStyle = item.c || '#0f172a';
                ctx.fillText(item.n, tx + 47, y0 + 42);
                ctx.font = '800 15px "Cairo", sans-serif'; ctx.fillStyle = item.c || '#94a3b8';
                ctx.fillText(item.s || 'سليم', tx + 47, y0 + 82);
                ctx.restore();
            }
        };
        drawArch(upper, 250);
        drawArch(lower, 404);

        this.drawCard(ctx, 84, 598, 880, 260, 24, { borderColor: '#0284c7', borderWidth: 2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩻 أشعة الأسنان + تحاليل ما قبل الجراحة', 936, 640);
        this.drawUIRow(ctx, 114, 682, 820, 68, 'أشعة بانوراما (OPG) + مقطعية ثلاثية الأبعاد (CBCT)', 'تحويل لحظي ✓', { hl: true });
        this.drawUIRow(ctx, 114, 764, 820, 68, 'باقة تحاليل قبل الجراحة (CBC • PT/INR • HbA1c)', 'مرسل للمعمل', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
    },

    _scene06LabRad(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '06. منظومة المعامل (LIS) والأشعة (RIS)',
            'معمل تحاليل 200+ فحص',
            'ومركز أشعة 170+ فحص + DICOM',
            'تعمل كأقسام متكاملة داخل المستشفى أو كبوابات مستقلة تماماً',
            [
                'المعمل (LIS): باركود حراري، ألوان أنابيب السحب، TAT، مقارنة Delta Check، وإنذار القيم الحرجة',
                'بوابة نتائج المريض بالـ QR والواتساب + تقرير مجمّع أنيق لكل تحاليل المريض',
                'الأشعة (RIS): جدولة الأجهزة لمنع التضارب، بروتوكول أمان الصبغة (الكرياتينين)، وروابط DICOM Viewer'
            ],
            lt
        );

        // Top: Lab LIS Pro
        this.drawCard(ctx, 84, 152, 880, 356, 24, { borderColor: lt < 3 ? '#0d9488' : '#dce8ec', borderWidth: lt < 3 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🧪 منظومة المعمل (LIS Pro) — الباركود والأنابيب والقيم الحرجة', 936, 194);
        this.drawPill(ctx, 'TAT: 42 دقيقة', 190, 194, { bg: '#e6f7f5', color: '#0f766e' });

        const tubes = [
            { name: 'EDTA بنفسجي', desc: 'CBC • HbA1c', cap: '#7c3aed' },
            { name: 'SST أصفر', desc: 'كبد وكلى ودهون', cap: '#d97706' },
            { name: 'Citrate أزرق', desc: 'PT • PTT • INR', cap: '#0284c7' }
        ];
        for (let i = 0; i < 3; i++) {
            const tx = 350 + (2 - i) * 204;
            this.drawCard(ctx, tx, 234, 190, 118, 16, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
            this.rr(ctx, tx + 20, 248, 150, 10, 5); ctx.fillStyle = tubes[i].cap; ctx.fill();
            ctx.textAlign = 'center'; ctx.font = '900 17px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
            ctx.fillText(tubes[i].name, tx + 95, 290);
            ctx.font = '600 14px "Cairo", sans-serif'; ctx.fillStyle = '#64748b';
            ctx.fillText(tubes[i].desc, tx + 95, 322);
        }
        // Barcode box with animated red scan beam
        this.drawCard(ctx, 114, 234, 218, 118, 16, { bg: '#ffffff', borderColor: '#cbd5e1', shadow: false });
        for (let b = 0; b < 24; b++) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(138 + b * 7, 254, (b % 3 === 0 ? 4 : 2), 56);
        }
        const scanY = 254 + ((lt * 46) % 56);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.75)';
        ctx.fillRect(130, scanY, 186, 3);
        ctx.textAlign = 'center'; ctx.font = '800 14px monospace'; ctx.fillStyle = '#0f172a';
        ctx.fillText('SMP-2026-8492', 223, 330);

        // Critical Value Pulse Strip
        const pulse = 0.85 + 0.15 * Math.sin(lt * 8);
        ctx.save(); ctx.globalAlpha = pulse;
        this.drawCard(ctx, 114, 372, 820, 54, 14, { bg: '#fef2f2', borderColor: '#fca5a5', shadow: false });
        ctx.textAlign = 'center'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.fillStyle = '#b91c1c';
        ctx.fillText('🚨 إنذار قيمة حرجة (Critical Value) + مقارنة Delta Check آلية + رابط QR للمريض', 524, 400);
        ctx.restore();
        this.drawUIRow(ctx, 114, 438, 820, 52, 'تقرير معمل مجمّع A4 + إرسال فوري على واتساب المريض', 'معتمد ✓', { hl: true });

        // Bottom: Radiology RIS
        this.drawCard(ctx, 84, 534, 880, 338, 24, { borderColor: lt >= 3 ? '#0284c7' : '#dce8ec', borderWidth: lt >= 3 ? 2.6 : 1.8 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩻 منظومة الأشعة التشخيصية (RIS) — أمان الصبغة و DICOM', 936, 576);
        this.drawPill(ctx, '170+ فحص', 176, 576, { bg: '#e0f2fe', color: '#0284c7' });

        this.drawUIRow(ctx, 114, 618, 820, 68, 'جدولة أجهزة الرنين MRI والمقطعية CT والسونار والدوبلر', 'صفر تضارب ✓', { hl: true });
        this.drawUIRow(ctx, 114, 698, 820, 68, 'بروتوكول أمان الصبغة: Creatinine 0.9 • صيام 6 ساعات • لا حساسية', 'آمن للفحص', { tagBg: '#d1fae5', tagColor: '#059669' });
        this.drawUIRow(ctx, 114, 778, 820, 68, 'قوالب تقارير إشعاعية معتمدة + دعم روابط DICOM Viewer', 'تقرير فوري', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
    },

    _scene07GulfZatca(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx,
            '07. الجاهزية الخليجية والدولية (جديد v4.15)',
            '8 عملات خليجية، ضريبة VAT',
            'وباركود ZATCA QR الرسمي',
            'تبديل كامل للسوق والعملة والضريبة لكل فرع بضغطة زر واحدة',
            [
                '8 أسواق وعملات جاهزة: مصر EGP • السعودية SAR • الإمارات AED • الكويت KWD • قطر • عُمان • البحرين • USD',
                'احتساب دقيق لضريبة القيمة المضافة VAT (شامل / غير شامل / إعفاء ضريبي للمواطن 0%)',
                'فاتورة ضريبية مبسطة ثنائية اللغة + باركود هيئة الزكاة السعودية ZATCA QR (يعمل Offline 100%)'
            ],
            lt
        );

        // Top: 8 Country Pills popping in
        this.drawCard(ctx, 84, 152, 880, 240, 24, { borderColor: '#0d9488', borderWidth: 2.2 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🌍 تبديل فوري بين 8 أسواق وعملات خليجية ودولية', 936, 194);

        const mkts = [
            { l: '🇸🇦 السعودية SAR • 15%', hl: true }, { l: '🇦🇪 الإمارات AED • 5%' },
            { l: '🇪🇬 مصر EGP • 0%' }, { l: '🇰🇼 الكويت KWD' },
            { l: '🇶🇦 قطر QAR' }, { l: '🇴🇲 عُمان OMR • 5%' },
            { l: '🇧🇭 البحرين BHD • 10%' }, { l: '🌍 دولي USD ($)' }
        ];
        for (let i = 0; i < mkts.length; i++) {
            const p = this.easeOutBack((lt - i * 0.1) * 2.5);
            const col = i % 4, row = Math.floor(i / 4);
            const mx = 114 + (3 - col) * 208;
            const my = 236 + row * 68;
            ctx.save(); ctx.globalAlpha = this.clamp01(p);
            this.drawCard(ctx, mx, my, 196, 54, 14, {
                bg: mkts[i].hl ? '#0d9488' : '#f8fbfc',
                borderColor: mkts[i].hl ? '#0f766e' : '#dce8ec',
                shadow: Boolean(mkts[i].hl)
            });
            ctx.textAlign = 'center'; ctx.font = '800 16px "Cairo", sans-serif';
            ctx.fillStyle = mkts[i].hl ? '#ffffff' : '#0f172a';
            ctx.fillText(mkts[i].l, mx + 98, my + 28);
            ctx.restore();
        }

        // Bottom: Live Simplified Tax Invoice + Animated ZATCA QR Scan Beam!
        this.drawCard(ctx, 84, 416, 880, 456, 24, { borderColor: '#0d9488', borderWidth: 2.8 });
        ctx.textAlign = 'right'; ctx.font = '900 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('🧾 فاتورة ضريبية مبسطة / Simplified Tax Invoice', 936, 460);
        this.drawPill(ctx, 'ZATCA Phase-1 Compliant', 224, 460, { bg: '#d1fae5', color: '#065f46' });

        // Animated counters
        const cf = this.easeOutCubic(lt / 2.2);
        const sub = (300 * cf).toFixed(2);
        const vat = (45 * cf).toFixed(2);
        const tot = (345 * cf).toFixed(2);

        this.drawUIRow(ctx, 344, 508, 592, 68, 'الرقم الضريبي / VAT No: 310123456700003', 'مسجل ✓', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 344, 588, 592, 68, 'المجموع قبل الضريبة / Subtotal', `${sub} SAR`, { tagBg: '#f1f5f9', tagColor: '#334155' });
        this.drawUIRow(ctx, 344, 668, 592, 68, 'ضريبة القيمة المضافة / VAT (15%)', `${vat} SAR`, { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 344, 748, 592, 82, 'الإجمالي شامل الضريبة / Grand Total', `${tot} SAR`, { hl: true, tagBg: '#0d9488', tagColor: '#ffffff' });

        // Authentic Crisp QR Matrix + Glowing Teal Scan Beam
        const qx = 114, qy = 516, qs = 204;
        this.drawCard(ctx, qx, qy, qs, qs + 44, 18, { bg: '#ffffff', borderColor: '#0d9488', borderWidth: 2.2 });
        const cell = 8, offX = qx + 18, offY = qy + 18;
        const drawFinder = (gx, gy) => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(offX + gx * cell, offY + gy * cell, 7 * cell, 7 * cell);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(offX + (gx + 1) * cell, offY + (gy + 1) * cell, 5 * cell, 5 * cell);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(offX + (gx + 2) * cell, offY + (gy + 2) * cell, 3 * cell, 3 * cell);
        };
        drawFinder(0, 0); drawFinder(14, 0); drawFinder(0, 14);
        ctx.fillStyle = '#0f172a';
        for (let r = 0; r < 21; r++) {
            for (let c = 0; c < 21; c++) {
                const inF = (r < 8 && c < 8) || (r < 8 && c > 12) || (r > 12 && c < 8);
                if (!inF && ((r * 7 + c * 13 + r * c) % 3 === 0)) {
                    ctx.fillRect(offX + c * cell, offY + r * cell, cell - 0.5, cell - 0.5);
                }
            }
        }
        // Sweeping teal scan laser
        const beamY = offY + ((t * 90) % (21 * cell));
        const bg = ctx.createLinearGradient(0, beamY - 14, 0, beamY + 14);
        bg.addColorStop(0, 'rgba(13,148,136,0)');
        bg.addColorStop(0.5, 'rgba(13,148,136,0.85)');
        bg.addColorStop(1, 'rgba(13,148,136,0)');
        ctx.fillStyle = bg;
        ctx.fillRect(offX - 4, beamY - 14, 21 * cell + 8, 28);

        ctx.textAlign = 'center'; ctx.font = '900 15px "Cairo", monospace'; ctx.fillStyle = '#0f766e';
        ctx.fillText('ZATCA TLV Base64', qx + qs / 2, qy + qs + 24);
    },

    _scene08FinanceExcel(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '08. المحاسبة، قراءة الإكسل الشهري، ومعادلة الخزنة',
            'استيراد شغل الشهر إكسل',
            'ومجمّع حالات كل طبيب بالقرش',
            'ارفع شيت الإيرادات والمصروفات ليسمّع تلقائياً في الخزنة والمحاسب والمدير',
            [
                'قراءة شيت شغل الشهر (إيرادات) وشيت المصروفات من Excel لكل الأوراق بدون أخطاء حسابية',
                'تقرير «إجراءات اليوم بيومه» + «مجمّع حالات كل طبيب (🩺 كشف • 🔁 متابعة • ⚡ جلسات)»',
                'معادلة رصيد الخزنة بالقرش (افتتاحي + محصّل − مصروفات) + تقفيل وردية ومطالبات تأمين'
            ],
            lt
        );

        // Top: Animated Doctor Cases Aggregator Bars
        this.drawCard(ctx, 84, 152, 880, 410, 24, { borderColor: '#0d9488', borderWidth: 2.5 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('👨‍⚕️ مجمّع حالات كل طبيب (كشف • متابعة • جلسات)', 936, 194);
        this.drawPill(ctx, 'من الإكسل والنظام', 194, 194, { bg: '#e6f7f5', color: '#0f766e' });

        const docs = [
            { name: 'د. أحمد الشناوي', ex: 42, fl: 18, se: 64, rev: '58,400' },
            { name: 'د. سارة المنصور', ex: 35, fl: 21, se: 48, rev: '44,900' },
            { name: 'د. كريم البحيري', ex: 28, fl: 14, se: 52, rev: '41,200' }
        ];
        const bp = this.easeOutCubic(lt / 2.2);
        for (let i = 0; i < docs.length; i++) {
            const dy = 242 + i * 102;
            const d = docs[i];
            this.drawCard(ctx, 114, dy, 820, 88, 16, { bg: '#f8fbfc', borderColor: '#e2edf0', shadow: false });
            ctx.textAlign = 'right'; ctx.font = '900 19px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
            ctx.fillText(d.name, 912, dy + 28);
            ctx.textAlign = 'left'; ctx.font = '900 19px monospace'; ctx.fillStyle = '#059669';
            ctx.fillText(`${d.rev} EGP`, 136, dy + 28);

            // Animated stacked bar (Checkup + Followup + Sessions)
            const totalW = 760 * bp;
            const sum = d.ex + d.fl + d.se;
            const w1 = totalW * (d.ex / sum), w2 = totalW * (d.fl / sum), w3 = totalW * (d.se / sum);
            this.rr(ctx, 912 - w1, dy + 52, Math.max(4, w1 - 4), 22, 6); ctx.fillStyle = '#0284c7'; ctx.fill();
            this.rr(ctx, 912 - w1 - w2, dy + 52, Math.max(4, w2 - 4), 22, 6); ctx.fillStyle = '#7c3aed'; ctx.fill();
            this.rr(ctx, 912 - w1 - w2 - w3, dy + 52, Math.max(4, w3 - 4), 22, 6); ctx.fillStyle = '#0d9488'; ctx.fill();
        }

        // Bottom: Exact Treasury Equation
        this.drawCard(ctx, 84, 586, 880, 286, 24, { borderColor: '#d97706', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🏦 معادلة رصيد الخزنة الفعلي بالقرش (دقة 100%)', 936, 628);
        this.drawUIRow(ctx, 114, 670, 820, 62, 'الرصيد الافتتاحي + المحصّل الفعلي (كاش + فيزا + محافظ) − المصروفات', 'مطابقة لحظية ✓', { hl: true });
        this.drawUIRow(ctx, 114, 746, 820, 62, 'إجمالي إجراءات اليوم بيومه + ضريبة VAT المحصّلة + تقفيل الوردية', 'تصدير Excel', { tagBg: '#fef3c7', tagColor: '#d97706' });
    },

    _scene09HrCommissions(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx,
            '09. الموارد البشرية (HR) ونسب الأطباء',
            'شيت البصمة إكسل والمرتبات',
            'ونسب الأطباء (كاش + تعاقد)',
            'أتمتة كاملة للرواتب والعمولات كل نهاية شهر بضغطة زر',
            [
                'رفع شيت جهاز البصمة من Excel لحساب الحضور والتأخيرات والإضافي والخصومات تلقائياً',
                'إصدار مسير الرواتب الشهري وقسائم رواتب رسمية مع تصدير فوري لملف Excel',
                'احتساب نسب ومستحقات الأطباء (نسبة % أو مبلغ ثابت) من الكشوفات والجلسات وتحويلات المعمل والأشعة'
            ],
            lt
        );

        // Top: Biometric Fingerprint Scan + Payroll
        this.drawCard(ctx, 84, 160, 880, 336, 24, { borderColor: '#0d9488', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('👥 شيت البصمة Excel واحتساب المرتبات الشهرية', 936, 204);

        this.drawUIRow(ctx, 310, 248, 626, 62, 'استيراد شيت جهاز البصمة الشهري (Excel)', 'حفظ فوري ✓', { hl: true });
        this.drawUIRow(ctx, 310, 324, 626, 62, 'التأخيرات • الإضافي • السلف • الجزاءات', 'ربط آلي', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 310, 400, 626, 62, 'مسير الرواتب الشهري + قسيمة لكل موظف', 'Excel + طباعة', { tagBg: '#d1fae5', tagColor: '#059669' });

        // Animated Fingerprint Rings Box
        this.drawCard(ctx, 114, 248, 178, 214, 20, { bg: '#f0fdfa', borderColor: '#99f6e4', shadow: false });
        const fcx = 203, fcy = 355;
        ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 3.5;
        for (let r = 18; r <= 62; r += 14) {
            ctx.beginPath(); ctx.arc(fcx, fcy, r, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
            ctx.beginPath(); ctx.arc(fcx, fcy, r, Math.PI * 0.1, Math.PI * 0.85); ctx.stroke();
        }
        const fScan = 290 + ((t * 70) % 130);
        ctx.fillStyle = 'rgba(2,132,199,0.75)';
        ctx.fillRect(132, fScan, 142, 3.5);

        // Bottom: Doctor Commissions
        this.drawCard(ctx, 84, 524, 880, 344, 24, { borderColor: '#0284c7', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩺 كشف مستحقات ونسب الأطباء المعتمد', 936, 566);
        this.drawUIRow(ctx, 114, 610, 820, 64, 'نسبة الكشوفات والجلسات (كاش + تعاقد شركات)', '45% آلياً', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 688, 820, 64, 'عمولة إحالات معمل التحاليل (LIS) ومركز الأشعة (RIS)', '15% آلياً', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
        this.drawUIRow(ctx, 114, 766, 820, 68, 'صافي مستحقات الطبيب للصرف (سند رسمي معتمد)', 'جاهز للصرف ✓', { hl: true });
    },

    _scene10WarehouseSecurity(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx,
            '10. المخازن الأربعة، الفروع المعزولة، والأمان',
            '4 مخازن FEFO وفروع معزولة',
            'وحماية وسجل تدقيق Audit Log',
            'تحكم إداري كامل يمنع الهالك والتلاعب ويدعم التوسع لأي عدد من الفروع',
            [
                '4 مخازن فرعية (طبي • أسنان • كواشف معمل • أشعة) + صيدلية ومشتريات مربوطة بالخزنة',
                'تعدد فروع معزول 100% + قائمة «🧭 صلاحياتي» العلوية المنظمة + بداية نظيفة صفرية بدون بيانات وهمية',
                'سجل تدقيق ورقابة كامل (Audit Log) لكل تعديل أو حذف + خزنة نسخ احتياطي مشفّر AES-256'
            ],
            lt
        );

        this.drawCard(ctx, 84, 160, 880, 356, 24, { borderColor: '#0d9488', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('📦 المخازن الأربعة (FEFO) + المشتريات + الصيدلية', 936, 204);
        this.drawPill(ctx, 'صفر هالك', 176, 204, { bg: '#d1fae5', color: '#059669' });

        const wh = [
            { t: '1. المخزن الطبي الرئيسي', s: 'GRN معتمد', bg: '#e6f7f5', c: '#0f766e' },
            { t: '2. مستلزمات العيادات والأسنان', s: 'رصيد متوازن', bg: '#e0f2fe', c: '#0284c7' },
            { t: '3. كواشف وأنابيب المعمل', s: 'تنبيه نقص آلي', bg: '#fef3c7', c: '#d97706' },
            { t: '4. الصيدلية وأفلام الأشعة', s: 'صلاحية FEFO', bg: '#f3e8ff', c: '#7c3aed' }
        ];
        for (let i = 0; i < 4; i++) {
            const col = i % 2, row = Math.floor(i / 2);
            const wx = 114 + (1 - col) * 418;
            const wy = 248 + row * 94;
            this.drawCard(ctx, wx, wy, 402, 78, 16, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
            ctx.textAlign = 'right'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
            ctx.fillText(wh[i].t, wx + 382, wy + 28);
            this.drawPill(ctx, wh[i].s, wx + 100, wy + 52, { bg: wh[i].bg, color: wh[i].c, font: '800 14px "Cairo", sans-serif', h: 28, px: 12 });
        }
        this.drawUIRow(ctx, 114, 444, 820, 52, 'ربط كامل بين أوامر الشراء والمصروفات والخزنة بدون أرصدة وهمية', 'حقيقي 100%', { hl: true });

        this.drawCard(ctx, 84, 542, 880, 326, 24, { borderColor: '#7c3aed', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🛡️ الحوكمة، تعدد الفروع المعزول، والتشفير AES-256', 936, 584);
        this.drawUIRow(ctx, 114, 628, 820, 68, 'إضافة أي عدد فروع بعزل 100% للبيانات والحسابات والخزنة', 'Multi-Tenant', { hl: true });
        this.drawUIRow(ctx, 114, 708, 820, 68, 'سجل التدقيق (Audit Log): توثيق كل تعديل وحذف وخصم ومرتجع', 'رقابة كاملة', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
        this.drawUIRow(ctx, 114, 788, 820, 60, 'خزنة النسخ الاحتياطي المشفّر AES-256 + تعليمات تشغيل لكل يوزر', 'أمان كامل ✓', { tagBg: '#d1fae5', tagColor: '#059669' });
    },

    _scene11Competitors(ctx, lt) {
        ctx.save();
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 23px "Cairo", sans-serif'; ctx.fillStyle = '#0d9488';
        ctx.fillText('11. مقارنة موضوعية وصريحة بأشهر الأنظمة في السوق المحلي والخليجي', 960, 146);
        ctx.font = '900 46px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('لماذا يتفوّق «نظام الوجيه» على Odoo و CodeZone و Vezeeta؟', 960, 206);
        ctx.restore();

        const tx = 86, ty = 252, tw = 1748, rowH = 92;
        const cols = [
            { title: 'الميزة التشغيلية والمالية', w: 538 },
            { title: '🏆 نظام الوجيه (v4.16)', w: 310, win: true },
            { title: 'Odoo (أودو)', w: 230 },
            { title: 'CodeZone (كود زون)', w: 240 },
            { title: 'Vezeeta / Clinido', w: 220 },
            { title: 'برامج سطح المكتب', w: 210 }
        ];

        const rows = [
            ['جاهزية طبية كاملة من اليوم الأول (عيادات + معمل + أشعة + أسنان)', '✅ جاهز في نفس اليوم', '⚠️ شهور تخصيص', '✅ بتكلفة عالية', '❌ حجوزات فقط', '⚠️ موديولات متفرقة'],
            ['8 عملات خليجية + VAT + باركود ZATCA QR + طباعة AR/EN', '✅ مدمج بضغطة زر', '⚠️ إضافات مدفوعة', '⚠️ حسب الباقة', '❌ غير مكتمل', '❌ غير مدعوم'],
            ['أكواد ICD-10 & CPT + توقيع إلكتروني + منع تضارب Time Slots', '✅ مدمج بالكامل', '❌ غير طبي أصلاً', '✅ للمستشفيات', '⚠️ جزئي', '❌ غير متوفر'],
            ['استيراد الإكسل الشهري + مجمّع حالات كل طبيب + الخزنة بالقرش', '✅ تلقائي 100%', '❌ يحتاج مبرمج', '⚠️ تقارير ثابتة', '❌ بدون محاسبة', '❌ يدوي بالكامل'],
            ['الموارد البشرية (البصمة والرواتب) + 4 مخازن FEFO + نسب الأطباء', '✅ الكل في نظام واحد', '⚠️ باقات غالية', '✅ Enterprise', '❌ غير موجود', '❌ برامج منفصلة'],
            ['سهولة الاستخدام في زحمة الاستقبال + التكلفة السنوية للمركز', '🏆 الأوفر بـ 50–70%', '❌ معقد وغالي', '⚠️ تأسيس مرتفع', '⚠️ عمولات شهرية', '❌ مهدد بالفيروسات']
        ];

        this.drawCard(ctx, tx, ty, tw, 648, 24, { borderColor: '#dce8ec', borderWidth: 2 });

        // Header row (RTL: col 0 is rightmost!)
        let curX = tx + tw;
        for (let c = 0; c < cols.length; c++) {
            curX -= cols[c].w;
            ctx.save();
            ctx.fillStyle = cols[c].win ? '#0d9488' : '#f1f8fa';
            ctx.fillRect(curX, ty, cols[c].w, 78);
            ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '900 19px "Cairo", sans-serif';
            ctx.fillStyle = cols[c].win ? '#ffffff' : '#0f172a';
            ctx.fillText(cols[c].title, curX + cols[c].w / 2, ty + 40);
            ctx.restore();
        }

        // Animated data rows popping in one by one
        for (let r = 0; r < rows.length; r++) {
            const rp = this.easeOutCubic((lt - 0.35 * r) * 2.4);
            if (rp <= 0) continue;
            const ry = ty + 78 + r * rowH;
            ctx.save();
            ctx.globalAlpha = rp;
            let rx = tx + tw;
            for (let c = 0; c < cols.length; c++) {
                rx -= cols[c].w;
                if (cols[c].win) {
                    ctx.fillStyle = r % 2 === 0 ? '#ecfdf5' : '#f0fdfa';
                    ctx.fillRect(rx, ry, cols[c].w, rowH);
                    ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + rowH); ctx.moveTo(rx + cols[c].w, ry); ctx.lineTo(rx + cols[c].w, ry + rowH); ctx.stroke();
                } else if (r % 2 === 1) {
                    ctx.fillStyle = '#fafdfd';
                    ctx.fillRect(rx, ry, cols[c].w, rowH);
                }
                ctx.strokeStyle = '#eef4f6'; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(rx, ry + rowH); ctx.lineTo(rx + cols[c].w, ry + rowH); ctx.stroke();

                ctx.direction = 'rtl';
                ctx.textAlign = c === 0 ? 'right' : 'center';
                ctx.textBaseline = 'middle';
                ctx.font = cols[c].win ? '900 18.5px "Cairo", sans-serif' : (c === 0 ? '800 17.5px "Cairo", sans-serif' : '700 17px "Cairo", sans-serif');
                ctx.fillStyle = cols[c].win ? '#065f46' : '#334155';
                const txPos = c === 0 ? (rx + cols[c].w - 20) : (rx + cols[c].w / 2);
                ctx.fillText(rows[r][c], txPos, ry + rowH / 2, cols[c].w - 24);
            }
            ctx.restore();
        }
    },

    _scene12Finale(ctx, lt, t) {
        const p = this.easeOutBack(lt * 2);
        this.drawLogoCross(ctx, 960, 170, 108 * Math.min(1, p), t);

        this.drawPill(ctx, '🚀 جاهز لمصر والسعودية والإمارات والكويت وقطر وعُمان والبحرين', 960, 274, {
            bg: '#ffffff', borderColor: '#0d9488', color: '#0f766e', font: '800 22px "Cairo", sans-serif', h: 48, px: 30
        });

        ctx.save();
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 62px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('منظومتك الطبية بالكامل في نظام واحد سريع ومربح', 960, 362);
        ctx.font = '600 25px "Cairo", sans-serif'; ctx.fillStyle = '#475569';
        ctx.fillText('استقبال وقوائم يومية/شهرية • Time Slots وتوقيع إلكتروني • أطباء وICD-10 • أسنان ومعمل وأشعة • VAT و ZATCA QR • إكسل وخزنة وHR', 960, 434, 1520);
        ctx.restore();

        // Big CTA Card
        const cp = this.easeOutCubic((lt - 0.3) * 2.2);
        ctx.save(); ctx.globalAlpha = cp;
        this.drawCard(ctx, 360, 504 + (1 - cp) * 24, 1200, 344, 30, {
            bg: '#ffffff', borderColor: '#0d9488', borderWidth: 3.2, shadowColor: 'rgba(13,148,136,0.18)', shadowBlur: 40
        });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 42px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('جرّب النظام الحي بنفسك الآن واحجز نسختك الخاصة', 960, 584);
        ctx.font = '800 26px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('يُسلّم بهوية واسم وشعار مركزك مع دعم سحابي كامل وعزل فروع 100%', 960, 650);

        this.drawPill(ctx, 'https://al-wagih-clinic.vercel.app', 960, 748, {
            bg: '#e6f7f5', borderColor: '#0d9488', color: '#0f766e',
            font: '900 28px ui-monospace, SFMono-Regular, monospace', h: 66, px: 42
        });
        ctx.restore();
    },

    // =========================================================================
    // موسيقى خلفية هادئة (Web Audio API — بدون ملفات خارجية وتُدمج في الفيديو المحمّل!)
    // =========================================================================
    _ensureAudio() {
        if (!this._audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            this._audioCtx = new AC();
            this._masterGain = this._audioCtx.createGain();
            this._masterGain.gain.value = this.musicEnabled ? 0.14 : 0;
            this._masterGain.connect(this._audioCtx.destination);
            this._audioDest = this._audioCtx.createMediaStreamDestination();
            this._masterGain.connect(this._audioDest);
        }
        if (this._audioCtx.state === 'suspended') {
            this._audioCtx.resume().catch(() => {});
        }
        return this._audioCtx;
    },

    _startAmbientMusic() {
        const ac = this._ensureAudio();
        if (!ac) return;
        this._stopAmbientMusic();
        // Warm bright corporate major-7th progression (C5 -> G4 -> Am7 -> Fmaj7)
        const chords = [
            [261.63, 329.63, 392.00, 493.88],
            [196.00, 246.94, 293.66, 392.00],
            [220.00, 261.63, 329.63, 392.00],
            [174.61, 220.00, 261.63, 329.63]
        ];
        let step = 0;
        const playChord = () => {
            if (!this._audioCtx || (!this.isPlaying && !this.isExporting)) return;
            const now = this._audioCtx.currentTime;
            const notes = chords[step % chords.length];
            step++;
            notes.forEach((freq, idx) => {
                const osc = this._audioCtx.createOscillator();
                const g = this._audioCtx.createGain();
                osc.type = idx === 0 ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(freq, now);
                g.gain.setValueAtTime(0.0001, now);
                g.gain.linearRampToValueAtTime(0.18 / notes.length, now + 0.45);
                g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
                osc.connect(g);
                g.connect(this._masterGain);
                osc.start(now + idx * 0.06);
                osc.stop(now + 3.5);
            });
        };
        playChord();
        this._musicTimer = setInterval(playChord, 3200);
    },

    _stopAmbientMusic() {
        if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    },

    toggleMusic() {
        this.musicEnabled = !this.musicEnabled;
        if (this._masterGain && this._audioCtx) {
            this._masterGain.gain.setTargetAtTime(this.musicEnabled ? 0.14 : 0, this._audioCtx.currentTime, 0.1);
        }
        const btn = document.getElementById('vs-btn-music');
        if (btn) {
            btn.textContent = this.musicEnabled ? '🎵 موسيقى هادئة: شغّالة' : '🔇 الموسيقى: صامتة';
            btn.classList.toggle('active-pill', this.musicEnabled);
        }
    },

    toggleVoice() {
        this.voiceEnabled = !this.voiceEnabled;
        const btn = document.getElementById('vs-btn-voice');
        if (btn) {
            btn.textContent = this.voiceEnabled ? '🎙️ تعليق عربي: شغّال' : '🎙️ تعليق عربي: صامت';
            btn.classList.toggle('active-pill', this.voiceEnabled);
        }
        if (!this.voiceEnabled && window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        } else if (this.isPlaying) {
            this.lastSpokenScene = -1;
        }
    },

    _speakSceneIfNeeded(scene) {
        if (!this.voiceEnabled || this.isExporting || this.lastSpokenScene === scene.id) return;
        this.lastSpokenScene = scene.id;
        try {
            if (!('speechSynthesis' in window)) return;
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(`${scene.subtitleLead} ${scene.subtitleRest}`);
            u.lang = 'ar-SA';
            u.rate = 1.05;
            const voices = window.speechSynthesis.getVoices() || [];
            const ar = voices.find(v => /^ar/i.test(v.lang));
            if (ar) u.voice = ar;
            window.speechSynthesis.speak(u);
        } catch (e) {}
    },

    // =========================================================================
    // التحكم في التشغيل والتقديم والفصول (Playback Controls)
    // =========================================================================
    play() {
        if (this.isExporting) return;
        if (this.currentTime >= this.totalDuration - 0.15) this.currentTime = 0;
        this.isPlaying = true;
        this.lastSpokenScene = -1;
        this.lastFrameTs = performance.now();
        document.getElementById('vs-center-overlay')?.classList.add('hidden');
        this._startAmbientMusic();
        this._updatePlayButtons();
        const tick = (now) => {
            if (!this.isPlaying) return;
            const dt = Math.min(0.08, (now - this.lastFrameTs) / 1000);
            this.lastFrameTs = now;
            const nextT = this.currentTime + dt;
            if (nextT >= this.totalDuration) {
                this.renderAt(this.totalDuration - 0.01);
                this.pause();
                document.getElementById('vs-center-overlay')?.classList.remove('hidden');
                return;
            }
            this.renderAt(nextT);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    },

    pause() {
        this.isPlaying = false;
        if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        this._stopAmbientMusic();
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
        this._updatePlayButtons();
    },

    togglePlay() {
        if (this.isPlaying) this.pause();
        else this.play();
    },

    seekToPercent(pct) {
        if (this.isExporting) return;
        const p = this.clamp01(Number(pct));
        this.lastSpokenScene = -1;
        this.renderAt(p * this.totalDuration);
    },

    jumpToScene(sceneId) {
        if (this.isExporting) return;
        const s = this.SCENES.find(x => x.id === Number(sceneId));
        if (!s) return;
        this.lastSpokenScene = -1;
        this.renderAt(s.start + 0.05);
    },

    _updatePlayButtons() {
        const b = document.getElementById('vs-btn-play');
        if (b) b.textContent = this.isPlaying ? '⏸️ إيقاف مؤقت' : '▶️ تشغيل الفيديو';
    },

    _syncUI(scene, pct) {
        const scrub = document.getElementById('vs-scrubber');
        if (scrub) scrub.value = String(Math.round(pct * 1000));
        const timeEl = document.getElementById('vs-time-label');
        if (timeEl) {
            const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            timeEl.textContent = `${fmt(this.currentTime)} / ${fmt(this.totalDuration)}`;
        }
        document.querySelectorAll('.vs-chap-pill').forEach(el => {
            el.classList.toggle('active-chap', Number(el.dataset.scene) === scene.id);
        });
        if (this.isPlaying) this._speakSceneIfNeeded(scene);
    },

    // =========================================================================
    // محرك تصدير وتحميل ملف الفيديو الحقيقي (1-Click Real HD Video Download!)
    // =========================================================================
    pickBestMimeType() {
        if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
            return { mime: '', ext: 'webm' };
        }
        const candidates = [
            { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
            { mime: 'video/mp4', ext: 'mp4' },
            { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
            { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
            { mime: 'video/webm', ext: 'webm' }
        ];
        for (let i = 0; i < candidates.length; i++) {
            if (MediaRecorder.isTypeSupported(candidates[i].mime)) return candidates[i];
        }
        return { mime: '', ext: 'webm' };
    },

    async exportDownloadableVideo(quality = '720p') {
        if (this.isExporting) return;
        if (typeof MediaRecorder === 'undefined' || !this.canvas || !this.canvas.captureStream) {
            alert('متصفحك الحالي لا يدعم تسجيل الفيديو المباشر — يرجى فتح الصفحة في Google Chrome أو Microsoft Edge لتحميل الفيديو.');
            return;
        }

        this.pause();
        this.isExporting = true;
        this._exportAborted = false;

        const outW = quality === '1080p' ? 1920 : 1280;
        const outH = quality === '1080p' ? 1080 : 720;
        const bitrate = quality === '1080p' ? 5500000 : 2800000;

        // Offscreen export canvas scaled cleanly to requested HD resolution
        const expCanvas = document.createElement('canvas');
        expCanvas.width = outW;
        expCanvas.height = outH;
        const expCtx = expCanvas.getContext('2d');

        // Prepare overlay UI
        const ov = document.getElementById('vs-export-overlay');
        const bar = document.getElementById('vs-export-bar');
        const pctEl = document.getElementById('vs-export-pct');
        const statusEl = document.getElementById('vs-export-status');
        if (ov) ov.classList.remove('hidden');
        if (statusEl) statusEl.textContent = `جاري تصدير الفيديو بجودة ${quality} مع الموسيقى الخلفية (${Math.round(this.totalDuration)} ثانية)...`;

        // Setup audio track for video file
        this._ensureAudio();
        if (this._masterGain && this._audioCtx) {
            this._masterGain.gain.setValueAtTime(this.musicEnabled ? 0.16 : 0.0001, this._audioCtx.currentTime);
        }
        this._startAmbientMusic();

        const videoStream = expCanvas.captureStream(30);
        const tracks = [...videoStream.getVideoTracks()];
        if (this._audioDest && this._audioDest.stream) {
            tracks.push(...this._audioDest.stream.getAudioTracks());
        }
        const combinedStream = new MediaStream(tracks);

        const picked = this.pickBestMimeType();
        const recOpts = { videoBitsPerSecond: bitrate };
        if (picked.mime) recOpts.mimeType = picked.mime;

        const chunks = [];
        let recorder;
        try {
            recorder = new MediaRecorder(combinedStream, recOpts);
        } catch (e) {
            recorder = new MediaRecorder(videoStream);
        }
        this._mediaRecorder = recorder;

        recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        const donePromise = new Promise((resolve) => {
            recorder.onstop = () => resolve();
        });

        recorder.start(250);
        const startWall = performance.now();
        const totalMs = this.totalDuration * 1000;

        const exportLoop = () => {
            if (this._exportAborted) {
                try { recorder.stop(); } catch (e) {}
                return;
            }
            const elapsedMs = performance.now() - startWall;
            const sec = Math.min(this.totalDuration - 0.01, elapsedMs / 1000);
            this.renderAt(sec);
            expCtx.drawImage(this.canvas, 0, 0, outW, outH);

            const pct = Math.min(100, Math.round((elapsedMs / totalMs) * 100));
            const remSec = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));
            if (bar) bar.style.width = `${pct}%`;
            if (pctEl) pctEl.textContent = `${pct}% — متبقي ${remSec} ثانية`;

            if (elapsedMs < totalMs) {
                requestAnimationFrame(exportLoop);
            } else {
                try { recorder.stop(); } catch (e) {}
            }
        };
        requestAnimationFrame(exportLoop);

        await donePromise;
        this._stopAmbientMusic();
        this.isExporting = false;
        this._mediaRecorder = null;
        if (ov) ov.classList.add('hidden');

        if (this._exportAborted || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: picked.mime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Al-Wagih-Medical-ERP-v4.16-${quality}.${picked.ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        const toast = document.getElementById('vs-download-toast');
        if (toast) {
            toast.textContent = `✅ تم تحميل ملف الفيديو بنجاح (Al-Wagih-Medical-ERP-v4.16-${quality}.${picked.ext}) — جاهز للإرسال على واتساب والعرض!`;
            toast.classList.remove('hidden');
            setTimeout(() => toast.classList.add('hidden'), 6500);
        }
    },

    cancelExport() {
        this._exportAborted = true;
        try { if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') this._mediaRecorder.stop(); } catch (e) {}
    }
};

window.VideoStudio = VideoStudio;
