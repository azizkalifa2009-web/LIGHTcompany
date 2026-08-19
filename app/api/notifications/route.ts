// ============================================================================
// GET /api/notifications   آخر التنبيهات غير المعالجة، للجرس في الرأس
// ----------------------------------------------------------------------------
// القناة داخل التطبيق مبنية بالكامل. قناة البريد في المواصفة تحتاج مزوّد
// إرسال (SMTP أو خدمة بريد) وهو حساب خارجي لا يملكه التطبيق، فتُركت كواجهة
// في lib/notify.ts تسجّل الرسالة بدل إرسالها — مع توضيح ذلك في الإعدادات
// بدل الإيحاء بأن البريد يعمل.
// ============================================================================

import { entityByKey } from "@/app.spec";
import { fail, ok } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { formatRelative } from "@/lib/format";
import { statusValue } from "@/lib/spec";
import { listRecords } from "@/lib/store";

export const dynamic = "force-dynamic";

const SEVERITY_TONE: Record<string, string> = {
  حرج: "bad",
  تحذير: "warn",
  معلومة: "info",
};

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "view_alerts")) {
    return ok({ unread: 0, items: [], note: "دورك لا يشمل التنبيهات." });
  }

  const entity = entityByKey("alerts");
  if (!entity) return fail(500, "spec_error", "كيان التنبيهات غير معرّف.");

  const [alerts, projects] = await Promise.all([
    listRecords("alerts"),
    listRecords("projects"),
  ]);
  const projectNames = new Map(projects.map((p) => [String(p.id), String(p.project_name)]));
  const now = Date.now();

  const unreadRows = alerts.filter((a) => a.is_read !== true);
  const items = [...unreadRows]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 6)
    .map((a) => ({
      id: String(a.id),
      title: String(a.alert_type),
      message: String(a.message),
      severity: String(a.severity),
      tone: SEVERITY_TONE[String(a.severity)] ?? statusValue(entity, String(a.status)).tone,
      project: projectNames.get(String(a.project_id)) ?? "—",
      when: formatRelative(String(a.created_at), now),
    }));

  return ok({ unread: unreadRows.length, items });
}
