// ============================================================================
// مولّد البيانات الاصطناعية
// ----------------------------------------------------------------------------
// كل صفّ في هذا التطبيق مُختلق. لا توجد ولن توجد بيانات عملاء حقيقية هنا:
// لا أسماء، ولا أرقام هواتف، ولا مواقع تركيب فعلية، ولا أرقام تسلسلية حقيقية.
// أرقام الهواتف كلّها من النطاق الخيالي 555 لهذا السبب بالذات.
//
// المولّد حتمي: نفس البذرة تعطي نفس الصفوف على كل جهاز، فيصبح الدعم ممكناً
// ("افتح المشروع PRJ-1007 عندك أيضاً") وتصبح لقطات الشاشة قابلة للمقارنة.
//
// الجزء العام يشتقّ القيم من نوع الحقل في المواصفة. الجزء الخاص — REFINERS —
// يجعل الأرقام مترابطة فيزيائياً: عدد الألواح يتبع القدرة، والقدرة اللحظية
// تتبع حالة النظام. بدون ذلك تبدو البيانات عشوائية لأي مهندس ينظر إليها.
// ============================================================================

import { entities } from "@/app.spec";
import type { EntitySpec, FieldSpec, RecordRow } from "@/lib/spec";

// ---------------------------------------------------------------------------
// عشوائية حتمية
// ---------------------------------------------------------------------------

/** mulberry32 — مولّد شبه عشوائي 32 بت، صغير ومقروء */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rnd = () => number;

function pick<T>(list: readonly T[], rnd: Rnd): T {
  return list[Math.floor(rnd() * list.length)];
}

function intBetween(min: number, max: number, rnd: Rnd): number {
  return Math.round(min + rnd() * (max - min));
}

/** اختيار حالة بحسب الأوزان المعرّفة في المواصفة */
function pickStatus(entity: EntitySpec, rnd: Rnd): string {
  const values = entity.status?.values ?? [];
  if (values.length === 0) return "";
  const total = values.reduce((sum, v) => sum + (v.weight ?? 1), 0);
  let ticket = rnd() * total;
  for (const v of values) {
    ticket -= v.weight ?? 1;
    if (ticket <= 0) return v.value;
  }
  return values[values.length - 1].value;
}

// ---------------------------------------------------------------------------
// بنوك نصوص اصطناعية
// ---------------------------------------------------------------------------

const PERSON_NAMES = [
  "أحمد المبروك", "فاطمة الزروق", "محمد الترهوني", "خديجة بن سعيد",
  "عمر الفاخري", "ليلى الدرسي", "يوسف الكيلاني", "نجاة العبيدي",
  "مصطفى الشلوي", "هدى بن نصر", "إبراهيم القمودي", "سعاد الورفلي",
  "علي المسلاتي", "أمينة الزنتاني", "حسن الجربي", "رحاب المرغني",
  "طارق العماري", "سمية الغرياني", "عبد الله السنوسي", "مريم الأسمر",
];

const COMPANY_NAMES = [
  "شركة النور للمقاولات", "مصنع الساحل للأغذية", "مستشفى الأمل الخاص",
  "فندق البحر الأبيض", "مزرعة الواحة الخضراء", "جامعة المدينة الأهلية",
  "شركة الفتح للنقل", "مركز الشفاء الطبي", "مخابز الرغيف الحديثة",
  "شركة الصحراء للتعدين", "مجمع الأندلس التجاري", "مصنع الأسمنت الوطني",
  "الشركة الليبية للحديد", "مدرسة الرواد الأهلية", "سوق المدينة المركزي",
  "محطة الواحة للخدمات", "مصنع البلاستيك الحديث", "مزرعة الزيتون الذهبي",
  "مركز البيانات الوطني", "شركة الإعمار للإنشاءات",
];

const TECHNICIAN_NAMES = [
  "عبد الرحمن الفيتوري", "منير بن طاهر", "وليد الشيباني", "صابر العريبي",
  "نادر المزوغي", "حاتم القبائلي", "رمزي بن عيسى", "فتحي الدرناوي",
];

const STREETS = [
  "شارع الجمهورية", "طريق المطار", "شارع عمر المختار", "طريق الشط",
  "شارع النصر", "الطريق الدائري الثالث", "شارع البلدية", "طريق السواني",
];

