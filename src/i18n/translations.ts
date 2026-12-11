export type Language = 'ar' | 'en'

export const TRANSLATIONS = {
  ar: {
    appName: 'My-Q',
    appSubtitle: 'محرك جدولة الأفكار والمهام ببحوث العمليات',
    activeQueueTab: 'الطابور النشط',
    archiveTab: 'الأرشيف',
    modesGuideBtn: 'دليل الأوضاع',
    syncBtnLocal: 'وضع محلي · ربط السحابة',
    syncBtnReadySignIn: 'تسجيل الدخول · المزامنة',
    syncBtnConnected: 'متزامن سحابياً',
    themeToggleTitle: 'تبديل المظهر (فاتح / داكن)',
    langToggleLabel: 'EN',
    langToggleTitle: 'Switch interface to English',

    // Quick Push
    pushPlaceholder:
      'اكتب فكرة، تاسك، أسايمنت، أو امتحان... واضغط Enter للإضافة الفورية',
    pushBtn: 'Push',
    paramsToggleOpen: 'بارامترز اختيارية',
    paramsToggleClose: 'إخفاء البارامترز',
    fieldTrack: 'المسارات / الملفات الحياتية (Tags)',
    fieldTrackPlaceholder: 'اكتب مسار واضغط Enter أو فاصلة...',
    fieldImportance: 'الأهمية (w)',
    fieldEffort: 'المجهود التقديري بالساعات (p)',
    fieldEffortPlaceholder: '1.0',
    fieldDeadline: 'موعد التسليم / الامتحان (d)',
    pickDateTimePlaceholder: 'اختر التاريخ والوقت...',
    dtpModalTitle: 'تحديد التاريخ والوقت',
    dtpTodayBtn: 'اليوم',
    dtpPresetTonight: 'الليلة 11:59م',
    dtpPresetTomorrow: 'غداً',
    dtpPreset3Days: 'بعد 3 أيام',
    dtpPresetNextWeek: 'بعد أسبوع',
    dtpTimeSectionLabel: 'الوقت',
    dtpAm: 'ص',
    dtpPm: 'م',
    dtpClearBtn: 'مسح الموعد',
    dtpConfirmBtn: 'تأكيد الموعد',
    fieldNotes: 'ملاحظات أو تفاصيل إضافية',
    fieldNotesPlaceholder: 'أي روابط، خطوات فرعية، أو مصطلحات...',
    clearParams: 'مسح الاختيارات',
    noneDefault: 'افتراضي',

    // Modes & Filters
    orderingModeLabel: 'نظام الترتيب الحالي',
    allTracks: 'كل المسارات',
    untrackedLabel: 'بدون مسار',
    searchPlaceholder: 'ابحث في الأفكار والملاحظات والمسارات...',
    activeCountLabel: 'عنصر نشط',
    headBadge: 'قمة الطابور · HEAD #1',
    safeTailBadge: 'مخزن هادئ (بدون بارامترز)',

    // Actions on items
    popBtn: 'Pop · تم',
    popTitle: 'إنهاء المهمة ونقلها لأرشيف المنجزات',
    dropBtn: 'Drop · إلغاء',
    dropTitle: 'إلغاء الفكرة بدون تنفيذ مع حفظها في الأرشيف',
    editBtn: 'تعديل',
    saveBtn: 'حفظ التعديلات',
    cancelBtn: 'إلغاء',
    restoreBtn: 'استرجاع للبول',
    deleteForeverBtn: 'حذف نهائي',

    // Metrics & Badges
    metricScore: 'الدرجة',
    metricWeight: 'الأهمية w',
    metricEffort: 'المجهود p',
    metricDensity: 'الكثافة w/p',
    metricSlack: 'وقت السماح',
    overdueBadge: 'متأخر عن الموعد',
    negativeSlackBadge: 'وقت السماح سالب!',
    duePrefix: 'الموعد:',
    hoursShort: 'س',
    daysShort: 'ي',
    minsShort: 'د',

    // Empty states
    emptyActiveTitle: 'الطابور النشط فارغ تماماً',
    emptyActiveBody:
      'ابدأ بعمل Push لأي فكرة أو مهمة تدور في ذهنك الآن—العنوان فقط يكفي.',
    emptySearchTitle: 'لا توجد نتائج مطابقة للفلتر أو البحث الحالي',
    emptyArchiveTitle: 'الأرشيف فارغ حالياً',
    emptyArchiveBody:
      'المهام التي تنهيها بـ Pop أو تلغيها بـ Drop تُحفظ هنا بأمان للرجوع إليها متى شئت.',

    // Archive filters
    archiveAll: 'الكل',
    archiveCompleted: 'منجز (Popped)',
    archiveDropped: 'ملغي محفوظ (Dropped)',
    statusCompleted: 'تم التنفيذ · Popped',
    statusDropped: 'ملغي محفوظ · Dropped',

    // Guide Modal
    guideTitle: 'الدليل العلمي لأوضاع الجدولة (CS & Operations Research)',
    guideIntro:
      'تُحفظ جميع عناصرك في مخزن موحد (Single Pool)، وتبديل الوضع يغيّر فقط دالة الترتيب اللحظية دون المساس ببياناتك.',
    guideFormula: 'المعادلة الرياضية',
    guideHowItWorks: 'كيف يعمل؟',
    guideBestFor: 'متى تستخدمه؟',
    guideTradeOff: 'نقطة الانتباه (Trade-off)',
    guideDefaults: 'سلوك الأفكار بدون بارامترز',
    closeModal: 'إغلاق',

    // Sync & Backup Modal
    syncModalTitle: 'المزامنة السحابية والنسخ الاحتياطي',
    backupSectionTitle: 'نسخة احتياطية كاملة (JSON)',
    backupSectionDesc:
      'تصدير كل عناصرك النشطة والمؤرشفة في ملف JSON أو استيرادها في أي وقت.',
    exportJsonBtn: 'تصدير JSON',
    importJsonBtn: 'استيراد JSON',
    firebaseSectionTitle: 'مزامنة حساب جوجل (Firebase Cloud Sync)',
    firebaseReadyDesc:
      'مشروع Firebase متصل. سجّل دخولك بحساب جوجل لمزامنة طابورك لحظياً بين الموبايل واللابتوب مع دعم العمل بدون إنترنت.',
    firebaseNotConfiguredDesc:
      'التطبيق يعمل حالياً في الوضع المحلي (محفوظ على هذا المتصفح). لتفعيل المزامنة بين الموبايل واللابتوب، ضع إعدادات مشروع Firebase المجاني في ملف .env أو الصق كود firebaseConfig هنا مباشرة:',
    signInGoogleBtn: 'تسجيل الدخول بحساب Google',
    signOutBtn: 'تسجيل الخروج',
    migrateLocalBtn: 'رفع العناصر المحلية إلى حسابك السحابي',
    saveFirebaseConfigBtn: 'حفظ وتفعيل إعدادات Firebase',
    clearFirebaseConfigBtn: 'إزالة الإعدادات اليدوية',
    firebaseConfigPlaceholder:
      'الصق كائن firebaseConfig من لوحة تحكم Firebase هنا (يدعم JSON أو كود JS)...',
    importSuccessMsg: 'تم استيراد العناصر بنجاح',
    importErrorMsg: 'ملف JSON غير صالح',
    loadDemoBtn: 'إضافة أمثلة توضيحية للتجربة',

    // Settings & Modular Features (Pomodoro)
    settingsBtnTitle: 'الإعدادات والميزات الإضافية',
    settingsModalTitle: 'الإعدادات والميزات الاختيارية',
    settingsModalDesc:
      'فعّل فقط الميزات التي تحتاجها؛ عند إغلاق أي ميزة تختفي من الواجهة تماماً مع حفظ كل بياناتها وإعداداتها بأمان.',
    pomoFeatureName: 'البومودورو',
    pomoFeatureDesc:
      'تايمر تركيز وبومودورو مدمج في بطاقة كل مهمة مع تسجيل تلقائي لعدد الدقائق التي اشتغلتها.',
    pomoFocusDurationLabel: 'مدة جلسة التركيز (بالدقائق)',
    pomoBreakDurationLabel: 'مدة البريك / الاستراحة (0 = بدون بريك)',
    pomoNoBreakChip: 'بدون بريك',
    pomoLoopLabel: 'تكرار تلقائي (Loop)',
    pomoLoopDesc: 'تبديل مستمر بين جلسة التركيز والبريك حتى توقفه بنفسك',
    pomoSoundLabel: 'صوت التنبيه عند انتهاء الجلسة والبريك',
    pomoTestSoundBtn: 'تجربة الصوت',
    pomoStartBtnTitle: 'بدء تايمر البومودورو على هذه المهمة',
    pomoPauseBtnTitle: 'إيقاف مؤقت',
    pomoResumeBtnTitle: 'استئناف',
    pomoSkipBtnTitle: 'تخطي المرحلة الحالية',
    pomoStopBtnTitle: 'إيقاف وحفظ الوقت المسجل',
    pomoPhaseFocus: 'جلسة تركيز',
    pomoPhaseBreak: 'وقت البريك',
    pomoLoopBadge: 'لوب تلقائي',
    pomoWorkedPrefix: 'عمل:',
    dragHandleTitle: 'اسحب لإعادة ترتيب المهمة يدوياً',
    moveUpTitle: 'تحريك لأعلى',
    moveDownTitle: 'تحريك لأسفل',
  },

  en: {
    appName: 'My-Q',
    appSubtitle: 'CS & Operations Research Personal Queue Engine',
    activeQueueTab: 'Active Queue',
    archiveTab: 'Archive',
    modesGuideBtn: 'Modes Theory',
    syncBtnLocal: 'Local Mode · Cloud Sync',
    syncBtnReadySignIn: 'Sign in · Cloud Sync',
    syncBtnConnected: 'Cloud Synced',
    themeToggleTitle: 'Toggle theme (Light / Dark)',
    langToggleLabel: 'عربي',
    langToggleTitle: 'تبديل الواجهة إلى العربية',

    // Quick Push
    pushPlaceholder:
      'Push an idea, task, assignment, or exam... press Enter for O(1) capture',
    pushBtn: 'Push',
    paramsToggleOpen: 'Optional Params',
    paramsToggleClose: 'Hide Params',
    fieldTrack: 'Life Tracks / Tags',
    fieldTrackPlaceholder: 'Type track & press Enter or comma...',
    fieldImportance: 'Importance (w)',
    fieldEffort: 'Estimated Effort in Hours (p)',
    fieldEffortPlaceholder: '1.0',
    fieldDeadline: 'Deadline / Exam Date (d)',
    pickDateTimePlaceholder: 'Pick date & time...',
    dtpModalTitle: 'Select Date & Time',
    dtpTodayBtn: 'Today',
    dtpPresetTonight: 'Tonight 11:59 PM',
    dtpPresetTomorrow: 'Tomorrow',
    dtpPreset3Days: 'In 3 Days',
    dtpPresetNextWeek: 'Next Week',
    dtpTimeSectionLabel: 'Time',
    dtpAm: 'AM',
    dtpPm: 'PM',
    dtpClearBtn: 'Clear',
    dtpConfirmBtn: 'Confirm',
    fieldNotes: 'Notes & Context',
    fieldNotesPlaceholder: 'Links, sub-steps, mixed Arabic/English notes...',
    clearParams: 'Reset params',
    noneDefault: 'Default',

    // Modes & Filters
    orderingModeLabel: 'Service Discipline',
    allTracks: 'All Tracks',
    untrackedLabel: 'Untracked',
    searchPlaceholder: 'Search ideas, notes, and tracks...',
    activeCountLabel: 'active items',
    headBadge: 'QUEUE HEAD · #1',
    safeTailBadge: 'Safe Tail (default params)',

    // Actions on items
    popBtn: 'Pop · Done',
    popTitle: 'Complete item and move to archive',
    dropBtn: 'Drop',
    dropTitle: 'Cancel without executing and preserve in archive',
    editBtn: 'Edit',
    saveBtn: 'Save Changes',
    cancelBtn: 'Cancel',
    restoreBtn: 'Restore to Pool',
    deleteForeverBtn: 'Delete Forever',

    // Metrics & Badges
    metricScore: 'Index',
    metricWeight: 'Weight w',
    metricEffort: 'Effort p',
    metricDensity: 'Density w/p',
    metricSlack: 'Slack',
    overdueBadge: 'Overdue',
    negativeSlackBadge: 'Negative Slack!',
    duePrefix: 'Due:',
    hoursShort: 'h',
    daysShort: 'd',
    minsShort: 'm',

    // Empty states
    emptyActiveTitle: 'Your active pool is clear',
    emptyActiveBody:
      'Push any raw idea, assignment, or task above—only a title is required.',
    emptySearchTitle: 'No items match the current track or search filter',
    emptyArchiveTitle: 'Archive is empty',
    emptyArchiveBody:
      'Items you complete (Pop) or discard without executing (Drop) are safely preserved here.',

    // Archive filters
    archiveAll: 'All',
    archiveCompleted: 'Completed (Popped)',
    archiveDropped: 'Discarded (Dropped)',
    statusCompleted: 'Completed · Popped',
    statusDropped: 'Discarded · Dropped',

    // Guide Modal
    guideTitle: 'Scheduling Disciplines Reference (CS & Operations Research)',
    guideIntro:
      'All items live in one unified pool. Switching modes swaps the active dispatching comparator on the fly without mutating your stored items.',
    guideFormula: 'Mathematical Rule',
    guideHowItWorks: 'Mechanism',
    guideBestFor: 'Ideal Cognitive Scenario',
    guideTradeOff: 'Trade-off',
    guideDefaults: 'Behavior on Unparameterized Ideas',
    closeModal: 'Close',

    // Sync & Backup Modal
    syncModalTitle: 'Cloud Sync & JSON Backup',
    backupSectionTitle: 'Portable JSON Backup',
    backupSectionDesc:
      'Export all active and archived items as a clean JSON snapshot or import an existing backup anytime.',
    exportJsonBtn: 'Export JSON',
    importJsonBtn: 'Import JSON',
    firebaseSectionTitle: 'Google Account Sync (Firebase Firestore)',
    firebaseReadyDesc:
      'Firebase is configured. Sign in with Google for real-time laptop/mobile sync and IndexedDB offline persistence.',
    firebaseNotConfiguredDesc:
      'Currently running in Local Browser Mode. To enable instant laptop/mobile sync, set VITE_FIREBASE_* in .env or paste your Firebase web config below:',
    signInGoogleBtn: 'Sign in with Google',
    signOutBtn: 'Sign out',
    migrateLocalBtn: 'Upload Local Items to Cloud Account',
    saveFirebaseConfigBtn: 'Save & Connect Firebase',
    clearFirebaseConfigBtn: 'Remove Custom Config',
    firebaseConfigPlaceholder:
      'Paste firebaseConfig object from Firebase Console (JSON or JS snippet)...',
    importSuccessMsg: 'Items imported successfully',
    importErrorMsg: 'Invalid JSON backup file',
    loadDemoBtn: 'Load Sample OR Items',

    // Settings & Modular Features (Pomodoro)
    settingsBtnTitle: 'Settings & Modular Features',
    settingsModalTitle: 'Settings & Optional Features',
    settingsModalDesc:
      'Toggle features on or off anytime. Turning a feature off hides it completely from the UI while preserving all its saved history and settings.',
    pomoFeatureName: 'Pomodoro',
    pomoFeatureDesc:
      'Built-in task timer & Pomodoro cycles with automatic per-task work time logging.',
    pomoFocusDurationLabel: 'Focus Session Duration (minutes)',
    pomoBreakDurationLabel: 'Break Duration (0 = pure timer, no break)',
    pomoNoBreakChip: 'No Break',
    pomoLoopLabel: 'Auto-Loop Cycles',
    pomoLoopDesc: 'Continuously alternate Focus and Break until stopped manually',
    pomoSoundLabel: 'Alert chime when Focus or Break finishes',
    pomoTestSoundBtn: 'Test Chime',
    pomoStartBtnTitle: 'Start Pomodoro / Timer on this task',
    pomoPauseBtnTitle: 'Pause',
    pomoResumeBtnTitle: 'Resume',
    pomoSkipBtnTitle: 'Skip current phase',
    pomoStopBtnTitle: 'Stop & save worked time',
    pomoPhaseFocus: 'Focus Session',
    pomoPhaseBreak: 'Break Time',
    pomoLoopBadge: 'Auto-Loop',
    pomoWorkedPrefix: 'Worked:',
    dragHandleTitle: 'Drag to reorder manually',
    moveUpTitle: 'Move up',
    moveDownTitle: 'Move down',
  },
} as const

export type TranslationDict = (typeof TRANSLATIONS)[Language]
