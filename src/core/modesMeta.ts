import type { SchedulingMode } from './types'

export interface ModeDocumentation {
  id: SchedulingMode
  code: string
  acronymExpansion: string
  formula: string
  en: {
    name: string
    shortLabel: string
    tagline: string
    howItWorks: string
    bestFor: string
    tradeOff: string
    defaultsBehavior: string
  }
  ar: {
    name: string
    shortLabel: string
    tagline: string
    howItWorks: string
    bestFor: string
    tradeOff: string
    defaultsBehavior: string
  }
}

export const MODES_DOCUMENTATION: Record<SchedulingMode, ModeDocumentation> = {
  atc: {
    id: 'atc',
    code: 'ATC',
    acronymExpansion: 'Apparent Tardiness Cost (Two-Scale Critical-Slack OR)',
    formula: 'I_i(t) = [w_i / (p_i + 0.25)] · M_i(s_i) + C_i(s_i)',
    en: {
      name: 'Balanced OR (ATC)',
      shortLabel: 'Balanced · ATC',
      tagline:
        'Blends setup-smoothed value density with steep critical-slack deadline escalation.',
      howItWorks:
        'Combines a 15-minute setup-smoothed value rate w_i / (p_i + 0.25) with a two-stage exponential urgency multiplier M_i(s_i) and a direct importance-weighted critical-slack escalation C_i(s_i). When deadlines are far away, high-leverage quick tasks rise naturally; as slack s_i = (d_i - t) - p_i enters the critical hours or turns negative, deadline urgency dominates so endangered projects never sit behind casual quick wins.',
      bestFor:
        'Your everyday default driver—mixing open-ended ideas, multi-hour projects, assignments, and exams in one unified pool.',
      tradeOff:
        'Benefits from rough effort estimates (p_i) so multi-hour tasks escalate early enough before their deadline.',
      defaultsBehavior:
        'Unparameterized ideas default to w=1, p=1h, no deadline (score 0.80), resting calmly in the safe tail.',
    },
    ar: {
      name: 'الوضع المتوازن الذكي (ATC)',
      shortLabel: 'متوازن · ATC',
      tagline:
        'يدمج كثافة القيمة مع تصعيد حاسم للمهام الحرجة أو ذات وقت السماح السالب.',
      howItWorks:
        'يجمع بين معدل القيمة الممهّد بزمن التهيئة الذهنية w_i / (p_i + 0.25) (حتى لا تطغى المهام الصغيرة غير الموقوتة على المشاريع الكبرى) وبين مضاعف استعجال أسّي مزدوج M_i(s_i) وحدّ تصعيد مباشر C_i(s_i) يعتمد على الأهمية وقرب نفاد وقت السماح s_i = (d_i - t) - p_i. بذلك تتصدر المهام الحرجة أو المتأخرة في السماح فوراً ولا تتأخر أبداً خلف المهام السريعة المفتوحة.',
      bestFor:
        'الوضع اليومي الافتراضي لخلط الأفكار المفتوحة مع المشاريع الكبرى والأسايمنتات والامتحانات في مخزن واحد.',
      tradeOff:
        'يستفيد من تقدير تقريبي للمجهود (p_i) لينبهك للمشاريع والامتحانات الكبيرة قبل نفاد وقت السماح.',
      defaultsBehavior:
        'الأفكار السريعة بدون بارامترز تأخذ تلقائياً w=1 و p=1h بدون موعد (الدرجة 0.80) فتستقر بهدوء في الذيل الآمن.',
    },
  },
  stack: {
    id: 'stack',
    code: 'LIFO',
    acronymExpansion: 'Last-In, First-Out (Stack Discipline)',
    formula: 'Rank by created_at DESC',
    en: {
      name: 'Stack (LIFO)',
      shortLabel: 'Stack · LIFO',
      tagline: 'Newest pushed item sits right at the top—like a CPU call stack.',
      howItWorks:
        'Orders items strictly by reverse arrival timestamp. Pushing a sub-task or sudden thought places it immediately at position #1.',
      bestFor:
        'Deep-work recursion (breaking a problem into sub-problems on the fly) and acting on fresh creative momentum.',
      tradeOff:
        'Older items at the bottom experience starvation ("stack rot") if you never switch modes.',
      defaultsBehavior:
        'Ignores weight, effort, and deadlines—pure reverse chronological order.',
    },
    ar: {
      name: 'المكدّس (Stack · LIFO)',
      shortLabel: 'مكدّس · LIFO',
      tagline: 'آخر عنصر تضيفه يظهر فوراً في القمة—تماماً مثل Call Stack في المعالج.',
      howItWorks:
        'يرتب العناصر تنازلياً حسب لحظة الإضافة (push). أي فكرة أو مهمة فرعية تضيفها الآن تتصدر القائمة فوراً.',
      bestFor:
        'التركيز العميق المتفرع (حل مشكلة فرعية ظهرت أثناء الشغل ثم العودة للمهمة الأصلية) واقتناص الحماس اللحظي للأفكار الجديدة.',
      tradeOff:
        'العناصر القديمة في القاع قد تتعرض للإهمال (Starvation) إذا اعتمدت عليه وحده دائماً.',
      defaultsBehavior:
        'لا يعتمد على الأهمية أو الموعد النهائي—ترتيب زمني عكسي خالص.',
    },
  },
  queue: {
    id: 'queue',
    code: 'FIFO',
    acronymExpansion: 'First-In, First-Out (FCFS Queue Discipline)',
    formula: 'Rank by created_at ASC',
    en: {
      name: 'Queue (FIFO)',
      shortLabel: 'Queue · FIFO',
      tagline: 'Oldest waiting item is served first—fair sequential throughput.',
      howItWorks:
        'Orders items strictly by arrival order (First-Come, First-Served). Every item eventually reaches the head.',
      bestFor:
        'Clearing administrative backlogs, reading queues, and reviewing older captured thoughts fairly.',
      tradeOff:
        'Susceptible to Head-of-Line (HoL) blocking when a large item sits at the front, and blind to urgent deadlines.',
      defaultsBehavior:
        'Ignores weight, effort, and deadlines—pure chronological arrival order.',
    },
    ar: {
      name: 'الطابور (Queue · FIFO)',
      shortLabel: 'طابور · FIFO',
      tagline: 'الأقدم وصولاً يُخدَم أولاً—عدالة زمنية تمنع نسيان القديم.',
      howItWorks:
        'يرتب العناصر تصاعدياً حسب وقت دخولها للنظام (First-Come, First-Served) بحيث يأخذ كل عنصر دوره بالترتيب.',
      bestFor:
        'تصفية التراكمات الروتينية، قوائم القراءة والمراجعة، وتفقد الأفكار القديمة المخزنة بعدالة.',
      tradeOff:
        'قد يحدث حجز لرأس الطابور (Head-of-Line Blocking) لو كانت المهمة الأولى ضخمة، كما أنه لا ينظر للمواعيد النهائية.',
      defaultsBehavior:
        'لا يعتمد على الأهمية أو الموعد النهائي—ترتيب زمني تسلسلي خالص.',
    },
  },
  mst: {
    id: 'mst',
    code: 'MST / EDF',
    acronymExpansion: 'Minimum Slack Time / Earliest Deadline First',
    formula: 's_i(t) = (d_i - t) - p_i  (minimize)',
    en: {
      name: 'Urgency & Slack (MST)',
      shortLabel: 'Slack · MST',
      tagline: 'Surfaces whichever deadline leaves the smallest breathing room.',
      howItWorks:
        'Computes slack s_i(t) = remaining time until deadline minus required effort p_i. Unlike naive due-date sorting, a 20-hour exam in 3 days surfaces ahead of a 30-minute quiz tomorrow because its true slack is tighter. When effort is omitted (p=1h), MST naturally reduces to EDF (Earliest Deadline First).',
      bestFor:
        'Exam weeks, heavy academic/client delivery crunches, and avoiding last-minute surprises.',
      tradeOff:
        'Pushes non-deadline strategic projects and ideas below every deadline-bearing task.',
      defaultsBehavior:
        'Items with deadlines always rank above items without deadlines; non-deadline items fall back to importance then FIFO.',
    },
    ar: {
      name: 'ضغط المواعيد والسماح (MST / EDF)',
      shortLabel: 'مواعيد · MST',
      tagline: 'يُقدّم المهمة صاحبة أقل هامش أمان زمني قبل موعد تسليمها.',
      howItWorks:
        'يحسب وقت السماح المتبقي s_i(t) = (الوقت المتبقي للموعد النهائي − ساعات المجهود المطلوبة p_i). وبذلك يتفوق على الترتيب الساذج بالتاريخ؛ فامتحان يحتاج 20 ساعة مذاكرة بعد 3 أيام سيتقدم على كويز يحتاج نصف ساعة غداً لأن هامش الأمان الحقيقي له أضيق. وعند ترك المجهود فارغاً يتحول تلقائياً لـ EDF.',
      bestFor:
        'أسابيع الامتحانات وضغط التسليمات الدراسية أو العملية الحرجة لمنع مفاجآت اللحظة الأخيرة.',
      tradeOff:
        'يؤخر جميع الأفكار والمشاريع غير المرتبطة بموعد تسليم صريح إلى ما بعد المهام ذات المواعيد.',
      defaultsBehavior:
        'العناصر ذات الـ Deadline تتصدر دائماً، وتحتها تترتب العناصر المفتوحة حسب الأهمية ثم الأقدمية.',
    },
  },
  wspt: {
    id: 'wspt',
    code: 'WSPT',
    acronymExpansion: "Weighted Shortest Processing Time (Smith's Rule)",
    formula: 'Score_i = w_i / p_i  (maximize)',
    en: {
      name: 'Quick Wins (WSPT)',
      shortLabel: 'Quick Wins · WSPT',
      tagline: 'Maximizes impact delivered per hour invested (Smith’s Rule).',
      howItWorks:
        'Ranks items by importance divided by effort (w_i / p_i). In Operations Research (1 || ∑ w_i C_i), Smith’s Rule is mathematically optimal for minimizing total weighted completion time.',
      bestFor:
        'Low-energy afternoons or cluttered days when you want rapid, high-leverage wins to regain momentum.',
      tradeOff:
        'Can postpone multi-day deep projects (large p_i) and does not escalate approaching deadlines on its own.',
      defaultsBehavior:
        'Default items get 1 / 1 = 1.00; high-importance quick tasks (e.g., w=5, p=0.25h → 20.0) jump straight to #1.',
    },
    ar: {
      name: 'الإنجاز السريع عالي القيمة (WSPT)',
      shortLabel: 'إنجاز سريع · WSPT',
      tagline: 'يعظّم العائد والأهمية المنجزة في كل ساعة عمل (قاعدة Smith).',
      howItWorks:
        'يرتب العناصر بقسمة وزن الأهمية على وقت المجهود (w_i / p_i). في بحوث العمليات (1 || ∑ w_i C_i)، هذه القاعدة مثالية رياضياً لتقليل مجموع أوقات الإنجاز الموزونة.',
      bestFor:
        'الأوقات التي تشعر فيها بزحام ذهني وتريد خطف إنجازات سريعة ومؤثرة ترفع حماسك وتخفف القائمة.',
      tradeOff:
        'يؤجل المشاريع الطويلة ذات المجهود الكبير (p_i كبير) ولا يرفع الطوارئ بناءً على الموعد النهائي وحده.',
      defaultsBehavior:
        'العنصر بدون بارامترز يأخذ 1/1 = 1.00، بينما مهمة سريعة ومهمة (مثلاً w=5 و p=0.25h ← 20.0) تقفز فوراً للقمة.',
    },
  },
  manual: {
    id: 'manual',
    code: 'MANUAL',
    acronymExpansion: 'User-Defined Explicit Permutation (Drag & Drop)',
    formula: 'Rank by manual_order ASC',
    en: {
      name: 'Manual Order (Drag & Drop)',
      shortLabel: 'Manual · Drag',
      tagline: 'Arrange your execution sequence freely by dragging cards.',
      howItWorks:
        'Lets you grab any card by its drag handle (or use quick move arrows) to place tasks in your exact custom sequence. Your custom order is saved to the cloud and preserved even when you switch to OR modes and come back later.',
      bestFor:
        'Planning a fixed daily agenda where human intuition, mood, or external commitments dictate an exact sequence.',
      tradeOff:
        'Requires manual maintenance—newly urgent deadlines will not automatically jump ahead unless you reorder or switch to ATC/MST.',
      defaultsBehavior:
        'Newly pushed items appear at the top until you drag them into a custom slot.',
    },
    ar: {
      name: 'الترتيب اليدوي الحر (Drag & Drop)',
      shortLabel: 'يدوي · سحب',
      tagline: 'رتّب مهامك بنفسك بحرية كاملة عن طريق السحب والإفلات.',
      howItWorks:
        'يتيح لك إمساك أي بطاقة من مقبض السحب (أو أسهم التحريك السريع) لوضعها في المركز الذي تريده بالضبط. يُحفظ ترتيبك اليدوي سحابياً ويبقى محفوظاً حتى لو انتقلت لأوضاع الـ OR ثم عدت للوضع اليدوي لاحقاً.',
      bestFor:
        'تخطيط خطة يوم محدد بترتيب شخصي خاص حين تريد التحكم الكامل بعيداً عن المعادلات.',
      tradeOff:
        'يحتاج ترتيباً يدوياً؛ فالمواعيد الطارئة لن تقفز تلقائياً للقمة إلا إذا حركتها أو بدّلت إلى ATC أو MST.',
      defaultsBehavior:
        'العناصر الجديدة تظهر في أعلى القائمة اليدوية حتى تسحبها للمكان المناسب.',
    },
  },
}
