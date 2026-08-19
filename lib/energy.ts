// ============================================================================
// نموذج الطاقة — السلاسل الزمنية والقراءات اللحظية
// ----------------------------------------------------------------------------
// هذا هو الملف الذي سيُستبدل عند وصول الأجهزة الحقيقية.
//
// اليوم: يُشتق كل رقم من قدرة الأنظمة المسجّلة في المخزن، عبر منحنى شمس
// جيبي ومعامل طقس حتمي. لا أرقام مكتوبة يدوياً، ولذلك تتغيّر الرسوم
// تلقائياً عندما يضيف المستخدم مشروعاً جديداً.
//
// غداً: استبدل readingsFor و liveSnapshot بنداء إلى مسجّل البيانات أو عدّاد
// Modbus أو واجهة المصنّع. شكل الخرج هو العقد، وبقية التطبيق لا يتغيّر:
//   { label, production, consumption }[]   للرسوم
//   LiveSnapshot                            للمراقبة اللحظية
// ============================================================================

import type { RecordRow } from "@/lib/spec";
import { daylightFactor, mulberry32, powerFactorForStatus } from "@/lib/synthetic";

export type Period = "today" | "week" | "month" | "year";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "اليوم" },
  { key: "week", label: "هذا الأسبوع" },
  { key: "month", label: "هذا الشهر" },
  { key: "year", label: "هذه السنة" },
];

export interface SeriesPoint {
  label: string;
  /** الإنتاج بالكيلوواط-ساعة */
  production: number;
  /** الاستهلاك بالكيلوواط-ساعة */
  consumption: number;
}

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** موسمية الإشعاع الشمسي في ليبيا: الصيف أعلى من الشتاء بنحو الثلث */
function seasonFactor(month: number): number {
  return 0.74 + 0.26 * Math.sin(((month - 2) / 12) * 2 * Math.PI);
}

/** إجمالي القدرة الفعّالة: الأنظمة المتوقفة لا تدخل الحساب */
export function effectiveCapacityKw(systems: RecordRow[]): number {
  return systems.reduce(
    (sum, s) => sum + Number(s.capacity_kw ?? 0) * powerFactorForStatus(String(s.status)),
    0,
  );
}

/**
 * سلسلة زمنية للفترة المطلوبة.
 * nowMs يُمرَّر من المستدعي بدل Date.now() داخل الدالة، حتى يعطي الخادم
 * والمتصفح نفس الرسم ولا يحدث اختلاف في الترطيب (hydration).
 */
export function energySeries(
  systems: RecordRow[],
  period: Period,
  nowMs: number,
): SeriesPoint[] {
  const capacity = effectiveCapacityKw(systems);
  const now = new Date(nowMs);
  const rnd = mulberry32(Math.floor(nowMs / 3600000) + period.length);
  const points: SeriesPoint[] = [];

  if (period === "today") {
    const currentHour = now.getUTCHours();
    for (let h = 0; h < 24; h++) {
      const sun = daylightFactor(h);
      const weather = 0.82 + rnd() * 0.18;
      // الساعات القادمة لم تحدث بعد — نتركها صفراً بدل توقّعها
      const production = h <= currentHour ? capacity * sun * weather : 0;
      const load = 0.28 + 0.42 * Math.max(0, Math.sin(((h + 4) / 24) * 2 * Math.PI));
      points.push({
        label: `${String(h).padStart(2, "0")}:00`,
        production: Math.round(production),
        consumption: h <= currentHour ? Math.round(capacity * load * 0.55) : 0,
      });
    }
    return points;
  }

  if (period === "week") {
    for (let d = 6; d >= 0; d--) {
      const day = new Date(nowMs - d * 86400000);
      const weather = 0.78 + rnd() * 0.22;
      const season = seasonFactor(day.getUTCMonth());
      const production = capacity * 5.4 * season * weather;
      points.push({
        label: WEEKDAYS[day.getUTCDay()],
        production: Math.round(production),
        consumption: Math.round(production * (0.5 + rnd() * 0.3)),
      });
    }
    return points;
  }

  if (period === "month") {
    for (let d = 29; d >= 0; d--) {
      const day = new Date(nowMs - d * 86400000);
      const weather = 0.72 + rnd() * 0.28;
      const season = seasonFactor(day.getUTCMonth());
      const production = capacity * 5.4 * season * weather;
      points.push({
        label: `${day.getUTCDate()}`,
        production: Math.round(production),
        consumption: Math.round(production * (0.48 + rnd() * 0.34)),
      });
    }
    return points;
  }

  const thisMonth = now.getUTCMonth();
  for (let m = 0; m < 12; m++) {
    const days = m <= thisMonth ? 30 : 0; // الأشهر القادمة فارغة
    const weather = 0.8 + rnd() * 0.16;
    const production = capacity * 5.4 * seasonFactor(m) * weather * days;
    points.push({
      label: MONTHS[m],
      production: Math.round(production),
      consumption: Math.round(production * (0.5 + rnd() * 0.25)),
    });
  }
  return points;
}

