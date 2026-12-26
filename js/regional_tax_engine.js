/**
 * محرك الخليج والأسواق الدولية: تعدد العملات + ضريبة القيمة المضافة (VAT) + الفاتورة الإلكترونية (ZATCA Phase-1 TLV QR) + المطبوعات ثنائية اللغة (عربي / إنجليزي)
 * Al Wagih Regional Tax, Multi-Currency, ZATCA Phase-1 QR & Bilingual Printouts Engine (v4.15)
 *
 * المميزات:
 * 1. دعم فوري للأسواق: مصر (EGP) • السعودية (SAR + 15% VAT + ZATCA QR) • الإمارات (AED + 5%) • الكويت (KWD) • قطر (QAR) • عُمان (OMR + 5%) • البحرين (BHD + 10%) • دولي (USD)
 * 2. احتساب دقيق لضريبة القيمة المضافة (شامل الضريبة / غير شامل الضريبة / معفى من الضريبة للمواطن أو الخدمة الطبية) بأعداد صحيحة (هللة/قرش) بدون أخطاء تقريب
 * 3. توليد باركود QR رسمي مطابق لمواصفات هيئة الزكاة والضريبة والجمارك السعودية (ZATCA Phase-1 TLV Base64 — Tags 1..5) بدون أي مكتبات خارجية (يعمل Offline 100%)
 * 4. طباعة فواتير وإيصالات ضريبية مبسطة + روشتات طبية ثنائية اللغة (عربي + English) بمقاس حراري 80mm و A4
 */

