// ============================================================================
// ★ هذا هو الملف الوحيد الذي تعدّله ★
// ----------------------------------------------------------------------------
// نظام LIGHT لإدارة ومراقبة مشاريع الطاقة الشمسية.
//
// غيّر الكيانات والحقول والحالات والمؤشرات هنا، وسيتبعك تلقائياً:
//   الجدول · النموذج · الفلاتر · البحث · التحقق من المدخلات · الـ REST API ·
//   البيانات الاصطناعية · بطاقات المؤشرات · القائمة الجانبية · الصلاحيات.
//
// بعد أي تعديل:  npx tsc --noEmit   ثم   npm run dev
//
// تنبيه بيانات: كل ما في هذا الملف اصطناعي بالكامل. لا تضع هنا أسماء عملاء
// حقيقيين ولا أرقام هواتف حقيقية ولا مواقع تركيب فعلية.
// ============================================================================

import type { AppSpec, EntitySpec } from "@/lib/spec";

// ---------------------------------------------------------------------------
// قوائم مشتركة — تُستخدم في أكثر من كيان
// ---------------------------------------------------------------------------

const CITIES = [
  "طرابلس",
  "بنغازي",
  "مصراتة",
  "سبها",
  "الزاوية",
  "البيضاء",
  "طبرق",
  "سرت",
  "غريان",
  "أجدابيا",
  "درنة",
  "الخمس",
];

const PANEL_MAKERS = [
  "Jinko Solar",
  "LONGi",
  "Trina Solar",
  "JA Solar",
  "Canadian Solar",
  "Risen Energy",
];

const INVERTER_MAKERS = ["Huawei", "SMA", "Fronius", "Growatt", "Sungrow", "GoodWe"];

const BATTERY_MAKERS = ["BYD", "Pylontech", "Huawei", "Dyness", "Felicity"];

const INVERTER_MODELS = [
  "SUN2000-20KTL",
  "SUN2000-100KTL",
  "Sunny Tripower 25000TL",
  "Symo 15.0-3-M",
  "MIN 10000TL-X",
  "SG110CX",
  "GW50K-MT",
];

/** أنواع التنبيهات الآلية الثمانية المطلوبة في المواصفة */
const ALERT_TYPES = [
  "انخفاض إنتاج الطاقة",
  "ارتفاع درجة الحرارة",
  "عطل في العاكس",
  "انخفاض مستوى البطارية",
  "انقطاع الاتصال",
  "انخفاض كفاءة النظام",
  "خلل في الألواح",
  "توقف النظام",
];

