# My-Q · Operations Research & Data-Structure Personal Queue

أداة ويب وتطبيق PWA ثنائي اللغة (عربي / إنجليزي) لتنظيم الأفكار الكثيرة والمشاريع والمسارات الحياتية والأسايمنتات والامتحانات باستخدام مفاهيم **هياكل البيانات (`Stack`, `Queue`)** وخوارزميات **بحوث العمليات (`ATC`, `MST / EDF`, `WSPT`)**.

---

## المميزات الأساسية

- **إدخال فوري بصفر احتكاك (`O(1)` Push):** أضف أي فكرة بالعنوان فقط في ثانية واحدة، وجميع البارامترز الأخرى (`Track`, `Importance w`, `Effort p`, `Deadline d`, `Notes`) اختيارية بالكامل وقابلة للتعديل لاحقاً.
- **مخزن موحد و5 أوضاع ترتيب لحظية (Swappable Service Disciplines):**
  1. **`Balanced · ATC`** — الوضع الذكي الموحد (يدمج كثافة القيمة $w/p$ مع قفزة استعجال أسّية رتيبة عند اقتراب الموعد النهائي، ويترك الأفكار الخام في ذيل آمن هادئ).
  2. **`Stack · LIFO`** — الأحدث في القمة (للتفكير المتفرع العميق واقتناص الأفكار الساخنة).
  3. **`Queue · FIFO`** — الأقدم في القمة (لتصفية التراكمات بعدالة زمنية).
  4. **`Slack · MST / EDF`** — أقل هامش سماح زمني $s_i(t) = (d_i - t) - p_i$ (لأسابيع الامتحانات والتسليمات الحرجة).
  5. **`Quick Wins · WSPT`** — قاعدة Smith المثالية ($w_i / p_i$) لتحقيق أعلى قيمة في أقل وقت.
- **دورة حياة تحفظ كل أفكارك:**
  - `Pop`: إنهاء المهمة وأرشفتها كـ `Completed`.
  - `Drop`: إلغاء الفكرة بدون تنفيذ مع حفظها في الأرشيف كـ `Dropped` وإمكانية استرجاعها (`Restore`) في أي وقت.
- **معالجة ثنائية الاتجاه ذكية (`Smart BiDi`):** واجهة عربية وإنجليزية كاملة مع عزل ذكي للمصطلحات والمعادلات الإنجليزية وسط الجمل العربية (`<bdi>`) حتى لا يختل ترتيب الكلمات أو الأقواس أبداً.
- **Offline-First PWA + مزامنة Google / Firebase:** يعمل فوراً محلياً في المتصفح، ويدعم تسجيل الدخول بحساب Google مع `Firestore IndexedDB Offline Persistence` للمزامنة اللحظية بين الموبايل واللابتوب + نسخ احتياطي `JSON Export / Import`.

---

## التوثيق الكامل

- 📘 **[الدليل العلمي والرياضي لأوضاع الجدولة الخمسة](docs/SCHEDULING_MODES.md)** — شرح كل وضع، معنى اختصاره، معادلته الرياضية، سلوك القيم الافتراضية، ومتى تستخدمه.
- 🚀 **[دليل المزامنة والرفع (Firebase + Cloudflare Custom Domain / GitHub Pages)](docs/DEPLOYMENT.md)** — خطوات ربط حساب جوجل واستغلال دومين Cloudflare المجاني أو GitHub Pages وتثبيت اختصار الموبايل.

---

## هيكل المشروع المعماري

```text
My-Q/
├── docs/
│   ├── SCHEDULING_MODES.md    # الشرح النظري والرياضي الشامل لكل الأوضاع
│   └── DEPLOYMENT.md          # دليل إعداد Firebase والرفع على Cloudflare / GitHub Pages
├── public/
│   ├── favicon.svg
│   ├── manifest.webmanifest   # ملف تثبيت تطبيق الـ PWA على الموبايل
│   └── sw.js                  # Service Worker للعمل بدون إنترنت
├── src/
│   ├── core/                  # محرك بحوث العمليات المستقل (Pure TypeScript - بدون أي ارتباط بالـ UI)
│   │   ├── types.ts
│   │   ├── scheduler.ts
│   │   ├── modesMeta.ts
│   │   └── scheduler.test.ts
│   ├── utils/
│   │   ├── bidi.tsx           # محرك ضبط اتجاهات النصوص العربية مع المصطلحات الإنجليزية
│   │   ├── bidi.test.ts
│   │   └── formatters.ts
│   ├── services/
│   │   ├── firebase.ts        # Google Auth + Firestore Offline Persistence
│   │   └── storage.ts         # طبقة التخزين الموحدة (Cloud + Local + JSON Backup)
│   ├── i18n/
│   │   └── translations.ts    # قاموس الواجهة ثنائية اللغة (AR / EN)
│   └── components/            # مكونات الواجهة
└── firestore.rules            # قواعد حماية وعزل بيانات حسابك في Firestore
```

---

## التشغيل المحلي والتطوير

```bash
# تثبيت الحزم
npm install

# تشغيل الاختبارات الرياضية واختبارات الـ BiDi
npm test

# تشغيل سيرفر التطوير المحلي
npm run dev

# بناء نسخة الإنتاج الثابتة (في مجلد dist/)
npm run build
```
