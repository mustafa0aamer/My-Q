# دليل إعداد المزامنة السحابية والرفع (Firebase + Cloudflare Domain / GitHub Pages)

تطبيق **`My-Q`** مبني كـ **Static Offline-First PWA**؛ أي إنه لا يحتاج سيرفر Backend مدفوع، ويمكنك رفعه مجاناً بالكامل وربطه بدومينك على **Cloudflare** ومزامنته بين الموبايل واللابتوب عبر **Firebase**.

---

## الخطوة 1: إعداد مشروع Firebase المجاني (لمزامنة جوجل بين اللابتوب والموبايل)

1. افتح [Firebase Console](https://console.firebase.google.com/) وأنشئ مشروعاً جديداً (مثلاً `my-q-personal`) على الخطة المجانية **Spark Plan** (بدون بطاقة بنكية).
2. **تفعيل تسجيل الدخول بحساب جوجل (Google Sign-In):**
   - من القائمة الجانبية اختر **Build → Authentication → Get started**.
   - من تبويب **Sign-in method** اختر **Google** وفعّل خيار **Enable** ثم احفظ.
3. **إنشاء قاعدة البيانات (Cloud Firestore):**
   - من القائمة الجانبية اختر **Build → Firestore Database → Create database**.
   - اختر أقرب منطقة جغرافية لك (مثلاً `eur3` أوروبا) وابدأ، ثم افتح تبويب **Rules** والصق محتوى الملف [`firestore.rules`](../firestore.rules) الموجود في هذا المستودع واضغط **Publish**.
   - *(اختياري لمزيد من الخصوصية الفردية: يمكنك إضافة شرط إيميلك الشخصي داخل `firestore.rules` كما هو موضح في التعليق داخل الملف بحيث لا يقبل الحفظ إلا لإيميلك أنت فقط).*
4. **استخراج إعدادات الويب (`firebaseConfig`):**
   - من إعدادات المشروع (**Project Settings ⚙️ → General**)، انزل لأسفل واضغط أيقونة الويب **`</>`** لتسجيل Web App.
   - انسخ قيم `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `appId`, ...).

---

## الخطوة 2: خيارات الاستضافة والـ Deploy

### الخيار الأول (الموصى به 🌟): Cloudflare Pages + دومينك المجاني على Cloudflare

هذا الخيار يستغل الدومين الموجود لديك على Cloudflare ليعطيك رابطاً نظيفاً وسريعاً مثل `q.yourdomain.com` مع تحديث تلقائي مع كل `git push`:

1. ادخل إلى [Cloudflare Dashboard](https://dash.cloudflare.com/) واختر **Workers & Pages → Create → Pages → Connect to Git**.
2. اختر مستودعك `mustafa0aamer/My-Q`.
3. في إعدادات البناء (**Build settings**):
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. افتح قسم **Environment variables** وأضف متغيرات Firebase الستة من ملف [`.env.example`](../.env.example):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
5. اضغط **Save and Deploy**.
6. **ربط دومينك الخاص في ثوانٍ:**
   - بعد انتهاء البناء، افتح تبويب **Custom domains** داخل مشروع Pages في Cloudflare.
   - اضغط **Set up a custom domain** واكتب مثلاً `q.yourdomain.com` أو `myq.yourdomain.com`. سيضيف Cloudflare سجل الـ DNS وشهادة الـ SSL تلقائياً!
7. **خطوة أخيرة مهمة لتسجيل الدخول بجوجل:**
   - ارجع إلى **Firebase Console → Authentication → Settings → Authorized domains** وأضف الدومين الجديد (`q.yourdomain.com`) حتى يسمح جوجل بنافذة تسجيل الدخول عليه.

---

### الخيار الثاني: GitHub Pages (مُجهّز مسبقاً بـ GitHub Actions)

المستودع يحتوي بالفعل على ملف النشر التلقائي [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) وضبط المسارات النسبية (`base: './'`) ليعمل فوراً على GitHub Pages:

1. في مستودعك على GitHub افتح **Settings → Secrets and variables → Actions** وأضف متغيرات `VITE_FIREBASE_*` كـ **Repository secrets**.
   *(ملاحظة: حتى لو لم تضف Secrets، سيعمل الموقع بنجاح ويمكنك لصق كود `firebaseConfig` مباشرة من داخل نافذة المزامنة في واجهة التطبيق!).*
2. افتح **Settings → Pages** وتحت **Build and deployment → Source** اختر **GitHub Actions**.
3. مع أي `git push` لفرع `main`، سيشغل GitHub الاختبارات الرياضية (`npm test`) ثم يرفع النسخة تلقائياً على `https://mustafa0aamer.github.io/My-Q/` (ولا تنسَ إضافة `mustafa0aamer.github.io` في **Authorized domains** داخل Firebase).

---

## الخطوة 3: تثبيت `My-Q` كتطبيق على شاشة الموبايل (PWA Shortcut)

- **على أندرويد (Chrome):** افتح الرابط ← اضغط قائمة النقاط الثلاث `⋮` ← اختر **Install app** أو **Add to Home screen**.
- **على آيفون (Safari):** افتح الرابط ← اضغط زر المشاركة **Share** ← اختر **Add to Home Screen**.

سيظهر **`My-Q`** بأيقونته الخاصة ويفتح بملء الشاشة بدون شريط المتصفح، مع دعم العمل Offline والمزامنة الفورية مع اللابتوب بمجرد عودة الشبكة.