export const spec = {
  app: {
    name: "LIGHT لإدارة الطاقة الشمسية",
    nameEn: "LIGHT Solar Energy Management System",
    locale: "ar",
    dir: "rtl",
    slogan: "Powering a Brighter Future",
    company: "LIGHT",
  },

  // الهوية البصرية — تغيير هذه الثلاثة يعيد تلوين التطبيق كاملاً.
  // القيم نفسها معرّفة أيضاً في app/globals.css لأن CSS لا يقرأ TypeScript؛
  // إن غيّرتها هنا غيّرها هناك أيضاً (المتغيّران --brand و --accent).
  brand: {
    primary: "#F5B700",
    secondary: "#1F2937",
    accent: "#FACC15",
  },

  // القائمة الجانبية. perm هي الصلاحية المطلوبة — والخادم يتحقق منها أيضاً،
  // فإخفاء الرابط ليس حماية (القرار G7 في محرّك القرارات).
  nav: [
    { name: "الرئيسية", route: "/dashboard", icon: "dashboard", perm: "view_dashboard" },
    { name: "المشاريع", route: "/projects", icon: "solar-panel", perm: "view_projects" },
    { name: "أنظمة الطاقة", route: "/systems", icon: "zap", perm: "view_monitoring" },
    { name: "الألواح الشمسية", route: "/panels", icon: "sun", perm: "view_monitoring" },
    { name: "العاكسات", route: "/inverters", icon: "activity", perm: "view_monitoring" },
    { name: "البطاريات", route: "/batteries", icon: "battery", perm: "view_monitoring" },
    { name: "العملاء", route: "/customers", icon: "users", perm: "view_customers" },
    { name: "الفنيون", route: "/technicians", icon: "hard-hat", perm: "view_technicians" },
    { name: "الصيانة", route: "/maintenance", icon: "wrench", perm: "view_maintenance" },
    { name: "التنبيهات", route: "/alerts", icon: "bell", perm: "view_alerts" },
    { name: "التقارير", route: "/reports", icon: "file-chart", perm: "view_reports" },
    { name: "الإعدادات", route: "/settings", icon: "settings", perm: "view_settings" },
  ],

  entities: [
    // =======================================================================
    // العملاء
    // =======================================================================
    {
      key: "customers",
      singular: "customer",
      label: "عميل",
      labelPlural: "العملاء",
      route: "/customers",
      icon: "users",
      idPrefix: "CUS",
      titleField: "name",
      viewPerm: "view_customers",
      managePerm: "manage_customers",
      description: "الجهات التي تملك أو تشغّل مشاريع الطاقة الشمسية.",
      fields: [
        { name: "name", type: "text", label: "اسم العميل", required: true, maxLength: 80, inTable: true },
        { name: "company", type: "text", label: "الجهة أو الشركة", maxLength: 80, inTable: true },
        {
          name: "segment",
          type: "enum",
          label: "القطاع",
          options: ["سكني", "تجاري", "صناعي", "حكومي", "زراعي"],
          required: true,
          inTable: true,
          filter: true,
          badge: true,
          tones: { سكني: "info", تجاري: "brand", صناعي: "warn", حكومي: "good", زراعي: "muted" },
        },
        { name: "phone", type: "text", label: "الهاتف", maxLength: 20, inTable: true, help: "أرقام اصطناعية فقط." },
        { name: "email", type: "text", label: "البريد الإلكتروني", maxLength: 80 },
        { name: "city", type: "enum", label: "المدينة", options: CITIES, required: true, inTable: true, filter: true },
        { name: "address", type: "text", label: "العنوان", maxLength: 120 },
        { name: "notes", type: "longtext", label: "ملاحظات", maxLength: 400 },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "active", label: "نشط", tone: "good", weight: 7 },
          { value: "prospect", label: "محتمل", tone: "info", weight: 2 },
          { value: "inactive", label: "متوقف", tone: "muted", weight: 1 },
        ],
        initial: "prospect",
      },
      metrics: [
        { key: "total", label: "إجمالي العملاء", kind: "count", icon: "users" },
        { key: "active", label: "عملاء نشطون", kind: "count", where: { status: ["active"] }, icon: "check" },
        { key: "commercial", label: "قطاع تجاري وصناعي", kind: "count", where: { segment: ["تجاري", "صناعي"] }, icon: "building" },
        { key: "active_rate", label: "نسبة النشاط", kind: "percent", where: { status: ["active"] }, icon: "trend" },
      ],
      seed: { count: 20, randomSeed: 101 },
    },

    // =======================================================================
    // المشاريع
    // =======================================================================
    {
      key: "projects",
      singular: "project",
      label: "مشروع",
      labelPlural: "المشاريع",
      route: "/projects",
      icon: "solar-panel",
      idPrefix: "PRJ",
      titleField: "project_name",
      viewPerm: "view_projects",
      managePerm: "manage_projects",
      description: "كل تركيب شمسي تديره LIGHT، من العرض الأولي حتى التشغيل والصيانة.",
      fields: [
        { name: "project_name", type: "text", label: "اسم المشروع", required: true, maxLength: 100, inTable: true },
        { name: "customer_id", type: "ref", ref: "customers", label: "العميل", required: true, inTable: true, filter: true },
        { name: "location", type: "enum", label: "الموقع", options: CITIES, required: true, inTable: true, filter: true },
        {
          name: "capacity_kw",
          type: "number",
          label: "القدرة المركبة",
          required: true,
          min: 3,
          max: 600,
          // انحياز شديد نحو الصغير: أسطول LIGHT في معظمه تركيبات منزلية
          // وتجارية صغيرة، مع محطات قليلة كبيرة تسحب المجموع لأعلى.
          // القيمة مضبوطة ليقارب إجمالي القدرة 2.5 ميغاواط على 128 مشروعاً.
          skew: 62,
          suffix: " kW",
          inTable: true,
        },
        { name: "panels_count", type: "number", label: "عدد الألواح", min: 1, max: 20000, computed: true, inTable: true },
        { name: "inverter_model", type: "enum", label: "طراز العاكس", options: INVERTER_MODELS, inTable: true },
        { name: "battery_capacity_kwh", type: "number", label: "سعة البطاريات", min: 0, max: 2000, skew: 6, suffix: " kWh" },
        { name: "installation_date", type: "date", label: "تاريخ التركيب", inTable: true },
        { name: "completion", type: "number", label: "نسبة الإنجاز", min: 0, max: 100, suffix: "%", inTable: true, progress: true },
        {
          name: "assigned_engineer",
          type: "enum",
          label: "المهندس المسؤول",
          options: ["م. سعاد الفيتوري", "م. خالد بن عمران", "م. نورا الشريف", "م. عبد السلام قنيوة"],
          filter: true,
        },
        { name: "technician_id", type: "ref", ref: "technicians", label: "الفني المكلّف" },
        { name: "notes", type: "longtext", label: "ملاحظات", maxLength: 500 },
      ],
      status: {
        label: "حالة المشروع",
        values: [
          { value: "new", label: "جديد", tone: "info", weight: 1 },
          { value: "in_progress", label: "قيد التنفيذ", tone: "warn", weight: 2 },
          { value: "active", label: "نشط", tone: "good", weight: 8 },
          { value: "completed", label: "مكتمل", tone: "good", weight: 3 },
          { value: "maintenance", label: "قيد الصيانة", tone: "warn", weight: 1 },
          { value: "stopped", label: "متوقف", tone: "bad", weight: 1 },
        ],
        initial: "new",
      },
      metrics: [
        { key: "total", label: "إجمالي المشاريع", kind: "count", icon: "solar-panel", trend: "+12%" },
        {
          key: "capacity",
          label: "إجمالي القدرة المركبة",
          kind: "sum",
          field: "capacity_kw",
          divideBy: 1000,
          decimals: 2,
          suffix: " MW",
          icon: "zap",
          trend: "+8%",
        },
        { key: "active", label: "مشاريع نشطة", kind: "count", where: { status: ["active"] }, icon: "check", trend: "+5%" },
        { key: "avg_completion", label: "متوسط الإنجاز", kind: "avg", field: "completion", suffix: "%", icon: "trend" },
      ],
      seed: { count: 128, randomSeed: 42 },
    },

    // =======================================================================
    // أنظمة الطاقة
    // =======================================================================
    {
      key: "systems",
      singular: "system",
      label: "نظام",
      labelPlural: "أنظمة الطاقة",
      route: "/systems",
      icon: "zap",
      idPrefix: "SYS",
      titleField: "system_name",
      viewPerm: "view_monitoring",
      managePerm: "manage_projects",
      description: "الوحدة التي تُقاس عندها الطاقة: قدرة لحظية، إنتاج، كفاءة، حرارة.",
      fields: [
        { name: "system_name", type: "text", label: "اسم النظام", required: true, maxLength: 80, inTable: true },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        {
          name: "type",
          type: "enum",
          label: "نوع النظام",
          options: ["متصل بالشبكة", "مستقل", "هجين"],
          required: true,
          inTable: true,
          filter: true,
          badge: true,
          tones: { "متصل بالشبكة": "info", مستقل: "warn", هجين: "brand" },
        },
        { name: "capacity_kw", type: "number", label: "القدرة الاسمية", min: 3, max: 800, skew: 50, suffix: " kW", inTable: true },
        { name: "current_power_kw", type: "number", label: "القدرة الحالية", min: 0, max: 800, computed: true, suffix: " kW", inTable: true },
        { name: "daily_energy_kwh", type: "number", label: "إنتاج اليوم", min: 0, max: 5000, computed: true, suffix: " kWh", inTable: true },
        { name: "monthly_energy_kwh", type: "number", label: "إنتاج الشهر", min: 0, max: 150000, computed: true, suffix: " kWh" },
        { name: "total_energy_mwh", type: "number", label: "الإنتاج التراكمي", min: 0, max: 5000, computed: true, decimals: 1, suffix: " MWh" },
        { name: "consumption_kwh", type: "number", label: "استهلاك اليوم", min: 0, max: 5000, computed: true, suffix: " kWh" },
        { name: "grid_export_kwh", type: "number", label: "المُصدَّر للشبكة", min: 0, max: 3000, computed: true, suffix: " kWh" },
        { name: "efficiency", type: "number", label: "كفاءة النظام", min: 0, max: 100, computed: true, suffix: "%", inTable: true },
        { name: "temperature", type: "number", label: "حرارة النظام", min: 10, max: 85, computed: true, suffix: " °م", inTable: true },
      ],
      status: {
        label: "حالة النظام",
        values: [
          { value: "online", label: "متصل", tone: "good", weight: 83 },
          { value: "warning", label: "تحذير", tone: "warn", weight: 8 },
          { value: "maintenance", label: "صيانة", tone: "info", weight: 4 },
          { value: "offline", label: "غير متصل", tone: "muted", weight: 3 },
          { value: "critical", label: "حرج", tone: "bad", weight: 2 },
        ],
        initial: "online",
      },
      metrics: [
        { key: "online", label: "الأنظمة النشطة", kind: "count", where: { status: ["online"] }, icon: "activity", trend: "+5%" },
        { key: "power", label: "القدرة اللحظية", kind: "sum", field: "current_power_kw", divideBy: 1000, decimals: 2, suffix: " MW", icon: "zap" },
        { key: "today", label: "إنتاج الطاقة اليوم", kind: "sum", field: "daily_energy_kwh", divideBy: 1000, decimals: 2, suffix: " MWh", icon: "sun", trend: "+15%" },
        { key: "efficiency", label: "متوسط الكفاءة", kind: "avg", field: "efficiency", decimals: 1, suffix: "%", icon: "trend" },
      ],
      seed: { count: 140, randomSeed: 77 },
    },

    // =======================================================================
    // الألواح الشمسية
    // =======================================================================
    {
      key: "panels",
      singular: "panel",
      label: "دفعة ألواح",
      labelPlural: "الألواح الشمسية",
      route: "/panels",
      icon: "sun",
      idPrefix: "PNL",
      titleField: "panel_model",
      viewPerm: "view_monitoring",
      managePerm: "manage_projects",
      description: "مخزون الألواح المركّبة وأداؤها وأعطالها، مجمّعة في دفعات لكل مشروع.",
      fields: [
        { name: "panel_model", type: "text", label: "طراز اللوح", required: true, maxLength: 60, inTable: true },
        { name: "manufacturer", type: "enum", label: "الشركة المصنّعة", options: PANEL_MAKERS, required: true, inTable: true, filter: true },
        { name: "wattage", type: "number", label: "القدرة", required: true, min: 300, max: 700, suffix: " W", inTable: true },
        { name: "quantity", type: "number", label: "الكمية", required: true, min: 1, max: 4000, skew: 6, inTable: true },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        { name: "location_note", type: "text", label: "موقع التركيب", maxLength: 80 },
        { name: "installation_date", type: "date", label: "تاريخ التركيب", inTable: true },
        { name: "performance", type: "number", label: "الأداء", min: 0, max: 100, computed: true, suffix: "%", inTable: true, progress: true },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "good", label: "سليمة", tone: "good", weight: 78 },
          { value: "dirty", label: "تحتاج تنظيفاً", tone: "warn", weight: 12 },
          { value: "degraded", label: "أداء منخفض", tone: "warn", weight: 7 },
          { value: "faulty", label: "معطلة", tone: "bad", weight: 3 },
        ],
        initial: "good",
      },
      metrics: [
        { key: "batches", label: "دفعات الألواح", kind: "count", icon: "sun" },
        { key: "units", label: "إجمالي الألواح", kind: "sum", field: "quantity", icon: "grid" },
        { key: "faulty", label: "دفعات بها خلل", kind: "count", where: { status: ["faulty", "degraded"] }, icon: "alert" },
        { key: "avg_perf", label: "متوسط الأداء", kind: "avg", field: "performance", decimals: 1, suffix: "%", icon: "trend" },
      ],
      seed: { count: 96, randomSeed: 303 },
    },

    // =======================================================================
    // العاكسات
    // =======================================================================
    {
      key: "inverters",
      singular: "inverter",
      label: "عاكس",
      labelPlural: "العاكسات",
      route: "/inverters",
      icon: "activity",
      idPrefix: "INV",
      titleField: "model",
      viewPerm: "view_monitoring",
      managePerm: "manage_projects",
      description: "حالة العاكسات لحظياً: حرارة، كفاءة، أعطال.",
      fields: [
        { name: "model", type: "enum", label: "الطراز", options: INVERTER_MODELS, required: true, inTable: true, filter: true },
        { name: "manufacturer", type: "enum", label: "الشركة المصنّعة", options: INVERTER_MAKERS, required: true, inTable: true, filter: true },
        { name: "capacity_kw", type: "number", label: "القدرة", required: true, min: 3, max: 200, skew: 8, suffix: " kW", inTable: true },
        { name: "serial_number", type: "text", label: "الرقم التسلسلي", maxLength: 40, computed: true, inTable: true },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        { name: "temperature", type: "number", label: "درجة الحرارة", min: 15, max: 95, computed: true, suffix: " °م", inTable: true },
        { name: "efficiency", type: "number", label: "الكفاءة", min: 0, max: 100, computed: true, decimals: 1, suffix: "%", inTable: true },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "online", label: "يعمل", tone: "good", weight: 82 },
          { value: "warning", label: "تحذير", tone: "warn", weight: 9 },
          { value: "offline", label: "متوقف", tone: "muted", weight: 5 },
          { value: "fault", label: "عطل", tone: "bad", weight: 4 },
        ],
        initial: "online",
      },
      metrics: [
        { key: "total", label: "إجمالي العاكسات", kind: "count", icon: "activity" },
        { key: "online", label: "قيد التشغيل", kind: "count", where: { status: ["online"] }, icon: "check" },
        { key: "faults", label: "أعطال وتحذيرات", kind: "count", where: { status: ["fault", "warning"] }, icon: "alert" },
        { key: "hottest", label: "أعلى حرارة مسجّلة", kind: "max", field: "temperature", suffix: " °م", icon: "thermometer" },
      ],
      seed: { count: 74, randomSeed: 404 },
    },

    // =======================================================================
    // البطاريات
    // =======================================================================
    {
      key: "batteries",
      singular: "battery",
      label: "بطارية",
      labelPlural: "البطاريات",
      route: "/batteries",
      icon: "battery",
      idPrefix: "BAT",
      titleField: "model",
      viewPerm: "view_monitoring",
      managePerm: "manage_projects",
      description: "مستوى الشحن وصحة البطاريات والجهد والتيار والحرارة.",
      fields: [
        { name: "model", type: "text", label: "الطراز", required: true, maxLength: 60, inTable: true },
        { name: "manufacturer", type: "enum", label: "الشركة المصنّعة", options: BATTERY_MAKERS, required: true, inTable: true, filter: true },
        { name: "capacity_kwh", type: "number", label: "السعة", required: true, min: 5, max: 500, skew: 6, suffix: " kWh", inTable: true },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        { name: "level", type: "number", label: "مستوى الشحن", min: 0, max: 100, computed: true, suffix: "%", inTable: true, progress: true },
        { name: "health", type: "number", label: "صحة البطارية", min: 0, max: 100, computed: true, suffix: "%", inTable: true, progress: true },
        { name: "voltage", type: "number", label: "الجهد", min: 40, max: 800, computed: true, decimals: 1, suffix: " V", inTable: true },
        { name: "current_a", type: "number", label: "التيار", min: -200, max: 200, computed: true, decimals: 1, suffix: " A" },
        { name: "temperature", type: "number", label: "درجة الحرارة", min: 10, max: 60, computed: true, suffix: " °م", inTable: true },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "charging", label: "قيد الشحن", tone: "good", weight: 40 },
          { value: "discharging", label: "قيد التفريغ", tone: "info", weight: 35 },
          { value: "idle", label: "خامل", tone: "muted", weight: 18 },
          { value: "fault", label: "عطل", tone: "bad", weight: 7 },
        ],
        initial: "idle",
      },
      metrics: [
        { key: "total", label: "إجمالي البطاريات", kind: "count", icon: "battery" },
        { key: "storage", label: "سعة التخزين", kind: "sum", field: "capacity_kwh", divideBy: 1000, decimals: 2, suffix: " MWh", icon: "zap" },
        { key: "avg_level", label: "متوسط الشحن", kind: "avg", field: "level", decimals: 1, suffix: "%", icon: "trend" },
        { key: "low", label: "شحن منخفض أو عطل", kind: "count", where: { status: ["fault"] }, icon: "alert" },
      ],
      seed: { count: 58, randomSeed: 505 },
    },

    // =======================================================================
    // الفنيون
    // =======================================================================
    {
      key: "technicians",
      singular: "technician",
      label: "فني",
      labelPlural: "الفنيون",
      route: "/technicians",
      icon: "hard-hat",
      idPrefix: "TEC",
      titleField: "name",
      viewPerm: "view_technicians",
      managePerm: "manage_technicians",
      description: "فريق الميدان: التخصص، المدينة، عبء التذاكر المفتوحة.",
      fields: [
        { name: "name", type: "text", label: "الاسم", required: true, maxLength: 80, inTable: true },
        { name: "phone", type: "text", label: "الهاتف", maxLength: 20, inTable: true, help: "أرقام اصطناعية فقط." },
        {
          name: "specialty",
          type: "enum",
          label: "التخصص",
          options: ["ألواح شمسية", "عاكسات", "بطاريات", "كهرباء عامة", "مراقبة وشبكات"],
          required: true,
          inTable: true,
          filter: true,
          badge: true,
          tones: {
            "ألواح شمسية": "brand",
            عاكسات: "info",
            بطاريات: "good",
            "كهرباء عامة": "warn",
            "مراقبة وشبكات": "muted",
          },
        },
        { name: "city", type: "enum", label: "المدينة", options: CITIES, required: true, inTable: true, filter: true },
        { name: "open_tickets", type: "number", label: "تذاكر مفتوحة", min: 0, max: 40, computed: true, inTable: true },
        { name: "rating", type: "number", label: "التقييم", min: 1, max: 5, computed: true, decimals: 1, inTable: true },
        { name: "notes", type: "longtext", label: "ملاحظات", maxLength: 300 },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "available", label: "متاح", tone: "good", weight: 5 },
          { value: "on_task", label: "في مهمة", tone: "warn", weight: 4 },
          { value: "leave", label: "إجازة", tone: "muted", weight: 1 },
        ],
        initial: "available",
      },
      metrics: [
        { key: "total", label: "إجمالي الفنيين", kind: "count", icon: "hard-hat" },
        { key: "available", label: "متاحون الآن", kind: "count", where: { status: ["available"] }, icon: "check" },
        { key: "load", label: "إجمالي التذاكر المفتوحة", kind: "sum", field: "open_tickets", icon: "wrench" },
        { key: "rating", label: "متوسط التقييم", kind: "avg", field: "rating", decimals: 1, suffix: " / 5", icon: "star" },
      ],
      seed: { count: 8, randomSeed: 606 },
    },

    // =======================================================================
    // الصيانة
    // =======================================================================
    {
      key: "maintenance",
      singular: "ticket",
      label: "تذكرة صيانة",
      labelPlural: "الصيانة",
      route: "/maintenance",
      icon: "wrench",
      idPrefix: "MNT",
      titleField: "title",
      viewPerm: "view_maintenance",
      managePerm: "manage_maintenance",
      description: "تذاكر الصيانة من الفتح حتى الإغلاق، مع الفني المسؤول والأولوية.",
      fields: [
        { name: "title", type: "text", label: "عنوان التذكرة", required: true, maxLength: 100, inTable: true },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        { name: "technician_id", type: "ref", ref: "technicians", label: "الفني المكلّف", inTable: true, filter: true },
        {
          name: "priority",
          type: "enum",
          label: "الأولوية",
          options: ["منخفض", "متوسط", "عالي", "حرج"],
          required: true,
          inTable: true,
          filter: true,
          badge: true,
          tones: { منخفض: "good", متوسط: "info", عالي: "warn", حرج: "bad" },
        },
        {
          name: "description",
          type: "longtext",
          label: "الوصف",
          required: true,
          maxLength: 500,
          help: "بيانات اصطناعية فقط — لا تكتب أسماء أو أرقام عملاء حقيقيين.",
        },
        { name: "scheduled_date", type: "date", label: "الموعد المجدول", inTable: true },
        { name: "resolution", type: "longtext", label: "ما تمّ عمله", maxLength: 400 },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "new", label: "جديد", tone: "info", weight: 3 },
          { value: "in_progress", label: "قيد المعالجة", tone: "warn", weight: 3 },
          { value: "scheduled", label: "مجدول", tone: "brand", weight: 2 },
          { value: "done", label: "مكتمل", tone: "good", weight: 6 },
          { value: "cancelled", label: "ملغي", tone: "muted", weight: 1 },
        ],
        initial: "new",
      },
      metrics: [
        { key: "open", label: "تذاكر مفتوحة", kind: "count", where: { status: ["new", "in_progress", "scheduled"] }, icon: "wrench" },
        { key: "critical", label: "أولوية حرجة", kind: "count", where: { priority: ["حرج"] }, icon: "alert" },
        { key: "done", label: "مكتملة", kind: "count", where: { status: ["done"] }, icon: "check" },
        { key: "close_rate", label: "نسبة الإغلاق", kind: "percent", where: { status: ["done"] }, icon: "trend" },
      ],
      seed: { count: 64, randomSeed: 707 },
    },

    // =======================================================================
    // التنبيهات
    // =======================================================================
    {
      key: "alerts",
      singular: "alert",
      label: "تنبيه",
      labelPlural: "التنبيهات",
      route: "/alerts",
      icon: "bell",
      idPrefix: "ALR",
      titleField: "alert_type",
      viewPerm: "view_alerts",
      managePerm: "update_alerts",
      description: "التنبيهات الآلية الصادرة عن الأنظمة والعاكسات والبطاريات.",
      fields: [
        { name: "alert_type", type: "enum", label: "نوع التنبيه", options: ALERT_TYPES, required: true, inTable: true, filter: true },
        {
          name: "severity",
          type: "enum",
          label: "الخطورة",
          options: ["حرج", "تحذير", "معلومة"],
          required: true,
          inTable: true,
          filter: true,
          badge: true,
          tones: { حرج: "bad", تحذير: "warn", معلومة: "info" },
        },
        { name: "project_id", type: "ref", ref: "projects", label: "المشروع", required: true, inTable: true, filter: true },
        { name: "system_id", type: "ref", ref: "systems", label: "النظام", filter: true },
        { name: "message", type: "longtext", label: "التفاصيل", required: true, maxLength: 300 },
        { name: "is_read", type: "boolean", label: "مقروء", inTable: true },
      ],
      status: {
        label: "الحالة",
        values: [
          { value: "new", label: "جديد", tone: "bad", weight: 5 },
          { value: "acknowledged", label: "تمّت المعاينة", tone: "warn", weight: 3 },
          { value: "resolved", label: "تمّت المعالجة", tone: "good", weight: 4 },
        ],
        initial: "new",
      },
      metrics: [
        { key: "open", label: "تنبيهات مفتوحة", kind: "count", where: { status: ["new", "acknowledged"] }, icon: "bell" },
        { key: "critical", label: "تنبيهات حرجة", kind: "count", where: { severity: ["حرج"] }, icon: "alert" },
        { key: "unread", label: "غير مقروءة", kind: "count", where: { is_read: ["false"] }, icon: "eye" },
        { key: "resolved_rate", label: "نسبة المعالجة", kind: "percent", where: { status: ["resolved"] }, icon: "trend" },
      ],
      seed: { count: 25, randomSeed: 808 },
    },
  ],

  // ميزة ذكاء اصطناعي واحدة (المحطة S6): فرز التنبيه واقتراح إجراء.
  // تعمل بمزوّد وهمي حتمي بلا أي مفتاح، وتُقيَّم بخمس حالات ذهبية.
  ai: {
    feature: "classify",
    label: "فرز التنبيه واقتراح إجراء",
    description:
      "يقرأ نوع التنبيه ونصّه، ويقترح السبب المرجّح والإجراء وأولوية تذكرة الصيانة. مخرجات مقترحة يراجعها المهندس، وليست قراراً آلياً.",
    entity: "alerts",
    inputFields: ["alert_type", "message"],
    outputs: [
      { name: "probable_cause", label: "السبب المرجّح", type: "text" },
      { name: "recommended_action", label: "الإجراء الموصى به", type: "text" },
      { name: "suggested_severity", label: "الخطورة المقترحة", type: "enum", options: ["حرج", "تحذير", "معلومة"] },
      { name: "suggested_priority", label: "أولوية الصيانة المقترحة", type: "enum", options: ["منخفض", "متوسط", "عالي", "حرج"] },
    ],
  },
} satisfies AppSpec;

export default spec;

// ---------------------------------------------------------------------------
// وصول سريع للكيانات — يُستخدم في كل مكان بدل البحث اليدوي في المصفوفة
// ---------------------------------------------------------------------------

/** كل الكيانات بنوع موحّد — يمنع اتحاد الأنواع الحرفية من التسرّب إلى بقية التطبيق */
export const entities: readonly EntitySpec[] = spec.entities;

export function entityByKey(key: string): EntitySpec | undefined {
  return entities.find((e) => e.key === key);
}

export function entityByRoute(route: string): EntitySpec | undefined {
  return entities.find((e) => e.route === route);
}

export const entityKeys: string[] = entities.map((e) => e.key);
