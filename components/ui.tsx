// ============================================================================
// مكوّنات الواجهة الأساسية
// ----------------------------------------------------------------------------
// مجموعة صغيرة تكفي التطبيق كله. لا مكتبة واجهة خارجية: كل سطر هنا مقروء
// وقابل للتعديل (القرار A7).
//
// قواعد الشكل مقفلة ومتّسقة:
//   نصف القطر: الأزرار والمدخلات 8px · البطاقات 12px · الشارات دائرية
//   الظل:      shadow-card فقط
//   اللون:     من متغيّرات globals.css حصراً، لا لون مكتوب داخل مكوّن
// ============================================================================

import type { ReactNode } from "react";
import Icon from "@/components/Icon";
import { toneClasses, type Tone } from "@/lib/spec";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-text sm:text-2xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-body">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={`rounded-[12px] border border-border bg-surface shadow-card ${padded ? "p-4" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** بطاقة مؤشر: التسمية صغيرة، والرقم كبير ومصطف رأسياً */
export function StatCard({
  label,
  value,
  suffix = "",
  hint,
  icon = "activity",
  trend,
}: {
  label: string;
  value: string;
  suffix?: string;
  hint?: string;
  icon?: string;
  trend?: string;
}) {
  return (
    <Card className="rise">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/15 text-brand-ink">
          <Icon name={icon} size={16} />
        </span>
      </div>
      <p className="tabular mt-3 text-2xl font-semibold tracking-tight text-text">
        {value}
        <span className="text-sm font-normal text-muted">{suffix}</span>
      </p>
      <div className="mt-1 flex items-center gap-2">
        {trend ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-good/25 bg-good/10 px-1.5 py-0.5 text-[11px] font-medium text-good">
            <Icon name="trend" size={11} />
            {trend}
          </span>
        ) : null}
        {hint ? <p className="truncate text-xs text-muted">{hint}</p> : null}
      </div>
    </Card>
  );
}

export function Badge({
  label,
  tone = "muted",
  icon,
}: {
  label: string;
  tone?: Tone;
  icon?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${toneClasses(tone)}`}
    >
      {icon ? <Icon name={icon} size={11} /> : null}
      {label}
    </span>
  );
}

type ButtonVariant = "primary" | "ghost" | "danger" | "quiet";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-brand text-brand-contrast hover:brightness-105 active:translate-y-px font-semibold",
  ghost: "border border-border bg-surface text-text hover:bg-inset active:translate-y-px",
  danger: "border border-bad/30 bg-bad/10 text-bad hover:bg-bad/15 active:translate-y-px",
  quiet: "text-body hover:bg-inset hover:text-text",
};

export function Button({
  children,
  variant = "primary",
  type = "button",
  icon,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: string;
}) {
  return (
    <button
      type={type}
      {...rest}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
    >
      {icon ? <Icon name={icon} size={15} /> : null}
      {children}
    </button>
  );
}

const INPUT_BASE =
  "h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text placeholder:text-muted transition focus:border-brand";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return <input {...rest} className={`${INPUT_BASE} ${className}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", children, ...rest } = props;
  return (
    <select {...rest} className={`${INPUT_BASE} ${className}`}>
      {children}
    </select>
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return (
    <textarea
      {...rest}
      className={`min-h-[88px] w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted transition focus:border-brand ${className}`}
    />
  );
}

/** حقل نموذج: التسمية مرتبطة بالمدخل دائماً — أساس إمكانية الوصول */
export function Field({
  id,
  label,
  error,
  help,
  required,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  help?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
        {required ? <span className="text-bad"> *</span> : null}
      </label>
      {children}
      {help && !error ? <p className="text-xs text-muted">{help}</p> : null}
      {error ? (
        <p className="text-xs font-medium text-bad" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** الحالة الفارغة — أكثر ما يُنسى، وأول ما يلاحظه المستخدم */
export function EmptyState({
  title,
  hint,
  action,
  icon = "search",
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-border bg-inset px-6 py-12 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-surface text-muted">
        <Icon name={icon} size={20} />
      </span>
      <p className="font-medium text-text">{title}</p>
      {hint ? <p className="max-w-sm text-sm text-body">{hint}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  icon?: string;
}) {
  return (
    <div
      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${toneClasses(tone)}`}
      role={tone === "bad" ? "alert" : undefined}
    >
      {icon ? <Icon name={icon} size={15} className="mt-0.5 shrink-0" /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** هيكل تحميل — يأخذ شكل المحتوى القادم بدل دوّارة عامة */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-inset ${className}`} />;
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="border-b border-border bg-inset px-4 py-2.5">
        <Skeleton className="h-3 w-40" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-4 px-4 py-3">
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton key={c} className={`h-3 ${c === 0 ? "w-40" : "w-20"}`} />
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}

/** شريط تقدّم — يُستخدم لنسبة الإنجاز ومستوى الشحن وأداء الألواح */
export function ProgressBar({ value, tone }: { value: number; tone?: Tone }) {
  const clamped = Math.max(0, Math.min(100, value));
  const auto: Tone = clamped >= 75 ? "good" : clamped >= 40 ? "warn" : "bad";
  const color = tone ?? auto;
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-inset"
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${clamped}%`,
            background:
              color === "good"
                ? "var(--good)"
                : color === "warn"
                  ? "var(--warn)"
                  : color === "bad"
                    ? "var(--bad)"
                    : "var(--brand)",
          }}
        />
      </div>
      <span className="tabular text-xs text-body">{Math.round(clamped)}%</span>
    </div>
  );
}

/** شارة "مولَّد بالذكاء الاصطناعي" — المستخدم يجب أن يعرف ما لا يُوثق به كلياً */
export function AiTag({ note }: { note?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand-ink">
      <Icon name="sparkles" size={11} />
      اقتراح آلي — راجعه
      {note ? <span className="text-muted">· {note}</span> : null}
    </span>
  );
}
