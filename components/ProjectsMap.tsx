"use client";

// ============================================================================
// خريطة مواقع المشاريع
// ----------------------------------------------------------------------------
// مخطّط SVG مرسوم محلياً، لا مزوّد خرائط. السبب المباشر: مزوّد الخرائط يحتاج
// مفتاح API، ووضع مفتاح في الواجهة الأمامية يعني كشفه لكل زائر (القرار G3).
// السبب الثاني أن السؤال المطروح هنا هو "أين مشاريعنا وما حالتها"، وهذا
// يجيب عنه مخطّط بلا صور مبلّطة ولا تتبّع خارجي.
//
// عند الحاجة إلى خريطة حقيقية: استبدل هذا الملف وحده. الإحداثيات تأتي من
// lib/geo.ts وبقية التطبيق لا يعرف كيف تُرسم الخريطة.
// ============================================================================

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Badge, Card, EmptyState, SectionTitle } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { LIBYA_PATH, MAP_VIEW, project, projectCoords } from "@/lib/geo";
import type { Tone } from "@/lib/spec";

export interface MapMarker {
  id: string;
  name: string;
  city: string;
  capacityKw: number;
  statusLabel: string;
  statusValue: string;
  tone: Tone;
}

const TONE_FILL: Record<string, string> = {
  good: "var(--good)",
  warn: "var(--warn)",
  bad: "var(--bad)",
  info: "var(--info)",
  brand: "var(--brand)",
  muted: "var(--mute)",
};

export default function ProjectsMap({
  markers,
  statuses,
}: {
  markers: MapMarker[];
  statuses: { value: string; label: string; tone: Tone }[];
}) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [cityQuery, setCityQuery] = useState("");

  const visible = useMemo(() => {
    const needle = cityQuery.trim().toLowerCase();
    return markers.filter((m) => {
      if (statusFilter && m.statusValue !== statusFilter) return false;
      if (needle && !`${m.city} ${m.name}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [markers, statusFilter, cityQuery]);

  const placed = useMemo(
    () =>
      visible.map((m) => {
        const point = project(projectCoords(m.id, m.city));
        // نصف قطر يتبع القدرة: المحطة الكبيرة تُرى قبل التركيب المنزلي
        const r = Math.max(3.5, Math.min(11, 3.5 + Math.sqrt(m.capacityKw) / 3.2));
        return { ...m, ...point, r };
      }),
    [visible],
  );

  const activeMarker = placed.find((m) => m.id === active) ?? null;

  return (
    <Card>
      <SectionTitle
        title="مواقع المشاريع"
        hint={`${visible.length} من ${markers.length} مشروعاً — حجم الدائرة يتبع القدرة المركبة`}
        action={
          <div className="flex flex-wrap gap-1.5">
            <input
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="ابحث بالمدينة…"
              aria-label="بحث بالمدينة"
              className="h-8 w-32 rounded-lg border border-border bg-surface px-2 text-xs text-text placeholder:text-muted focus:border-brand"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="ترشيح بالحالة"
              className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-text"
            >
              <option value="">كل الحالات</option>
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {markers.length === 0 ? (
        <EmptyState
          icon="map-pin"
          title="لا مشاريع لعرضها على الخريطة"
          hint="أضف مشروعاً وحدّد موقعه لتظهر علامته هنا."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_220px]">
          <div
            dir="ltr"
            className="relative overflow-hidden rounded-lg border border-border bg-inset/40"
          >
            <svg
              viewBox={`0 0 ${MAP_VIEW.width} ${MAP_VIEW.height}`}
              width="100%"
              role="img"
              aria-label="خريطة تقريبية لمواقع مشاريع الطاقة الشمسية في ليبيا"
              className="block h-auto w-full"
            >
              <path
                d={LIBYA_PATH}
                fill="var(--canvas)"
                stroke="var(--hairline-strong)"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />

              {placed.map((m) => (
                <g key={m.id}>
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r={m.r}
                    fill={TONE_FILL[m.tone] ?? "var(--mute)"}
                    fillOpacity={active === m.id ? 0.95 : 0.55}
                    stroke={TONE_FILL[m.tone] ?? "var(--mute)"}
                    strokeWidth={active === m.id ? 2.5 : 1}
                    className="cursor-pointer transition-[fill-opacity]"
                    onMouseEnter={() => setActive(m.id)}
                    onFocus={() => setActive(m.id)}
                    onClick={() => router.push(`/projects?focus=${m.id}`)}
                    tabIndex={0}
                    role="button"
                    aria-label={`${m.name} — ${m.statusLabel}`}
                  >
                    <title>{`${m.name}\n${m.city} · ${formatNumber(m.capacityKw)} kW · ${m.statusLabel}`}</title>
                  </circle>
                </g>
              ))}
            </svg>

            <p dir="rtl" className="absolute bottom-1.5 right-2 text-[10px] text-muted">
              مخطّط تقريبي — غير صالح للاستخدام الملاحي
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <ul className="flex flex-col gap-1">
              {statuses.map((s) => {
                const count = markers.filter((m) => m.statusValue === s.value).length;
                return (
                  <li key={s.value}>
                    <button
                      type="button"
                      onClick={() => setStatusFilter(statusFilter === s.value ? "" : s.value)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-xs transition ${
                        statusFilter === s.value ? "bg-inset" : "hover:bg-inset"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: TONE_FILL[s.tone] ?? "var(--mute)" }}
                      />
                      <span className="flex-1 text-start text-body">{s.label}</span>
                      <span className="tabular text-muted">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-auto rounded-lg border border-border bg-inset/50 p-2.5 text-xs">
              {activeMarker ? (
                <>
                  <p className="font-medium text-text">{activeMarker.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-muted">
                    <Icon name="map-pin" size={12} />
                    {activeMarker.city}
                  </p>
                  <p className="tabular mt-0.5 text-muted">
                    {formatNumber(activeMarker.capacityKw)} kW
                  </p>
                  <div className="mt-1.5">
                    <Badge label={activeMarker.statusLabel} tone={activeMarker.tone} />
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push(`/projects?focus=${activeMarker.id}`)}
                    className="mt-2 text-brand-ink underline"
                  >
                    فتح المشروع
                  </button>
                </>
              ) : (
                <p className="text-muted">مرّر المؤشر فوق علامة لعرض تفاصيل المشروع.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
