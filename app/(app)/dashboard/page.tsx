// ============================================================================
// لوحة التحكم — أول شاشة يفتحها المدير
// ----------------------------------------------------------------------------
// القاعدة: يتعلّم المدير شيئاً في أول خمس ثوانٍ. أربع بطاقات، منحنى إنتاج،
// حالة المشاريع، مراقبة لحظية، ثم التفاصيل.
//
// كل رقم هنا محسوب من المخزن، ولا رقم واحد مكتوب في الشيفرة. لو أضاف
// المستخدم مشروعاً تغيّرت البطاقة والمنحنى والخريطة معاً.
// ============================================================================

import Link from "next/link";
import { entityByKey } from "@/app.spec";
import { AreaChart, DonutChart, LineChart } from "@/components/Charts";
import LiveMonitor from "@/components/LiveMonitor";
import ProjectsMap, { type MapMarker } from "@/components/ProjectsMap";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatCard,
} from "@/components/ui";
import { can, getSession } from "@/lib/auth";
import { nowMs } from "@/lib/clock";
import { energySeries, liveSnapshot, PERIODS, type Period } from "@/lib/energy";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { computeMetrics, statusValue, toneColor, type Tone } from "@/lib/spec";
import { listAll, storageExplanation, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "لوحة التحكم" };

