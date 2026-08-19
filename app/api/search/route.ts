// ============================================================================
// GET /api/search?q=...   بحث شامل عبر كل الكيانات
// ----------------------------------------------------------------------------
// النتائج مُرشّحة بصلاحيات المستخدم: الفني لا يرى عملاء في نتائج بحثه لأنه
// لا يملك view_customers. البحث بوابة خلفية شائعة لتسريب البيانات، فالترشيح
// هنا ليس تحسيناً بل شرط صحة.
// ============================================================================

import type { NextRequest } from "next/server";
import { entities } from "@/app.spec";
import { fail, ok } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { buildRefLabels } from "@/lib/query";
import { listAll } from "@/lib/store";
import { stripControlChars } from "@/lib/validate";

export const dynamic = "force-dynamic";

const MAX_PER_ENTITY = 4;
const MAX_TOTAL = 14;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");

  const term = stripControlChars(request.nextUrl.searchParams.get("q") ?? "")
    .trim()
    .slice(0, 64)
    .toLowerCase();

  if (term.length < 2) return ok({ hits: [], note: "أدخل حرفين على الأقل." });

  const all = await listAll();
  const refLabels = buildRefLabels(all, entities);
  const hits: unknown[] = [];

  for (const entity of entities) {
    if (!can(session, entity.viewPerm)) continue;
    const rows = all[entity.key] ?? [];
    let found = 0;

    for (const row of rows) {
      if (found >= MAX_PER_ENTITY || hits.length >= MAX_TOTAL) break;

      const title = String(row[entity.titleField] ?? row.id);
      // نبحث في المعرّف والعنوان وكل الحقول النصية والقوائم الثابتة
      const haystack = [String(row.id), title];
      for (const field of entity.fields) {
        const raw = String(row[field.name] ?? "");
        if (!raw) continue;
        if (field.type === "ref" && field.ref) {
          haystack.push(refLabels[field.ref]?.[raw] ?? "");
        } else if (field.type !== "number" && field.type !== "boolean") {
          haystack.push(raw);
        }
      }

      if (!haystack.join(" ").toLowerCase().includes(term)) continue;

      const subtitleField = entity.fields.find(
        (f) => f.inTable && f.name !== entity.titleField,
      );
      const subtitleRaw = subtitleField ? String(row[subtitleField.name] ?? "") : "";
      const subtitle =
        subtitleField?.type === "ref" && subtitleField.ref
          ? (refLabels[subtitleField.ref]?.[subtitleRaw] ?? subtitleRaw)
          : subtitleRaw;

      hits.push({
        entityKey: entity.key,
        entityLabel: entity.labelPlural,
        icon: entity.icon,
        id: row.id,
        title,
        subtitle: `${entity.labelPlural}${subtitle ? ` · ${subtitle}` : ""}`,
        href: `${entity.route}?focus=${encodeURIComponent(String(row.id))}`,
      });
      found += 1;
    }
  }

  return ok({ hits, term });
}