const RegionalTax = {
    STORAGE_KEY: 'alwagih_regional_tax_config_v1',

    COUNTRY_PRESETS: {
        EG: {
            code: 'EG',
            flag: '🇪🇬',
            nameAr: 'مصر',
            nameEn: 'Egypt',
            currencyCode: 'EGP',
            currencyAr: 'ج.م',
            currencyEn: 'EGP',
            decimals: 2,
            defaultVatRate: 0,
            taxMode: 'exclusive',
            taxIdLabelAr: 'رقم التسجيل الضريبي',
            taxIdLabelEn: 'Tax Reg. No',
            zatcaQrEnabled: false,
            printLang: 'bilingual',
            phonePrefix: '20'
        },
        SA: {
            code: 'SA',
            flag: '🇸🇦',
            nameAr: 'السعودية',
            nameEn: 'Saudi Arabia',
            currencyCode: 'SAR',
            currencyAr: 'ر.س',
            currencyEn: 'SAR',
            decimals: 2,
            defaultVatRate: 15,
            taxMode: 'exclusive',
            taxIdLabelAr: 'الرقم الضريبي (VAT 15 رقم)',
            taxIdLabelEn: 'VAT Number (ZATCA)',
            zatcaQrEnabled: true,
            printLang: 'bilingual',
            phonePrefix: '966'
        },
        AE: {
            code: 'AE',
            flag: '🇦🇪',
            nameAr: 'الإمارات',
            nameEn: 'UAE',
            currencyCode: 'AED',
            currencyAr: 'د.إ',
            currencyEn: 'AED',
            decimals: 2,
            defaultVatRate: 5,
            taxMode: 'exclusive',
            taxIdLabelAr: 'رقم التسجيل الضريبي (TRN)',
            taxIdLabelEn: 'TRN (VAT No)',
            zatcaQrEnabled: true,
            printLang: 'bilingual',
            phonePrefix: '971'
        },
        KW: {
            code: 'KW',
            flag: '🇰🇼',
            nameAr: 'الكويت',
            nameEn: 'Kuwait',
            currencyCode: 'KWD',
            currencyAr: 'د.ك',
            currencyEn: 'KWD',
            decimals: 3,
            defaultVatRate: 0,
            taxMode: 'exclusive',
            taxIdLabelAr: 'رقم الترخيص التجاري',
            taxIdLabelEn: 'License No',
            zatcaQrEnabled: false,
            printLang: 'bilingual',
            phonePrefix: '965'
        },
        QA: {
            code: 'QA',
            flag: '🇶🇦',
            nameAr: 'قطر',
            nameEn: 'Qatar',
            currencyCode: 'QAR',
            currencyAr: 'ر.ق',
            currencyEn: 'QAR',
            decimals: 2,
            defaultVatRate: 0,
            taxMode: 'exclusive',
            taxIdLabelAr: 'الرقم الضريبي / السجل',
            taxIdLabelEn: 'Tax / CR No',
            zatcaQrEnabled: false,
            printLang: 'bilingual',
            phonePrefix: '974'
        },
        OM: {
            code: 'OM',
            flag: '🇴🇲',
            nameAr: 'عُمان',
            nameEn: 'Oman',
            currencyCode: 'OMR',
            currencyAr: 'ر.ع',
            currencyEn: 'OMR',
            decimals: 3,
            defaultVatRate: 5,
            taxMode: 'exclusive',
            taxIdLabelAr: 'رقم ضريبة القيمة المضافة (VATIN)',
            taxIdLabelEn: 'VATIN',
            zatcaQrEnabled: true,
            printLang: 'bilingual',
            phonePrefix: '968'
        },
        BH: {
            code: 'BH',
            flag: '🇧🇭',
            nameAr: 'البحرين',
            nameEn: 'Bahrain',
            currencyCode: 'BHD',
            currencyAr: 'د.ب',
            currencyEn: 'BHD',
            decimals: 3,
            defaultVatRate: 10,
            taxMode: 'exclusive',
            taxIdLabelAr: 'رقم الحساب الضريبي',
            taxIdLabelEn: 'VAT Account No',
            zatcaQrEnabled: true,
            printLang: 'bilingual',
            phonePrefix: '973'
        },
        US: {
            code: 'US',
            flag: '🌍',
            nameAr: 'دولي (دولار)',
            nameEn: 'International (USD)',
            currencyCode: 'USD',
            currencyAr: '$',
            currencyEn: 'USD',
            decimals: 2,
            defaultVatRate: 0,
            taxMode: 'exclusive',
            taxIdLabelAr: 'الرقم الضريبي',
            taxIdLabelEn: 'Tax ID / EIN',
            zatcaQrEnabled: false,
            printLang: 'bilingual',
            phonePrefix: '1'
        }
    },

    _k(baseKey) {
        return (typeof BranchManager !== 'undefined' && typeof BranchManager.storageKey === 'function')
            ? BranchManager.storageKey(baseKey)
            : baseKey;
    },

    getDefaultConfig() {
        const p = this.COUNTRY_PRESETS.EG;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : null;
        return {
            country: p.code,
            currencyCode: p.currencyCode,
            currencyAr: p.currencyAr,
            currencyEn: p.currencyEn,
            decimals: p.decimals,
            vatEnabled: false,
            vatRate: 0,
            taxMode: 'exclusive', // 'exclusive' | 'inclusive'
            zatcaQrEnabled: false,
            sellerNameAr: center?.centerName || 'مجمع الوجيه الطبي التخصصي',
            sellerNameEn: center?.centerNameEn || 'Al Wagih Medical Center',
            vatNumber: '',
            crNumber: '',
            printLang: 'bilingual' // 'bilingual' | 'ar' | 'en'
        };
    },

    getConfig() {
        const def = this.getDefaultConfig();
        try {
            const raw = localStorage.getItem(this._k(this.STORAGE_KEY));
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    return { ...def, ...parsed };
                }
            }
        } catch (e) {}
        return def;
    },

    saveConfig(partial = {}) {
        const cur = this.getConfig();
        const next = {
            ...cur,
            ...partial,
            vatRate: Math.max(0, Math.min(50, Number(partial.vatRate !== undefined ? partial.vatRate : cur.vatRate) || 0)),
            decimals: Math.max(0, Math.min(3, parseInt(partial.decimals !== undefined ? partial.decimals : cur.decimals, 10) || 2))
        };
        if (next.vatRate <= 0 && partial.vatEnabled === undefined) {
            next.vatEnabled = false;
        }
        try {
            localStorage.setItem(this._k(this.STORAGE_KEY), JSON.stringify(next));
        } catch (e) {}
        if (typeof AuditLog !== 'undefined' && AuditLog.log) {
            AuditLog.log({
                action: 'regional_tax_config_update',
                entity: 'settings',
                entityId: next.country,
                summary: `تحديث إعدادات السوق والعملة والضريبة: ${next.country} (${next.currencyCode}) • VAT: ${next.vatEnabled ? next.vatRate + '%' : '0%'} • ZATCA QR: ${next.zatcaQrEnabled ? 'مفعّل' : 'متوقف'}`
            });
        }
        this.applyBadgesToDOM();
        if (typeof window !== 'undefined' && window.dispatchEvent) {
            try { window.dispatchEvent(new CustomEvent('alwagih_regional_config_changed', { detail: next })); } catch (e) {}
        }
        return next;
    },

    applyCountryPreset(countryCode) {
        const preset = this.COUNTRY_PRESETS[countryCode];
        if (!preset) return this.getConfig();
        const cur = this.getConfig();
        return this.saveConfig({
            country: preset.code,
            currencyCode: preset.currencyCode,
            currencyAr: preset.currencyAr,
            currencyEn: preset.currencyEn,
            decimals: preset.decimals,
            vatEnabled: preset.defaultVatRate > 0,
            vatRate: preset.defaultVatRate,
            taxMode: preset.taxMode,
            zatcaQrEnabled: preset.zatcaQrEnabled,
            printLang: cur.printLang || preset.printLang
        });
    },

    getCurrencyLabel(forceLang = null) {
        const cfg = this.getConfig();
        const isEn = forceLang ? (forceLang === 'en') : (typeof I18n !== 'undefined' && I18n.currentLang === 'en');
        return isEn ? (cfg.currencyEn || cfg.currencyCode || 'EGP') : (cfg.currencyAr || 'ج.م');
    },

    formatCurrency(amount, customCurrency = null, forceLang = null) {
        const cfg = this.getConfig();
        const val = Number(amount) || 0;
        const isEn = forceLang ? (forceLang === 'en') : (typeof I18n !== 'undefined' && I18n.currentLang === 'en');
        const curr = customCurrency || (isEn ? (cfg.currencyEn || cfg.currencyCode || 'EGP') : (cfg.currencyAr || 'ج.م'));
        const locale = isEn ? 'en-US' : 'ar-EG';
        const hasFraction = Math.abs(val - Math.round(val)) > 0.0001;
        const opts = hasFraction
            ? { minimumFractionDigits: Math.min(cfg.decimals || 2, 3), maximumFractionDigits: Math.min(cfg.decimals || 2, 3) }
            : { maximumFractionDigits: Math.min(cfg.decimals || 2, 3) };
        return `${val.toLocaleString(locale, opts)} ${curr}`;
    },

    _toMinor(val, factor = 100) {
        const n = Number(val);
        if (!Number.isFinite(n)) return 0;
        return Math.round((n + Number.EPSILON) * factor);
    },

    _fromMinor(minor, factor = 100) {
        return Math.round(minor) / factor;
    },

    /**
     * احتساب تفصيل الضريبة بدقة مطلقة (بدون أخطاء الفاصلة العائمة)
     */
    computeTaxBreakdown(rawAmount, opts = {}) {
        const cfg = this.getConfig();
        const factor = cfg.decimals === 3 ? 1000 : 100;
        const vatExempt = Boolean(opts.vatExempt);
        const vatEnabled = opts.vatEnabled !== undefined ? Boolean(opts.vatEnabled) : Boolean(cfg.vatEnabled);
        const vatRate = (vatExempt || !vatEnabled) ? 0 : Math.max(0, Number(opts.vatRate !== undefined ? opts.vatRate : cfg.vatRate) || 0);
        const taxMode = opts.taxMode || cfg.taxMode || 'exclusive';

        const inputMinor = Math.max(0, this._toMinor(rawAmount, factor));
        let subtotalMinor = inputMinor;
        let vatMinor = 0;
        let grandTotalMinor = inputMinor;

        if (vatRate > 0 && inputMinor > 0) {
            if (taxMode === 'inclusive') {
                subtotalMinor = Math.round(inputMinor / (1 + vatRate / 100));
                vatMinor = inputMinor - subtotalMinor;
                grandTotalMinor = inputMinor;
            } else {
                subtotalMinor = inputMinor;
                vatMinor = Math.round(inputMinor * (vatRate / 100));
                grandTotalMinor = subtotalMinor + vatMinor;
            }
        }

        return {
            subtotal: this._fromMinor(subtotalMinor, factor),
            vatRate,
            vatAmount: this._fromMinor(vatMinor, factor),
            grandTotal: this._fromMinor(grandTotalMinor, factor),
            taxMode,
            vatExempt,
            currencyCode: cfg.currencyCode,
            currencyAr: cfg.currencyAr,
            currencyEn: cfg.currencyEn,
            decimals: cfg.decimals
        };
    },

    // =========================================================================
    // مواصفات هيئة الزكاة والضريبة والجمارك السعودية — ZATCA Phase-1 TLV Base64
    // =========================================================================
    _utf8Bytes(str) {
        const s = String(str || '');
        if (typeof TextEncoder !== 'undefined') {
            return Array.from(new TextEncoder().encode(s));
        }
        const utf8 = unescape(encodeURIComponent(s));
        const arr = [];
        for (let i = 0; i < utf8.length; i++) arr.push(utf8.charCodeAt(i));
        return arr;
    },

    _bytesToUtf8(bytes) {
        if (typeof TextDecoder !== 'undefined') {
            return new TextDecoder().decode(new Uint8Array(bytes));
        }
        let s = '';
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return decodeURIComponent(escape(s));
    },

    buildZatcaTlvBase64({ sellerName, vatNumber, timestamp, totalWithVat, vatTotal }) {
        const cfg = this.getConfig();
        const seller = String(sellerName || cfg.sellerNameAr || cfg.sellerNameEn || 'Al Wagih Medical Center').trim().slice(0, 80);
        const vatNo = String(vatNumber || cfg.vatNumber || '300000000000003').replace(/\s+/g, '').slice(0, 30);
        const ts = String(timestamp || new Date().toISOString()).trim();
        const dec = cfg.decimals === 3 ? 3 : 2;
        const totStr = (Number(totalWithVat) || 0).toFixed(dec);
        const vatStr = (Number(vatTotal) || 0).toFixed(dec);

        const tags = [
            [1, seller],
            [2, vatNo],
            [3, ts],
            [4, totStr],
            [5, vatStr]
        ];

        const bytes = [];
        for (let i = 0; i < tags.length; i++) {
            const tag = tags[i][0];
            const valBytes = this._utf8Bytes(tags[i][1]);
            const len = Math.min(255, valBytes.length);
            bytes.push(tag, len);
            for (let j = 0; j < len; j++) bytes.push(valBytes[j]);
        }

        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    },

    decodeZatcaTlvBase64(b64) {
        const out = {};
        try {
            const bin = atob(String(b64 || '').trim());
            const bytes = [];
            for (let i = 0; i < bin.length; i++) bytes.push(bin.charCodeAt(i));
            let pos = 0;
            const names = { 1: 'sellerName', 2: 'vatNumber', 3: 'timestamp', 4: 'totalWithVat', 5: 'vatTotal' };
            while (pos + 2 <= bytes.length) {
                const tag = bytes[pos++];
                const len = bytes[pos++];
                const slice = bytes.slice(pos, pos + len);
                pos += len;
                const key = names[tag] || `tag_${tag}`;
                out[key] = this._bytesToUtf8(slice);
            }
        } catch (e) {}
        return out;
    },

    // =========================================================================
    // مولد باركود QR قياسي (ISO/IEC 18004 — Versions 1..10, ECC Level L) بدون أي مكتبة خارجية
    // =========================================================================
    _qrBuildMatrix(text) {
        const data = this._utf8Bytes(text);
        // ECC-L tables for Versions 1..10: [totalCodewords, ecPerBlock, numBlocks, alignmentCenters]
        const V = [
            null,
            { total: 26, ec: 7, blocks: 1, align: [] },
            { total: 44, ec: 10, blocks: 1, align: [6, 18] },
            { total: 70, ec: 15, blocks: 1, align: [6, 22] },
            { total: 100, ec: 20, blocks: 1, align: [6, 26] },
            { total: 134, ec: 26, blocks: 1, align: [6, 30] },
            { total: 172, ec: 18, blocks: 2, align: [6, 34] },
            { total: 196, ec: 20, blocks: 2, align: [6, 22, 38] },
            { total: 242, ec: 24, blocks: 2, align: [6, 24, 42] },
            { total: 292, ec: 30, blocks: 2, align: [6, 26, 46] },
            { total: 346, ec: 18, blocks: 4, align: [6, 28, 50] }
        ];

        let ver = 1;
        let dataCap = 0;
        for (let v = 1; v <= 10; v++) {
            const spec = V[v];
            const totalDataCW = spec.total - spec.ec * spec.blocks;
            const lenBits = v < 10 ? 8 : 16;
            const reqBits = 4 + lenBits + data.length * 8;
            if (Math.ceil(reqBits / 8) <= totalDataCW) {
                ver = v;
                dataCap = totalDataCW;
                break;
            }
            if (v === 10) {
                ver = 10;
                dataCap = totalDataCW;
            }
        }

        const spec = V[ver];
        const lenBits = ver < 10 ? 8 : 16;
        const maxBytes = dataCap - Math.ceil((4 + lenBits) / 8);
        const payload = data.length > maxBytes ? data.slice(0, maxBytes) : data;

        // 1. Encode bit stream (Mode 0100 = Byte)
        const bits = [];
        const pushBits = (val, cnt) => {
            for (let i = cnt - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };
        pushBits(0b0100, 4);
        pushBits(payload.length, lenBits);
        for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);
        const totalBits = dataCap * 8;
        const term = Math.min(4, totalBits - bits.length);
        for (let i = 0; i < term; i++) bits.push(0);
        while (bits.length % 8 !== 0) bits.push(0);

        const codewords = [];
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
            codewords.push(b);
        }
        const padBytes = [0xEC, 0x11];
        let pIdx = 0;
        while (codewords.length < dataCap) {
            codewords.push(padBytes[pIdx % 2]);
            pIdx++;
        }

        // 2. GF(256) & Reed-Solomon ECC
        const gfExp = new Array(512);
        const gfLog = new Array(256).fill(0);
        let x = 1;
        for (let i = 0; i < 255; i++) {
            gfExp[i] = x;
            gfLog[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11D;
        }
        for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
        const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : gfExp[gfLog[a] + gfLog[b]];

        let gen = [1];
        for (let i = 0; i < spec.ec; i++) {
            const next = new Array(gen.length + 1).fill(0);
            const root = gfExp[i];
            for (let j = 0; j < gen.length; j++) {
                next[j] ^= gen[j];
                next[j + 1] ^= gfMul(gen[j], root);
            }
            gen = next;
        }

        const rsEncode = (block) => {
            const rem = new Array(spec.ec).fill(0);
            for (let i = 0; i < block.length; i++) {
                const factor = block[i] ^ rem[0];
                rem.shift();
                rem.push(0);
                if (factor !== 0) {
                    for (let j = 0; j < spec.ec; j++) {
                        rem[j] ^= gfMul(gen[j + 1], factor);
                    }
                }
            }
            return rem;
        };

        // Split into blocks & interleave
        const numBlocks = spec.blocks;
        const shortLen = Math.floor(dataCap / numBlocks);
        const numLong = dataCap % numBlocks;
        const numShort = numBlocks - numLong;
        const dBlocks = [];
        const eBlocks = [];
        let offset = 0;
        for (let b = 0; b < numBlocks; b++) {
            const blen = b < numShort ? shortLen : shortLen + 1;
            const blk = codewords.slice(offset, offset + blen);
            offset += blen;
            dBlocks.push(blk);
            eBlocks.push(rsEncode(blk));
        }

        const finalCW = [];
        const maxDataLen = shortLen + (numLong > 0 ? 1 : 0);
        for (let i = 0; i < maxDataLen; i++) {
            for (let b = 0; b < numBlocks; b++) {
                if (i < dBlocks[b].length) finalCW.push(dBlocks[b][i]);
            }
        }
        for (let i = 0; i < spec.ec; i++) {
            for (let b = 0; b < numBlocks; b++) finalCW.push(eBlocks[b][i]);
        }

        // 3. Matrix construction
        const size = ver * 4 + 17;
        const mat = Array.from({ length: size }, () => new Array(size).fill(0));
        const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
        const setFunc = (r, c, v) => {
            if (r >= 0 && r < size && c >= 0 && c < size) {
                mat[r][c] = v ? 1 : 0;
                isFunc[r][c] = true;
            }
        };

        // Finder patterns + separators
        const drawFinder = (r0, c0) => {
            for (let dr = -1; dr <= 7; dr++) {
                for (let dc = -1; dc <= 7; dc++) {
                    const r = r0 + dr, c = c0 + dc;
                    if (r < 0 || r >= size || c < 0 || c >= size) continue;
                    const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                    const isDark = inOuter && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
                    setFunc(r, c, isDark);
                }
            }
        };
        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        // Timing patterns
        for (let i = 8; i < size - 8; i++) {
            setFunc(6, i, i % 2 === 0);
            setFunc(i, 6, i % 2 === 0);
        }

        // Alignment patterns
        const align = spec.align;
        for (let i = 0; i < align.length; i++) {
            for (let j = 0; j < align.length; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
                const cr = align[i], cc = align[j];
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        setFunc(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
                    }
                }
            }
        }

        // Reserve format info + dark module
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) {
                setFunc(8, i, false);
                setFunc(i, 8, false);
            }
            if (i < 8) {
                setFunc(8, size - 1 - i, false);
                setFunc(size - 1 - i, 8, false);
            }
        }
        setFunc(size - 8, 8, true);

        // Version info for v >= 7
        if (ver >= 7) {
            let vRem = ver;
            for (let i = 0; i < 12; i++) vRem = (vRem << 1) ^ ((vRem >>> 11) * 0x1F25);
            const vBits = (ver << 12) | vRem;
            for (let i = 0; i < 18; i++) {
                const bit = ((vBits >>> i) & 1) === 1;
                const a = size - 11 + (i % 3);
                const b = Math.floor(i / 3);
                setFunc(a, b, bit);
                setFunc(b, a, bit);
            }
        }

        // Place data bits in zig-zag columns
        const allBits = [];
        for (let i = 0; i < finalCW.length; i++) {
            for (let b = 7; b >= 0; b--) allBits.push((finalCW[i] >>> b) & 1);
        }
        let bitIdx = 0;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            const upward = ((right + 1) & 2) === 0;
            for (let vert = 0; vert < size; vert++) {
                const r = upward ? (size - 1 - vert) : vert;
                for (let j = 0; j < 2; j++) {
                    const c = right - j;
                    if (!isFunc[r][c]) {
                        const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
                        // Apply mask 0: (r + c) % 2 === 0
                        mat[r][c] = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
                    }
                }
            }
        }

        // Write Format Info for ECC-L (01) + Mask 0 (000) -> data = 0b01000 = 8
        const fmtData = (0b01 << 3) | 0; // ECC L, Mask 0
        let fRem = fmtData;
        for (let i = 0; i < 10; i++) fRem = (fRem << 1) ^ ((fRem >>> 9) * 0x537);
        const fmtBits = ((fmtData << 10) | fRem) ^ 0x5412;

        for (let i = 0; i <= 5; i++) mat[8][i] = (fmtBits >>> (14 - i)) & 1;
        mat[8][7] = (fmtBits >>> 8) & 1;
        mat[8][8] = (fmtBits >>> 7) & 1;
        mat[7][8] = (fmtBits >>> 6) & 1;
        for (let i = 9; i < 15; i++) mat[14 - i][8] = (fmtBits >>> (14 - i)) & 1;

        for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = (fmtBits >>> i) & 1;
        for (let i = 8; i < 15; i++) mat[size - 15 + i][8] = (fmtBits >>> i) & 1;

        return mat;
    },

    renderQrSvg(text, pxSize = 136) {
        const mat = this._qrBuildMatrix(text);
        const n = mat.length;
        const quiet = 3;
        const dim = n + quiet * 2;
        let pathD = '';
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (mat[r][c]) {
                    pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
                }
            }
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${pxSize}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" style="display:block;margin:0 auto;background:#ffffff;border-radius:8px;border:1px solid #cbd5e1;"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${pathD}" fill="#0f172a"/></svg>`;
    },

    // =========================================================================
    // بناء الفاتورة / الإيصال الضريبي المبسّط ثنائي اللغة (عربي + English) + ZATCA QR
    // =========================================================================
    buildBilingualReceiptHTML(apt, format = 'thermal', staffName = 'الاستقبال') {
        const cfg = this.getConfig();
        const preset = this.COUNTRY_PRESETS[cfg.country] || this.COUNTRY_PRESETS.EG;
        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : null;
        const clinicFallback = (typeof SheetsSync !== 'undefined' && SheetsSync.getCachedClinicInfo) ? SheetsSync.getCachedClinicInfo() : null;

        const nameAr = cfg.sellerNameAr || center?.centerName || clinicFallback?.name || 'مجمع الوجيه الطبي التخصصي';
        const nameEn = cfg.sellerNameEn || center?.centerNameEn || clinicFallback?.name_en || 'Al Wagih Medical Center';
        const address = center?.address || clinicFallback?.address || '—';
        const phone = center?.phone || clinicFallback?.phone || '—';

        const langMode = cfg.printLang || 'bilingual'; // 'bilingual' | 'ar' | 'en'
        const lbl = (ar, en) => langMode === 'ar' ? ar : (langMode === 'en' ? en : `${ar} / ${en}`);
        const dir = langMode === 'en' ? 'ltr' : 'rtl';

        const patientName = apt.patient ? apt.patient.full_name : (apt.patient_name || '—');
        const patientPhone = apt.patient ? apt.patient.phone : (apt.patient_phone || '—');
        const docName = apt.exam_doctor || (apt.doctor ? apt.doctor.full_name : (apt.doctor_name || '—'));
        const supDoctor = apt.supervising_doctor || '';
        const procName = apt.procedure_name || apt.procedure_notes || (langMode === 'en' ? 'Medical Service' : 'إجراء طبي / جلسة');
        const invCode = apt.booking_code || apt.id || ('INV-' + Date.now().toString().slice(-6));

        // احتساب الضريبة (تستخدم القيم المحفوظة على الحجز إن وجدت أو تحسبها فوراً من إعدادات الفرع)
        const hasStoredTax = apt.vat_amount !== undefined && apt.subtotal_amount !== undefined;
        let tax;
        if (hasStoredTax) {
            tax = {
                subtotal: Number(apt.subtotal_amount || 0),
                vatRate: Number(apt.vat_rate || 0),
                vatAmount: Number(apt.vat_amount || 0),
                grandTotal: Number(apt.amount || 0),
                vatExempt: Boolean(apt.vat_exempt),
                currencyAr: cfg.currencyAr,
                currencyEn: cfg.currencyEn
            };
        } else {
            tax = this.computeTaxBreakdown(Number(apt.amount || 0), { vatExempt: Boolean(apt.vat_exempt) });
        }

        const paid = apt.patient_paid_amount !== undefined ? Number(apt.patient_paid_amount) : (apt.payment_type === 'corporate' ? 0 : tax.grandTotal);
        const rem = apt.remaining_balance !== undefined ? Number(apt.remaining_balance) : Math.max(0, tax.grandTotal - paid);

        const now = new Date();
        const isoTs = now.toISOString();
        const dateAr = apt.date || now.toISOString().split('T')[0];
        const timeNow = now.toLocaleTimeString(langMode === 'en' ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' });

        const isTaxInvoice = cfg.vatEnabled || cfg.zatcaQrEnabled || tax.vatAmount > 0;
        const docTitle = isTaxInvoice
            ? lbl('فاتورة ضريبية مبسطة', 'Simplified Tax Invoice')
            : lbl('إيصال سداد ومحاسبة مريض', 'Official Payment Receipt');

        const payMethod = apt.payment_type === 'corporate'
            ? `${lbl('تعاقد / تأمين', 'Insurance')} — ${apt.contract_name || ''}`
            : (apt.payment_method_label || lbl('نقدي', 'Cash'));

        const fmtVal = (v) => {
            const sym = langMode === 'en' ? (cfg.currencyEn || cfg.currencyCode) : (langMode === 'ar' ? cfg.currencyAr : `${cfg.currencyAr} (${cfg.currencyEn})`);
            const dec = cfg.decimals === 3 ? 3 : 2;
            return `${(Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })} ${sym}`;
        };

        let qrHtml = '';
        if (cfg.zatcaQrEnabled) {
            const tlvB64 = this.buildZatcaTlvBase64({
                sellerName: nameAr || nameEn,
                vatNumber: cfg.vatNumber || '300000000000003',
                timestamp: isoTs,
                totalWithVat: tax.grandTotal,
                vatTotal: tax.vatAmount
            });
            const qrSize = format === 'a4' ? 148 : 124;
            const qrSvg = this.renderQrSvg(tlvB64, qrSize);
            qrHtml = `
                <div style="margin-top:12px;padding-top:10px;border-top:1.5px dashed #cbd5e1;text-align:center;">
                    ${qrSvg}
                    <div style="font-size:9px;color:#475569;margin-top:4px;font-weight:700;">
                        ${cfg.country === 'SA' ? lbl('رمز الاستجابة السريعة — متوافق مع هيئة الزكاة والضريبة ZATCA', 'ZATCA Phase-1 Compliant E-Invoice QR') : lbl('رمز التحقق الضريبي الإلكتروني QR', 'Electronic Tax Verification QR')}
                    </div>
                </div>
            `;
        }

        const isA4 = format === 'a4';
        const maxW = isA4 ? '720px' : '370px';

        return `
        <div dir="${dir}" style="max-width:${maxW};margin:0 auto;padding:${isA4 ? '28px' : '16px'};background:#ffffff;color:#0f172a;border:2px solid #0d9488;border-radius:14px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;font-size:${isA4 ? '13px' : '11.5px'};">
            <div style="text-align:center;border-bottom:2px dashed #cbd5e1;padding-bottom:10px;margin-bottom:10px;">
                <img src="../../assets/logo-mark.svg" style="width:${isA4 ? '54px' : '44px'};height:${isA4 ? '54px' : '44px'};margin:0 auto 6px;border-radius:10px;" alt="Logo">
                ${langMode !== 'en' ? `<h2 style="margin:0;font-size:${isA4 ? '18px' : '15px'};color:#0f766e;font-weight:900;">${nameAr}</h2>` : ''}
                ${langMode !== 'ar' ? `<div style="font-size:${isA4 ? '14px' : '12px'};color:#334155;font-weight:800;margin-top:2px;">${nameEn}</div>` : ''}
                <div style="font-size:10px;color:#475569;margin-top:3px;">📍 ${address} • 📞 ${phone}</div>
                ${cfg.vatNumber ? `<div style="font-size:10.5px;color:#0f172a;font-weight:800;margin-top:3px;font-family:monospace;">${lbl(preset.taxIdLabelAr, preset.taxIdLabelEn)}: ${cfg.vatNumber}</div>` : ''}
                ${cfg.crNumber ? `<div style="font-size:10px;color:#475569;font-family:monospace;">${lbl('السجل التجاري', 'CR No')}: ${cfg.crNumber}</div>` : ''}
                <div style="font-size:${isA4 ? '13px' : '11.5px'};font-weight:900;color:#0f172a;margin-top:7px;background:#f0fdfa;display:inline-block;padding:4px 14px;border-radius:8px;border:1.5px solid #99f6e4;">${docTitle}</div>
                <div style="font-family:monospace;font-weight:800;margin-top:5px;color:#0369a1;font-size:11px;">${lbl('رقم الفاتورة', 'Invoice #')}: ${invCode}${apt.patient_id ? ' • ID: ' + apt.patient_id : ''}</div>
            </div>

            <div style="line-height:1.85;margin-bottom:10px;">
                <div><strong>${lbl('التاريخ والوقت', 'Date & Time')}:</strong> <span style="font-family:monospace;">${dateAr} — ${timeNow}</span></div>
                <div><strong>${lbl('اسم المريض', 'Patient')}:</strong> ${patientName}</div>
                <div><strong>${lbl('الهاتف', 'Phone')}:</strong> <span style="font-family:monospace;">${patientPhone}</span></div>
                <div><strong>${lbl('الطبيب', 'Doctor')}:</strong> ${docName}${supDoctor && supDoctor !== docName ? ` (${supDoctor})` : ''}</div>
                ${apt.clinic_title ? `<div><strong>${lbl('العيادة', 'Clinic')}:</strong> ${apt.clinic_title}</div>` : ''}
                <div><strong>${lbl('طريقة السداد', 'Payment')}:</strong> ${payMethod}</div>
            </div>

            <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:${isA4 ? '12px' : '11px'};">
                <thead>
                    <tr style="background:#f1f5f9;border-top:1.5px solid #94a3b8;border-bottom:1.5px solid #94a3b8;">
                        <th style="padding:6px;text-align:${dir === 'rtl' ? 'right' : 'left'};">${lbl('الخدمة / الإجراء', 'Service / Procedure')}</th>
                        <th style="padding:6px;text-align:center;">${lbl('الضريبة', 'VAT')}</th>
                        <th style="padding:6px;text-align:${dir === 'rtl' ? 'left' : 'right'};">${lbl('القيمة', 'Amount')}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr style="border-bottom:1px solid #e2e8f0;">
                        <td style="padding:7px 6px;font-weight:700;">${procName}</td>
                        <td style="padding:7px 6px;text-align:center;font-family:monospace;">${tax.vatExempt ? lbl('معفى', 'Exempt') : `${tax.vatRate}%`}</td>
                        <td style="padding:7px 6px;text-align:${dir === 'rtl' ? 'left' : 'right'};font-family:monospace;font-weight:800;">${fmtVal(tax.subtotal)}</td>
                    </tr>
                </tbody>
            </table>

            <div style="padding:10px 12px;background:#f0fdfa;border:1.5px solid #14b8a6;border-radius:10px;font-family:monospace;line-height:1.9;">
                <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span>${lbl('المجموع قبل الضريبة', 'Subtotal (Excl. VAT)')}:</span>
                    <strong>${fmtVal(tax.subtotal)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;gap:8px;color:#0369a1;">
                    <span>${lbl(`ضريبة القيمة المضافة (${tax.vatRate}%)`, `VAT (${tax.vatRate}%)`)}${tax.vatExempt ? ` [${lbl('معفى', 'Exempt')}]` : ''}:</span>
                    <strong>${fmtVal(tax.vatAmount)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;gap:8px;border-top:1px dashed #14b8a6;padding-top:5px;margin-top:4px;font-size:${isA4 ? '14px' : '12.5px'};color:#0f172a;">
                    <strong>${lbl('الإجمالي شامل الضريبة', 'Grand Total (Incl. VAT)')}:</strong>
                    <strong>${fmtVal(tax.grandTotal)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;gap:8px;color:#047857;">
                    <span>${lbl('المبلغ المدفوع', 'Amount Paid')}:</span>
                    <strong>${fmtVal(paid)}</strong>
                </div>
                <div style="display:flex;justify-content:space-between;gap:8px;color:${rem > 0 ? '#be123c' : '#475569'};">
                    <span>${lbl('المتبقي', 'Balance Due')}:</span>
                    <strong>${rem > 0 ? fmtVal(rem) : lbl('خالص السداد ✓', 'Paid in Full ✓')}</strong>
                </div>
            </div>

            ${qrHtml}

            <div style="text-align:center;margin-top:12px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:10px;color:#64748b;">
                ${lbl('أصدر بواسطة', 'Issued by')}: ${staffName} • ${lbl('نتمنى لكم دوام الصحة والعافية', 'Wishing you a speedy recovery')}
            </div>
        </div>`;
    },

    // =========================================================================
    // بناء الروشتة الطبية ثنائية اللغة (عربي + English) — A4 و Thermal 80mm
    // =========================================================================
    buildBilingualPrescriptionHTML({ format = 'a4', langMode = null, patientName, patientId, patientPhone, doctorName, clinicName, diagnosis, items = [], freeRxText = '', notes = '', rxNumber = '' }) {
        const cfg = this.getConfig();
        const mode = langMode || cfg.printLang || 'bilingual';
        const lbl = (ar, en) => mode === 'ar' ? ar : (mode === 'en' ? en : `${ar} / ${en}`);
        const dir = mode === 'en' ? 'ltr' : 'rtl';

        const center = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity) ? CenterBranding.getIdentity() : null;
        const nameAr = cfg.sellerNameAr || center?.centerName || 'مجمع الوجيه الطبي التخصصي';
        const nameEn = cfg.sellerNameEn || center?.centerNameEn || 'Al Wagih Medical Center';
        const address = center?.address || '—';
        const phone = center?.phone || '—';
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const rxNo = rxNumber || ('RX-' + Math.floor(100000 + Math.random() * 900000));

        const isThermal = format === 'thermal';
        const maxW = isThermal ? '360px' : '740px';

        const medsRows = items.length > 0
            ? (isThermal
                ? items.map((it, i) => `
                    <div style="padding:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;margin-bottom:5px;">
                        <div style="font-weight:900;color:#0f172a;">${i + 1}. ${it.drug_name}</div>
                        <div style="font-size:10px;color:#334155;">${it.dosage || 'Standard Dose'}</div>
                        <div style="font-size:10px;color:#6d28d9;font-weight:700;">${it.instructions || lbl('حسب إرشادات الطبيب', 'As directed')}</div>
                    </div>`).join('')
                : `<table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead>
                        <tr style="background:#f5f3ff;border-top:2px solid #7c3aed;border-bottom:2px solid #7c3aed;">
                            <th style="padding:8px;text-align:center;width:36px;">#</th>
                            <th style="padding:8px;text-align:${dir === 'rtl' ? 'right' : 'left'};">${lbl('اسم الدواء / العلاج', 'Medication / Drug')}</th>
                            <th style="padding:8px;text-align:${dir === 'rtl' ? 'right' : 'left'};">${lbl('الجرعة', 'Dosage')}</th>
                            <th style="padding:8px;text-align:${dir === 'rtl' ? 'right' : 'left'};">${lbl('التعليمات والمدة', 'Instructions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((it, i) => `
                            <tr style="border-bottom:1px solid #e2e8f0;">
                                <td style="padding:8px;text-align:center;font-family:monospace;font-weight:800;">${i + 1}</td>
                                <td style="padding:8px;font-weight:900;color:#0f172a;">${it.drug_name}</td>
                                <td style="padding:8px;color:#334155;">${it.dosage || '—'}</td>
                                <td style="padding:8px;color:#6d28d9;font-weight:700;">${it.instructions || lbl('حسب إرشادات الطبيب', 'As directed')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>`)
            : `<div style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;white-space:pre-line;line-height:1.8;">${freeRxText || lbl('العلاج الموصوف مدوّن بواسطة الطبيب المعالج', 'Prescribed treatment as advised by physician')}</div>`;

        return `
        <div dir="${dir}" style="max-width:${maxW};margin:0 auto;padding:${isThermal ? '14px' : '26px'};background:#ffffff;color:#0f172a;border:2px solid #7c3aed;border-radius:14px;font-family:'Segoe UI',Tahoma,Arial,sans-serif;font-size:${isThermal ? '11px' : '13px'};">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-bottom:2px solid #7c3aed;padding-bottom:12px;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:10px;">
                    <img src="../../assets/logo-mark.svg" style="width:${isThermal ? '38px' : '50px'};height:${isThermal ? '38px' : '50px'};border-radius:10px;" alt="Logo">
                    <div>
                        ${mode !== 'en' ? `<div style="font-size:${isThermal ? '14px' : '17px'};font-weight:900;color:#5b21b6;">${nameAr}</div>` : ''}
                        ${mode !== 'ar' ? `<div style="font-size:${isThermal ? '11px' : '13px'};font-weight:800;color:#334155;">${nameEn}</div>` : ''}
                        <div style="font-size:10px;color:#64748b;">📍 ${address} • 📞 ${phone}</div>
                    </div>
                </div>
                <div style="text-align:${dir === 'rtl' ? 'left' : 'right'};">
                    <div style="display:inline-block;padding:4px 12px;background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:8px;font-weight:900;color:#5b21b6;font-size:${isThermal ? '11px' : '12px'};">℞ ${lbl('روشتة طبية رسمية', 'Medical Prescription')}</div>
                    <div style="font-family:monospace;font-size:10.5px;color:#475569;margin-top:4px;">${rxNo} • ${dateStr} ${timeStr}</div>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:${isThermal ? '1fr' : '1fr 1fr'};gap:6px 16px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:12px;font-size:${isThermal ? '11px' : '12px'};">
                <div><strong>${lbl('اسم المريض', 'Patient Name')}:</strong> ${patientName || '—'}</div>
                <div><strong>${lbl('رقم الملف', 'Patient ID')}:</strong> <span style="font-family:monospace;font-weight:800;color:#5b21b6;">${patientId || '—'}</span></div>
                <div><strong>${lbl('الهاتف', 'Phone')}:</strong> <span style="font-family:monospace;">${patientPhone || '—'}</span></div>
                <div><strong>${lbl('الطبيب المعالج', 'Physician')}:</strong> ${doctorName || '—'}</div>
                ${clinicName ? `<div><strong>${lbl('القسم / العيادة', 'Clinic')}:</strong> ${clinicName}</div>` : ''}
                <div style="grid-column:${isThermal ? 'auto' : '1 / -1'};"><strong>${lbl('التشخيص الطبي', 'Diagnosis')}:</strong> ${diagnosis || '—'}</div>
            </div>

            <div style="margin-bottom:12px;">
                <div style="font-size:${isThermal ? '13px' : '15px'};font-weight:900;color:#5b21b6;margin-bottom:8px;">℞ ${lbl('العلاج الدوائي الموصوف', 'Prescribed Medications')}</div>
                ${medsRows}
            </div>

            ${freeRxText && items.length > 0 ? `
            <div style="padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;margin-bottom:10px;font-size:11.5px;">
                <strong style="display:block;color:#92400e;margin-bottom:3px;">${lbl('فحوصات وتوجيهات إضافية', 'Additional Orders & Notes')}:</strong>
                <div style="white-space:pre-line;">${freeRxText}</div>
            </div>` : ''}

            ${notes ? `
            <div style="padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;margin-bottom:10px;font-size:11px;color:#166534;">
                <strong>${lbl('ملاحظات المتابعة', 'Follow-up Notes')}:</strong> ${notes}
            </div>` : ''}

            <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:18px;padding-top:12px;border-top:1.5px dashed #cbd5e1;font-size:11px;color:#475569;">
                <div>${lbl('تمنياتنا لكم بالشفاء العاجل', 'Wishing you a speedy recovery')}</div>
                <div style="text-align:center;">
                    <div style="font-weight:900;color:#0f172a;">${doctorName || '—'}</div>
                    <div style="font-size:10px;color:#64748b;margin-top:4px;">${lbl('توقيع وختم الطبيب', 'Physician Signature & Stamp')}</div>
                </div>
            </div>
        </div>`;
    },

    // =========================================================================
    // تحديث شارات العملة والسوق في الشريط العلوي
    // =========================================================================
    applyBadgesToDOM() {
        if (typeof document === 'undefined') return;
        const cfg = this.getConfig();
        const preset = this.COUNTRY_PRESETS[cfg.country] || this.COUNTRY_PRESETS.EG;
        document.querySelectorAll('.regional-tax-badge').forEach(el => {
            el.textContent = `${preset.flag} ${cfg.currencyCode}${cfg.vatEnabled ? ` • VAT ${cfg.vatRate}%` : ''}${cfg.zatcaQrEnabled ? ' • ZATCA QR' : ''}`;
        });
    },

    // =========================================================================
    // نافذة إعدادات الخليج والعملات والضريبة (VAT & ZATCA QR) مع معاينة حية
    // =========================================================================
    openSettingsModal() {
        document.getElementById('alwagih-regional-tax-modal')?.remove();
        const cfg = this.getConfig();

        const m = document.createElement('div');
        m.id = 'alwagih-regional-tax-modal';
        m.dir = 'rtl';
        m.className = 'fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
        m.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full p-5 sm:p-6 border-2 border-emerald-300 dark:border-emerald-800 shadow-2xl flex flex-col max-h-[94vh] text-xs text-slate-800 dark:text-slate-100 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center text-xl shadow">🌍</span>
                        <div>
                            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">إعدادات الأسواق الخليجية والدولية (العملات • VAT • فاتورة ZATCA QR • الطباعة ثنائية اللغة)</h3>
                            <p class="text-[11px] text-slate-500">اختر الدولة بضغطة واحدة لضبط العملة ونسبة ضريبة القيمة المضافة وباركود هيئة الزكاة السعودية تلقائياً لكل فرع</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('alwagih-regional-tax-modal')?.remove()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold">✕</button>
                </div>

                <!-- اختيار سريع للدولة / السوق -->
                <div class="shrink-0">
                    <div class="font-black text-slate-700 dark:text-slate-200 mb-2">1️⃣ اختر الدولة / السوق المستهدف (تبديل فوري للعملة والضريبة):</div>
                    <div id="rt-country-presets" class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                        ${Object.values(this.COUNTRY_PRESETS).map(p => `
                            <button type="button" data-country="${p.code}" onclick="RegionalTax._selectPresetInModal('${p.code}')" class="rt-preset-btn btn-press p-2 rounded-xl border text-center transition ${cfg.country === p.code ? 'bg-emerald-600 text-white border-emerald-700 shadow' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-emerald-400'}">
                                <div class="text-lg leading-none">${p.flag}</div>
                                <div class="font-black text-[11px] mt-1">${p.nameAr}</div>
                                <div class="font-mono text-[9px] opacity-80">${p.currencyCode}${p.defaultVatRate > 0 ? ' • ' + p.defaultVatRate + '%' : ''}</div>
                            </button>
                        `).join('')}
                    </div>
                </div>

                <div class="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <!-- العمود الأيمن: إعدادات الضريبة والمنشأة -->
                    <div class="lg:col-span-6 space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                        <div class="font-black text-emerald-800 dark:text-emerald-300 text-xs">2️⃣ بيانات المنشأة والضريبة (VAT & ZATCA)</div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block font-bold mb-1">اسم المركز / البائع (عربي):</label>
                                <input type="text" id="rt-seller-ar" value="${String(cfg.sellerNameAr || '').replace(/"/g, '&quot;')}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">Seller / Center Name (EN):</label>
                                <input type="text" id="rt-seller-en" dir="ltr" value="${String(cfg.sellerNameEn || '').replace(/"/g, '&quot;')}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block font-bold mb-1">الرقم الضريبي (VAT / TRN — 15 رقم للسعودية):</label>
                                <input type="text" id="rt-vat-number" dir="ltr" placeholder="300000000000003" value="${String(cfg.vatNumber || '').replace(/"/g, '&quot;')}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">السجل التجاري (CR No — اختياري):</label>
                                <input type="text" id="rt-cr-number" dir="ltr" placeholder="1010XXXXXX" value="${String(cfg.crNumber || '').replace(/"/g, '&quot;')}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-2.5">
                            <div>
                                <label class="block font-bold mb-1">رمز العملة (عربي):</label>
                                <input type="text" id="rt-curr-ar" value="${cfg.currencyAr}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-center">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">Currency Code:</label>
                                <input type="text" id="rt-curr-en" dir="ltr" value="${cfg.currencyEn}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black text-center">
                            </div>
                            <div>
                                <label class="block font-bold mb-1">نسبة الضريبة VAT %:</label>
                                <input type="number" id="rt-vat-rate" min="0" max="50" step="0.5" value="${cfg.vatRate}" oninput="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-900 font-mono font-black text-center text-emerald-700">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block font-bold mb-1">طريقة احتساب الضريبة:</label>
                                <select id="rt-tax-mode" onchange="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                                    <option value="exclusive" ${cfg.taxMode === 'exclusive' ? 'selected' : ''}>غير شامل الضريبة (يُضاف VAT فوق السعر)</option>
                                    <option value="inclusive" ${cfg.taxMode === 'inclusive' ? 'selected' : ''}>شامل الضريبة (استخراج VAT من السعر)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block font-bold mb-1">لغة الفواتير والروشتات المطبوعة:</label>
                                <select id="rt-print-lang" onchange="RegionalTax._refreshModalPreview()" class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                                    <option value="bilingual" ${cfg.printLang === 'bilingual' ? 'selected' : ''}>🌐 ثنائي اللغة (عربي + English) — الأفضل للخليج</option>
                                    <option value="ar" ${cfg.printLang === 'ar' ? 'selected' : ''}>عربي فقط</option>
                                    <option value="en" ${cfg.printLang === 'en' ? 'selected' : ''}>English Only</option>
                                </select>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-4 pt-1">
                            <label class="inline-flex items-center gap-2 font-black cursor-pointer">
                                <input type="checkbox" id="rt-vat-enabled" ${cfg.vatEnabled ? 'checked' : ''} onchange="RegionalTax._refreshModalPreview()" class="w-4 h-4 rounded text-emerald-600">
                                <span>تفعيل احتساب ضريبة القيمة المضافة (VAT)</span>
                            </label>
                            <label class="inline-flex items-center gap-2 font-black cursor-pointer text-teal-700 dark:text-teal-300">
                                <input type="checkbox" id="rt-zatca-enabled" ${cfg.zatcaQrEnabled ? 'checked' : ''} onchange="RegionalTax._refreshModalPreview()" class="w-4 h-4 rounded text-teal-600">
                                <span>تفعيل باركود ZATCA Phase-1 QR على الفواتير</span>
                            </label>
                        </div>

                        <input type="hidden" id="rt-country-hidden" value="${cfg.country}">
                        <input type="hidden" id="rt-decimals-hidden" value="${cfg.decimals}">

                        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <button type="button" onclick="RegionalTax._saveFromModal()" class="btn-press flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow">💾 حفظ وتطبيق إعدادات السوق على كامل النظام</button>
                            <button type="button" onclick="RegionalTax._printSampleInvoice()" class="btn-press py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black">🖨️ تجربة طباعة فاتورة</button>
                        </div>
                    </div>

                    <!-- العمود الأيسر: معاينة حية للفاتورة الضريبية + ZATCA QR -->
                    <div class="lg:col-span-6 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="font-black text-teal-800 dark:text-teal-300">3️⃣ معاينة حية للفاتورة الضريبية ورمز ZATCA QR:</span>
                            <span class="text-[10px] font-mono text-slate-400">Live Preview</span>
                        </div>
                        <div id="rt-live-invoice-preview" class="p-3 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 max-h-[430px] overflow-y-auto"></div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        this._refreshModalPreview();
    },

    _selectPresetInModal(countryCode) {
        const p = this.COUNTRY_PRESETS[countryCode];
        if (!p) return;
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

        setVal('rt-country-hidden', p.code);
        setVal('rt-decimals-hidden', p.decimals);
        setVal('rt-curr-ar', p.currencyAr);
        setVal('rt-curr-en', p.currencyEn);
        setVal('rt-vat-rate', p.defaultVatRate);
        setVal('rt-tax-mode', p.taxMode);
        setChk('rt-vat-enabled', p.defaultVatRate > 0);
        setChk('rt-zatca-enabled', p.zatcaQrEnabled);

        document.querySelectorAll('.rt-preset-btn').forEach(btn => {
            const active = btn.getAttribute('data-country') === countryCode;
            btn.className = `rt-preset-btn btn-press p-2 rounded-xl border text-center transition ${active ? 'bg-emerald-600 text-white border-emerald-700 shadow' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-emerald-400'}`;
        });
        this._refreshModalPreview();
    },

    _readModalDraft() {
        return {
            country: document.getElementById('rt-country-hidden')?.value || 'EG',
            decimals: parseInt(document.getElementById('rt-decimals-hidden')?.value || '2', 10) || 2,
            sellerNameAr: document.getElementById('rt-seller-ar')?.value?.trim() || 'مجمع الوجيه الطبي التخصصي',
            sellerNameEn: document.getElementById('rt-seller-en')?.value?.trim() || 'Al Wagih Medical Center',
            vatNumber: document.getElementById('rt-vat-number')?.value?.trim() || '',
            crNumber: document.getElementById('rt-cr-number')?.value?.trim() || '',
            currencyAr: document.getElementById('rt-curr-ar')?.value?.trim() || 'ج.م',
            currencyEn: document.getElementById('rt-curr-en')?.value?.trim() || 'EGP',
            currencyCode: document.getElementById('rt-curr-en')?.value?.trim() || 'EGP',
            vatRate: Number(document.getElementById('rt-vat-rate')?.value || 0),
            taxMode: document.getElementById('rt-tax-mode')?.value || 'exclusive',
            printLang: document.getElementById('rt-print-lang')?.value || 'bilingual',
            vatEnabled: Boolean(document.getElementById('rt-vat-enabled')?.checked),
            zatcaQrEnabled: Boolean(document.getElementById('rt-zatca-enabled')?.checked)
        };
    },

    _refreshModalPreview() {
        const box = document.getElementById('rt-live-invoice-preview');
        if (!box) return;
        const draft = this._readModalDraft();
        const prev = this.getConfig();
        // Temporarily preview with draft without persisting
        const origGet = this.getConfig;
        this.getConfig = () => draft;
        try {
            const sampleApt = {
                booking_code: 'INV-2026-001',
                patient_id: 'PID-1024',
                patient_name: 'خالد عبد الله العتيبي / Khaled Al-Otaibi',
                patient_phone: '+966 50 000 0000',
                exam_doctor: 'د. أحمد الشناوي / Dr. Ahmed',
                procedure_name: 'كشف استشاري / Consultation',
                date: new Date().toISOString().split('T')[0],
                amount: 300,
                payment_type: 'cash',
                payment_method_label: 'مدى / فيزا (Card)'
            };
            box.innerHTML = this.buildBilingualReceiptHTML(sampleApt, 'thermal', 'الاستقبال / Reception');
        } finally {
            this.getConfig = origGet;
        }
        void prev;
    },

    _saveFromModal() {
        const draft = this._readModalDraft();
        this.saveConfig(draft);
        document.getElementById('alwagih-regional-tax-modal')?.remove();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`✅ تم حفظ وتطبيق إعدادات ${this.COUNTRY_PRESETS[draft.country]?.nameAr || draft.country} (${draft.currencyCode}${draft.vatEnabled ? ' • VAT ' + draft.vatRate + '%' : ''}) بنجاح!`, 'success');
        }
        // تحديث الجداول والمؤشرات فوراً بالعملة الجديدة
        if (typeof ReceptionistApp !== 'undefined') {
            try {
                ReceptionistApp.renderAppointmentsTable();
                ReceptionistApp.updateShiftSummaryKPIs();
                ReceptionistApp.renderWeeklyClinicsWorkspace();
            } catch (e) {}
        }
        if (typeof AccountantApp !== 'undefined' && typeof AccountantApp.refreshAll === 'function') {
            try { AccountantApp.refreshAll(); } catch (e) {}
        }
        if (typeof ClinicAdminApp !== 'undefined' && typeof ClinicAdminApp.loadLiveGoogleSheetPanel === 'function') {
            try { ClinicAdminApp.loadLiveGoogleSheetPanel(false); } catch (e) {}
        }
    },

    _printSampleInvoice() {
        const html = document.getElementById('rt-live-invoice-preview')?.innerHTML || '';
        if (html && typeof Utils !== 'undefined' && Utils.openPrintPreview) {
            Utils.openPrintPreview('معاينة الفاتورة الضريبية / Tax Invoice Preview', html, '', '80mm');
        }
    }
};

if (typeof window !== 'undefined') {
    window.RegionalTax = RegionalTax;
    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', () => RegionalTax.applyBadgesToDOM());
    }
}