const MAINTENANCE_TITLES = [
  "تنظيف دوري للألواح", "استبدال عاكس معطل", "فحص كابلات التوصيل",
  "معايرة نظام المراقبة", "استبدال بطارية متدهورة", "إصلاح صندوق التوصيل",
  "فحص الأرضي والحماية", "تحديث برمجية العاكس", "شدّ قواعد التثبيت",
  "فحص حراري للوحة التوزيع", "استبدال قواطع تالفة", "معالجة انخفاض الإنتاج",
];

const MAINTENANCE_DESCRIPTIONS = [
  "لوحظ انخفاض في الإنتاج اليومي بنسبة تتجاوز الخُمس مقارنة بالأسبوع الماضي دون تغيّر في الطقس.",
  "العاكس يفصل ذاتياً عند اشتداد الحرارة ظهراً ويعود للعمل بعد انخفاضها.",
  "تراكم غبار كثيف على صفّ الألواح الشمالي بعد موجة رياح محمّلة بالرمال.",
  "قراءة الجهد على طرف البطارية أقل من الحد الأدنى المعتمد للطراز.",
  "انقطاع بيانات المراقبة عن النظام منذ يومين مع استمرار الإنتاج على ما يبدو.",
  "صوت طنين غير معتاد من خزانة العاكس أثناء ذروة الإنتاج.",
  "أحد قواطع الحماية يفصل بشكل متكرر عند تشغيل الأحمال الكبيرة.",
  "تآكل ظاهر في قاعدة التثبيت المعدنية بسبب القرب من الساحل.",
];

const CUSTOMER_NOTES = [
  "يفضّل تحديد مواعيد الصيانة صباحاً قبل التاسعة.",
  "الوصول إلى السطح يحتاج تنسيقاً مسبقاً مع إدارة المبنى.",
  "طلب دراسة توسعة بإضافة قدرة إضافية العام القادم.",
  "العقد يشمل تنظيفاً دورياً كل ثلاثة أشهر.",
  "",
];

/** رسائل التنبيهات — مرتبطة بنوع التنبيه حتى تكون البيانات مفهومة */
const ALERT_MESSAGES: Record<string, string[]> = {
  "انخفاض إنتاج الطاقة": [
    "الإنتاج اليومي أقل من المتوقّع بنسبة تتجاوز الربع مع صفاء الجو.",
    "منحنى الإنتاج ينكسر بعد الظهر بشكل غير معتاد لهذا الموسم.",
  ],
  "ارتفاع درجة الحرارة": [
    "حرارة العاكس تجاوزت الحد الآمن لأكثر من عشر دقائق متواصلة.",
    "حرارة خزانة المعدات مرتفعة مع ضعف واضح في التهوية.",
  ],
  "عطل في العاكس": [
    "العاكس يبلّغ عن خطأ عزل ويتوقف عن التصدير للشبكة.",
    "فصل متكرر للعاكس مع رمز خطأ متعلّق بجهد المدخل.",
  ],
  "انخفاض مستوى البطارية": [
    "مستوى الشحن تحت عتبة الحماية ولم يرتفع خلال دورة شحن كاملة.",
    "البطارية تفرّغ أسرع من المعدّل المتوقّع لسعتها.",
  ],
  "انقطاع الاتصال": [
    "لم تصل أي قراءة من وحدة المراقبة منذ أكثر من ست ساعات.",
    "اتصال متقطّع مع جهاز التسجيل يمنع تحديث لوحة المراقبة.",
  ],
  "انخفاض كفاءة النظام": [
    "كفاءة التحويل أقل من الحد المتعاقد عليه في ظروف تشغيل عادية.",
    "الفارق بين القدرة المتاحة والمنتجة يتّسع تدريجياً منذ أسبوعين.",
  ],
  "خلل في الألواح": [
    "فحص حراري يظهر نقاطاً ساخنة في ثلاثة ألواح من الصف الأوسط.",
    "لوح واحد على الأقل خارج الخدمة ضمن السلسلة، ما يخفض إنتاجها كاملة.",
  ],
  "توقف النظام": [
    "النظام متوقف كلياً ولا يسجّل أي إنتاج منذ صباح اليوم.",
    "توقف كامل بعد انقطاع في التيار ولم تنجح إعادة التشغيل التلقائية.",
  ],
};