// ---------------------------------------------------------------------------
// القراءة اللحظية — ما يبثّه /api/live
// ---------------------------------------------------------------------------

export interface LiveMetric {
  key: string;
  label: string;
  value: number;
  decimals: number;
  suffix: string;
  tone: "good" | "warn" | "bad" | "info" | "muted";
}

export interface LiveSnapshot {
  at: string;
  metrics: LiveMetric[];
  /** آخر اثنتي عشرة قراءة للقدرة، لرسم خط متحرّك */
  spark: number[];
  /** عدد الأنظمة المتصلة لحظة القراءة */
  online: number;
}

/**
 * لقطة لحظية مشتقّة من حالة الأنظمة الحالية.
 * تتحرّك مع الزمن لأن المعامل يعتمد على الدقيقة، وتبقى حتمية لنفس اللحظة.
 */
export function liveSnapshot(
  systems: RecordRow[],
  inverters: RecordRow[],
  batteries: RecordRow[],
  nowMs: number,
): LiveSnapshot {
  const capacity = effectiveCapacityKw(systems);
  const minute = Math.floor(nowMs / 60000);
  const rnd = mulberry32(minute);

  const hour = new Date(nowMs).getUTCHours() + new Date(nowMs).getUTCMinutes() / 60;
  const sun = daylightFactor(hour);
  const jitter = 0.94 + rnd() * 0.12;

  const powerKw = capacity * sun * jitter;
  const voltage = 395 + rnd() * 25;
  const current = voltage > 0 ? (powerKw * 1000) / (voltage * Math.sqrt(3)) : 0;

  const online = systems.filter((s) => s.status === "online").length;
  const efficiencyValues = systems
    .filter((s) => s.status !== "offline")
    .map((s) => Number(s.efficiency ?? 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const efficiency =
    efficiencyValues.length > 0
      ? efficiencyValues.reduce((a, b) => a + b, 0) / efficiencyValues.length
      : 0;

  const temps = inverters.map((i) => Number(i.temperature ?? 0)).filter(Number.isFinite);
  const temperature = temps.length ? Math.max(...temps) : 0;

  const levels = batteries.map((b) => Number(b.level ?? 0)).filter(Number.isFinite);
  const batteryLevel = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;

  const faultyInverters = inverters.filter(
    (i) => i.status === "fault" || i.status === "offline",
  ).length;

  // إنتاج اليوم حتى هذه اللحظة: تكامل تقريبي لمنحنى الشمس منذ الفجر
  let todayKwh = 0;
  for (let h = 0; h <= Math.floor(hour); h++) todayKwh += capacity * daylightFactor(h) * 0.92;

  const spark: number[] = [];
  for (let i = 11; i >= 0; i--) {
    const t = hour - i * 0.08;
    const r = mulberry32(minute - i)();
    spark.push(Math.round(capacity * daylightFactor(t) * (0.94 + r * 0.12)));
  }

  const metrics: LiveMetric[] = [
    { key: "power", label: "القدرة الحالية", value: powerKw, decimals: 1, suffix: " kW", tone: powerKw > 0 ? "good" : "muted" },
    { key: "voltage", label: "الجهد", value: voltage, decimals: 0, suffix: " V", tone: "info" },
    { key: "current", label: "التيار", value: current, decimals: 1, suffix: " A", tone: "info" },
    { key: "efficiency", label: "كفاءة النظام", value: efficiency, decimals: 1, suffix: "%", tone: efficiency >= 90 ? "good" : efficiency >= 80 ? "warn" : "bad" },
    { key: "temperature", label: "أعلى حرارة", value: temperature, decimals: 0, suffix: " °م", tone: temperature >= 75 ? "bad" : temperature >= 60 ? "warn" : "good" },
    { key: "today", label: "إنتاج اليوم", value: todayKwh / 1000, decimals: 2, suffix: " MWh", tone: "good" },
    { key: "inverters", label: "حالة العاكسات", value: inverters.length - faultyInverters, decimals: 0, suffix: ` / ${inverters.length}`, tone: faultyInverters === 0 ? "good" : faultyInverters > 3 ? "bad" : "warn" },
    { key: "battery", label: "حالة البطاريات", value: batteryLevel, decimals: 0, suffix: "%", tone: batteryLevel >= 60 ? "good" : batteryLevel >= 30 ? "warn" : "bad" },
  ];

  return { at: new Date(nowMs).toISOString(), metrics, spark, online };
}
