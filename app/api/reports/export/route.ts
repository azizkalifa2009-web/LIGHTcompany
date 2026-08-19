// ============================================================================
// GET /api/reports/export?type=...&format=csv&from=&to=&project=&customer=
// ----------------------------------------------------------------------------
// التصدير يقع في الخادم لا في المتصفح: الترشيح بالصلاحيات يجب أن يقع قبل
// بناء الملف، وإلا صدّر المستخدم صفوفاً لا يحق له رؤيتها.
//
// الصيغ: CSV و Excel. الأخيرة CSV بترميز UTF-8 مع BOM — يفتحه Excel
// مباشرة بعربية سليمة. ملف xlsx حقيقي يحتاج مكتبة ضغط ZIP، وهي تبعية
// لا تستحق أن تُضاف لأجل فرق لا يلاحظه المستخدم (قاعدة قائمة التبعيات).
// أما PDF فيُنتَج من صفحة التقرير عبر طباعة المتصفح — مذكور صراحة في
// الواجهة بدل الإيهام بمولّد PDF خادمي.
// ============================================================================

import type { NextRequest } from "next/server";
import { fail } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { buildReport, REPORT_TYPES, type ReportKey } from "@/lib/reports";
import { toCsv } from "@/lib/format";
import { listAll } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "view_reports")) {
    return fail(403, "forbidden", "دورك لا يشمل التقارير.");
  }

  const sp = request.nextUrl.searchParams;
  const typeRaw = sp.get("type") ?? "";
  const type = REPORT_TYPES.find((t) => t.key === typeRaw)?.key as ReportKey | undefined;
  if (!type) {
    return fail(
      400,
      "unknown_report",
      `نوع تقرير غير معروف. المتاح: ${REPORT_TYPES.map((t) => t.key).join("، ")}.`,
    );
  }

  const format = sp.get("format") === "excel" ? "excel" : "csv";
  const all = await listAll();
  const report = buildReport(type, all, {
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
    project: sp.get("project") ?? "",
    customer: sp.get("customer") ?? "",
  });

  const csv = toCsv(report.headers, report.rows);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `light-${type}-${stamp}.csv`;

  console.info(`[light] exported ${type} rows=${report.rows.length} by=${session.username}`);

  return new Response(csv, {
    headers: {
      "Content-Type":
        format === "excel"
          ? "application/vnd.ms-excel; charset=utf-8"
          : "text/csv; charset=utf-8",
      // filename* بترميز UTF-8 حتى لا يتشوّه أي حرف في اسم الملف
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