// ---------------------------------------------------------------------------
// توليد قيمة عامة من نوع الحقل
// ---------------------------------------------------------------------------

const ANCHOR = Date.UTC(2026, 7, 19, 9, 0, 0); // نقطة زمنية ثابتة، لا Date.now()

function valueForField(field: FieldSpec, rnd: Rnd): unknown {
  switch (field.type) {
    case "enum":
      return pick(field.options ?? [""], rnd);
    case "number": {
      const min = field.min ?? 0;
      const max = field.max ?? 100;
      const skew = field.skew ?? 2;
      const value = min + Math.pow(rnd(), skew) * (max - min);
      const decimals = field.decimals ?? 0;
      return Math.round(value * 10 ** decimals) / 10 ** decimals;
    }
    case "boolean":
      return rnd() > 0.6;
    case "date": {
      const daysAgo = Math.floor(rnd() * 540);
      return new Date(ANCHOR - daysAgo * 86400000).toISOString().slice(0, 10);
    }
    case "longtext":
      return pick(MAINTENANCE_DESCRIPTIONS, rnd);
    case "ref":
      return ""; // تُملأ في مرحلة الربط أدناه
    default:
      return "";
  }
}

// ---------------------------------------------------------------------------
// المنقّحات — المنطق الخاص بكل كيان، حيث تصبح الأرقام مترابطة
// ---------------------------------------------------------------------------

type Refiner = (
  row: RecordRow,
  ctx: { rnd: Rnd; index: number; related: Record<string, RecordRow[]> },
) => void;

/** معامل ساعة النهار: يجعل القدرة اللحظية تشبه منحنى شمس حقيقياً */
function daylightFactor(hourUtc: number): number {
  // ذروة حوالي الساعة 12 بالتوقيت المحلي (UTC+2 في ليبيا)
  const local = (hourUtc + 2) % 24;
  if (local < 6 || local > 19) return 0;
  const t = (local - 6) / 13; // 0 عند الشروق، 1 عند الغروب
  return Math.max(0, Math.sin(Math.PI * t));
}

/** ناتج القدرة اللحظية بحسب الحالة — نظام متوقف لا ينتج شيئاً */
function powerFactorForStatus(status: string): number {
  switch (status) {
    case "online":
      return 1;
    case "warning":
      return 0.62;
    case "maintenance":
      return 0.25;
    case "critical":
      return 0.08;
    default:
      return 0; // offline
  }
}

