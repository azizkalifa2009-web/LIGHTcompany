// ============================================================================
// الرسوم البيانية — SVG مكتوب يدوياً
// ----------------------------------------------------------------------------
// مكتبة رسوم تعني نحو ٢٠٠ كيلوبايت وواجهة برمجية جديدة تُتعلَّم، مقابل خط
// ومنطقة وحلقة. المكوّنات هنا أقصر من صفحة التوثيق التي كنا سنقرأها
// (القرار A9).
//
// كلها مكوّنات خادم: لا حالة ولا تفاعل يحتاج JavaScript. التلميحات تعتمد
// على <title> داخل SVG، فتعمل بلا أي شيفرة عميل وتُقرأ بقارئ الشاشة أيضاً.
//
// الألوان من متغيّرات CSS، فتتبدّل مع الوضع الداكن تلقائياً.
// ============================================================================

import { formatNumber } from "@/lib/format";

interface Point {
  label: string;
  production: number;
  consumption: number;
}

const W = 760;
const H = 240;
const PAD = { top: 16, right: 14, bottom: 26, left: 46 };

function scaleY(value: number, max: number): number {
  const usable = H - PAD.top - PAD.bottom;
  if (max <= 0) return H - PAD.bottom;
  return H - PAD.bottom - (value / max) * usable;
}

function scaleX(index: number, count: number): number {
  const usable = W - PAD.left - PAD.right;
  if (count <= 1) return PAD.left + usable / 2;
  return PAD.left + (index / (count - 1)) * usable;
}

