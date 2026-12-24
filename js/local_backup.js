/**
 * نظام التخزين المحلي والنسخ الاحتياطي المشفر والمجاني 100% (Free & Secure Local Backup Vault)
 * يدعم:
 * 1. حفظ نسخة احتياطية كاملة على جهاز الكمبيوتر أو فلاشة USB مجاناً (JSON عادي أو مشفّر AES-256-GCM بكلمة سر)
 * 2. استعادة كاملة فورية للبيانات من ملف الجهاز (يدعم الملفات العادية والمشفرة)
 * 3. حفظ تلقائي محلي في قاعدة بيانات المتصفح الكبيرة (IndexedDB — سعة مئات الميجابايت مجاناً، آخر 10 نسخ)
 * 4. الحفظ المباشر داخل مجلد ثابت على الجهاز (Chrome/Edge File System Access API)
 */

const LocalBackup = {
    DB_NAME: 'AlWagihClinicVaultDB',
    STORE_NAME: 'snapshots',

    /**
     * تجميع كافة بيانات النظام المخزنة في حزمة واحدة منظمة
     */
    collectAllClinicData() {
        const keys = {};
        if (typeof localStorage !== 'undefined') {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && (k.startsWith('alwagih_') || k.startsWith('shift_'))) {
                    keys[k] = localStorage.getItem(k);
                }
            }
        }
        const clinic = (typeof CenterBranding !== 'undefined' && CenterBranding.getIdentity)
            ? { name: CenterBranding.getIdentity().centerName }
            : { name: 'مجمع الوجيه الطبي التخصصي' };

        let apptsCount = 0;
        try { apptsCount = JSON.parse(keys.alwagih_appointments || '[]').length; } catch (e) {}

        return {
            schema: 'alwagih-clinic-backup-v1',
            createdAt: new Date().toISOString(),
            clinicName: clinic.name,
            stats: {
                totalKeys: Object.keys(keys).length,
                appointmentsCount: apptsCount
            },
            storage: keys
        };
    },

    /**
     * تشفير النسخة الاحتياطية بخوارزمية AES-256-GCM (تشفير عسكري مجاني مدمج بالمتصفح)
     */
    async encryptPayload(plainText, password) {
        if (typeof crypto === 'undefined' || !crypto.subtle) {
            throw new Error('التشفير يتطلب فتح النظام عبر HTTPS أو localhost');
        }
        const enc = new TextEncoder();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );
        const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, enc.encode(plainText));
        const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
        return JSON.stringify({
            schema: 'alwagih-encrypted-backup-v1',
            alg: 'AES-256-GCM',
            salt: toB64(salt),
            iv: toB64(iv),
            data: toB64(cipherBuf),
            createdAt: new Date().toISOString()
        }, null, 2);
    },

    async decryptPayload(encryptedObj, password) {
        if (typeof crypto === 'undefined' || !crypto.subtle) {
            throw new Error('فك التشفير يتطلب HTTPS أو localhost');
        }
        const fromB64 = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const enc = new TextEncoder();
        const salt = fromB64(encryptedObj.salt);
        const iv = fromB64(encryptedObj.iv);
        const data = fromB64(encryptedObj.data);
        const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
        const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, data);
        return new TextDecoder().decode(plainBuf);
    },

    _downloadTextFile(filename, textContent) {
        const blob = new Blob([textContent], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    async downloadPlainBackup() {
        const payload = this.collectAllClinicData();
        const dateTag = new Date().toISOString().slice(0, 10);
        this._downloadTextFile(`alwagih-clinic-backup-${dateTag}.json`, JSON.stringify(payload, null, 2));
        await this.saveIndexedDBSnapshot('نسخة يدوية على الجهاز');
        if (typeof Utils !== 'undefined') Utils.showToast('💾 تم حفظ النسخة الاحتياطية الكاملة على جهازك بنجاح!', 'success');
    },

    async downloadEncryptedBackup() {
        const passInput = document.getElementById('lb-encrypt-pass');
        const password = (passInput ? passInput.value : '').trim();
        if (!password || password.length < 4) {
            if (typeof Utils !== 'undefined') Utils.showToast('⚠️ اكتب كلمة سر للتشفير (4 أحرف على الأقل) لحماية ملف النسخة', 'warning');
            return;
        }
        try {
            const payload = this.collectAllClinicData();
            const encryptedText = await this.encryptPayload(JSON.stringify(payload), password);
            const dateTag = new Date().toISOString().slice(0, 10);
            this._downloadTextFile(`alwagih-clinic-SECURE-${dateTag}.enc.json`, encryptedText);
            await this.saveIndexedDBSnapshot('نسخة مشفرة AES-256');
            if (typeof Utils !== 'undefined') Utils.showToast('🔐 تم تنزيل النسخة الاحتياطية المشفرة (AES-256) على جهازك بأمان تام!', 'success');
        } catch (err) {
            if (typeof Utils !== 'undefined') Utils.showToast('❌ تعذر التشفير: ' + err.message, 'error');
        }
    },

    async saveToCustomDeviceFolder() {
        if (typeof window === 'undefined' || !window.showSaveFilePicker) {
            await this.downloadPlainBackup();
            return;
        }
        try {
            const dateTag = new Date().toISOString().slice(0, 10);
            const handle = await window.showSaveFilePicker({
                suggestedName: `alwagih-clinic-backup-${dateTag}.json`,
                types: [{ description: 'Clinic Backup JSON', accept: { 'application/json': ['.json'] } }]
            });
            const writable = await handle.createWritable();
            await writable.write(JSON.stringify(this.collectAllClinicData(), null, 2));
            await writable.close();
            if (typeof Utils !== 'undefined') Utils.showToast('📁 تم حفظ النسخة مباشرة داخل المجلد المختار على جهازك!', 'success');
        } catch (err) {
            if (err && err.name !== 'AbortError' && typeof Utils !== 'undefined') {
                Utils.showToast('تعذر الحفظ المباشر — جاري التنزيل العادي', 'info');
                this.downloadPlainBackup();
            }
        }
    },

    async restoreFromFileInput(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        try {
            const text = await file.text();
            let parsed = JSON.parse(text);
            if (parsed && parsed.schema === 'alwagih-encrypted-backup-v1') {
                const pass = prompt('🔐 هذا الملف مشفّر لحماية بيانات المرضى — أدخل كلمة سر فك التشفير:');
                if (!pass) return;
                const plain = await this.decryptPayload(parsed, pass);
                parsed = JSON.parse(plain);
            }
            if (!parsed || !parsed.storage || typeof parsed.storage !== 'object') {
                if (typeof Utils !== 'undefined') Utils.showToast('❌ ملف غير صالح — اختر ملف نسخة احتياطية صادر من نظام الوجيه', 'error');
                return;
            }
            this._applyRestoredStorage(parsed.storage);
            if (typeof Utils !== 'undefined') Utils.showToast('✅ تمت استعادة كافة بيانات العيادة بنجاح! جاري تحديث الشاشة...', 'success');
            setTimeout(() => window.location.reload(), 900);
        } catch (err) {
            if (typeof Utils !== 'undefined') Utils.showToast('❌ فشل الاسترجاع (تأكد من صحة الملف أو كلمة سر التشفير)', 'error');
        }
    },

    _applyRestoredStorage(storageObj) {
        Object.keys(storageObj).forEach(k => {
            if (k.startsWith('alwagih_') || k.startsWith('shift_')) {
                localStorage.setItem(k, storageObj[k]);
            }
        });
    },

    // =========================================================================
    // قاعدة بيانات المتصفح المحلية الضخمة (IndexedDB — سعة مئات الميجابايت مجاناً)
    // =========================================================================
    _openDB() {
        return new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') { resolve(null); return; }
            let settled = false;
            const timer = setTimeout(() => { if (!settled) { settled = true; resolve(null); } }, 500);
            try {
                const req = indexedDB.open(this.DB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                        db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
                    }
                };
                req.onsuccess = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(req.result); } };
                req.onerror = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(null); } };
                req.onblocked = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(null); } };
            } catch (e) {
                if (!settled) { settled = true; clearTimeout(timer); resolve(null); }
            }
        });
    },

    async saveIndexedDBSnapshot(label = 'لقطة تلقائية') {
        const db = await this._openDB();
        if (!db) return false;
        const snapshot = {
            id: 'snap_' + Date.now(),
            label,
            createdAt: new Date().toISOString(),
            payload: this.collectAllClinicData()
        };
        return new Promise((resolve) => {
            const tx = db.transaction(this.STORE_NAME, 'readwrite');
            const store = tx.objectStore(this.STORE_NAME);
            store.put(snapshot);
            tx.oncomplete = async () => {
                // الاحتفاظ بآخر 10 نسخ فقط لتوفير المساحة
                const all = await this.listIndexedDBSnapshots();
                if (all.length > 10) {
                    const tx2 = db.transaction(this.STORE_NAME, 'readwrite');
                    all.slice(10).forEach(old => tx2.objectStore(this.STORE_NAME).delete(old.id));
                }
                resolve(true);
            };
            tx.onerror = () => resolve(false);
        });
    },

    async listIndexedDBSnapshots() {
        const db = await this._openDB();
        if (!db) return [];
        return new Promise((resolve) => {
            const tx = db.transaction(this.STORE_NAME, 'readonly');
            const req = tx.objectStore(this.STORE_NAME).getAll();
            req.onsuccess = () => {
                const list = (req.result || []).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
                resolve(list);
            };
            req.onerror = () => resolve([]);
        });
    },

    async restoreIndexedDBSnapshot(snapId) {
        const all = await this.listIndexedDBSnapshots();
        const found = all.find(s => s.id === snapId);
        if (!found || !found.payload || !found.payload.storage) return;
        if (typeof confirm === 'function' && !confirm('هل تريد استعادة هذه النسخة الاحتياطية الآن؟')) return;
        this._applyRestoredStorage(found.payload.storage);
        if (typeof Utils !== 'undefined') Utils.showToast('✅ تمت الاستعادة من خزنة الجهاز المحلية! جاري التحديث...', 'success');
        setTimeout(() => window.location.reload(), 800);
    },

    // =========================================================================
    // نافذة إدارة التخزين والنسخ الاحتياطي المجاني والآمن
    // =========================================================================
    openBackupVaultModal() {
        const summary = this.collectAllClinicData();

        let modal = document.getElementById('lb-vault-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'lb-vault-modal';
            modal.className = 'fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto';
            modal.dir = 'rtl';
            document.body.appendChild(modal);
        }

        const renderVault = (snaps) => {
            modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 my-auto text-slate-800 dark:text-slate-100 max-h-[92vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div class="flex items-center gap-2.5">
                        <span class="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white flex items-center justify-center text-xl shadow-md">🔐</span>
                        <div>
                            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base">خزنة التخزين والنسخ الاحتياطي الآمن (مجاني 100% — على جهازك + سحابتك)</h3>
                            <p class="text-[11px] text-slate-500">احفظ واسترجع كافة بيانات العيادة والأسعار والحجوزات والتقارير بتشفير AES-256 بدون أي اشتراكات مدفوعة</p>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('lb-vault-modal').classList.add('hidden')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">✕</button>
                </div>

                <!-- Active Free Storage Layers -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                        <div class="font-black text-emerald-800 dark:text-emerald-300">1. قاعدة البيانات السحابية المستقلة</div>
                        <p class="text-[10px] text-slate-600 dark:text-slate-400 mt-1">حفظ فوري ومستقل لكل فرع مع دعم التكامل الاختياري مع السحابة أو Google Sheets.</p>
                    </div>
                    <div class="p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                        <div class="font-black text-sky-800 dark:text-sky-300">2. خزنة جهاز العيادة (IndexedDB)</div>
                        <p class="text-[10px] text-slate-600 dark:text-slate-400 mt-1">سعة مئات الميجابايت مجاناً داخل الجهاز • محفوظ حالياً: <strong>${snaps.length} لقطات</strong> (${summary.stats.appointmentsCount} حالة).</p>
                    </div>
                    <div class="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                        <div class="font-black text-purple-800 dark:text-purple-300">3. ملف مشفّر AES-256 على الهارد/USB</div>
                        <p class="text-[10px] text-slate-600 dark:text-slate-400 mt-1">تشفير عسكري بكلمة سر لا يفتحه أحد غيرك — قابل للحفظ على جهازك أو فلاشة أو Drive.</p>
                    </div>
                </div>

                <!-- Encrypted Backup Box -->
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                    <div class="font-black text-slate-900 dark:text-white">🔐 1. حفظ نسخة احتياطية مشفّرة (أعلى درجة أمان للبيانات الطبية):</div>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="password" id="lb-encrypt-pass" placeholder="اكتب كلمة سر لتشفير النسخة الاحتياطية..." class="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs">
                        <button type="button" onclick="LocalBackup.downloadEncryptedBackup()" class="btn-press px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-sm">🔐 تنزيل نسخة مشفّرة AES-256</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                        <button type="button" onclick="LocalBackup.saveToCustomDeviceFolder()" class="btn-press px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs">📁 حفظ في مجلد على الجهاز (PC / USB)</button>
                        <button type="button" onclick="LocalBackup.downloadPlainBackup()" class="btn-press px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs">⬇️ تنزيل نسخة كاملة (.json)</button>
                        <button type="button" onclick="LocalBackup.saveIndexedDBSnapshot('لقطة يدوية سريعة').then(()=>LocalBackup.openBackupVaultModal())" class="btn-press px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs">📸 أخذ لقطة محلية فورية</button>
                    </div>
                </div>

                <!-- Restore From Device File -->
                <div class="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                        <div class="font-black text-amber-900 dark:text-amber-300">⬆️ 2. استعادة كافة البيانات من ملف محفوظ على جهازك:</div>
                        <div class="text-[11px] text-slate-600 dark:text-slate-400">اختر ملف <code>.json</code> أو <code>.enc.json</code> المشفّر لاسترجاع كل الحجوزات والأسعار والإعدادات فوراً.</div>
                    </div>
                    <label class="btn-press cursor-pointer px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs shadow-sm">
                        📂 اختيار ملف للاستعادة
                        <input type="file" accept=".json" onchange="LocalBackup.restoreFromFileInput(this)" class="hidden">
                    </label>
                </div>

                <!-- Local Snapshots List -->
                <div class="space-y-2">
                    <h4 class="text-xs font-black text-slate-800 dark:text-slate-200">🗂️ آخر اللقطات المحفوظة داخل خزنة هذا الجهاز (IndexedDB):</h4>
                    <div class="max-h-36 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                        ${snaps.length > 0 ? snaps.map(s => `
                            <div class="p-2.5 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                                <div>
                                    <strong class="text-slate-900 dark:text-white">${s.label}</strong>
                                    <span class="text-slate-400 font-mono mr-2">${new Date(s.createdAt).toLocaleString('ar-EG')}</span>
                                </div>
                                <button type="button" onclick="LocalBackup.restoreIndexedDBSnapshot('${s.id}')" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-[10px]">↺ استعادة</button>
                            </div>
                        `).join('') : '<div class="p-4 text-center text-slate-400">لا توجد لقطات محلية بعد — اضغط «📸 أخذ لقطة محلية فورية»</div>'}
                    </div>
                </div>
            </div>
        `;
            modal.classList.remove('hidden');
        };
        renderVault([]);
        this.listIndexedDBSnapshots().then(snaps => {
            if (snaps && snaps.length > 0 && !modal.classList.contains('hidden')) {
                renderVault(snaps);
            }
        }).catch(() => {});
    }
};

if (typeof window !== 'undefined') {
    window.LocalBackup = LocalBackup;
    // حفظ لقطة احتياطية يومية تلقائية بصمت في خزنة IndexedDB بالجهاز
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => {
            try {
                const today = new Date().toISOString().slice(0, 10);
                const lastAuto = localStorage.getItem('alwagih_last_auto_snap_date');
                if (lastAuto !== today) {
                    setTimeout(() => {
                        LocalBackup.saveIndexedDBSnapshot(`نسخة يومية تلقائية (${today})`).then(ok => {
                            if (ok) localStorage.setItem('alwagih_last_auto_snap_date', today);
                        });
                    }, 5000);
                }
            } catch (e) {}
        });
    }
}