const REFINERS: Record<string, Refiner> = {
  customers(row, { rnd, index }) {
    row.name = PERSON_NAMES[index % PERSON_NAMES.length];
    row.company = COMPANY_NAMES[index % COMPANY_NAMES.length];
    // نطاق 555 خيالي عالمياً — علامة صريحة على أن الرقم غير حقيقي
    row.phone = `091-555-${String(1000 + index).slice(-4)}`;
    row.email = `customer${index + 1}@light.example`;
    row.address = `${pick(STREETS, rnd)}، مبنى ${intBetween(1, 90, rnd)}`;
    row.notes = pick(CUSTOMER_NOTES, rnd);
  },

  technicians(row, { rnd, index }) {
    row.name = TECHNICIAN_NAMES[index % TECHNICIAN_NAMES.length];
    row.phone = `092-555-${String(2000 + index).slice(-4)}`;
    row.rating = Math.round((3.4 + rnd() * 1.6) * 10) / 10;
    row.open_tickets = 0; // يُحسب لاحقاً من تذاكر الصيانة الفعلية
    row.notes = "";
  },

  projects(row, { rnd, related }) {
    const customers = related.customers ?? [];
    const technicians = related.technicians ?? [];
    const customer = customers.length ? customers[Math.floor(rnd() * customers.length)] : null;

    row.customer_id = customer?.id ?? "";
    row.technician_id = technicians.length
      ? technicians[Math.floor(rnd() * technicians.length)].id
      : "";

    const capacity = Number(row.capacity_kw) || 10;
    // ألواح 550 واط هي القياس الشائع اليوم
    row.panels_count = Math.max(1, Math.ceil((capacity * 1000) / 550));
    // التخزين يوجد في نحو نصف المشاريع فقط
    row.battery_capacity_kwh = rnd() > 0.5 ? Math.round(capacity * (0.6 + rnd() * 1.2)) : 0;

    const scale = capacity >= 200 ? "محطة" : capacity >= 40 ? "منظومة" : "تركيب";
    const label = customer ? String(customer.company || customer.name) : String(row.location);
    row.project_name = `${scale} ${label} — ${row.location}`;

    // نسبة الإنجاز تتبع الحالة: مشروع نشط منجز، ومشروع جديد لم يبدأ
    const status = String(row.status);
    if (status === "active" || status === "completed" || status === "maintenance") {
      row.completion = 100;
    } else if (status === "in_progress") {
      row.completion = intBetween(20, 92, rnd);
    } else if (status === "stopped") {
      row.completion = intBetween(35, 95, rnd);
    } else {
      row.completion = intBetween(0, 15, rnd);
    }

    row.notes = rnd() > 0.65 ? pick(CUSTOMER_NOTES, rnd) : "";
  },

  systems(row, { rnd, index, related }) {
    const projects = related.projects ?? [];
    const project = projects.length ? projects[index % projects.length] : null;
    row.project_id = project?.id ?? "";

    const capacity = project ? Number(project.capacity_kw) || 10 : Number(row.capacity_kw) || 10;
    row.capacity_kw = capacity;

    const status = String(row.status);
    const factor = powerFactorForStatus(status);
    // ساعة ثابتة (12 ظهراً بتوقيت ليبيا) حتى تبقى بيانات البذرة ثابتة؛
    // التحديث اللحظي في /api/live هو ما يحرّك الأرقام أثناء العرض.
    const sun = daylightFactor(10);
    const weather = 0.78 + rnd() * 0.2;

    row.current_power_kw = Math.round(capacity * sun * factor * weather * 10) / 10;
    row.daily_energy_kwh = Math.round(capacity * 5.4 * factor * weather);
    row.monthly_energy_kwh = Math.round(capacity * 5.4 * 30 * (factor || 0.4) * weather);
    row.total_energy_mwh = Math.round(capacity * 5.4 * 365 * 1.6 * weather) / 1000;
    row.consumption_kwh = Math.round(Number(row.daily_energy_kwh) * (0.45 + rnd() * 0.4));
    row.grid_export_kwh = Math.max(
      0,
      Number(row.daily_energy_kwh) - Number(row.consumption_kwh),
    );
    row.efficiency =
      status === "offline"
        ? 0
        : Math.round((88 + rnd() * 9 - (status === "critical" ? 25 : status === "warning" ? 9 : 0)) * 10) / 10;
    row.temperature = Math.round(
      32 + rnd() * 18 + (status === "critical" ? 20 : status === "warning" ? 9 : 0),
    );

    const kind = String(row.type);
    row.system_name = `${kind === "هجين" ? "منظومة هجينة" : kind === "مستقل" ? "منظومة مستقلة" : "منظومة شبكية"} ${String(row.id).split("-")[1]}`;
  },

  panels(row, { rnd, index, related }) {
    const projects = related.projects ?? [];
    const project = projects.length ? projects[index % projects.length] : null;
    row.project_id = project?.id ?? "";

    const wattage = pick([400, 450, 500, 550, 600, 650], rnd);
    row.wattage = wattage;
    row.panel_model = `${row.manufacturer} ${wattage}W Mono PERC`;

    const projectPanels = project ? Number(project.panels_count) || 20 : 20;
    row.quantity = Math.max(1, Math.round(projectPanels * (0.3 + rnd() * 0.7)));
    row.location_note = `${pick(["السطح الشرقي", "السطح الغربي", "الساحة الأمامية", "المظلة", "الصفّ الشمالي"], rnd)}`;

    const status = String(row.status);
    row.performance =
      status === "faulty"
        ? intBetween(0, 45, rnd)
        : status === "degraded"
          ? intBetween(55, 78, rnd)
          : status === "dirty"
            ? intBetween(70, 88, rnd)
            : intBetween(90, 100, rnd);
  },

  inverters(row, { rnd, index, related }) {
    const projects = related.projects ?? [];
    const project = projects.length ? projects[index % projects.length] : null;
    row.project_id = project?.id ?? "";

    row.serial_number = `SN-${String(row.manufacturer).slice(0, 2).toUpperCase()}${String(1000 + index)}-DEMO`;

    const status = String(row.status);
    row.efficiency =
      status === "offline"
        ? 0
        : Math.round((95 + rnd() * 3.5 - (status === "fault" ? 40 : status === "warning" ? 6 : 0)) * 10) / 10;
    row.temperature = Math.round(
      30 + rnd() * 20 + (status === "fault" ? 28 : status === "warning" ? 12 : 0),
    );
  },

  batteries(row, { rnd, index, related }) {
    const projects = related.projects ?? [];
    // البطاريات موجودة فقط في المشاريع التي لها سعة تخزين
    const withStorage = projects.filter((p) => Number(p.battery_capacity_kwh) > 0);
    const pool = withStorage.length ? withStorage : projects;
    const project = pool.length ? pool[index % pool.length] : null;
    row.project_id = project?.id ?? "";

    row.model = `${row.manufacturer} ${pick(["LVS", "US3000", "LUNA2000", "PowerBox", "HV-48"], rnd)}`;

    const status = String(row.status);
    row.level =
      status === "fault"
        ? intBetween(0, 25, rnd)
        : status === "charging"
          ? intBetween(35, 95, rnd)
          : status === "discharging"
            ? intBetween(25, 80, rnd)
            : intBetween(55, 100, rnd);
    row.health = status === "fault" ? intBetween(40, 72, rnd) : intBetween(82, 100, rnd);
    row.voltage = Math.round((48 + rnd() * 4) * 10) / 10;
    row.current_a =
      status === "charging"
        ? Math.round(rnd() * 60 * 10) / 10
        : status === "discharging"
          ? -Math.round(rnd() * 55 * 10) / 10
          : 0;
    row.temperature = Math.round(22 + rnd() * 14 + (status === "fault" ? 12 : 0));
  },

  maintenance(row, { rnd, index, related }) {
    const projects = related.projects ?? [];
    const technicians = related.technicians ?? [];
    row.project_id = projects.length ? projects[Math.floor(rnd() * projects.length)].id : "";
    row.technician_id = technicians.length
      ? technicians[Math.floor(rnd() * technicians.length)].id
      : "";
    row.title = MAINTENANCE_TITLES[index % MAINTENANCE_TITLES.length];
    row.description = pick(MAINTENANCE_DESCRIPTIONS, rnd);
    row.resolution = String(row.status) === "done" ? "تم تنفيذ الإجراء والتأكد من عودة القراءات إلى معدّلها." : "";

    const offset = Math.floor(rnd() * 40) - 12; // بعض التذاكر مجدولة مستقبلاً
    row.scheduled_date = new Date(ANCHOR + offset * 86400000).toISOString().slice(0, 10);
  },

  alerts(row, { rnd, related }) {
    const projects = related.projects ?? [];
    const systems = related.systems ?? [];
    const project = projects.length ? projects[Math.floor(rnd() * projects.length)] : null;
    row.project_id = project?.id ?? "";

    const projectSystems = systems.filter((s) => s.project_id === project?.id);
    const pool = projectSystems.length ? projectSystems : systems;
    row.system_id = pool.length ? pool[Math.floor(rnd() * pool.length)].id : "";

    const type = String(row.alert_type);
    row.message = pick(ALERT_MESSAGES[type] ?? ["تنبيه آلي من نظام المراقبة."], rnd);

    // الخطورة تتبع نوع التنبيه بدل أن تكون عشوائية
    const criticalTypes = ["توقف النظام", "عطل في العاكس", "ارتفاع درجة الحرارة"];
    const infoTypes = ["انخفاض كفاءة النظام"];
    row.severity = criticalTypes.includes(type)
      ? "حرج"
      : infoTypes.includes(type)
        ? "معلومة"
        : rnd() > 0.45
          ? "تحذير"
          : "معلومة";

    row.is_read = String(row.status) !== "new";
  },
};

