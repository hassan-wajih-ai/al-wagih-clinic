/**
 * محرك فيديو الموشن جرافيك الاحترافي (Full HD 1920x1080 — v4.19) + تصدير وتحميل مباشر MP4/WebM
 * Al Wagih Medical ERP v4.19 — 14-Scene Light-Theme Motion Graphics Studio & MediaRecorder Exporter
 */

const VideoStudio = {
    W: 1920,
    H: 1080,
    canvas: null,
    ctx: null,
    isPlaying: false,
    isExporting: false,
    musicEnabled: true,
    voiceEnabled: true,
    voiceRate: 1.30,
    currentTime: 0,
    lastFrameTs: 0,
    rafId: null,
    _activeSceneId: -1,
    _audioCtx: null,
    _musicTimer: null,
    _audioDest: null,
    _masterGain: null,
    _musicGain: null,
    _musicFilter: null,
    _voiceGain: null,
    _voiceEl: null,
    _voiceMediaSrc: null,
    _voiceBlobUrls: {},
    _voiceBlobPromises: {},
    _mediaRecorder: null,
    _exportAborted: false,

    SCENES: [
        {
            id: 1, start: 0.00, dur: 11.43, rawDur: 14.28, audioDur: 10.98, audio: 'audio/scene01.mp3?v=eg2',
            tag: '01 • البداية',
            title: 'نظام الوجيه الطبي العالمي v5.0 Global (8 أنظمة مستقلة)',
            subtitleLead: 'أهلاً بيك في نظام الوجيه الطبي:',
            subtitleRest: 'سيستم واحد شامل لإدارة العيادات والمستشفيات والمعامل بهوية مركزك في مصر والخليج.'
        },
        {
            id: 2, start: 11.43, dur: 11.45, rawDur: 14.30, audioDur: 11.00, audio: 'audio/scene02.mp3?v=eg2',
            tag: '02 • الاستقبال والمواعيد',
            title: 'قوائم يومية وشهرية + Time Slots لمنع التضارب',
            subtitleLead: 'في الاستقبال وقوائم العيادات:',
            subtitleRest: 'تقويم يومي وشهري يعزل حالات كل يوم لوحده، وجدول مواعيد يمنع تماماً أي تضارب بين الدكاترة.'
        },
        {
            id: 3, start: 22.88, dur: 12.60, rawDur: 15.79, audioDur: 12.15, audio: 'audio/scene03.mp3?v=eg2',
            tag: '03 • الحجز الأونلاين QR',
            title: 'بوابة حجز أونلاين لمرضى المركز بـ QR Code',
            subtitleLead: 'وفّر عمولات تطبيقات الحجز:',
            subtitleRest: 'صفحة حجز أونلاين وباركود QR باسم مركزك، المريض يحجز في 30 ثانية وتنزل فوراً للاستقبال.'
        },
        {
            id: 4, start: 35.48, dur: 11.23, rawDur: 14.02, audioDur: 10.78, audio: 'audio/scene04.mp3?v=eg2',
            tag: '04 • التوقيع الإلكتروني',
            title: 'إقرار موافقة المريض بالتوقيع الإلكتروني الحي',
            subtitleLead: 'مع إقرار الموافقة الرقمي:',
            subtitleRest: 'المريض بيوقّع مباشرة باللمس أو الماوس على 5 نماذج جاهزة مع طباعة A4 وأرشفة فورية.'
        },
        {
            id: 5, start: 46.71, dur: 12.32, rawDur: 15.43, audioDur: 11.87, audio: 'audio/scene05.mp3?v=eg2',
            tag: '05 • الطبيب و SOAP و قبل/بعد',
            title: 'ICD-10 • SOAP & BMI • قبل وبعد • روشتة AR/EN',
            subtitleLead: 'جوه غرفة الدكتور المتقدمة:',
            subtitleRest: 'ملف شامل فيه أكواد التشخيص العالمية ICD-10، ومقارنة صور قبل وبعد العلاج، وروشتة عربي وإنجليزي.'
        },
        {
            id: 6, start: 59.03, dur: 11.99, rawDur: 15.00, audioDur: 11.54, audio: 'audio/scene06.mp3?v=eg2',
            tag: '06 • طب الأسنان',
            title: 'بوابة طب الأسنان المستقلة (32 سن FDI)',
            subtitleLead: 'ولعيادات ومراكز طب الأسنان:',
            subtitleRest: 'بوابة خاصة بمخطط تفاعلي لـ 32 سن لتسجيل العصب والحشو والزراعة وأشعة البانوراما.'
        },
        {
            id: 7, start: 71.02, dur: 11.54, rawDur: 14.42, audioDur: 11.09, audio: 'audio/scene07.mp3?v=eg2',
            tag: '07 • المعمل والأشعة',
            title: 'معامل LIS Pro (200+ تحليل) وأشعة RIS (170+ فحص)',
            subtitleLead: 'في المعمل والأشعة التشخيصية:',
            subtitleRest: 'أكتر من 200 تحليل بباركود وبوابة نتايج للمريض، و170 فحص أشعة بجدولة للأجهزة و DICOM.'
        },
        {
            id: 8, start: 82.56, dur: 12.25, rawDur: 15.34, audioDur: 11.80, audio: 'audio/scene08.mp3?v=eg2',
            tag: '08 • الخليج و ZATCA QR',
            title: '8 عملات • ضريبة VAT • باركود ZATCA QR رسمي',
            subtitleLead: 'جاهز لمصر والخليج بـ 8 عملات:',
            subtitleRest: 'حساب دقيق للضريبة VAT، وفاتورة بباركود هيئة الزكاة السعودية ZATCA QR شغالة حتى بدون نت.'
        },
        {
            id: 9, start: 94.81, dur: 12.12, rawDur: 15.17, audioDur: 11.67, audio: 'audio/scene09.mp3?v=eg2',
            tag: '09 • الباقات و CRM والمالك',
            title: 'باقات الجلسات • CRM وتقييم Google • ملخص المالك',
            subtitleLead: 'لزيادة أرباح المركز الطبي:',
            subtitleRest: 'باقات جلسات وتقسيط، وتذكير الغد وتقييم Google Maps، وملخص يومي بيوصل لواتساب المالك بضغطة زر.'
        },
        {
            id: 10, start: 106.93, dur: 11.30, rawDur: 14.11, audioDur: 10.85, audio: 'audio/scene10.mp3?v=eg2',
            tag: '10 • المحاسبة والإكسل',
            title: 'استيراد شيت الشهر إكسل + مجمّع الأطباء + الخزنة',
            subtitleLead: 'في الحسابات والمالية:',
            subtitleRest: 'ارفع شيت الشهر من إكسل يطلّعلك تقرير اليوم بيومه، ومجمّع حالات كل دكتور، ورصيد الخزنة بدقة تامة.'
        },
        {
            id: 11, start: 118.23, dur: 12.07, rawDur: 15.10, audioDur: 11.62, audio: 'audio/scene11.mp3?v=eg2',
            tag: '11 • الموارد البشرية',
            title: 'شيت البصمة Excel • الرواتب • نسب الأطباء',
            subtitleLead: 'وفي شؤون العاملين والرواتب:',
            subtitleRest: 'ارفع شيت البصمة إكسل يطلّع مسيّر الرواتب تلقائي، ويحسب نسب ومستحقات كل دكتور بدون إكسل خارجي.'
        },
        {
            id: 12, start: 130.30, dur: 13.17, rawDur: 16.54, audioDur: 12.72, audio: 'audio/scene12.mp3?v=eg2',
            tag: '12 • المخازن والأمان',
            title: '4 مخازن FEFO • فروع معزولة 100% • تشفير AES-256',
            subtitleLead: 'المخازن والفروع والأمان:',
            subtitleRest: '4 مخازن بتتابع الصلاحية، وفروع متعددة معزولة تماماً، وسجل رقابة لكل حركة، ونسخ احتياطي مشفّر.'
        },
        {
            id: 13, start: 143.47, dur: 11.57, rawDur: 14.45, audioDur: 11.12, audio: 'audio/scene13.mp3?v=eg2',
            tag: '13 • مقارنة السوق',
            title: 'لماذا «الوجيه» يتفوّق على Odoo و CodeZone و Vezeeta؟',
            subtitleLead: 'بالمقارنة مع أشهر أنظمة السوق:',
            subtitleRest: 'أسرع وأسهل من Odoo، أوفر من CodeZone مع مرونة خليجية أعلى، وأشمل من Vezeeta و Clinido بدون عمولات.'
        },
        {
            id: 14, start: 155.04, dur: 10.58, rawDur: 12.58, audioDur: 9.68, audio: 'audio/scene14.mp3?v=eg2',
            tag: '14 • الختام',
            title: 'جرّب النظام الحي الآن بهوية مركزك',
            subtitleLead: 'نظام الوجيه الطبي العالمي v5.0 Global:',
            subtitleRest: 'جرّب النظام الحي دلوقتي بهوية وشعار مركزك، وابدأ التشغيل الفعلي خلال 72 ساعة فقط!'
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
        ctx.moveTo(cx, cy - size * 0.26); ctx.lineTo(cx, cy + size * 0.26);
        ctx.moveTo(cx - size * 0.26, cy); ctx.lineTo(cx + size * 0.26, cy);
        ctx.stroke();
        ctx.restore();
    },

    drawQrPattern(ctx, qx, qy, cell, seed, t, beamColor = 'rgba(13,148,136,0.85)') {
        const drawFinder = (gx, gy) => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(qx + gx * cell, qy + gy * cell, 7 * cell, 7 * cell);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(qx + (gx + 1) * cell, qy + (gy + 1) * cell, 5 * cell, 5 * cell);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(qx + (gx + 2) * cell, qy + (gy + 2) * cell, 3 * cell, 3 * cell);
        };
        drawFinder(0, 0); drawFinder(14, 0); drawFinder(0, 14);
        ctx.fillStyle = '#0f172a';
        for (let r = 0; r < 21; r++) {
            for (let c = 0; c < 21; c++) {
                const inF = (r < 8 && c < 8) || (r < 8 && c > 12) || (r > 12 && c < 8);
                if (!inF && ((r * 7 + c * 13 + r * c + seed) % 3 === 0)) {
                    ctx.fillRect(qx + c * cell, qy + r * cell, cell - 0.5, cell - 0.5);
                }
            }
        }
        const beamY = qy + ((t * 88) % (21 * cell));
        const bg = ctx.createLinearGradient(0, beamY - 12, 0, beamY + 12);
        bg.addColorStop(0, 'rgba(13,148,136,0)');
        bg.addColorStop(0.5, beamColor);
        bg.addColorStop(1, 'rgba(13,148,136,0)');
        ctx.fillStyle = bg;
        ctx.fillRect(qx - 4, beamY - 12, 21 * cell + 8, 24);
    },

    drawStudioBackground(ctx, t) {
        const g = ctx.createLinearGradient(0, 0, 0, this.H);
        g.addColorStop(0, '#fafefe');
        g.addColorStop(1, '#eef7f9');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.W, this.H);

        const orb1X = 1620 + Math.sin(t * 0.5) * 60, orb1Y = 170 + Math.cos(t * 0.4) * 35;
        const g1 = ctx.createRadialGradient(orb1X, orb1Y, 20, orb1X, orb1Y, 440);
        g1.addColorStop(0, 'rgba(13, 148, 136, 0.13)'); g1.addColorStop(1, 'rgba(13, 148, 136, 0)');
        ctx.fillStyle = g1; ctx.fillRect(0, 0, this.W, this.H);

        const orb2X = 280 + Math.cos(t * 0.45) * 70, orb2Y = 860 + Math.sin(t * 0.55) * 40;
        const g2 = ctx.createRadialGradient(orb2X, orb2Y, 20, orb2X, orb2Y, 480);
        g2.addColorStop(0, 'rgba(2, 132, 199, 0.11)'); g2.addColorStop(1, 'rgba(2, 132, 199, 0)');
        ctx.fillStyle = g2; ctx.fillRect(0, 0, this.W, this.H);

        ctx.save();
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.055)'; ctx.lineWidth = 1;
        for (let x = 0; x < this.W; x += 96) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke(); }
        for (let y = 0; y < this.H; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke(); }
        ctx.font = '700 32px "Cairo", sans-serif'; ctx.fillStyle = 'rgba(13, 148, 136, 0.16)';
        ctx.fillText('+', 64, 150 + Math.sin(t) * 6); ctx.fillText('+', 1848, 490 + Math.cos(t) * 6);
        ctx.fillText('+', 70, 840 + Math.cos(t * 0.8) * 6); ctx.fillText('+', 1840, 810 + Math.sin(t * 0.8) * 6);
        ctx.restore();
    },

    drawTopChrome(ctx, scene, t, globalPct) {
        ctx.fillStyle = 'rgba(13, 148, 136, 0.12)';
        ctx.fillRect(0, 0, this.W, 7);
        const pg = ctx.createLinearGradient(this.W, 0, 0, 0);
        pg.addColorStop(0, '#0284c7'); pg.addColorStop(0.5, '#0d9488'); pg.addColorStop(1, '#059669');
        ctx.fillStyle = pg;
        ctx.fillRect(this.W * (1 - globalPct), 0, this.W * globalPct, 7);

        if (scene.id === 1 || scene.id === 14) return;

        this.drawLogoCross(ctx, 1816, 62, 54, 0);
        ctx.save();
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '900 26px "Cairo", "Segoe UI", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('AL WAGIH MEDICAL ERP v5.0 Global — 8 أنظمة مستقلة', 1774, 63);

        const ecgX = 760, ecgW = 390, ecgY = 62;
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.45)'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ecgX, ecgY); ctx.lineTo(ecgX + 130, ecgY); ctx.lineTo(ecgX + 145, ecgY - 18);
        ctx.lineTo(ecgX + 158, ecgY + 20); ctx.lineTo(ecgX + 170, ecgY - 11); ctx.lineTo(ecgX + 182, ecgY);
        ctx.lineTo(ecgX + ecgW, ecgY); ctx.stroke();
        const dotX = ecgX + ((t * 140) % ecgW);
        ctx.beginPath(); ctx.arc(dotX, ecgY, 5, 0, Math.PI * 2); ctx.fillStyle = '#0d9488'; ctx.fill();

        this.drawPill(ctx, scene.tag, 224, 62, {
            bg: 'rgba(255,255,255,0.95)', borderColor: 'rgba(13,148,136,0.35)',
            color: '#0f766e', font: '800 19px "Cairo", sans-serif', h: 46, px: 22
        });
        ctx.restore();
    },

    drawSubtitleBar(ctx, scene, localT) {
        const alpha = this.easeOutCubic(localT * 2.5);
        const yOff = (1 - alpha) * 16;
        ctx.save(); ctx.globalAlpha = alpha;
        this.drawCard(ctx, 110, 932 + yOff, 1700, 88, 22, {
            bg: 'rgba(255,255,255,0.97)', borderColor: 'rgba(13,148,136,0.36)', borderWidth: 2.2, shadowBlur: 24
        });
        // Subtle live voice equalizer bars on the right when voiceover is active
        if (this.voiceEnabled && (this.isPlaying || this.isExporting) && localT < (scene.audioDur || scene.dur)) {
            for (let b = 0; b < 5; b++) {
                const bh = 10 + Math.abs(Math.sin(localT * 7.5 + b * 1.15)) * 22;
                this.rr(ctx, 1752 + b * 9, 976 + yOff - bh / 2, 5, bh, 3);
                ctx.fillStyle = '#0d9488';
                ctx.fill();
            }
        }
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 23px "Cairo", "Segoe UI", Tahoma, sans-serif'; ctx.fillStyle = '#1e293b';
        ctx.fillText(`${scene.subtitleLead}  ${scene.subtitleRest}`, 945, 977 + yOff, 1550);
        ctx.restore();
    },

    drawSplitRightChecklist(ctx, eyebrow, titleLine1, titleLine2, desc, bullets, localT, sceneDur) {
        const effDur = sceneDur || this._currentSceneDur || 14;
        ctx.save();
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        const p0 = this.easeOutCubic(localT * 2.4);
        ctx.globalAlpha = p0;
        ctx.font = '800 22.5px "Cairo", sans-serif'; ctx.fillStyle = '#0d9488';
        ctx.fillText(eyebrow, 1836, 152 + (1 - p0) * 18);
        ctx.font = '900 45px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText(titleLine1, 1836, 192 + (1 - p0) * 18);
        if (titleLine2) ctx.fillText(titleLine2, 1836, 250 + (1 - p0) * 18);
        const descY = titleLine2 ? 320 : 265;
        ctx.font = '600 21.5px "Cairo", sans-serif'; ctx.fillStyle = '#64748b';
        ctx.fillText(desc, 1836, descY, 800);

        // Sync bullet highlighting proportionally across the full spoken duration of the scene!
        const activeIdx = Math.min(bullets.length - 1, Math.floor((localT / Math.max(4, effDur - 1.0)) * bullets.length));
        let curY = descY + 54;
        for (let i = 0; i < bullets.length; i++) {
            const p = this.easeOutCubic((localT - 0.22 * i) * 2.1);
            if (p <= 0) continue;
            const isAct = i === activeIdx;
            const xShift = (1 - p) * 32 + (isAct ? -8 : 0);
            ctx.save(); ctx.globalAlpha = p;
            this.drawCard(ctx, 1020 + xShift, curY, 816, 102, 20, {
                bg: isAct ? '#ffffff' : 'rgba(255,255,255,0.88)',
                borderColor: isAct ? '#0d9488' : '#dce8ec',
                borderWidth: isAct ? 2.8 : 1.8,
                shadowColor: isAct ? 'rgba(13,148,136,0.16)' : 'rgba(15,23,42,0.04)'
            });
            ctx.beginPath(); ctx.arc(1796 + xShift, curY + 51, 20, 0, Math.PI * 2);
            ctx.fillStyle = isAct ? '#0d9488' : '#e6f7f5'; ctx.fill();
            ctx.font = '900 20px "Cairo", sans-serif'; ctx.fillStyle = isAct ? '#ffffff' : '#0d9488';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('✓', 1796 + xShift, curY + 52);

            ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
            ctx.font = '700 20px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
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
            if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[i]; }
            else cur = test;
        }
        if (cur) lines.push(cur);
        const startY = centerY - ((lines.length - 1) * lineH) / 2;
        for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], rightX, startY + i * lineH);
    },

    drawUIRow(ctx, x, y, w, h, rightText, leftTag, opts = {}) {
        this.drawCard(ctx, x, y, w, h, 14, {
            bg: opts.hl ? '#f0fdfa' : '#f8fbfc',
            borderColor: opts.hl ? '#0d9488' : '#e5eff2',
            borderWidth: opts.hl ? 2 : 1.4, shadow: false
        });
        ctx.save();
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = opts.font || '700 18.5px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText(rightText, x + w - 18, y + h / 2, w - 210);
        if (leftTag) {
            this.drawPill(ctx, leftTag, x + 98, y + h / 2, {
                bg: opts.tagBg || '#e6f7f5', color: opts.tagColor || '#0f766e',
                font: '800 15px "Cairo", sans-serif', h: 32, px: 14
            });
        }
        ctx.restore();
    },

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
        this._currentSceneDur = scene.dur;
        const globalPct = t / total;
        const fadeIn = this.clamp01(localT / 0.32);
        const fadeOut = this.clamp01((scene.dur - localT) / 0.22);
        const sceneAlpha = Math.min(fadeIn, scene.id === 14 ? 1 : fadeOut);

        this.drawStudioBackground(ctx, t);
        this.drawTopChrome(ctx, scene, t, globalPct);

        ctx.save();
        ctx.globalAlpha = sceneAlpha;
        switch (scene.id) {
            case 1: this._scene01Hero(ctx, localT, t); break;
            case 2: this._scene02ReceptionSlots(ctx, localT); break;
            case 3: this._scene03OnlineBookingQR(ctx, localT, t); break;
            case 4: this._scene04DigitalConsent(ctx, localT); break;
            case 5: this._scene05DoctorPro(ctx, localT, t); break;
            case 6: this._scene06Dentistry(ctx, localT); break;
            case 7: this._scene07LabRad(ctx, localT); break;
            case 8: this._scene08GulfZatca(ctx, localT, t); break;
            case 9: this._scene09GrowthCrmOwner(ctx, localT); break;
            case 10: this._scene10FinanceExcel(ctx, localT); break;
            case 11: this._scene11HrCommissions(ctx, localT, t); break;
            case 12: this._scene12WarehouseSecurity(ctx, localT); break;
            case 13: this._scene13Competitors(ctx, localT); break;
            case 14: this._scene14Finale(ctx, localT, t); break;
        }
        ctx.restore();

        this.drawSubtitleBar(ctx, scene, localT);
        this._syncUI(scene, globalPct);
    },

    _scene01Hero(ctx, lt, t) {
        const pLogo = this.easeOutBack(lt * 2.0);
        this.drawLogoCross(ctx, 960, 126, 90 * Math.min(1, pLogo), t);
        this.drawPill(ctx, '🌍 النسخة العالمية v5.0 Global — 8 أنظمة مستقلة (JCI / CBAHI / ISO 15189)', 960, 214, {
            bg: '#ffffff', borderColor: '#0d9488', color: '#0f766e', font: '800 21px "Cairo", sans-serif', h: 46, px: 28
        });
        ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 62px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('AL WAGIH MEDICAL ERP v5.0', 960, 290);
        ctx.font = '700 23.5px "Cairo", sans-serif'; ctx.fillStyle = '#475569';
        ctx.fillText('8 أنظمة مستقلة برابط لكل نظام: المستشفيات • العيادات • المعمل • الأشعة • الصيدلية • الأسنان • الجلدية والليزر • العلاج الطبيعي', 960, 354);
        ctx.restore();

        const cards = [
            { ico: '🌐', t: 'استقبال + Q-System + حجز QR (0%)', d: 'شاشة انتظار ونداء صوتي Q-System، قوائم يوم بيومه، Time Slots، Telemedicine وحجز أونلاين' },
            { ico: '✨', t: 'الطبيب • الجلدية SVG • العلاج الطبيعي', d: 'خريطة الوجه التفاعلية وعداد الليزر، خريطة الألم ومنحنى VAS/ROM، SOAP، وقبل وبعد' },
            { ico: '🔬', t: 'المعمل ISO 15189 والأشعة RIS', d: '200+ تحليل مع Levey-Jennings QC والسحب المنزلي، 170+ فحص مع الإملاء الصوتي وDICOM' },
            { ico: '🏥', t: 'المستشفيات HIS • الأسنان • الصيدلية', d: '16 سرير، عمليات، NEWS2، بنك دم، أسنان بالغ+أطفال+تعقيم، صيدلية بالتوريدات والبدائل' },
            { ico: '🌍', t: 'الجاهزية الخليجية (ZATCA) والباقات', d: '8 عملات خليجية، VAT وZATCA QR Offline، باقات جلسات، CRM وتقييم Google، وملخص المالك' },
            { ico: '📊', t: 'الإكسل الشهري • HR • المخازن والأمان', d: 'شيت الشهر ومجمّع الأطباء والخزنة بدقة 100%، بصمة ورواتب، 4 مخازن وفروع معزولة AES-256' }
        ];
        for (let i = 0; i < cards.length; i++) {
            const p = this.easeOutCubic((lt - 0.2 - i * 0.13) * 2.2);
            if (p <= 0) continue;
            const col = i % 3, row = Math.floor(i / 3);
            const w = 560, h = 192, gap = 28;
            const x = (this.W - (w * 3 + gap * 2)) / 2 + (2 - col) * (w + gap);
            const y = 424 + row * (h + 24) + (1 - p) * 26;
            const isHL = lt > 2.4 || i < 3;
            ctx.save(); ctx.globalAlpha = p;
            this.drawCard(ctx, x, y, w, h, 22, { bg: isHL ? '#ffffff' : '#f8fbfc', borderColor: isHL ? '#0d9488' : '#dce8ec', borderWidth: isHL ? 2.4 : 1.6 });
            this.drawCard(ctx, x + w - 82, y + 26, 58, 58, 16, { bg: '#e6f7f5', border: false, shadow: false });
            ctx.font = '28px "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(cards[i].ico, x + w - 53, y + 57);
            ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
            ctx.font = '800 21.5px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
            ctx.fillText(cards[i].t, x + w - 98, y + 32);
            ctx.font = '600 17px "Cairo", sans-serif'; ctx.fillStyle = '#64748b';
            this._drawWrappedRTL(ctx, cards[i].d, x + w - 98, y + 112, 435, 28);
            ctx.restore();
        }
    },

    _scene02ReceptionSlots(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '02. الاستقبال، القوائم اليومية، والمواعيد الذكية',
            'قوائم حجز يومية وشهرية', 'ومنع تلقائي لتضارب المواعيد',
            'تنظيم كامل في ساعات الذروة بعزل صارم لحالات كل يوم على حدة',
            [
                'شريط جانبي للتاريخ (يومي • أسبوعي • شهري) يعرض عيادات وحجوزات كل يوم بيومه فقط',
                'فصل تام بين حالات الحجز وحالات التأكيد داخل كل عيادة + سجل مرضى موحّد باستيراد Excel',
                'جدول مواعيد زمنية للأطباء (Time Slots 15–60 دقيقة) مع مانع تلقائي لتضارب الحجز'
            ], lt
        );
        this.drawCard(ctx, 84, 152, 880, 336, 24, { borderColor: lt < 2.8 ? '#0d9488' : '#dce8ec', borderWidth: lt < 2.8 ? 2.6 : 1.8 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🗓️ الشريط الجانبي للتقويم الشهري وعزل الحالات «يوم بيومه»', 936, 194);
        this.drawPill(ctx, 'يومي • أسبوعي • شهري', 214, 194, { bg: '#e6f7f5', color: '#0f766e' });
        this.drawUIRow(ctx, 114, 232, 820, 62, '📅 عيادة الباطنة اليومية — معزول ليوم 27 ديسمبر', 'حجز: 4 • مؤكد: 12', { hl: true, tagBg: '#d1fae5', tagColor: '#059669' });
        const activeDay = lt > 2.0 ? 27 : 26;
        for (let d = 0; d < 14; d++) {
            const dayNum = 17 + d, col = d % 7, row = Math.floor(d / 7);
            const cx = 114 + (6 - col) * 118, cy = 314 + row * 78;
            const isSel = dayNum === activeDay;
            this.drawCard(ctx, cx, cy, 108, 66, 14, { bg: isSel ? '#0d9488' : '#f8fbfc', borderColor: isSel ? '#0f766e' : '#e2edf0', shadow: isSel });
            ctx.textAlign = 'center'; ctx.font = '900 20px "Cairo", monospace'; ctx.fillStyle = isSel ? '#fff' : '#0f172a';
            ctx.fillText(String(dayNum), cx + 54, cy + 25);
            ctx.font = '700 12px "Cairo", sans-serif'; ctx.fillStyle = isSel ? '#ccfbf1' : '#64748b';
            ctx.fillText(isSel ? '4 حجز • 12 مؤكد' : 'متاح', cx + 54, cy + 49);
        }

        this.drawCard(ctx, 84, 514, 880, 354, 24, { borderColor: lt >= 2.8 ? '#0d9488' : '#dce8ec', borderWidth: lt >= 2.8 ? 2.6 : 1.8 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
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
            const sx = 114 + (3 - col) * 208, sy = 598 + row * 94, s = slots[i];
            const pick = i === 2 && lt > 3.0;
            this.drawCard(ctx, sx, sy, 194, 78, 16, { bg: pick ? '#0284c7' : (s.free ? '#ecfdf5' : '#fef2f2'), borderColor: pick ? '#0369a1' : (s.free ? '#6ee7b7' : '#fca5a5'), shadow: pick });
            ctx.textAlign = 'center'; ctx.font = '900 19px "Cairo", monospace'; ctx.fillStyle = pick ? '#fff' : (s.free ? '#047857' : '#b91c1c');
            ctx.fillText((s.free ? '🟢 ' : '🔴 ') + s.t, sx + 97, sy + 28);
            ctx.font = '700 14px "Cairo", sans-serif'; ctx.fillStyle = pick ? '#e0f2fe' : (s.free ? '#059669' : '#991b1b');
            ctx.fillText(pick ? 'تم اختيار الموعد ✓' : (s.free ? 'متاح للحجز' : s.p), sx + 97, sy + 56);
        }
        this.drawUIRow(ctx, 114, 792, 820, 56, '🛡️ مانع التضارب التلقائي: ينبّه الاستقبال ويقترح أقرب موعد متاح فوراً', 'نشط 100%', { hl: true });
    },

    _scene03OnlineBookingQR(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx, '03. بوابة الحجز الأونلاين المباشر للمرضى (جديد v4.19)',
            'احجز لمرضاك أونلاين بالـ QR', 'ووفّر عمولات فيزيتا وكلينيدو!',
            'صفحة حجز مدمجة جاهزة باسم وشعار مركزك بدون الحاجة لتصميم موقع خارجي',
            [
                'رابط مباشر لإنستغرام وسناب شات وخرائط جوجل وواتساب (yourclinic.com/book.html)',
                'المريض يختار العيادة والطبيب والوقت المتاح فقط (Time Slot) ويحجز بنفسه في 30 ثانية',
                'يظهر الطلب فوراً في شاشة الاستقبال بعلامة «🌐 حجز أونلاين» + بوستر QR جاهز للطباعة A4'
            ], lt
        );

        // Left: Mobile Phone Booking Mockup + Printable QR Poster Side by Side
        this.drawCard(ctx, 514, 156, 444, 712, 36, { bg: '#ffffff', borderColor: '#0284c7', borderWidth: 3 });
        this.drawPill(ctx, '📱 حجز المريض من موبايله', 736, 206, { bg: '#e0f2fe', color: '#0369a1', font: '900 18px "Cairo", sans-serif' });
        this.drawUIRow(ctx, 544, 250, 384, 62, '1️⃣ العيادة: عيادة العظام والليزر', 'مختارة ✓', { hl: true });
        this.drawUIRow(ctx, 544, 326, 384, 62, '2️⃣ الطبيب: د. أحمد الشناوي', 'استشاري', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 544, 402, 384, 62, '3️⃣ الوقت المتاح: 🟢 02:30 م', 'Slot حر', { tagBg: '#d1fae5', tagColor: '#059669' });
        this.drawUIRow(ctx, 544, 478, 384, 62, '4️⃣ المريض: مروان خالد (010...)', '30 ثانية', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });

        // Animated Confirmation Ticket popping in
        const cp = this.easeOutBack((lt - 1.8) * 2.5);
        ctx.save(); ctx.globalAlpha = this.clamp01(cp);
        this.drawCard(ctx, 544, 570, 384, 260, 22, { bg: '#ecfdf5', borderColor: '#10b981', borderWidth: 2.2 });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 22px "Cairo", sans-serif'; ctx.fillStyle = '#065f46';
        ctx.fillText('✅ تم استلام حجزك الأونلاين!', 736, 622);
        ctx.font = '800 18px monospace'; ctx.fillStyle = '#0f766e';
        ctx.fillText('كود الحجز: ONL-4821', 736, 670);
        this.drawPill(ctx, '🌐 وصل فوراً لشاشة الاستقبال!', 736, 742, { bg: '#0d9488', color: '#ffffff', font: '900 17px "Cairo", sans-serif', h: 46 });
        ctx.restore();

        // Printable QR Poster Card
        this.drawCard(ctx, 84, 156, 400, 712, 28, { bg: '#ffffff', borderColor: '#0d9488', borderWidth: 2.6 });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 24px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('بوستر QR لمكتب الاستقبال', 284, 210);
        this.drawPill(ctx, 'امسح الكود واحجز موعدك', 284, 268, { bg: '#0284c7', color: '#ffffff', font: '900 18px "Cairo", sans-serif' });
        this.drawCard(ctx, 146, 326, 276, 276, 22, { bg: '#ffffff', borderColor: '#0d9488', borderWidth: 2 });
        this.drawQrPattern(ctx, 180, 360, 10, 5, t, 'rgba(2,132,199,0.85)');
        ctx.font = '800 17px monospace'; ctx.fillStyle = '#0369a1';
        ctx.fillText('al-wagih-clinic.vercel.app/book.html', 284, 650, 360);
        this.drawPill(ctx, '🖨️ جاهز للطباعة A4 • 0% عمولة', 284, 736, { bg: '#d1fae5', color: '#065f46', font: '900 17px "Cairo", sans-serif', h: 48 });
    },

    _scene04DigitalConsent(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '04. إقرار موافقة المريض بالتوقيع الإلكتروني',
            'توقيع المريض على الشاشة', 'وأرشفة قانونية ثنائية اللغة',
            'إقرارات طبية رسمية موقّعة باللمس أو الماوس ومؤرشفة بملف المريض',
            [
                '5 قوالب طبية جاهزة (كشف عام • جلسات تأهيل • إجراء جراحي/أسنان • أشعة بالصبغة • مخصص)',
                'توقيع إلكتروني حي بالماوس أو التابلت مع رقم الهوية الوطنية/الإقامة وصفة الموقّع',
                'كود تحقق فريد (CNS-Verify) + سجل تدقيق Audit Log + طباعة A4 ثنائية اللغة AR/EN'
            ], lt
        );
        this.drawCard(ctx, 96, 152, 856, 718, 26, { borderColor: '#0d9488', borderWidth: 2.6 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '900 24px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('✍️ إقرار موافقة المريض المستنيرة — Informed Medical Consent', 920, 198);
        this.drawPill(ctx, 'ثنائي اللغة AR/EN', 214, 198, { bg: '#f3e8ff', color: '#7c3aed' });
        this.drawUIRow(ctx, 128, 240, 792, 58, '👤 المريض: خالد عبد الله العتيبي • الهوية: 1094827165', 'مؤكد الهوية', { hl: true });
        this.drawUIRow(ctx, 128, 310, 792, 58, '🩺 الإجراء: برنامج جلسات علاج طبيعي وتأهيل حركي', 'د. أحمد الشناوي', { tagBg: '#e0f2fe', tagColor: '#0284c7' });

        this.drawCard(ctx, 128, 384, 792, 186, 18, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
        ctx.font = '700 17.5px "Cairo", sans-serif'; ctx.fillStyle = '#1e293b';
        this._drawWrappedRTL(ctx, 'أقر أنا الموقع أدناه بموافقتي الكاملة والطوعية على إجراء الفحص والخطة العلاجية المقررة بعد شرح كافة التفاصيل والتعليمات الطبية.', 898, 434, 745, 30);
        ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.font = '600 15.5px "Segoe UI", sans-serif'; ctx.fillStyle = '#475569';
        ctx.fillText('I hereby give my full informed consent to undergo the prescribed examination and therapy plan.', 152, 514, 745);

        this.drawCard(ctx, 128, 590, 792, 188, 18, { bg: '#f0fdfa', borderColor: '#0d9488', borderWidth: 2, shadow: false });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.font = '800 17px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('✍️ مربع التوقيع الإلكتروني المباشر (Touch / Mouse Canvas):', 898, 620);
        this.drawCard(ctx, 152, 644, 744, 114, 14, { bg: '#ffffff', borderColor: '#cbd5e1', shadow: false });

        const sigProg = this.clamp01((lt - 0.6) / 2.2);
        const pts = [[790, 722], [760, 680], [732, 726], [700, 692], [665, 720], [628, 670], [595, 728], [552, 690], [510, 716], [462, 678], [420, 718], [360, 704], [295, 712], [240, 703]];
        const drawnFloat = sigProg * (pts.length - 1);
        ctx.save(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 0; i < pts.length - 1; i++) {
            if (drawnFloat >= i + 1) ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
            else if (drawnFloat > i) { const f = drawnFloat - i; ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f); break; }
        }
        ctx.stroke(); ctx.restore();
        if (sigProg >= 0.92) {
            this.drawPill(ctx, '✅ تم التوقيع والأرشفة • كود التحقق: CNS-8492-VERIFIED', 524, 822, { bg: '#d1fae5', borderColor: '#059669', color: '#065f46', font: '900 18px "Cairo", sans-serif', h: 46, px: 24 });
        }
    },

    _scene05DoctorPro(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx, '05. غرفة الطبيب المتقدمة (ICD-10 • SOAP • قبل وبعد)',
            'توثيق SOAP، أكواد ICD-10', 'ومقارنة صور قبل وبعد العلاج',
            'أقوى تجربة طبية لعيادات الباطنة والعظام والجلدية والليزر والتجميل والأسنان',
            [
                'قاموس مدمج لأكواد ICD-10 & CPT/SBS + نموذج SOAP القياسي وحاسبة BMI والعلامات الحيوية',
                'مقارنة صور قبل وبعد العلاج (Before & After Slider) بضغط تلقائي للصور وطباعة A4 فخمة',
                'روشتة طبية ثنائية اللغة (عربي + English) بمقاس A4 و 80mm وفاحص التداخلات الدوائية'
            ], lt
        );

        // Top: SOAP + BMI + ICD-10
        this.drawCard(ctx, 84, 152, 880, 324, 24, { borderColor: '#4f46e5', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('📋 توثيق SOAP القياسي + حاسبة BMI + أكواد ICD-10', 936, 194);
        this.drawPill(ctx, 'BMI: 23.5 مثالي ✓', 206, 194, { bg: '#d1fae5', color: '#059669' });
        this.drawUIRow(ctx, 114, 236, 820, 64, 'S/O: BP 120/80 • HR 74 • Temp 36.8°C • Weight 72kg / 175cm', 'Vitals ✓', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 312, 820, 64, 'A: [M54.5] ألم أسفل الظهر (Low Back Pain) • [97110] تأهيل حركي', 'ICD-10 / CPT', { hl: true, tagBg: '#f3e8ff', tagColor: '#7c3aed' });
        this.drawUIRow(ctx, 114, 388, 820, 64, '℞ روشتة ثنائية اللغة AR/EN + فاحص التداخلات + تقرير SOAP A4', 'طباعة وواتساب', { tagBg: '#e6f7f5', tagColor: '#0f766e' });

        // Bottom: Animated Before & After Interactive Slider Visual!
        this.drawCard(ctx, 84, 502, 880, 370, 24, { borderColor: '#0d9488', borderWidth: 2.6 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('📸 مقارنة صور قبل وبعد العلاج (Before & After Interactive Slider)', 936, 544);
        this.drawPill(ctx, 'جلدية • تجميل • أسنان', 214, 544, { bg: '#e6f7f5', color: '#0f766e' });

        const bx = 114, by = 584, bw = 820, bh = 250;
        const splitPct = 0.5 + 0.34 * Math.sin(t * 2.2);
        const splitX = bx + bw * splitPct;

        // Right half (After - bright glowing teal/mint)
        this.drawCard(ctx, bx, by, bw, bh, 20, { bg: '#ecfdf5', borderColor: '#0d9488', borderWidth: 2, shadow: false });
        // Left clipped half (Before - soft muted slate)
        ctx.save();
        this.rr(ctx, bx, by, bw, bh, 20); ctx.clip();
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(bx, by, splitX - bx, bh);
        // Divider line & glowing handle
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(splitX - 2.5, by, 5, bh);
        ctx.beginPath(); ctx.arc(splitX, by + bh / 2, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#0d9488'; ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⇄', splitX, by + bh / 2 + 1);
        ctx.restore();

        this.drawPill(ctx, '📷 قبل العلاج / Before (01/12)', bx + 165, by + 42, { bg: '#334155', color: '#ffffff', font: '800 16px "Cairo", sans-serif' });
        this.drawPill(ctx, '✨ بعد العلاج / After (27/12)', bx + bw - 165, by + 42, { bg: '#0d9488', color: '#ffffff', font: '800 16px "Cairo", sans-serif' });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.font = '800 20px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('اسحب الشريط للمقارنة الحية أمام المريض + طباعة مقارنة A4 رسمية', bx + bw / 2, by + bh - 36);
    },

    _scene06Dentistry(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '06. بوابة عيادات ومراكز طب الأسنان',
            'مخطط 32 سن تفاعلي (FDI)', 'وأشعة بانوراما وخطة علاج',
            'منظومة طب أسنان مستقلة مدمجة بالكامل تغنيك عن أي برنامج خارجي',
            [
                'مخطط 32 سن للبالغين + 20 سن لبني للأطفال (FDI) + مخطط اللثة 6-Point وتتبع معامل التركيبات',
                'جواز الزراعة الدولي (Implant Passport) + سجل تعقيم الأوتوكلاف (CBAHI) + أشعة OPG وCBCT',
                '7 تخصصات أسنان كاملة + خطة علاج وتسعير مفصل لكل سن + روشتات وتحاليل قبل الجراحة'
            ], lt
        );
        this.drawCard(ctx, 84, 160, 880, 410, 24, { borderColor: '#0d9488', borderWidth: 2.5 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🦷 مخطط الأسنان الرقمي (FDI Odontogram — 32 سن)', 936, 204);
        const upper = [{ n: '18' }, { n: '17' }, { n: '16', s: 'عصب', bg: '#fef2f2', bd: '#ef4444', c: '#b91c1c' }, { n: '15' }, { n: '14', s: 'حشو', bg: '#eff6ff', bd: '#3b82f6', c: '#1d4ed8' }, { n: '13' }, { n: '12' }, { n: '11' }];
        const lower = [{ n: '48' }, { n: '47' }, { n: '46', s: 'زراعة', bg: '#f0fdfa', bd: '#0d9488', c: '#0f766e' }, { n: '45' }, { n: '44' }, { n: '43', s: 'طربوش', bg: '#fefce8', bd: '#eab308', c: '#a16207' }, { n: '42' }, { n: '41' }];
        const drawArch = (arr, y0) => {
            for (let i = 0; i < arr.length; i++) {
                const tx = 114 + i * 104, item = arr[i];
                this.drawCard(ctx, tx, y0, 94, 118, 16, { bg: item.bg || '#f8fafc', borderColor: item.bd || '#cbd5e1', borderWidth: item.s ? 2.4 : 1.5, shadow: Boolean(item.s) });
                ctx.textAlign = 'center'; ctx.font = '900 22px "Cairo", monospace'; ctx.fillStyle = item.c || '#0f172a';
                ctx.fillText(item.n, tx + 47, y0 + 42);
                ctx.font = '800 15px "Cairo", sans-serif'; ctx.fillStyle = item.c || '#94a3b8';
                ctx.fillText(item.s || 'سليم', tx + 47, y0 + 82);
            }
        };
        drawArch(upper, 250); drawArch(lower, 404);
        this.drawCard(ctx, 84, 598, 880, 260, 24, { borderColor: '#0284c7', borderWidth: 2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩻 أشعة الأسنان + تحاليل ما قبل الجراحة', 936, 640);
        this.drawUIRow(ctx, 114, 682, 820, 68, 'أشعة بانوراما (OPG) + مقطعية ثلاثية الأبعاد (CBCT)', 'تحويل لحظي ✓', { hl: true });
        this.drawUIRow(ctx, 114, 764, 820, 68, 'باقة تحاليل قبل الجراحة (CBC • PT/INR • HbA1c)', 'مرسل للمعمل', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
    },

    _scene07LabRad(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '07. منظومة المعامل (LIS) والأشعة (RIS)',
            'معمل تحاليل 200+ فحص', 'ومركز أشعة 170+ فحص + DICOM',
            'تعمل كأقسام متكاملة داخل المستشفى أو كبوابات مستقلة تماماً',
            [
                'المعمل (LIS): باركود، أنابيب، TAT، ضبط الجودة ISO 15189 (Levey-Jennings QC)، والسحب المنزلي',
                'بوابة نتائج المريض بالـ QR والواتساب + مقارنة Delta Check + إنذار القيم الحرجة وتقرير مجمّع',
                'الأشعة (RIS): جدولة الأجهزة، الإملاء الصوتي للتقارير، عارض صور مدمج، وجرعة الإشعاع DLP/mGy'
            ], lt
        );
        this.drawCard(ctx, 84, 152, 880, 356, 24, { borderColor: '#0d9488', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🧪 منظومة المعمل (LIS Pro) — الباركود والأنابيب والقيم الحرجة', 936, 194);
        this.drawPill(ctx, 'TAT: 42 دقيقة', 190, 194, { bg: '#e6f7f5', color: '#0f766e' });
        const tubes = [{ name: 'EDTA بنفسجي', desc: 'CBC • HbA1c', cap: '#7c3aed' }, { name: 'SST أصفر', desc: 'كبد وكلى', cap: '#d97706' }, { name: 'Citrate أزرق', desc: 'PT • INR', cap: '#0284c7' }];
        for (let i = 0; i < 3; i++) {
            const tx = 350 + (2 - i) * 204;
            this.drawCard(ctx, tx, 234, 190, 118, 16, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
            this.rr(ctx, tx + 20, 248, 150, 10, 5); ctx.fillStyle = tubes[i].cap; ctx.fill();
            ctx.textAlign = 'center'; ctx.font = '900 17px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a'; ctx.fillText(tubes[i].name, tx + 95, 290);
            ctx.font = '600 14px "Cairo", sans-serif'; ctx.fillStyle = '#64748b'; ctx.fillText(tubes[i].desc, tx + 95, 322);
        }
        this.drawCard(ctx, 114, 234, 218, 118, 16, { bg: '#ffffff', borderColor: '#cbd5e1', shadow: false });
        for (let b = 0; b < 24; b++) { ctx.fillStyle = '#0f172a'; ctx.fillRect(138 + b * 7, 254, (b % 3 === 0 ? 4 : 2), 56); }
        ctx.fillStyle = 'rgba(220,38,38,0.75)'; ctx.fillRect(130, 254 + ((lt * 46) % 56), 186, 3);
        ctx.textAlign = 'center'; ctx.font = '800 14px monospace'; ctx.fillStyle = '#0f172a'; ctx.fillText('SMP-2026-8492', 223, 330);

        this.drawCard(ctx, 114, 372, 820, 54, 14, { bg: '#fef2f2', borderColor: '#fca5a5', shadow: false });
        ctx.textAlign = 'center'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.fillStyle = '#b91c1c';
        ctx.fillText('🚨 إنذار قيمة حرجة + مقارنة Delta Check آلية + بوابة نتائج QR للمريض', 524, 400);
        this.drawUIRow(ctx, 114, 438, 820, 52, 'تقرير معمل مجمّع A4 + إرسال فوري على واتساب المريض', 'معتمد ✓', { hl: true });

        this.drawCard(ctx, 84, 534, 880, 338, 24, { borderColor: '#0284c7', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩻 منظومة الأشعة التشخيصية (RIS) — أمان الصبغة و DICOM', 936, 576);
        this.drawUIRow(ctx, 114, 618, 820, 68, 'جدولة أجهزة الرنين MRI والمقطعية CT والسونار والدوبلر', 'صفر تضارب ✓', { hl: true });
        this.drawUIRow(ctx, 114, 698, 820, 68, 'بروتوكول أمان الصبغة: Creatinine 0.9 • صيام 6 ساعات', 'آمن للفحص', { tagBg: '#d1fae5', tagColor: '#059669' });
        this.drawUIRow(ctx, 114, 778, 820, 68, 'قوالب تقارير إشعاعية معتمدة + دعم روابط DICOM Viewer', 'تقرير فوري', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
    },

    _scene08GulfZatca(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx, '08. الجاهزية الخليجية والدولية (8 عملات + VAT + ZATCA)',
            '8 عملات خليجية، ضريبة VAT', 'وباركود ZATCA QR الرسمي',
            'تبديل كامل للسوق والعملة والضريبة لكل فرع بضغطة زر واحدة',
            [
                '8 أسواق وعملات جاهزة: مصر EGP • السعودية SAR • الإمارات AED • الكويت KWD • قطر • عُمان • البحرين • USD',
                'احتساب دقيق لضريبة القيمة المضافة VAT (شامل / غير شامل / إعفاء ضريبي للمواطن 0%)',
                'فاتورة ضريبية مبسطة ثنائية اللغة + باركود هيئة الزكاة السعودية ZATCA QR (يعمل Offline 100%)'
            ], lt
        );
        this.drawCard(ctx, 84, 152, 880, 240, 24, { borderColor: '#0d9488', borderWidth: 2.2 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🌍 تبديل فوري بين 8 أسواق وعملات خليجية ودولية', 936, 194);
        const mkts = [{ l: '🇸🇦 السعودية SAR • 15%', hl: true }, { l: '🇦🇪 الإمارات AED • 5%' }, { l: '🇪🇬 مصر EGP • 0%' }, { l: '🇰🇼 الكويت KWD' }, { l: '🇶🇦 قطر QAR' }, { l: '🇴🇲 عُمان OMR • 5%' }, { l: '🇧🇭 البحرين BHD • 10%' }, { l: '🌍 دولي USD ($)' }];
        for (let i = 0; i < mkts.length; i++) {
            const col = i % 4, row = Math.floor(i / 4);
            const mx = 114 + (3 - col) * 208, my = 236 + row * 68;
            this.drawCard(ctx, mx, my, 196, 54, 14, { bg: mkts[i].hl ? '#0d9488' : '#f8fbfc', borderColor: mkts[i].hl ? '#0f766e' : '#dce8ec', shadow: Boolean(mkts[i].hl) });
            ctx.textAlign = 'center'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.fillStyle = mkts[i].hl ? '#fff' : '#0f172a';
            ctx.fillText(mkts[i].l, mx + 98, my + 28);
        }
        this.drawCard(ctx, 84, 416, 880, 456, 24, { borderColor: '#0d9488', borderWidth: 2.8 });
        ctx.textAlign = 'right'; ctx.font = '900 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('🧾 فاتورة ضريبية مبسطة / Simplified Tax Invoice', 936, 460);
        this.drawPill(ctx, 'ZATCA Phase-1 Compliant', 224, 460, { bg: '#d1fae5', color: '#065f46' });
        const cf = this.easeOutCubic(lt / 2.0);
        this.drawUIRow(ctx, 344, 508, 592, 68, 'الرقم الضريبي / VAT No: 310123456700003', 'مسجل ✓', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 344, 588, 592, 68, 'المجموع قبل الضريبة / Subtotal', `${(300 * cf).toFixed(2)} SAR`, { tagBg: '#f1f5f9', tagColor: '#334155' });
        this.drawUIRow(ctx, 344, 668, 592, 68, 'ضريبة القيمة المضافة / VAT (15%)', `${(45 * cf).toFixed(2)} SAR`, { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 344, 748, 592, 82, 'الإجمالي شامل الضريبة / Grand Total', `${(345 * cf).toFixed(2)} SAR`, { hl: true, tagBg: '#0d9488', tagColor: '#ffffff' });

        this.drawCard(ctx, 114, 516, 204, 248, 18, { bg: '#ffffff', borderColor: '#0d9488', borderWidth: 2.2 });
        this.drawQrPattern(ctx, 132, 534, 8, 0, t);
        ctx.textAlign = 'center'; ctx.font = '900 15px "Cairo", monospace'; ctx.fillStyle = '#0f766e';
        ctx.fillText('ZATCA TLV Base64', 216, 742);
    },

    _scene09GrowthCrmOwner(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '09. منظومة مضاعفة الأرباح (جديد v4.18)',
            'باقات الجلسات، CRM، وتقييم Google', 'وملخص إقفال اليوم للمالك',
            'أدوات عملية تزيد مبيعات المركز وتقلل الغياب وتضع كل الأرقام على واتساب المالك',
            [
                'محرك باقات الجلسات والتقسيط: خصم آلي لكل جلسة + تنبيه تجديد قبل آخر جلستين + إيراد محقق ومؤجل',
                'مركز CRM الذكي: تذكير مواعيد الغد باللوكيشن + استرجاع المرضى المنقطعين + رابط تقييم Google Maps',
                'ملخص إقفال اليوم للمالك على واتساب: الإيراد والمحصّل والخزنة والجدد وأنجح طبيب بضغطة زر'
            ], lt
        );

        // Top: Animated Session Package Card
        this.drawCard(ctx, 84, 152, 880, 290, 24, { borderColor: '#0d9488', borderWidth: 2.5 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🎁 باقات الجلسات والتقسيط (خصم جلسة آلي + تسميع فوري بالخزنة)', 936, 194);
        this.drawPill(ctx, '🔔 قاربت على الانتهاء!', 212, 194, { bg: '#fef3c7', color: '#d97706' });
        this.drawUIRow(ctx, 114, 236, 820, 62, 'باقة 12 جلسة ليزر وتأهيل — السعر: 3,000 SAR • مدفوع: 2,000 • قسط: 1,000', 'PKG-4821', { hl: true });
        // Animated progress bar (0 -> 10/12)
        const pp = this.easeOutCubic(lt / 2.2);
        const doneSes = Math.round(10 * pp);
        this.rr(ctx, 114, 322, 820, 28, 14); ctx.fillStyle = '#e2e8f0'; ctx.fill();
        this.rr(ctx, 114 + 820 * (1 - 0.83 * pp), 322, Math.max(24, 820 * 0.83 * pp), 28, 14); ctx.fillStyle = '#0d9488'; ctx.fill();
        ctx.textAlign = 'center'; ctx.font = '900 17px "Cairo", monospace'; ctx.fillStyle = '#0f766e';
        ctx.fillText(`منفّذ: ${doneSes} من 12 جلسة — متبقي ${12 - doneSes} جلسات (الإيراد المحقق والمؤجل محسوب آلياً ✓)`, 524, 388);

        // Bottom: CRM Google Review + Owner WhatsApp Daily Digest
        this.drawCard(ctx, 84, 466, 880, 406, 24, { borderColor: '#059669', borderWidth: 2.5 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('💬 مركز الـ CRM + 📱 ملخص إقفال اليوم للمالك على واتساب', 936, 508);
        this.drawPill(ctx, '⭐ 4.9 Google Maps', 200, 508, { bg: '#d1fae5', color: '#059669' });
        this.drawUIRow(ctx, 114, 550, 820, 66, '📅 تذكير مواعيد الغد باللوكيشن على واتساب (يقلل الغياب 40%)', 'بضغطة زر', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 628, 820, 66, '⭐ إرسال رابط تقييم Google Maps تلقائياً بعد كل زيارة لزيادة التقييم', 'جلب مرضى جدد', { tagBg: '#fef3c7', tagColor: '#d97706' });
        this.drawUIRow(ctx, 114, 706, 820, 66, '📱 كارت المالك اليومي: إيراد اليوم + الخزنة الآن + الجدد + أنجح طبيب', 'واتساب المالك ✓', { hl: true, tagBg: '#059669', tagColor: '#ffffff' });
        this.drawUIRow(ctx, 114, 784, 820, 62, '🔄 كشف تلقائي للمرضى المنقطعين وباقات التجديد لمضاعفة المبيعات', 'CRM ذكي', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
    },

    _scene10FinanceExcel(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '10. المحاسبة، قراءة الإكسل الشهري، ومعادلة الخزنة',
            'استيراد شغل الشهر إكسل', 'ومجمّع حالات كل طبيب بدقة 100%',
            'ارفع شيت الإيرادات والمصروفات ليسمّع تلقائياً في الخزنة والمحاسب والمدير',
            [
                'قراءة شيت شغل الشهر (إيرادات) وشيت المصروفات من Excel لكل الأوراق بدون أخطاء حسابية',
                'تقرير «إجراءات اليوم بيومه» + «مجمّع حالات كل طبيب (🩺 كشف • 🔁 متابعة • ⚡ جلسات)»',
                'معادلة رصيد الخزنة الفعلي بدقة تامة (افتتاحي + محصّل − مصروفات) + تقفيل وردية ومطالبات تأمين'
            ], lt
        );
        this.drawCard(ctx, 84, 152, 880, 410, 24, { borderColor: '#0d9488', borderWidth: 2.5 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('👨‍⚕️ مجمّع حالات كل طبيب (كشف • متابعة • جلسات)', 936, 194);
        const docs = [{ name: 'د. أحمد الشناوي', ex: 42, fl: 18, se: 64, rev: '58,400' }, { name: 'د. سارة المنصور', ex: 35, fl: 21, se: 48, rev: '44,900' }, { name: 'د. كريم البحيري', ex: 28, fl: 14, se: 52, rev: '41,200' }];
        const bp = this.easeOutCubic(lt / 2.0);
        for (let i = 0; i < docs.length; i++) {
            const dy = 242 + i * 102, d = docs[i];
            this.drawCard(ctx, 114, dy, 820, 88, 16, { bg: '#f8fbfc', borderColor: '#e2edf0', shadow: false });
            ctx.textAlign = 'right'; ctx.font = '900 19px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a'; ctx.fillText(d.name, 912, dy + 28);
            ctx.textAlign = 'left'; ctx.font = '900 19px monospace'; ctx.fillStyle = '#059669'; ctx.fillText(`${d.rev} EGP`, 136, dy + 28);
            const totalW = 760 * bp, sum = d.ex + d.fl + d.se;
            const w1 = totalW * (d.ex / sum), w2 = totalW * (d.fl / sum), w3 = totalW * (d.se / sum);
            this.rr(ctx, 912 - w1, dy + 52, Math.max(4, w1 - 4), 22, 6); ctx.fillStyle = '#0284c7'; ctx.fill();
            this.rr(ctx, 912 - w1 - w2, dy + 52, Math.max(4, w2 - 4), 22, 6); ctx.fillStyle = '#7c3aed'; ctx.fill();
            this.rr(ctx, 912 - w1 - w2 - w3, dy + 52, Math.max(4, w3 - 4), 22, 6); ctx.fillStyle = '#0d9488'; ctx.fill();
        }
        this.drawCard(ctx, 84, 586, 880, 286, 24, { borderColor: '#d97706', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🏦 معادلة رصيد الخزنة الفعلي بدقة 100%', 936, 628);
        this.drawUIRow(ctx, 114, 670, 820, 62, 'الرصيد الافتتاحي + المحصّل الفعلي (كاش + فيزا + محافظ) − المصروفات', 'مطابقة لحظية ✓', { hl: true });
        this.drawUIRow(ctx, 114, 746, 820, 62, 'إجراءات اليوم بيومه + ضريبة VAT المحصّلة + تقفيل الوردية', 'تصدير Excel', { tagBg: '#fef3c7', tagColor: '#d97706' });
    },

    _scene11HrCommissions(ctx, lt, t) {
        this.drawSplitRightChecklist(
            ctx, '11. الموارد البشرية (HR) ونسب الأطباء',
            'شيت البصمة إكسل والمرتبات', 'ونسب الأطباء (كاش + تعاقد)',
            'أتمتة كاملة للرواتب والعمولات كل نهاية شهر بضغطة زر',
            [
                'رفع شيت جهاز البصمة من Excel لحساب الحضور والتأخيرات والإضافي والخصومات تلقائياً',
                'إصدار مسير الرواتب الشهري وقسائم رواتب رسمية مع تصدير فوري لملف Excel',
                'احتساب نسب ومستحقات الأطباء (نسبة % أو مبلغ ثابت) من الكشوفات والجلسات وتحويلات المعمل والأشعة'
            ], lt
        );
        this.drawCard(ctx, 84, 160, 880, 336, 24, { borderColor: '#0d9488', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('👥 شيت البصمة Excel واحتساب المرتبات الشهرية', 936, 204);
        this.drawUIRow(ctx, 310, 248, 626, 62, 'استيراد شيت جهاز البصمة الشهري (Excel)', 'حفظ فوري ✓', { hl: true });
        this.drawUIRow(ctx, 310, 324, 626, 62, 'التأخيرات • الإضافي • السلف • الجزاءات', 'ربط آلي', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 310, 400, 626, 62, 'مسير الرواتب الشهري + قسيمة لكل موظف', 'Excel + طباعة', { tagBg: '#d1fae5', tagColor: '#059669' });

        this.drawCard(ctx, 114, 248, 178, 214, 20, { bg: '#f0fdfa', borderColor: '#99f6e4', shadow: false });
        ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 3.5;
        for (let r = 18; r <= 62; r += 14) {
            ctx.beginPath(); ctx.arc(203, 355, r, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
            ctx.beginPath(); ctx.arc(203, 355, r, Math.PI * 0.1, Math.PI * 0.85); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(2,132,199,0.75)'; ctx.fillRect(132, 290 + ((t * 70) % 130), 142, 3.5);

        this.drawCard(ctx, 84, 524, 880, 344, 24, { borderColor: '#0284c7', borderWidth: 2.2 });
        ctx.textAlign = 'right'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('🩺 كشف مستحقات ونسب الأطباء المعتمد', 936, 566);
        this.drawUIRow(ctx, 114, 610, 820, 64, 'نسبة الكشوفات والجلسات (كاش + تعاقد شركات)', '45% آلياً', { tagBg: '#e0f2fe', tagColor: '#0284c7' });
        this.drawUIRow(ctx, 114, 688, 820, 64, 'عمولة إحالات معمل التحاليل (LIS) ومركز الأشعة (RIS)', '15% آلياً', { tagBg: '#f3e8ff', tagColor: '#7c3aed' });
        this.drawUIRow(ctx, 114, 766, 820, 68, 'صافي مستحقات الطبيب للصرف (سند رسمي معتمد)', 'جاهز للصرف ✓', { hl: true });
    },

    _scene12WarehouseSecurity(ctx, lt) {
        this.drawSplitRightChecklist(
            ctx, '12. المخازن الأربعة، الفروع المعزولة، والأمان',
            '4 مخازن FEFO وفروع معزولة', 'وحماية وسجل تدقيق Audit Log',
            'تحكم إداري كامل يمنع الهالك والتلاعب ويدعم التوسع لأي عدد من الفروع',
            [
                '4 مخازن فرعية (طبي • أسنان • كواشف معمل • أشعة) + صيدلية ومشتريات مربوطة بالخزنة',
                'تعدد فروع معزول 100% + قائمة «🧭 صلاحياتي» العلوية المنظمة + بداية نظيفة صفرية',
                'سجل تدقيق ورقابة كامل (Audit Log) لكل تعديل أو حذف + خزنة نسخ احتياطي مشفّر AES-256'
            ], lt
        );
        this.drawCard(ctx, 84, 160, 880, 356, 24, { borderColor: '#0d9488', borderWidth: 2.4 });
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('📦 المخازن الأربعة (FEFO) + المشتريات + الصيدلية', 936, 204);
        const wh = [{ t: '1. المخزن الطبي الرئيسي', s: 'GRN معتمد', bg: '#e6f7f5', c: '#0f766e' }, { t: '2. مستلزمات العيادات والأسنان', s: 'رصيد متوازن', bg: '#e0f2fe', c: '#0284c7' }, { t: '3. كواشف المعمل', s: 'تنبيه نقص آلي', bg: '#fef3c7', c: '#d97706' }, { t: '4. الصيدلية وأفلام الأشعة', s: 'صلاحية FEFO', bg: '#f3e8ff', c: '#7c3aed' }];
        for (let i = 0; i < 4; i++) {
            const col = i % 2, row = Math.floor(i / 2), wx = 114 + (1 - col) * 418, wy = 248 + row * 94;
            this.drawCard(ctx, wx, wy, 402, 78, 16, { bg: '#f8fbfc', borderColor: '#dce8ec', shadow: false });
            ctx.textAlign = 'right'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a'; ctx.fillText(wh[i].t, wx + 382, wy + 28);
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

    _scene13Competitors(ctx, lt) {
        ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 23px "Cairo", sans-serif'; ctx.fillStyle = '#0d9488';
        ctx.fillText('13. مقارنة موضوعية وصريحة بأشهر الأنظمة في السوق المحلي والخليجي', 960, 146);
        ctx.font = '900 46px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('لماذا يتفوّق «نظام الوجيه v4.19» على Odoo و CodeZone و Vezeeta؟', 960, 206);
        ctx.restore();

        const tx = 86, ty = 252, tw = 1748, rowH = 92;
        const cols = [
            { title: 'الميزة التشغيلية والمالية', w: 538 },
            { title: '🏆 نظام الوجيه (v4.19)', w: 310, win: true },
            { title: 'Odoo (أودو)', w: 230 },
            { title: 'CodeZone (كود زون)', w: 240 },
            { title: 'Vezeeta / Clinido', w: 220 },
            { title: 'برامج سطح المكتب', w: 210 }
        ];
        const rows = [
            ['جاهزية طبية شاملة (عيادات + معمل + أشعة + أسنان + صيدلية + SOAP)', '✅ جاهز في نفس اليوم', '⚠️ شهور تخصيص', '✅ بتكلفة عالية', '❌ حجوزات فقط', '⚠️ موديولات متفرقة'],
            ['8 عملات خليجية + VAT + ZATCA QR + طباعة AR/EN + ICD-10', '✅ مدمج بضغطة زر', '⚠️ إضافات مدفوعة', '⚠️ حسب الباقة', '❌ غير مكتمل', '❌ غير مدعوم'],
            ['حجز أونلاين بالـ QR (0% عمولة) + توقيع إلكتروني + صور قبل وبعد', '✅ مدمج بالكامل', '❌ غير طبي أصلاً', '⚠️ إضافات مكلفة', '⚠️ عمولة على الحجز', '❌ غير متوفر'],
            ['باقات الجلسات والتقسيط + CRM وتقييم Google + ملخص واتساب للمالك', '✅ تلقائي بالكامل', '❌ يحتاج برمجة', '⚠️ غير متكامل', '⚠️ محدود جداً', '❌ غير موجود'],
            ['استيراد الإكسل الشهري + مجمّع الأطباء + الخزنة + البصمة والرواتب', '✅ الكل في نظام واحد', '⚠️ باقات غالية', '✅ Enterprise', '❌ غير موجود', '❌ برامج منفصلة'],
            ['سهولة الاستخدام في الزحمة + التكلفة السنوية للمركز الطبي', '🏆 الأوفر بـ 50–70%', '❌ معقد وغالي', '⚠️ تأسيس مرتفع', '⚠️ عمولات شهرية', '❌ مهدد بالفيروسات']
        ];

        this.drawCard(ctx, tx, ty, tw, 648, 24, { borderColor: '#dce8ec', borderWidth: 2 });
        let curX = tx + tw;
        for (let c = 0; c < cols.length; c++) {
            curX -= cols[c].w;
            ctx.save(); ctx.fillStyle = cols[c].win ? '#0d9488' : '#f1f8fa'; ctx.fillRect(curX, ty, cols[c].w, 78);
            ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '900 19px "Cairo", sans-serif'; ctx.fillStyle = cols[c].win ? '#ffffff' : '#0f172a';
            ctx.fillText(cols[c].title, curX + cols[c].w / 2, ty + 40); ctx.restore();
        }
        for (let r = 0; r < rows.length; r++) {
            const rp = this.easeOutCubic((lt - 0.3 * r) * 2.4);
            if (rp <= 0) continue;
            const ry = ty + 78 + r * rowH;
            ctx.save(); ctx.globalAlpha = rp;
            let rx = tx + tw;
            for (let c = 0; c < cols.length; c++) {
                rx -= cols[c].w;
                if (cols[c].win) {
                    ctx.fillStyle = r % 2 === 0 ? '#ecfdf5' : '#f0fdfa'; ctx.fillRect(rx, ry, cols[c].w, rowH);
                    ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + rowH); ctx.moveTo(rx + cols[c].w, ry); ctx.lineTo(rx + cols[c].w, ry + rowH); ctx.stroke();
                } else if (r % 2 === 1) { ctx.fillStyle = '#fafdfd'; ctx.fillRect(rx, ry, cols[c].w, rowH); }
                ctx.strokeStyle = '#eef4f6'; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(rx, ry + rowH); ctx.lineTo(rx + cols[c].w, ry + rowH); ctx.stroke();
                ctx.direction = 'rtl'; ctx.textAlign = c === 0 ? 'right' : 'center'; ctx.textBaseline = 'middle';
                ctx.font = cols[c].win ? '900 18px "Cairo", sans-serif' : (c === 0 ? '800 17px "Cairo", sans-serif' : '700 16.5px "Cairo", sans-serif');
                ctx.fillStyle = cols[c].win ? '#065f46' : '#334155';
                ctx.fillText(rows[r][c], c === 0 ? (rx + cols[c].w - 18) : (rx + cols[c].w / 2), ry + rowH / 2, cols[c].w - 22);
            }
            ctx.restore();
        }
    },

    _scene14Finale(ctx, lt, t) {
        const p = this.easeOutBack(lt * 2);
        this.drawLogoCross(ctx, 960, 166, 106 * Math.min(1, p), t);
        this.drawPill(ctx, '🚀 الإصدار الكامل v4.19 — جاهز لمصر والسعودية والإمارات والكويت والخليج', 960, 270, {
            bg: '#ffffff', borderColor: '#0d9488', color: '#0f766e', font: '800 22px "Cairo", sans-serif', h: 48, px: 30
        });
        ctx.save(); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 60px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('منظومتك الطبية بالكامل في نظام واحد سريع ومربح', 960, 358);
        ctx.font = '600 24px "Cairo", sans-serif'; ctx.fillStyle = '#475569';
        ctx.fillText('حجز أونلاين بالـ QR • باقات الجلسات و CRM • ملخص واتساب للمالك • SOAP وصور قبل/بعد • ZATCA QR و VAT • إكسل وخزنة و HR', 960, 430, 1560);
        ctx.restore();

        const cp = this.easeOutCubic((lt - 0.25) * 2.2);
        ctx.save(); ctx.globalAlpha = cp;
        this.drawCard(ctx, 350, 500 + (1 - cp) * 24, 1220, 348, 30, { bg: '#ffffff', borderColor: '#0d9488', borderWidth: 3.2, shadowColor: 'rgba(13,148,136,0.18)', shadowBlur: 40 });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 40px "Cairo", sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText('جرّب النظام الحي بنفسك الآن واحجز نسختك الخاصة', 960, 580);
        ctx.font = '800 25px "Cairo", sans-serif'; ctx.fillStyle = '#0f766e';
        ctx.fillText('يُسلّم بهوية واسم وشعار مركزك مع دعم سحابي كامل وعزل فروع 100%', 960, 646);
        this.drawPill(ctx, 'https://al-wagih-clinic.vercel.app', 960, 744, {
            bg: '#e6f7f5', borderColor: '#0d9488', color: '#0f766e',
            font: '900 28px ui-monospace, SFMono-Regular, monospace', h: 66, px: 42
        });
        ctx.restore();
    },

    // =========================================================================
    // Studio Audio Engine: Synced Arabic MP3 Narration + Warm Filtered Pad Music
    // + Broadcast Voice Ducking + Full Audio Mix into Downloaded MP4 Video
    // =========================================================================
    _ensureAudio() {
        if (!this._audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            this._audioCtx = new AC();
            this._masterGain = this._audioCtx.createGain();
            this._masterGain.gain.value = 0.95;

            // Warm low-pass filter for studio background music (eliminates buzz/harshness)
            this._musicFilter = this._audioCtx.createBiquadFilter();
            this._musicFilter.type = 'lowpass';
            this._musicFilter.frequency.value = 640;
            this._musicFilter.Q.value = 0.65;

            this._musicGain = this._audioCtx.createGain();
            this._musicGain.gain.value = this._targetMusicVolume();
            this._musicFilter.connect(this._musicGain);
            this._musicGain.connect(this._masterGain);

            // Dedicated crisp voiceover channel via MediaElementAudioSource (preservesPitch = true at 1.30x!)
            this._voiceGain = this._audioCtx.createGain();
            this._voiceGain.gain.value = this.voiceEnabled ? 1.0 : 0.0001;
            this._voiceGain.connect(this._masterGain);

            this._masterGain.connect(this._audioCtx.destination);
            this._audioDest = this._audioCtx.createMediaStreamDestination();
            this._masterGain.connect(this._audioDest);

            if (!this._voiceEl) {
                const el = new Audio();
                el.crossOrigin = 'anonymous';
                el.preload = 'auto';
                el.preservesPitch = true;
                el.mozPreservesPitch = true;
                el.webkitPreservesPitch = true;
                el.playbackRate = this.voiceRate;
                this._voiceEl = el;
                try {
                    if (window.location.protocol !== 'file:') {
                        this._voiceMediaSrc = this._audioCtx.createMediaElementSource(el);
                        this._voiceMediaSrc.connect(this._voiceGain);
                    }
                } catch (e) { }
            }
        }
        if (this._audioCtx.state === 'suspended') this._audioCtx.resume().catch(() => { });
        return this._audioCtx;
    },

    _targetMusicVolume() {
        if (!this.musicEnabled) return 0.0001;
        return this.voiceEnabled ? 0.07 : 0.17;
    },

    _updateGainLevels() {
        if (!this._audioCtx) return;
        const now = this._audioCtx.currentTime;
        if (this._musicGain) this._musicGain.gain.setTargetAtTime(this._targetMusicVolume(), now, 0.12);
        if (this._voiceGain) this._voiceGain.gain.setTargetAtTime(this.voiceEnabled ? 1.0 : 0.0001, now, 0.06);
        if (this._voiceEl && !this._voiceMediaSrc) this._voiceEl.muted = !this.voiceEnabled;
    },

    async _preloadVoiceBlob(scene) {
        if (!scene || !scene.audio) return null;
        if (this._voiceBlobUrls[scene.id]) return this._voiceBlobUrls[scene.id];
        if (this._voiceBlobPromises[scene.id]) return this._voiceBlobPromises[scene.id];
        if (window.location.protocol === 'file:') return scene.audio;
        this._voiceBlobPromises[scene.id] = fetch(scene.audio)
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
            .then(blob => {
                const u = URL.createObjectURL(blob);
                this._voiceBlobUrls[scene.id] = u;
                return u;
            })
            .catch(() => scene.audio);
        return this._voiceBlobPromises[scene.id];
    },

    async preloadAllVoiceovers(onProgress) {
        this._ensureAudio();
        let loaded = 0;
        const total = this.SCENES.length;
        await Promise.all(this.SCENES.map(async (s) => {
            await this._preloadVoiceBlob(s);
            loaded++;
            if (typeof onProgress === 'function') onProgress(loaded, total);
        }));
    },

    _stopVoicePlayback() {
        if (this._voiceEl) {
            try { this._voiceEl.pause(); } catch (e) { }
        }
    },

    _playSceneTransitionChime() {
        if (!this.musicEnabled || !this._audioCtx || !this._musicGain) return;
        try {
            const now = this._audioCtx.currentTime;
            const osc = this._audioCtx.createOscillator();
            const g = this._audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, now);
            osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.12);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.065, now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
            osc.connect(g);
            g.connect(this._musicFilter);
            osc.start(now);
            osc.stop(now + 0.5);
        } catch (e) { }
    },

    _playSceneVoice(scene, offsetSec = 0) {
        if (!scene || (!this.isPlaying && !this.isExporting)) return;
        this._ensureAudio();
        if (!this._voiceEl) return;

        const leadIn = 0.08;
        const visualOffset = Math.max(0, offsetSec - leadIn);
        if (visualOffset >= (scene.audioDur || scene.dur) - 0.15) {
            this._stopVoicePlayback();
            return;
        }
        const rawSeekSec = visualOffset * this.voiceRate;

        const nextScene = this.SCENES.find(x => x.id === scene.id + 1);
        if (nextScene) this._preloadVoiceBlob(nextScene);

        const startEl = (srcUrl) => {
            if ((!this.isPlaying && !this.isExporting) || this._activeSceneId !== scene.id) return;
            const el = this._voiceEl;
            try { el.pause(); } catch (e) { }
            if (el.src !== srcUrl) el.src = srcUrl;
            el.preservesPitch = true;
            el.mozPreservesPitch = true;
            el.webkitPreservesPitch = true;
            el.playbackRate = this.voiceRate;
            if (!this._voiceMediaSrc) el.muted = !this.voiceEnabled;
            const applySeekAndPlay = () => {
                if ((!this.isPlaying && !this.isExporting) || this._activeSceneId !== scene.id) return;
                try {
                    const maxSeek = isFinite(el.duration) ? Math.max(0, el.duration - 0.08) : rawSeekSec;
                    el.currentTime = Math.min(rawSeekSec, maxSeek);
                } catch (e) { }
                el.playbackRate = this.voiceRate;
                el.play().catch(() => { });
            };
            if (el.readyState >= 1) applySeekAndPlay();
            else el.addEventListener('loadedmetadata', applySeekAndPlay, { once: true });
        };

        if (this._voiceBlobUrls[scene.id]) {
            startEl(this._voiceBlobUrls[scene.id]);
        } else {
            this._preloadVoiceBlob(scene).then((u) => startEl(u || scene.audio));
        }
    },

    _startAmbientMusic() {
        const ac = this._ensureAudio();
        if (!ac) return;
        this._stopAmbientMusic();
        // Warm corporate ambient pad (Cmaj9 -> G6 -> Am9 -> Fmaj7) with soft bass & gentle shimmer
        const chords = [
            [130.81, 261.63, 329.63, 392.00, 493.88],
            [98.00, 196.00, 293.66, 329.63, 392.00],
            [110.00, 220.00, 261.63, 329.63, 493.88],
            [87.31, 174.61, 261.63, 329.63, 392.00]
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
                osc.type = idx === 0 ? 'sine' : 'triangle';
                // Subtle warm detune for lush pad feel
                osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, now);
                osc.frequency.setValueAtTime(freq, now);
                const amp = (idx === 0 ? 0.24 : 0.14) / notes.length;
                g.gain.setValueAtTime(0.0001, now);
                g.gain.linearRampToValueAtTime(amp, now + 1.0);
                g.gain.setValueAtTime(amp * 0.85, now + 2.8);
                g.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
                osc.connect(g);
                g.connect(this._musicFilter);
                osc.start(now + idx * 0.05);
                osc.stop(now + 4.9);
            });
        };
        playChord();
        this._musicTimer = setInterval(playChord, 4000);
    },

    _stopAmbientMusic() { if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; } },

    toggleMusic() {
        this.musicEnabled = !this.musicEnabled;
        this._updateGainLevels();
        const btn = document.getElementById('vs-btn-music');
        if (btn) { btn.textContent = this.musicEnabled ? '🎵 موسيقى هادئة: شغّالة' : '🔇 الموسيقى: صامتة'; btn.classList.toggle('active-pill', this.musicEnabled); }
    },

    toggleVoice() {
        this.voiceEnabled = !this.voiceEnabled;
        this._updateGainLevels();
        const btn = document.getElementById('vs-btn-voice');
        if (btn) { btn.textContent = this.voiceEnabled ? '🎙️ شرح صوتي مصري: شغّال' : '🔇 الشرح الصوتي: صامت'; btn.classList.toggle('active-pill', this.voiceEnabled); }
        if (this.voiceEnabled && this.isPlaying && this._voiceEl && this._voiceEl.paused) {
            const s = this._getSceneAt(this.currentTime);
            this._activeSceneId = s.id;
            this._playSceneVoice(s, this.currentTime - s.start);
        }
    },

    _getSceneAt(tSec) {
        for (let i = 0; i < this.SCENES.length; i++) {
            const s = this.SCENES[i];
            if (tSec >= s.start && tSec < s.start + s.dur) return s;
        }
        return this.SCENES[this.SCENES.length - 1];
    },

    play() {
        if (this.isExporting) return;
        if (this.currentTime >= this.totalDuration - 0.15) this.currentTime = 0;
        this.isPlaying = true;
        this._activeSceneId = -1;
        this.lastFrameTs = performance.now();
        document.getElementById('vs-center-overlay')?.classList.add('hidden');
        this._ensureAudio();
        this._updateGainLevels();
        this._startAmbientMusic();
        this._updatePlayButtons();

        // Trigger initial scene voiceover immediately in user gesture stack
        const curScene = this._getSceneAt(this.currentTime);
        this._activeSceneId = curScene.id;
        this._playSceneVoice(curScene, this.currentTime - curScene.start);

        const tick = (now) => {
            if (!this.isPlaying) return;
            const dt = Math.min(0.08, (now - this.lastFrameTs) / 1000);
            this.lastFrameTs = now;
            const nextT = this.currentTime + dt;
            if (nextT >= this.totalDuration) {
                this.renderAt(this.totalDuration - 0.01); this.pause();
                document.getElementById('vs-center-overlay')?.classList.remove('hidden'); return;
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
        this._stopVoicePlayback();
        this._activeSceneId = -1;
        this._updatePlayButtons();
    },

    togglePlay() { if (this.isPlaying) this.pause(); else this.play(); },

    seekToPercent(pct) {
        if (this.isExporting) return;
        const targetT = this.clamp01(Number(pct)) * this.totalDuration;
        this._activeSceneId = -1;
        this.renderAt(targetT);
        if (this.isPlaying) {
            const s = this._getSceneAt(targetT);
            this._activeSceneId = s.id;
            this._playSceneVoice(s, targetT - s.start);
        }
    },

    jumpToScene(sceneId) {
        if (this.isExporting) return;
        const s = this.SCENES.find(x => x.id === Number(sceneId));
        if (!s) return;
        this._activeSceneId = -1;
        this.renderAt(s.start + 0.04);
        if (this.isPlaying) {
            this._activeSceneId = s.id;
            this._playSceneVoice(s, 0.04);
        }
    },

    _updatePlayButtons() { const b = document.getElementById('vs-btn-play'); if (b) b.textContent = this.isPlaying ? '⏸️ إيقاف مؤقت' : '▶️ تشغيل الفيديو بالصوت'; },

    _syncUI(scene, pct) {
        const scrub = document.getElementById('vs-scrubber');
        if (scrub) scrub.value = String(Math.round(pct * 1000));
        const timeEl = document.getElementById('vs-time-label');
        if (timeEl) {
            const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            timeEl.textContent = `${fmt(this.currentTime)} / ${fmt(this.totalDuration)}`;
        }
        document.querySelectorAll('.vs-chap-pill').forEach(el => el.classList.toggle('active-chap', Number(el.dataset.scene) === scene.id));
        if ((this.isPlaying || this.isExporting) && this._activeSceneId !== scene.id) {
            this._activeSceneId = scene.id;
            if (scene.id > 1) this._playSceneTransitionChime();
            this._playSceneVoice(scene, this.currentTime - scene.start);
        }
    },

    pickBestMimeType() {
        if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return { mime: '', ext: 'webm' };
        const candidates = [
            { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
            { mime: 'video/mp4', ext: 'mp4' },
            { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
            { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
            { mime: 'video/webm', ext: 'webm' }
        ];
        for (let i = 0; i < candidates.length; i++) if (MediaRecorder.isTypeSupported(candidates[i].mime)) return candidates[i];
        return { mime: '', ext: 'webm' };
    },

    async exportDownloadableVideo(quality = '720p') {
        if (this.isExporting) return;
        if (typeof MediaRecorder === 'undefined' || !this.canvas || !this.canvas.captureStream) {
            alert('يرجى فتح الصفحة في Google Chrome أو Microsoft Edge لتحميل الفيديو.');
            return;
        }
        this.pause(); this.isExporting = true; this._exportAborted = false; this._activeSceneId = -1;
        const outW = quality === '1080p' ? 1920 : 1280, outH = quality === '1080p' ? 1080 : 720;
        const bitrate = quality === '1080p' ? 5500000 : 2800000;
        const expCanvas = document.createElement('canvas'); expCanvas.width = outW; expCanvas.height = outH;
        const expCtx = expCanvas.getContext('2d');

        const ov = document.getElementById('vs-export-overlay'), bar = document.getElementById('vs-export-bar');
        const pctEl = document.getElementById('vs-export-pct'), statusEl = document.getElementById('vs-export-status');
        if (ov) ov.classList.remove('hidden');
        if (bar) bar.style.width = '2%';
        if (statusEl) statusEl.textContent = 'جاري تجهيز ودمج ملفات التعليق الصوتي العربي الـ 14 مع الموسيقى...';

        this._ensureAudio();
        // Preload all 14 Arabic MP3 buffers before starting recording so every single word is in the MP4!
        await this.preloadAllVoiceovers((done, total) => {
            if (pctEl) pctEl.textContent = `تجهيز الصوت ${done} / ${total}`;
        });
        if (this._exportAborted) { this.isExporting = false; if (ov) ov.classList.add('hidden'); return; }

        if (statusEl) statusEl.textContent = `جاري تصدير فيديو v5.0 Global بالصوت المصري الكامل والموسيقى (${quality})...`;
        this._updateGainLevels();
        this._startAmbientMusic();

        const videoStream = expCanvas.captureStream(30);
        const tracks = [...videoStream.getVideoTracks()];
        if (this._audioDest && this._audioDest.stream) tracks.push(...this._audioDest.stream.getAudioTracks());
        const combinedStream = new MediaStream(tracks);

        const picked = this.pickBestMimeType();
        const recOpts = { videoBitsPerSecond: bitrate };
        if (picked.mime) recOpts.mimeType = picked.mime;
        let recorder;
        try { recorder = new MediaRecorder(combinedStream, recOpts); } catch (e) { recorder = new MediaRecorder(videoStream); }
        this._mediaRecorder = recorder;
        const chunks = [];
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
        const donePromise = new Promise((res) => { recorder.onstop = () => res(); });
        recorder.start(250);

        const startWall = performance.now(), totalMs = this.totalDuration * 1000;
        const exportLoop = () => {
            if (this._exportAborted) { try { recorder.stop(); } catch (e) { } return; }
            const elapsedMs = performance.now() - startWall;
            this.renderAt(Math.min(this.totalDuration - 0.01, elapsedMs / 1000));
            expCtx.drawImage(this.canvas, 0, 0, outW, outH);
            const pct = Math.min(100, Math.round((elapsedMs / totalMs) * 100));
            const remSec = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));
            if (bar) bar.style.width = `${pct}%`;
            if (pctEl) pctEl.textContent = `${pct}% — متبقي ${remSec} ثانية`;
            if (elapsedMs < totalMs) requestAnimationFrame(exportLoop);
            else { try { recorder.stop(); } catch (e) { } }
        };
        requestAnimationFrame(exportLoop);

        await donePromise;
        this._stopAmbientMusic();
        this._stopVoicePlayback();
        this.isExporting = false;
        this._activeSceneId = -1;
        this._mediaRecorder = null;
        if (ov) ov.classList.add('hidden');
        if (this._exportAborted || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: picked.mime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url;
        a.download = `Al-Wagih-Medical-ERP-v5.0-Global-ArabicVoice-${quality}.${picked.ext}`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        const toast = document.getElementById('vs-download-toast');
        if (toast) {
            toast.textContent = `✅ تم تحميل ملف الفيديو v5.0 Global بالشرح الصوتي المصري والموسيقى (${a.download}) — جاهز للإرسال على واتساب!`;
            toast.classList.remove('hidden');
            setTimeout(() => toast.classList.add('hidden'), 6500);
        }
    },

    cancelExport() {
        this._exportAborted = true;
        this._stopAmbientMusic();
        this._stopVoicePlayback();
        try { if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') this._mediaRecorder.stop(); } catch (e) { }
    }
};

window.VideoStudio = VideoStudio;
