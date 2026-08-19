// ============================================================================
// عقد المواصفة (App Spec) — تعريف الأشكال فقط، بلا أي بيانات مشروع
// ----------------------------------------------------------------------------
// امتداد عن نسخة الورشة: بدل سجلّ واحد، سجلّ التطبيق هنا *سجلّ كيانات*.
// نظام إدارة الطاقة الشمسية يتتبّع مشاريع وأنظمة وألواحاً وعاكسات وبطاريات
// وعملاء وفنيين وتذاكر صيانة وتنبيهات — عشرة كيانات لا كياناً واحداً.
//
// المبدأ لم يتغيّر: ملف app.spec.ts واحد يقود الجدول والنموذج والفلاتر
// والتحقق والـ API والبيانات الاصطناعية والمؤشرات. تعديل حقل هناك يسري
// على كل هذه المواضع تلقائياً.
//
// لا تعدّل هذا الملف — عدّل app.spec.ts.
// ============================================================================

export type FieldType =
  | "text"
  | "longtext"
  | "enum"
  | "number"
  | "date"
  | "boolean"
  | "ref"; // مرجع إلى كيان آخر (علاقة)

/** ألوان دلالية لا ألوان مباشرة — لتتغيّر الهوية من مكان واحد */
export type Tone = "info" | "warn" | "good" | "bad" | "muted" | "brand";

export interface FieldSpec {
  /** اسم الحقل في البيانات وفي الـ API — إنجليزي، snake_case */
  name: string;
  type: FieldType;
  /** التسمية الظاهرة للمستخدم */
  label: string;
  /** القيم المسموحة — مطلوبة عندما يكون النوع enum */
  options?: readonly string[];
  /** مفتاح الكيان المرجعي — مطلوب عندما يكون النوع ref */
  ref?: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  /**
   * انحياز توليد البيانات الاصطناعية نحو القيم الصغيرة: القيمة = min + rnd^skew × (max-min).
   * 1 توزيع منتظم، والقيم الأكبر تعني ندرة أكبر للقيم الكبيرة — وهو الواقع في
   * قدرات المشاريع: مئات التركيبات المنزلية الصغيرة مقابل محطة واحدة كبيرة.
   */
  skew?: number;
  /** يظهر كعمود في الجدول */
  inTable?: boolean;
  /** يظهر كفلتر فوق الجدول (enum و ref فقط) */
  filter?: boolean;
  /** يُعرض كشارة ملوّنة بدل نص عادي */
  badge?: boolean;
  /** لاحقة تُعرض بعد القيمة: kW أو % أو °م */
  suffix?: string;
  /** عدد المنازل العشرية عند العرض وعند التوليد */
  decimals?: number;
  /** نص مساعدة أسفل الحقل في النموذج */
  help?: string;
  /** يُولَّد آلياً ولا يظهر في نموذج الإدخال */
  computed?: boolean;
  /** يُعرض كشريط تقدّم بدل رقم */
  progress?: boolean;
  /** خريطة قيمة إلى نغمة لونية، للحقول من نوع enum ذات badge */
  tones?: Record<string, Tone>;
}

export interface StatusValue {
  value: string;
  label: string;
  tone: Tone;
  /** وزن نسبي في توليد البيانات الاصطناعية — الافتراضي 1 (توزيع متساوٍ) */
  weight?: number;
}

export interface StatusSpec {
  label: string;
  values: readonly StatusValue[];
  /** الحالة التي يبدأ بها أي سجل جديد */
  initial: string;
}

export type MetricKind = "count" | "sum" | "avg" | "percent" | "max";

export interface MetricSpec {
  key: string;
  label: string;
  kind: MetricKind;
  /** مطلوب مع sum و avg و max */
  field?: string;
  /** شرط المطابقة: اسم الحقل إلى القيم المقبولة */
  where?: Record<string, readonly string[] | undefined>;
  /** لاحقة تُعرض بعد الرقم */
  suffix?: string;
  /** أيقونة البطاقة */
  icon?: string;
  /** اتجاه تقديري يُعرض كشارة — بيانات عرض توضيحي، ليست محسوبة من سلسلة زمنية */
  trend?: string;
  /** عدد المنازل العشرية عند العرض */
  decimals?: number;
  /** معامل قسمة يُطبَّق على الناتج، مثلاً 1000 لتحويل kW إلى MW */
  divideBy?: number;
}

export interface EntitySpec {
  /** المفتاح في المسار والـ API — جمع إنجليزي: projects أو inverters */
  key: string;
  /** مفرد إنجليزي — يُستخدم في الرسائل وأسماء الجداول */
  singular: string;
  label: string;
  labelPlural: string;
  /** مسار الصفحة */
  route: string;
  /** أيقونة القائمة الجانبية */
  icon: string;
  /** بادئة المعرّف مثل PRJ-1001 */
  idPrefix: string;
  /** الحقل الذي يُعرض كاسم السجل في القوائم والمراجع */
  titleField: string;
  /** صلاحية المشاهدة المطلوبة */
  viewPerm: string;
  /** صلاحية الإضافة والتعديل والحذف */
  managePerm: string;
  /** وصف قصير يظهر أعلى الصفحة */
  description: string;
  fields: readonly FieldSpec[];
  status?: StatusSpec;
  metrics?: readonly MetricSpec[];
  seed: { count: number; randomSeed: number };
}

export interface AiOutputSpec {
  name: string;
  label: string;
  type: "text" | "enum" | "number";
  options?: readonly string[];
}

