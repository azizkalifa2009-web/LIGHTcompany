// ============================================================================
// شاشة التقارير
// ----------------------------------------------------------------------------
// التقرير يُبنى في الخادم من نفس الدالة التي يستخدمها التصدير، فما يُطبع
// هو ما يُنزَّل هو ما يُعرض. الترشيح في عنوان URL، فالتقرير المُرشَّح يُشارَك
// كرابط مع زميل.
// ============================================================================

import { entityByKey } from "@/app.spec";
import ReportToolbar from "@/components/ReportToolbar";
import { Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import { can, getSession } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { buildReport, REPORT_TYPES, type ReportKey } from "@/lib/reports";
import { listAll } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "التقارير" };

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!can(session, "view_reports")) {
    return (
      <>
        <PageHeader title="التقارير" />
        <EmptyState
          icon="alert"
          title="لا تملك صلاحية عرض التقارير"
          hint="تحتاج صلاحية view_reports. راجع صفحة الإعدادات لمعرفة صلاحيات دورك."
        />
      </>
    );
  }

  const sp = await searchParams;
  const get = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : "");

  const typeRaw = get("type");
  const type = (REPORT_TYPES.find((t) => t.key === typeRaw)?.key ??
    "energy_production") as ReportKey;

  const filters = {
    from: get("from"),
    to: get("to"),
    project: get("project"),
    customer: get("customer"),
  };

  const all = await listAll();
  const report = buildReport(type, all, filters);

  const projectsSpec = entityByKey("projects");
  const customersSpec = entityByKey("customers");

  const projectOptions = (all.projects ?? [])
    .slice(0, 200)
    .map((p) => ({ id: String(p.id), label: String(p[projectsSpec?.titleField ?? "id"]) }))
    .sort((a, b) => a.label.localeCompare(b.label, "ar"));

  const customerOptions = (all.customers ?? [])
    .map((c) => ({ id: String(c.id), label: String(c[customersSpec?.titleField ?? "id"]) }))
    .sort((a, b) => a.label.localeCompare(b.label, "ar"));

  // الحد المعروض على الشاشة. التصدير غير محدود — الجدول للقراءة، والملف للعمل.
  const VISIBLE_LIMIT = 60;
  const visibleRows = report.rows.slice(0, VISIBLE_LIMIT);

  return (
    <>
      <PageHeader
        title="التقارير"
        subtitle="ستة تقارير جاهزة، قابلة للترشيح والتصدير إلى CSV و Excel وللطباعة كملف PDF."
      />

      <ReportToolbar
        types={REPORT_TYPES}
        active={type}
        filters={filters}
        projectOptions={projectOptions}
        customerOptions={customerOptions}
      />

      <Card className="mt-4" padded={false}>
        <div className="px-4 pt-4">
          <SectionTitle
            title={report.label}
            hint={REPORT_TYPES.find((t) => t.key === type)?.description}
          />
          <div className="mb-3 flex flex-wrap gap-2">
            {report.summary.map((item) => (
              <span
                key={item.label}
                className="rounded-lg border border-border bg-inset px-2.5 py-1.5 text-xs"
              >
                <span className="text-muted">{item.label}: </span>
                <span className="tabular font-semibold text-text">{item.value}</span>
              </span>
            ))}
          </div>
        </div>

        {report.rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon="file-chart"
              title="لا صفوف ضمن هذا الترشيح"
              hint={report.note ?? "وسّع النطاق الزمني أو امسح ترشيح المشروع والعميل."}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-y border-border bg-inset">
                    {report.headers.map((head) => (
                      <th
                        key={head}
                        className="whitespace-nowrap px-3 py-2.5 text-start text-xs font-medium text-muted"
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRows.map((row, index) => (
                    <tr key={`${row[0]}-${index}`} className="transition hover:bg-inset/60">
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className={`px-3 py-2 ${typeof cell === "number" ? "tabular text-body" : "text-body"} ${cellIndex === 1 ? "font-medium text-text" : ""}`}
                        >
                          {typeof cell === "number" ? formatNumber(cell, Number.isInteger(cell) ? 0 : 1) : cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {report.rows.length > VISIBLE_LIMIT ? (
              <p className="border-t border-border px-4 py-2.5 text-xs text-muted">
                معروض {VISIBLE_LIMIT} صفاً من أصل {formatNumber(report.rows.length)}. الملف
                المُصدَّر يحتوي كل الصفوف.
              </p>
            ) : null}
          </>
        )}
      </Card>

      <p className="mt-3 text-xs text-muted">
        ملف Excel يُصدَّر بصيغة CSV بترميز UTF-8 يفتحه Excel مباشرة بعربية سليمة. ملف
        xlsx الحقيقي يحتاج مكتبة ضغط إضافية، ولا يقدّم للمستخدم فرقاً هنا. أما PDF
        فيُنتَج من زرّ الطباعة عبر متصفّحك.
      </p>
    </>
  );
}
