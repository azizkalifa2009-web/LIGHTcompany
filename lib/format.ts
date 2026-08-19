// ============================================================================
// التنسيق — مكان واحد لكل الأرقام والتواريخ
// ----------------------------------------------------------------------------
// نستخدم Intl بدل تنسيق يدوي: الفواصل والتقويم واتجاه الأرقام تأتي صحيحة
// تلقائياً حسب لغة التطبيق المعرّفة في app.spec.ts.
//
// ملاحظة مقصودة: نستخدم الأرقام اللاتينية (١٢٣ مقابل 123) عبر latn لأن
// لوحات تحكّم التشغيل تُقرأ بالمقارنة السريعة، والأرقام اللاتينية أوسع
// ألفة في هذا السياق الهندسي. غيّر `NUM_LOCALE` أدناه لو أردت العكس.
// ============================================================================

import { spec } from "@/app.spec";
import type { FieldSpec } from "@/lib/spec";

const NUM_LOCALE = `${spec.app.locale}-u-nu-latn`;

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(NUM_LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(NUM_LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(NUM_LOCALE, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

/** "منذ ٣ أيام" — أوضح من تاريخ كامل في قوائم التنبيهات */
export function formatRelative(iso: string, nowMs: number): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "—";
  const diffMinutes = Math.round((d - nowMs) / 60000);
  const rtf = new Intl.RelativeTimeFormat(spec.app.locale, { numeric: "auto" });
  const abs = Math.abs(diffMinutes);
  if (abs < 60) return rtf.format(diffMinutes, "minute");
  if (abs < 60 * 24) return rtf.format(Math.round(diffMinutes / 60), "hour");
  if (abs < 60 * 24 * 30) return rtf.format(Math.round(diffMinutes / 1440), "day");
  return formatDate(iso);
}

/**
 * يعرض قيمة حقل بحسب نوعها — يمنع ظهور undefined أو [object Object] في الجدول.
 * refLabel يحوّل معرّف العلاقة إلى الاسم المفهوم للمستخدم.
 */
export function formatValue(
  value: unknown,
  field: FieldSpec,
  refLabel?: string,
): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (field.type) {
    case "number":
      return formatNumber(Number(value), field.decimals ?? 0) + (field.suffix ?? "");
    case "date":
      return formatDate(String(value));
    case "boolean":
      return value ? "نعم" : "لا";
    case "ref":
      return refLabel || String(value);
    default:
      return String(value) + (field.suffix ?? "");
  }
}

/** قيمة CSV آمنة: يمنع صيغة تُنفَّذ عند فتح الملف في Excel */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  // خلية تبدأ بـ = أو + أو - أو @ تُفسَّر كصيغة في Excel — نكسرها بمسافة مسبقة
  if (/^[=+\-@\t\r]/.test(s)) s = ` ${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))];
  // BOM حتى يفتح Excel النص العربي بترميز صحيح بدل رموز مشوّهة
  return "﻿" + lines.join("\r\n");
}