export interface AiSpec {
  feature: "classify" | "summarize" | "draft" | "extract" | "flag";
  label: string;
  description: string;
  /** الكيان الذي تعمل عليه الميزة */
  entity: string;
  /** الحقول التي تُرسل إلى النموذج — كل ما عداها لا يغادر التطبيق */
  inputFields: readonly string[];
  outputs: readonly AiOutputSpec[];
}

export interface NavItem {
  name: string;
  route: string;
  icon: string;
  /** الصلاحية المطلوبة لرؤية العنصر — الخادم يتحقق منها أيضاً */
  perm: string;
}

export interface AppSpec {
  app: {
    name: string;
    nameEn: string;
    locale: string;
    dir: "rtl" | "ltr";
    slogan: string;
    company: string;
  };
  brand: {
    primary: string;
    secondary: string;
    accent: string;
  };
  nav: readonly NavItem[];
  entities: readonly EntitySpec[];
  ai: AiSpec;
}

// ---------------------------------------------------------------------------
// شكل السجل الواحد
// ---------------------------------------------------------------------------

export interface RecordRow {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  /** مخرجات الذكاء الاصطناعي إن وُجدت — دائماً معلّمة كمولّدة آلياً */
  ai?: Record<string, string | number> | null;
  [field: string]: unknown;
}

// ---------------------------------------------------------------------------
// دوال مساعدة — مكان واحد لكل اشتقاق من المواصفة
// ---------------------------------------------------------------------------

export function fieldByName(entity: EntitySpec, name: string): FieldSpec | undefined {
  return entity.fields.find((f) => f.name === name);
}

/** أعمدة الجدول بالترتيب المعرّف في المواصفة */
export function tableFields(entity: EntitySpec): FieldSpec[] {
  return entity.fields.filter((f) => f.inTable);
}

/** الحقول التي تُبنى منها الفلاتر — القوائم الثابتة والمراجع فقط */
export function filterFields(entity: EntitySpec): FieldSpec[] {
  return entity.fields.filter((f) => f.filter && (f.type === "enum" || f.type === "ref"));
}

/** حقول نموذج الإنشاء — المحسوبة والحالة تُدار خارج النموذج */
export function formFields(entity: EntitySpec): FieldSpec[] {
  return entity.fields.filter((f) => !f.computed && f.name !== "status");
}

export function statusValue(entity: EntitySpec, value: string): StatusValue {
  const found = entity.status?.values.find((s) => s.value === value);
  return found ?? { value, label: value || "—", tone: "muted" };
}

/** نغمة قيمة enum تحمل badge — من خريطة tones في المواصفة */
export function fieldTone(field: FieldSpec, value: unknown): Tone {
  return field.tones?.[String(value)] ?? "muted";
}

/** تحويل النغمة الدلالية إلى أصناف Tailwind — مكان واحد لتغيير الألوان */
export function toneClasses(tone: Tone): string {
  switch (tone) {
    case "good":
      return "border-good/25 bg-good/10 text-good";
    case "warn":
      return "border-warn/25 bg-warn/10 text-warn";
    case "bad":
      return "border-bad/25 bg-bad/10 text-bad";
    case "info":
      return "border-info/25 bg-info/10 text-info";
    case "brand":
      return "border-brand/40 bg-brand/15 text-brand-ink";
    default:
      return "border-border bg-inset text-muted";
  }
}

/** لون خام للنغمة — للرسوم البيانية والخرائط حيث لا تصلح أصناف Tailwind */
export function toneColor(tone: Tone): string {
  switch (tone) {
    case "good":
      return "var(--good)";
    case "warn":
      return "var(--warn)";
    case "bad":
      return "var(--bad)";
    case "info":
      return "var(--info)";
    case "brand":
      return "var(--brand)";
    default:
      return "var(--mute)";
  }
}

function matchesWhere(
  row: RecordRow,
  where?: Record<string, readonly string[] | undefined>,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(
    ([field, allowed]) => !allowed || allowed.includes(String(row[field] ?? "")),
  );
}

export interface MetricResult {
  key: string;
  label: string;
  value: number;
  display: string;
  suffix: string;
  icon: string;
  trend: string;
  /** عدد السجلات التي شاركت في الحساب — يجعل الرقم قابلاً للتفسير */
  basis: number;
  total: number;
}

/**
 * يحسب المؤشرات من المواصفة مباشرة.
 * الحساب في مكان واحد حتى تعطي الواجهة والـ API نفس الرقم دائماً.
 */
export function computeMetrics(
  rows: RecordRow[],
  metrics: readonly MetricSpec[],
  locale = "ar",
): MetricResult[] {
  return metrics.map((m) => {
    const matching = rows.filter((r) => matchesWhere(r, m.where));
    let value = 0;
    let suffix = m.suffix ?? "";

    if (m.kind === "count") {
      value = matching.length;
    } else if (m.kind === "percent") {
      value = rows.length === 0 ? 0 : (matching.length / rows.length) * 100;
      suffix = suffix || "%";
    } else if (m.field) {
      const numbers = matching
        .map((r) => Number(r[m.field as string]))
        .filter((n) => Number.isFinite(n));
      const total = numbers.reduce((a, b) => a + b, 0);
      if (m.kind === "sum") value = total;
      else if (m.kind === "max") value = numbers.length ? Math.max(...numbers) : 0;
      else value = numbers.length === 0 ? 0 : total / numbers.length;
    }

    if (m.divideBy) value = value / m.divideBy;
    const decimals = m.decimals ?? 0;
    value = Math.round(value * 10 ** decimals) / 10 ** decimals;

    return {
      key: m.key,
      label: m.label,
      value,
      display: new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(value),
      suffix,
      icon: m.icon ?? "activity",
      trend: m.trend ?? "",
      basis: matching.length,
      total: rows.length,
    };
  });
}
