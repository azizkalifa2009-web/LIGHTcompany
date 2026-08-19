// ============================================================================
// GET /api/summary   أرقام اللوحة الرئيسية
// ----------------------------------------------------------------------------
// المؤشرات محسوبة من نفس الدالة التي تستخدمها الصفحة (computeMetrics)، فلا
// يمكن أن يختلف رقم الـ API عن رقم الشاشة. هذا ليس تحسيناً معمارياً: هو
// ما يمنع اجتماعاً كاملاً يناقش أي الرقمين صحيح.
// ============================================================================

import { entities, entityByKey } from "@/app.spec";
import { fail, ok } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { computeMetrics } from "@/lib/spec";
import { listAll, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "view_dashboard")) {
    return fail(403, "forbidden", "دورك لا يشمل لوحة التحكم.");
  }

  const all = await listAll();

  // بطاقات اللوحة: مشاريع وقدرة من المشاريع، وإنتاج وأنظمة نشطة من الأنظمة
  const projects = entityByKey("projects");
  const systems = entityByKey("systems");
  const headline = [
    ...(projects ? computeMetrics(all.projects ?? [], projects.metrics ?? []).slice(0, 2) : []),
    ...(systems ? computeMetrics(all.systems ?? [], systems.metrics ?? []).slice(2, 3) : []),
    ...(systems ? computeMetrics(all.systems ?? [], systems.metrics ?? []).slice(0, 1) : []),
  ];

  const byEntity: Record<string, unknown> = {};
  for (const entity of entities) {
    if (!can(session, entity.viewPerm)) continue;
    byEntity[entity.key] = {
      label: entity.labelPlural,
      count: (all[entity.key] ?? []).length,
      metrics: computeMetrics(all[entity.key] ?? [], entity.metrics ?? []),
    };
  }

  return ok({ headline, byEntity, storage: storageMode(), generatedAt: new Date().toISOString() });
}