/** خط شبكة أفقي مع تسمية — أربعة مستويات تكفي للقراءة بلا ازدحام */
function GridLines({ max }: { max: number }) {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g>
      {steps.map((step) => {
        const y = scaleY(max * step, max);
        return (
          <g key={step}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y}
              y2={y}
              stroke="var(--hairline)"
              strokeWidth={1}
              strokeDasharray={step === 0 ? undefined : "3 4"}
            />
            <text
              x={W - PAD.right + 4}
              y={y + 3.5}
              fontSize={10}
              fill="var(--mute)"
              textAnchor="start"
            >
              {formatNumber(Math.round(max * step))}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ points }: { points: Point[] }) {
  // نعرض ٦ تسميات كحد أقصى، وإلا تتداخل على شاشة الجوال
  const stride = Math.max(1, Math.ceil(points.length / 6));
  return (
    <g>
      {points.map((p, i) =>
        i % stride === 0 || i === points.length - 1 ? (
          <text
            key={p.label + i}
            x={scaleX(i, points.length)}
            y={H - 8}
            fontSize={10}
            fill="var(--mute)"
            textAnchor="middle"
          >
            {p.label}
          </text>
        ) : null,
      )}
    </g>
  );
}

function ChartFrame({
  children,
  ariaLabel,
}: {
  children: React.ReactNode;
  ariaLabel: string;
}) {
  // الاتجاه على الغلاف لا على <svg>: عنصر SVG لا يقبل خاصية dir في React.
  // الرسم لاتيني الاتجاه دائماً — محور الزمن يُقرأ من اليسار لليمين حتى في
  // واجهة RTL، وهو العُرف في لوحات المراقبة الهندسية.
  return (
    <div dir="ltr" className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        role="img"
        aria-label={ariaLabel}
        className="max-w-full"
      >
        {children}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// رسم خطّي: الإنتاج مقابل الاستهلاك
// ---------------------------------------------------------------------------

export function LineChart({
  points,
  showConsumption = true,
}: {
  points: Point[];
  showConsumption?: boolean;
}) {
  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">لا توجد قراءات لهذه الفترة.</p>;
  }

  const max =
    Math.max(
      1,
      ...points.map((p) => (showConsumption ? Math.max(p.production, p.consumption) : p.production)),
    ) * 1.1;

  const line = (key: "production" | "consumption") =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"}${scaleX(i, points.length)} ${scaleY(p[key], max)}`)
      .join(" ");

  const area = `${line("production")} L${scaleX(points.length - 1, points.length)} ${H - PAD.bottom} L${PAD.left} ${H - PAD.bottom} Z`;

  return (
    <ChartFrame ariaLabel="منحنى إنتاج الطاقة مقابل الاستهلاك">
      <defs>
        <linearGradient id="prodFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <GridLines max={max} />
      <path d={area} fill="url(#prodFill)" />
      <path d={line("production")} fill="none" stroke="var(--brand)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {showConsumption ? (
        <path
          d={line("consumption")}
          fill="none"
          stroke="var(--info)"
          strokeWidth={2}
          strokeDasharray="5 4"
          strokeLinejoin="round"
        />
      ) : null}

      {points.map((p, i) => (
        <g key={p.label + i}>
          <circle
            cx={scaleX(i, points.length)}
            cy={scaleY(p.production, max)}
            r={points.length > 20 ? 0 : 3}
            fill="var(--canvas)"
            stroke="var(--brand)"
            strokeWidth={2}
          />
          {/* منطقة التقاط شفافة عريضة: التلميح يظهر بلا حاجة لإصابة النقطة */}
          <rect
            x={scaleX(i, points.length) - 8}
            y={PAD.top}
            width={16}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
          >
            <title>
              {`${p.label} — إنتاج ${formatNumber(p.production)} kWh${showConsumption ? ` · استهلاك ${formatNumber(p.consumption)} kWh` : ""}`}
            </title>
          </rect>
        </g>
      ))}

      <XLabels points={points} />
    </ChartFrame>
  );
}

// ---------------------------------------------------------------------------
// رسم مساحي للاستهلاك
// ---------------------------------------------------------------------------

export function AreaChart({ points }: { points: Point[] }) {
  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">لا توجد قراءات لهذه الفترة.</p>;
  }
  const max = Math.max(1, ...points.map((p) => p.consumption)) * 1.15;
  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${scaleX(i, points.length)} ${scaleY(p.consumption, max)}`)
    .join(" ");
  const area = `${line} L${scaleX(points.length - 1, points.length)} ${H - PAD.bottom} L${PAD.left} ${H - PAD.bottom} Z`;

  return (
    <ChartFrame ariaLabel="منحنى استهلاك الطاقة">
      <defs>
        <linearGradient id="consFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--info)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <GridLines max={max} />
      <path d={area} fill="url(#consFill)" />
      <path d={line} fill="none" stroke="var(--info)" strokeWidth={2.5} strokeLinejoin="round" />
      {points.map((p, i) => (
        <rect
          key={p.label + i}
          x={scaleX(i, points.length) - 8}
          y={PAD.top}
          width={16}
          height={H - PAD.top - PAD.bottom}
          fill="transparent"
        >
          <title>{`${p.label} — استهلاك ${formatNumber(p.consumption)} kWh`}</title>
        </rect>
      ))}
      <XLabels points={points} />
    </ChartFrame>
  );
}

// ---------------------------------------------------------------------------
// حلقة: توزيع حالات المشاريع
// ---------------------------------------------------------------------------

export interface Slice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({ slices, centerLabel }: { slices: Slice[]; centerLabel?: string }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) {
    return <p className="py-10 text-center text-sm text-muted">لا توجد بيانات لعرضها.</p>;
  }

  const size = 200;
  const radius = 78;
  const stroke = 26;
  const circumference = 2 * Math.PI * radius;

  // الإزاحات تُحسب قبل الرسم لا أثناءه: تعديل متغيّر داخل map يجعل الرسم
  // غير نقي، وتتغيّر النتيجة لو أعاد React الرسم جزئياً.
  const arcs = slices.reduce<{ slice: Slice; dash: number; offset: number }[]>(
    (acc, slice) => {
      const dash = (slice.value / total) * circumference;
      const offset = acc.length === 0 ? 0 : acc[acc.length - 1].offset + acc[acc.length - 1].dash;
      acc.push({ slice, dash, offset });
      return acc;
    },
    [],
  );

  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="توزيع حالات المشاريع">
        <g transform={`translate(${size / 2}, ${size / 2}) rotate(-90)`}>
          {arcs.map(({ slice, dash, offset }) => (
            <circle
              key={slice.label}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            >
              <title>{`${slice.label}: ${formatNumber(slice.value)} (${Math.round((slice.value / total) * 100)}%)`}</title>
            </circle>
          ))}
        </g>
        <text
          x={size / 2}
          y={size / 2 - 4}
          textAnchor="middle"
          fontSize={26}
          fontWeight={600}
          fill="var(--ink)"
        >
          {formatNumber(total)}
        </text>
        <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fontSize={11} fill="var(--mute)">
          {centerLabel ?? "الإجمالي"}
        </text>
      </svg>

      <ul className="flex min-w-40 flex-col gap-1.5">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-center gap-2 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: slice.color }}
              aria-hidden="true"
            />
            <span className="flex-1 text-body">{slice.label}</span>
            <span className="tabular font-medium text-text">{formatNumber(slice.value)}</span>
            <span className="tabular w-9 text-end text-xs text-muted">
              {Math.round((slice.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// أعمدة أفقية — للترتيب حسب المدينة أو المصنّع
// ---------------------------------------------------------------------------

export function BarList({
  items,
  unit = "",
}: {
  items: { label: string; value: number }[];
  unit?: string;
}) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">لا توجد بيانات لعرضها.</p>;
  }
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 truncate text-body" title={item.label}>
            {item.label}
          </span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-inset">
            <span
              className="block h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, background: "var(--brand)" }}
            />
          </span>
          <span className="tabular w-20 shrink-0 text-end font-medium text-text">
            {formatNumber(item.value)}
            {unit}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// خط مصغّر للمراقبة اللحظية
// ---------------------------------------------------------------------------

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="h-10" />;
  const max = Math.max(...values, 1);
  const w = 240;
  const h = 40;
  const path = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i / (values.length - 1)) * w} ${h - (v / max) * (h - 4) - 2}`)
    .join(" ");

  return (
    <div dir="ltr" className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} aria-hidden="true" className="max-w-full">
        <path d={`${path} L${w} ${h} L0 ${h} Z`} fill="var(--brand)" opacity={0.12} />
        <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  );
}