const SEVERITY_TONE: Record<string, Tone> = {
  حرج: "bad",
  تحذير: "warn",
  معلومة: "info",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  const sp = await searchParams;

  const periodRaw = typeof sp.period === "string" ? sp.period : "today";
  const period = (
    PERIODS.some((p) => p.key === periodRaw) ? periodRaw : "today"
  ) as Period;

  const all = await listAll();
  const projects = all.projects ?? [];
  const systems = all.systems ?? [];
  const alerts = all.alerts ?? [];
  const customers = all.customers ?? [];

  const projectsSpec = entityByKey("projects");
  const systemsSpec = entityByKey("systems");
  const alertsSpec = entityByKey("alerts");

  // البطاقات الأربع المطلوبة في المواصفة: مشاريع، قدرة، إنتاج اليوم، أنظمة نشطة
  const projectMetrics = computeMetrics(projects, projectsSpec?.metrics ?? []);
  const systemMetrics = computeMetrics(systems, systemsSpec?.metrics ?? []);
  const headline = [
    projectMetrics.find((m) => m.key === "total"),
    projectMetrics.find((m) => m.key === "capacity"),
    systemMetrics.find((m) => m.key === "today"),
    systemMetrics.find((m) => m.key === "online"),
  ].filter((m): m is NonNullable<typeof m> => Boolean(m));

  const now = await nowMs();
  const series = energySeries(systems, period, now);
  const canMonitor =
    can(session, "view_monitoring") || can(session, "view_dashboard");
  // اللوحة تجمع بيانات من كيانات عدّة، فكل قسم يُرشَّح بصلاحيته. الأدوار
  // اليوم تسمح بكلها، لكن تعديل ROLES غداً يجب ألّا يفتح ثغرة عرض هنا.
  const canSeeAlerts = can(session, "view_alerts");
  const canSeeProjects = can(session, "view_projects");
  const snapshot = liveSnapshot(
    systems,
    all.inverters ?? [],
    all.batteries ?? [],
    now,
  );

  const statusSlices = (projectsSpec?.status?.values ?? []).map((value) => ({
    label: value.label,
    value: projects.filter((p) => p.status === value.value).length,
    color: toneColor(value.tone),
  }));

  const customerNames = new Map(
    customers.map((c) => [String(c.id), String(c.name)]),
  );
  const recentProjects = [...projects]
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
    .slice(0, 6);

  const latestAlerts = [...alerts]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 5);

  const markers: MapMarker[] = projects.map((p) => {
    const status = statusValue(projectsSpec!, String(p.status));
    return {
      id: String(p.id),
      name: String(p.project_name),
      city: String(p.location),
      capacityKw: Number(p.capacity_kw ?? 0),
      statusLabel: status.label,
      statusValue: status.value,
      tone: status.tone,
    };
  });

  const totals = {
    production: series.reduce((sum, p) => sum + p.production, 0),
    consumption: series.reduce((sum, p) => sum + p.consumption, 0),
  };

  return (
    <>
      <PageHeader
        title="لوحة التحكم"
        subtitle={`مرحباً ${session?.name ?? ""} — نظام LIGHT لإدارة الطاقة الشمسية`}
        action={
          // لا نعرض زراً يقود إلى رفض: الفني لا يملك view_reports، فالزر
          // بالنسبة إليه وعد كاذب. المنع نفسه يقع في الصفحة والـ API.
          can(session, "view_reports") ? (
            <Link
              href="/reports"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm text-text transition hover:bg-inset"
            >
              التقارير
            </Link>
          ) : null
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {headline.map((m) => (
          <StatCard
            key={m.key}
            label={m.label}
            value={m.display}
            suffix={m.suffix}
            icon={m.icon}
            trend={m.trend}
            hint={`محسوب من ${formatNumber(m.total)} سجل`}
          />
        ))}
      </section>

      {/* الإنتاج والاستهلاك */}
      <section className="mt-4 grid gap-3 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionTitle
            title="إنتاج الطاقة"
            hint={`الإجمالي ${formatNumber(Math.round(totals.production))} kWh لهذه الفترة`}
            action={
              <div className="flex flex-wrap gap-1 rounded-lg bg-inset p-0.5">
                {PERIODS.map((p) => (
                  <Link
                    key={p.key}
                    href={`/dashboard?period=${p.key}`}
                    scroll={false}
                    className={`rounded-md px-2.5 py-1 text-xs transition ${
                      period === p.key
                        ? "bg-surface font-semibold text-text shadow-card"
                        : "text-muted hover:text-text"
                    }`}
                  >
                    {p.label}
                  </Link>
                ))}
              </div>
            }
          />
          <LineChart points={series} />
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 rounded"
                style={{ background: "var(--brand)" }}
              />
              الإنتاج
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 rounded"
                style={{ background: "var(--info)", opacity: 0.8 }}
              />
              الاستهلاك
            </span>
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="حالة المشاريع"
            hint="توزيع المشاريع حسب مرحلتها"
          />
          <DonutChart slices={statusSlices} centerLabel="مشروع" />
        </Card>
      </section>

      {/* المراقبة اللحظية */}
      {canMonitor ? (
        <section className="mt-4">
          <LiveMonitor initial={snapshot} />
        </section>
      ) : null}

      {/* الاستهلاك + التنبيهات */}
      <section className="mt-4 grid gap-3 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionTitle
            title="استهلاك الطاقة"
            hint={`الإجمالي ${formatNumber(Math.round(totals.consumption))} kWh — نسبة الاكتفاء الذاتي ${
              totals.production > 0
                ? Math.round(
                    (Math.min(totals.consumption, totals.production) /
                      totals.production) *
                      100,
                  )
                : 0
            }%`}
          />
          <AreaChart points={series} />
        </Card>

        <Card>
          <SectionTitle
            title="آخر التنبيهات"
            action={
              canSeeAlerts ? (
                <Link
                  href="/alerts"
                  className="text-xs text-brand-ink underline"
                >
                  عرض الكل
                </Link>
              ) : null
            }
          />
          {!canSeeAlerts ? (
            <EmptyState
              icon="alert"
              title="التنبيهات خارج نطاق دورك"
              hint="تحتاج صلاحية view_alerts لعرض هذه القائمة."
            />
          ) : latestAlerts.length === 0 ? (
            <EmptyState
              icon="check"
              title="لا تنبيهات"
              hint="كل الأنظمة ضمن حدودها الطبيعية."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {latestAlerts.map((alert) => (
                <li key={String(alert.id)}>
                  <Link
                    href={`/alerts?focus=${alert.id}`}
                    className="flex gap-2.5 py-2.5 transition hover:opacity-80"
                  >
                    <span className="mt-0.5">
                      <Badge
                        label={String(alert.severity)}
                        tone={SEVERITY_TONE[String(alert.severity)] ?? "muted"}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-text">
                        {String(alert.alert_type)}
                      </span>
                      <span className="line-clamp-2 block text-xs text-body">
                        {String(alert.message)}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted">
                        {alertsSpec
                          ? statusValue(alertsSpec, String(alert.status)).label
                          : ""}{" "}
                        · {formatRelative(String(alert.created_at), now)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* الخريطة */}
      {canSeeProjects ? (
        <section className="mt-4">
          <ProjectsMap
            markers={markers}
            statuses={(projectsSpec?.status?.values ?? []).map((v) => ({
              value: v.value,
              label: v.label,
              tone: v.tone,
            }))}
          />
        </section>
      ) : null}

      {/* أحدث المشاريع */}
      {canSeeProjects ? (
        <section className="mt-4">
          <Card padded={false}>
            <div className="px-4 pt-4">
              <SectionTitle
                title="أحدث المشاريع"
                action={
                  <Link
                    href="/projects"
                    className="text-xs text-brand-ink underline"
                  >
                    كل المشاريع
                  </Link>
                }
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-y border-border bg-inset">
                    {[
                      "اسم المشروع",
                      "العميل",
                      "الموقع",
                      "القدرة",
                      "الحالة",
                      "نسبة الإنجاز",
                      "آخر تحديث",
                      "الإجراءات",
                    ].map((head) => (
                      <th
                        key={head}
                        className="px-3 py-2.5 text-start text-xs font-medium text-muted"
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentProjects.map((p) => {
                    const status = statusValue(projectsSpec!, String(p.status));
                    return (
                      <tr
                        key={String(p.id)}
                        className="transition hover:bg-inset/60"
                      >
                        <td className="max-w-64 truncate px-3 py-2.5 font-medium text-text">
                          {String(p.project_name)}
                        </td>
                        <td className="px-3 py-2.5 text-body">
                          {customerNames.get(String(p.customer_id)) ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-body">
                          {String(p.location)}
                        </td>
                        <td className="tabular px-3 py-2.5 text-body">
                          {formatNumber(Number(p.capacity_kw))} kW
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge label={status.label} tone={status.tone} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ProgressBar value={Number(p.completion ?? 0)} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted">
                          {formatDateTime(String(p.updated_at))}
                        </td>
                        <td className="px-3 py-2.5">
                          <Link
                            href={`/projects?focus=${p.id}`}
                            className="text-xs text-brand-ink underline"
                          >
                            فتح
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      ) : null}

      {/* شريط شفافية: المستخدم يعرف دائماً أين تُخزَّن البيانات الآن */}
      <p className="mt-4 text-xs text-muted">
        وضع التخزين:{" "}
        <span className="font-medium text-body">{storageMode()}</span> —{" "}
        {storageExplanation()}
      </p>
    </>
  );
}
