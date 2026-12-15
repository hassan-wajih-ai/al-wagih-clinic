/**
 * نظام إدارة المصادقة والصلاحيات الصارمة — 3 مستخدمين مفعّلين للعمل الفعلي
 * نظام الوجيه لإدارة العيادات والمراكز الطبية (Al Wagih Clinic ERP)
 *
 * المستخدمون المفعلون:
 * 1. مدير العيادة (admin)      — كافة الصلاحيات، رؤية الأسعار، طباعة كل شيء، الكتابة على شيت جوجل
 * 2. الاستقبال/الريسبشن (receptionist) — الحجز، عمل العيادة، حساب المرضى، الكتابة على شيت جوجل
 * 3. الطبيب (doctor)           — رؤية الحجوزات، كتابة وطباعة العلاج والتحاليل والأشعة والتقارير الطبية
 */

const Auth = {
    USERS_STORAGE_KEY: 'alwagih_active_users_v2',

    ROLE_ROUTES: {
        admin: 'dashboards/admin/index.html',
        superadmin: 'dashboards/admin/index.html',
        receptionist: 'dashboards/receptionist/index.html',
        doctor: 'dashboards/doctor/index.html',
        dentist: 'dashboards/dentist/index.html',
        lab: 'dashboards/lab/index.html',
        radiology: 'dashboards/radiology/index.html',
        accountant: 'dashboards/accountant/index.html',
        patient: 'dashboards/patient/index.html',
        pharmacist: 'dashboards/pharmacy/index.html'
    },

    DEFAULT_ACTIVE_USERS: [
        {
            id: 'usr_clinic_manager',
            username: 'manager',
            email: 'manager@alwagih.com',
            aliases: ['manager', 'admin', 'مدير العيادة', 'مدير عيادة', 'مدير', 'admin@clinic.com', 'admin@alwagih.com', 'superadmin@clinic.com'],
            password: 'Manager@2026',
            requirePassword: true,
            full_name: 'مدير العيادة',
            role: 'admin',
            role_label: 'مدير العيادة',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي' },
            branches: { name: 'الإسكندرية، سموحة' },
            permissions: {
                fullAccess: true,
                canViewPrices: true,
                canPrintAll: true,
                canWriteSheet: true,
                canReadSheet: true,
                canManageUsers: true,
                canBook: true,
                canManageClinicOps: true,
                canBillPatients: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'كافة الصلاحيات • رؤية الأسعار • طباعة كل شيء • الكتابة على شيت جوجل • إدارة اليوزرات'
        },
        {
            id: 'usr_receptionist',
            username: 'reception',
            email: 'reception@alwagih.com',
            aliases: ['reception', 'receptionist', 'الريسبشن', 'الرسبشن', 'ريسبشن', 'رسبشن', 'الاستقبال', 'استقبال', 'receptionist@clinic.com', 'rec@alwagih.com'],
            password: '',
            requirePassword: false,
            full_name: 'الريسبشن',
            role: 'receptionist',
            role_label: 'الريسبشن',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي' },
            branches: { name: 'مكتب الاستقبال والحجوزات' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintAll: false,
                canPrintReceipts: true,
                canWriteSheet: true,
                canReadSheet: true,
                canManageUsers: false,
                canBook: true,
                canManageClinicOps: true,
                canBillPatients: true,
                canPrescribe: false,
                canOrderLab: false,
                canOrderRad: false,
                canWriteMedicalReport: false
            },
            permissionsSummary: 'الحجز وتسجيل الإجراءات • عمل العيادة • حساب المرضى والإيصالات • الكتابة على شيت جوجل'
        },
        {
            id: 'usr_doctor',
            username: 'doctor',
            email: 'doctor@alwagih.com',
            aliases: ['doctor', 'doc', 'الطبيب', 'طبيب', 'الدكتور', 'دكتور', 'doctor@clinic.com', 'doc@alwagih.com'],
            password: 'Doc@2026',
            requirePassword: true,
            full_name: 'الطبيب',
            role: 'doctor',
            role_label: 'الطبيب',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت للعلاج الطبيعي والتأهيل الطبي والرياضي' },
            branches: { name: 'عيادة الكشف الطبي' },
            permissions: {
                fullAccess: false,
                canViewPrices: false,
                canPrintAll: false,
                canPrintClinical: true,
                canWriteSheet: false,
                canReadSheet: true,
                canManageUsers: false,
                canBook: false,
                canManageClinicOps: false,
                canBillPatients: false,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'رؤية الحجوزات • كتابة وطباعة العلاج والتحاليل والأشعة • كتابة وطباعة التقارير الطبية'
        },
        {
            id: 'usr_dentist',
            username: 'dentist',
            email: 'dentist@alwagih.com',
            aliases: ['dentist', 'dental', 'طبيب الأسنان', 'طبيب اسنان', 'اسنان', 'الأسنان', 'dentist@clinic.com'],
            password: '',
            requirePassword: false,
            full_name: 'طبيب الأسنان',
            role: 'dentist',
            role_label: 'طبيب الأسنان',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت — عيادة الأسنان' },
            branches: { name: 'سيستم الأسنان المستقل' },
            permissions: {
                fullAccess: false,
                canViewPrices: false,
                canPrintClinical: true,
                canWriteSheet: false,
                canReadSheet: true,
                canPrescribe: true,
                canOrderLab: true,
                canOrderRad: true,
                canWriteMedicalReport: true
            },
            permissionsSummary: 'مخطط الأسنان التفاعلي • طلب أشعة • طلب علاج (روشتة) • طلب معمل • تقارير أسنان'
        },
        {
            id: 'usr_lab',
            username: 'lab',
            email: 'lab@alwagih.com',
            aliases: ['lab', 'laboratory', 'المعمل', 'معمل', 'التحاليل', 'مدير المعمل', 'lab@clinic.com'],
            password: '',
            requirePassword: false,
            full_name: 'مدير المعمل (LIS)',
            role: 'lab',
            role_label: 'المعمل والتحاليل',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت — المعمل والتحاليل' },
            branches: { name: 'سيستم المعمل المستقل' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canPrintClinical: true,
                canWriteSheet: false,
                canReadSheet: true
            },
            permissionsSummary: 'حجز واستقبال التحاليل • سحب العينات بالباركود • إدخال وطباعة النتائج • حسابات المعمل'
        },
        {
            id: 'usr_radiology',
            username: 'radiology',
            email: 'radiology@alwagih.com',
            aliases: ['radiology', 'rad', 'الأشعة', 'اشعة', 'قسم الأشعة', 'radiology@clinic.com'],
            password: '',
            requirePassword: false,
            full_name: 'قسم الأشعة (RIS)',
            role: 'radiology',
            role_label: 'الأشعة التشخيصية',
            active: true,
            clinics: { name: 'مركز فيزيو إكسبيرت — قسم الأشعة' },
            branches: { name: 'سيستم الأشعة المستقل' },
            permissions: {
                fullAccess: false,
                canViewPrices: true,
                canPrintReceipts: true,
                canPrintClinical: true,
                canWriteSheet: false,
                canReadSheet: true
            },
            permissionsSummary: 'حجز واستقبال الأشعة • قائمة أمان الصبغة • قوالب التقارير والصور • حسابات الأشعة'
        }
    ],

    getUsers() {
        try {
            const stored = localStorage.getItem(this.USERS_STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length >= 3) {
                    // ترحيل تلقائي لأسماء العرض الموحدة والأسماء العربية المختصرة دون المساس بكلمات المرور المعدلة
                    let changed = false;
                    parsed.forEach(u => {
                        const def = this.DEFAULT_ACTIVE_USERS.find(d => d.id === u.id || d.role === u.role);
                        if (!def) return;
                        if (u.full_name === 'مدير العيادة (كافة الصلاحيات)' || u.full_name === 'مسؤول الاستقبال والريسبشن' || u.full_name === 'د. طبيب العيادة المعالج') {
                            u.full_name = def.full_name;
                            changed = true;
                        }
                        if (u.role_label !== def.role_label) {
                            u.role_label = def.role_label;
                            changed = true;
                        }
                        const mergedAliases = Array.from(new Set([...(u.aliases || []), ...def.aliases]));
                        if (!u.aliases || mergedAliases.length !== u.aliases.length) {
                            u.aliases = mergedAliases;
                            changed = true;
                        }
                    });
                    // إضافة حسابي طبيب الأسنان والمعمل تلقائياً للمتصفحات المحفوظة سابقاً دون المساس بأي باسورد معدل
                    this.DEFAULT_ACTIVE_USERS.forEach(def => {
                        if (!parsed.some(u => u.id === def.id || u.role === def.role)) {
                            parsed.push(JSON.parse(JSON.stringify(def)));
                            changed = true;
                        }
                    });
                    if (changed) this.saveUsers(parsed);
                    return parsed;
                }
            }
        } catch (e) {}
        this.saveUsers(this.DEFAULT_ACTIVE_USERS);
        return JSON.parse(JSON.stringify(this.DEFAULT_ACTIVE_USERS));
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
        users[idx] = { ...users[idx], ...updates };
        this.saveUsers(users);

        // تحديث الجلسة الحالية إذا كان هو نفس المستخدم
        const current = this.getCurrentProfile();
        if (current && current.id === userId) {
            const safeProfile = { ...users[idx] };
            delete safeProfile.password;
            localStorage.setItem('alwagih_profile', JSON.stringify(safeProfile));
        }
        return users[idx];
    },

    findUserByLogin(identifier) {
        const key = (identifier || '').toLowerCase().trim();
        if (!key) return null;
        const users = this.getUsers();
        return users.find(u =>
            u.email.toLowerCase() === key ||
            (u.username && u.username.toLowerCase() === key) ||
            (Array.isArray(u.aliases) && u.aliases.some(a => a.toLowerCase() === key))
        ) || null;
    },

    getRelativePath(targetPath) {
        const isSubDir = window.location.pathname.includes('/dashboards/');
        return isSubDir ? `../../${targetPath}` : `./${targetPath}`;
    },

    async login(email, password) {
        const normalized = (email || '').toLowerCase().trim();
        const pass = (password || '').trim();

        const isEn = typeof I18n !== 'undefined' && I18n.currentLang === 'en';
        if (!normalized) {
            if (typeof Utils !== 'undefined') Utils.showToast(isEn ? 'Please enter your email or username' : 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم', 'warning');
            return null;
        }

        // 1. البحث عن الحساب ضمن المستخدمين الثلاثة المفعلين أولاً
        const matchedUser = this.findUserByLogin(normalized);

        // المحاولة عبر Supabase إذا كانت مهيأة فعلياً وكان الحساب يحتاج كلمة مرور
        if (pass && typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
            try {
                const loginPromise = window.db.auth.signInWithPassword({
                    email: normalized,
                    password: pass
                });
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Auth Timeout')), 3000));
                const { data, error } = await Promise.race([loginPromise, timeoutPromise]);

                if (!error && data && data.user) {
                    const profile = await this.getUserProfile(data.user.id);
                    if (profile) {
                        if (typeof Utils !== 'undefined') Utils.showToast(`أهلاً بك يا ${profile.full_name}`, 'success');
                        this.redirectByRole(profile.role);
                        return { user: data.user, profile };
                    }
                }
            } catch (err) {
                console.warn('Supabase auth skipped, using active local accounts:', err);
            }
        }

        // 2. التحقق الصارم من حسابات المستخدمين الثلاثة المفعلين
        if (!matchedUser) {
            if (typeof Utils !== 'undefined') Utils.showToast(isEn ? '❌ Account not found! Use one of the 3 active accounts (Manager, Reception, Doctor)' : '❌ الحساب غير موجود! استخدم أحد الحسابات الثلاثة المفعّلة (مدير العيادة، الريسبشن، الطبيب)', 'error');
            return null;
        }

        if (!matchedUser.active) {
            if (typeof Utils !== 'undefined') Utils.showToast(isEn ? '⛔ This account is currently disabled. Contact Clinic Manager.' : '⛔ هذا الحساب موقوف حالياً. يرجى مراجعة مدير العيادة لتفعيله.', 'error');
            return null;
        }

        const needsPassword = Boolean(matchedUser.requirePassword !== false && matchedUser.password && matchedUser.password.length > 0);
        if (needsPassword) {
            if (!pass) {
                if (typeof Utils !== 'undefined') Utils.showToast(isEn ? 'Please enter the password for this account' : 'يرجى إدخال كلمة المرور لهذا الحساب', 'warning');
                return null;
            }
            if (matchedUser.password !== pass) {
                if (typeof Utils !== 'undefined') Utils.showToast(isEn ? '❌ Incorrect password! Please check and try again.' : '❌ كلمة المرور غير صحيحة! يرجى التأكد وإعادة المحاولة.', 'error');
                return null;
            }
        }

        const safeProfile = { ...matchedUser };
        delete safeProfile.password;
        safeProfile.logged_in_at = new Date().toISOString();

        localStorage.setItem('alwagih_profile', JSON.stringify(safeProfile));
        localStorage.setItem('alwagih_auth_session', 'active');

        if (typeof Utils !== 'undefined') {
            Utils.showToast(isEn ? `✅ Welcome! Opening ${safeProfile.role} dashboard...` : `✅ أهلاً بك يا ${safeProfile.full_name} — جاري فتح لوحة ${safeProfile.role_label}...`, 'success');
        }
        this.redirectByRole(safeProfile.role);
        return { user: { id: safeProfile.id, email: safeProfile.email }, profile: safeProfile };
    },

    quickLogin(role) {
        const users = this.getUsers();
        const target = users.find(u => u.role === role);
        if (!target) return;

        if (!target.active) {
            if (typeof Utils !== 'undefined') Utils.showToast('⛔ هذا الحساب موقوف حالياً من قِبل مدير العيادة', 'error');
            return;
        }

        // إذا كان الحساب بدون كلمة مرور (مثل الريسبشن) → دخول فوري ومباشر بضغطة زر!
        const needsPassword = Boolean(target.requirePassword !== false && target.password && target.password.length > 0);
        if (!needsPassword) {
            this.login(target.email, '');
            return;
        }

        const emailInput = document.getElementById('email');
        const passInput = document.getElementById('password');
        if (emailInput && passInput) {
            emailInput.value = target.email;
            passInput.value = '';
            passInput.focus();
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`تم اختيار حساب (${target.role_label}) — أدخل كلمة المرور للدخول`, 'info');
            }
            return;
        }
    },

    async getUserProfile(userId) {
        if (window.db) {
            try {
                const { data, error } = await window.db
                    .from('users_profiles')
                    .select('*, clinics(name), branches(name)')
                    .eq('id', userId)
                    .single();

                if (!error && data) {
                    localStorage.setItem('alwagih_profile', JSON.stringify(data));
                    return data;
                }
            } catch (e) {}
        }
        return this.getCurrentProfile();
    },

    getCurrentProfile() {
        try {
            const stored = localStorage.getItem('alwagih_profile');
            if (!stored) return null;
            const parsed = JSON.parse(stored);
            // التحقق من حالة التفعيل والصلاحيات المحدثة
            const users = this.getUsers();
            const liveUser = users.find(u => u.id === parsed.id || u.role === parsed.role);
            if (liveUser) {
                return {
                    ...parsed,
                    active: liveUser.active,
                    full_name: liveUser.full_name,
                    role_label: liveUser.role_label,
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

    canWriteSheet() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        return profile.role === 'admin' || profile.role === 'superadmin' || profile.role === 'receptionist';
    },

    canViewPrices() {
        const profile = this.getCurrentProfile();
        if (!profile) return false;
        if (profile.role === 'doctor') return false;
        return profile.role === 'admin' || profile.role === 'superadmin' || profile.role === 'receptionist' || profile.role === 'accountant';
    },

    redirectByRole(role) {
        const route = this.ROLE_ROUTES[role] || this.ROLE_ROUTES.admin;
        const targetUrl = this.getRelativePath(route);
        setTimeout(() => {
            window.location.href = targetUrl;
        }, 250);
    },

    async protectRoute(allowedRoles = []) {
        if (!window.db && typeof initSupabase === 'function') initSupabase();

        // 1. فحص جلسة Supabase الحية إن كانت مهيأة
        if (typeof isSupabaseConfigured === 'function' && isSupabaseConfigured() && window.db) {
            try {
                const { data: { session } } = await window.db.auth.getSession();
                if (session && session.user) {
                    const profile = this.getCurrentProfile() || await this.getUserProfile(session.user.id);
                    if (profile && (allowedRoles.length === 0 || allowedRoles.includes(profile.role) || profile.role === 'admin')) {
                        return { user: session.user, profile };
                    }
                }
            } catch (e) {}
        }

        // 2. فحص الجلسة المفعلة محلياً
        const profile = this.getCurrentProfile();
        const isSessionActive = localStorage.getItem('alwagih_auth_session') === 'active';

        // إذا لم يسجل الدخول أو الحساب موقوف → توجيه إجباري لبوابة تسجيل الدخول
        const isEnRoute = typeof I18n !== 'undefined' && I18n.currentLang === 'en';
        if (!profile || !isSessionActive || profile.active === false) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast(isEnRoute ? '🔒 Please sign in with an active account first' : '🔒 يرجى تسجيل الدخول أولاً بأحد الحسابات المفعّلة', 'warning');
            }
            if (typeof window !== 'undefined' && window.location && window.location.pathname && window.location.pathname.includes('/dashboards/')) {
                setTimeout(() => {
                    window.location.href = this.getRelativePath('index.html');
                }, 400);
            }
            return null;
        }

        // 3. مدير العيادة له كافة الصلاحيات على كل الشاشات
        if (profile.role === 'admin' || profile.role === 'superadmin') {
            return { user: { id: profile.id, email: profile.email }, profile };
        }

        // 4. منع أي دور من فتح شاشة غير مصرح له بها
        if (allowedRoles.length > 0 && !allowedRoles.includes(profile.role)) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast(`⛔ غير مصرح لحساب (${profile.role_label || profile.role}) بالدخول لهذه الشاشة — جاري إعادتك للوحتك`, 'error');
            }
            this.redirectByRole(profile.role);
            return null;
        }

        return { user: { id: profile.id, email: profile.email }, profile };
    },

    async logout() {
        if (window.db) {
            try {
                await window.db.auth.signOut();
            } catch (e) {}
        }
        localStorage.removeItem('alwagih_profile');
        localStorage.removeItem('alwagih_auth_session');
        localStorage.removeItem('alwagih_demo_auth');
        window.location.href = this.getRelativePath('index.html');
    }
};

window.Auth = Auth;