// ---------------------------------------------------------------------------
// ترتيب التوليد — الكيان المرجعي قبل من يشير إليه
// ---------------------------------------------------------------------------

function generationOrder(list: readonly EntitySpec[]): EntitySpec[] {
  const byKey = new Map(list.map((e) => [e.key, e]));
  const done = new Set<string>();
  const ordered: EntitySpec[] = [];

  const visit = (entity: EntitySpec, seen: Set<string>) => {
    if (done.has(entity.key) || seen.has(entity.key)) return; // seen يكسر أي دورة مرجعية
    seen.add(entity.key);
    for (const field of entity.fields) {
      if (field.type === "ref" && field.ref) {
        const target = byKey.get(field.ref);
        if (target) visit(target, seen);
      }
    }
    done.add(entity.key);
    ordered.push(entity);
  };

  for (const entity of list) visit(entity, new Set());
  return ordered;
}

// ---------------------------------------------------------------------------
// الواجهة العامة
// ---------------------------------------------------------------------------

export function generateEntity(
  entity: EntitySpec,
  related: Record<string, RecordRow[]>,
): RecordRow[] {
  const rnd = mulberry32(entity.seed.randomSeed);
  const rows: RecordRow[] = [];

  for (let i = 0; i < entity.seed.count; i++) {
    const createdAt = new Date(ANCHOR - Math.floor(rnd() * 400 * 86400000));
    const updatedAt = new Date(
      Math.min(ANCHOR, createdAt.getTime() + Math.floor(rnd() * 30 * 86400000)),
    );

    const row: RecordRow = {
      id: `${entity.idPrefix}-${1000 + i}`,
      status: pickStatus(entity, rnd),
      created_at: createdAt.toISOString(),
      updated_at: updatedAt.toISOString(),
      ai: null,
    };

    for (const field of entity.fields) {
      row[field.name] = valueForField(field, rnd);
    }

    REFINERS[entity.key]?.(row, { rnd, index: i, related });
    rows.push(row);
  }

  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** يولّد كل الكيانات مرتّبة حسب التبعية، ثم يحسب الحقول عبر-الكيانات */
export function generateAll(): Record<string, RecordRow[]> {
  const data: Record<string, RecordRow[]> = {};
  for (const entity of generationOrder(entities)) {
    data[entity.key] = generateEntity(entity, data);
  }

  // قدرة الأنظمة تُقسَّم على أنظمة المشروع الواحد بدل أن يأخذ كل نظام قدرة
  // المشروع كاملة. بدون هذه الخطوة يصبح مجموع قدرات الأنظمة أكبر من القدرة
  // المركبة فعلياً، فيقرأ المدير رقمين متناقضين في شاشتين — وهو نوع الخطأ
  // الذي يُكتشف في اجتماع لا في اختبار.
  const byProject = new Map<string, RecordRow[]>();
  for (const system of data.systems ?? []) {
    const key = String(system.project_id);
    const list = byProject.get(key);
    if (list) list.push(system);
    else byProject.set(key, [system]);
  }
  for (const [projectId, list] of byProject) {
    const project = (data.projects ?? []).find((p) => String(p.id) === projectId);
    if (!project || list.length === 0) continue;
    const share = Number(project.capacity_kw ?? 0) / list.length;
    for (const system of list) {
      const previous = Number(system.capacity_kw) || share || 1;
      const ratio = share / previous;
      system.capacity_kw = Math.round(share * 10) / 10;
      // الطاقة تتبع القدرة: نُعيد قياس كل حقل مشتق بنفس النسبة
      for (const field of [
        "current_power_kw",
        "daily_energy_kwh",
        "monthly_energy_kwh",
        "consumption_kwh",
        "grid_export_kwh",
      ]) {
        system[field] = Math.round(Number(system[field] ?? 0) * ratio);
      }
      system.total_energy_mwh = Math.round(Number(system.total_energy_mwh ?? 0) * ratio * 10) / 10;
    }
  }

  // عبء الفنيين يُحسب من تذاكر الصيانة الفعلية، لا من رقم عشوائي —
  // وإلا ظهر فنيّ بعشر تذاكر مفتوحة وصفحته خالية.
  const open = new Set(["new", "in_progress", "scheduled"]);
  for (const tech of data.technicians ?? []) {
    tech.open_tickets = (data.maintenance ?? []).filter(
      (t) => t.technician_id === tech.id && open.has(String(t.status)),
    ).length;
  }

  return data;
}

/** معرّف جديد لسجل يُنشئه المستخدم أثناء العرض */
export function nextId(existing: RecordRow[], entity: EntitySpec): string {
  const numbers = existing
    .map((r) => Number.parseInt(String(r.id).split("-")[1] ?? "", 10))
    .filter((n) => Number.isFinite(n));
  const max = numbers.length ? Math.max(...numbers) : 999;
  return `${entity.idPrefix}-${max + 1}`;
}

export { daylightFactor, powerFactorForStatus, mulberry32 };
