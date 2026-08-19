// ============================================================================
// GET  /api/<entity>   قائمة مع بحث وفلترة وفرز وتقسيم صفحات
// POST /api/<entity>   إنشاء سجلّ جديد
// ----------------------------------------------------------------------------
// معالج واحد يخدم كل الكيانات: /api/projects و /api/customers و /api/alerts…
// المفتاح في المسار يُطابَق مقابل المواصفة، فمسار غير معرّف يُرد بـ 404 ولا
// يصل إلى المخزن.
//
// هذه هي النقطة التي سيستخدمها أي نظام خارجي لاحقاً: مسجّل بيانات، تطبيق
// جوال، أو تكامل مع نظام فوترة. لهذا شكل الرد ثابت ومُوثَّق في PROJECT.md.
// ============================================================================

import type { NextRequest } from "next/server";
import { entities } from "@/app.spec";
import {
  fail,
  failFields,
  fillComputedDefaults,
  ok,
  readJson,
  resolveEntity,
  validateReferences,
} from "@/lib/api";
import { guard } from "@/lib/auth";
import { applyQuery, buildRefLabels } from "@/lib/query";
import { computeMetrics } from "@/lib/spec";
import { createRecord, listAll } from "@/lib/store";
import { parseListQuery, validateRecordInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, ctx: { params: Promise<{ entity: string }> }) {
  const { entity: key } = await ctx.params;
  const entity = resolveEntity(key);
  if (!entity) return fail(404, "unknown_entity", "لا يوجد كيان بهذا الاسم.");

  const denied = await guard(entity.viewPerm);
  if (denied) return fail(denied.status, denied.body.error, denied.body.message);

  const all = await listAll();
  const rows = all[entity.key] ?? [];
  const query = parseListQuery(request.nextUrl.searchParams, entity);
  const result = applyQuery(rows, query, entity, buildRefLabels(all, entities));

  return ok({
    entity: entity.key,
    ...result,
    metrics: computeMetrics(rows, entity.metrics ?? []),
    query,
  });
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ entity: string }> }) {
  const { entity: key } = await ctx.params;
  const entity = resolveEntity(key);
  if (!entity) return fail(404, "unknown_entity", "لا يوجد كيان بهذا الاسم.");

  const denied = await guard(entity.managePerm);
  if (denied) return fail(denied.status, denied.body.error, denied.body.message);

  const body = await readJson(request);
  if (body === undefined) {
    return fail(400, "invalid_json", "جسم الطلب يجب أن يكون JSON صالحاً.");
  }

  const validated = validateRecordInput(entity, body);
  if (!validated.ok) return failFields("بعض الحقول غير صحيحة.", validated.errors);

  const refErrors = await validateReferences(entity, validated.value);
  if (Object.keys(refErrors).length > 0) {
    return failFields("مرجع غير موجود.", refErrors);
  }

  const created = await createRecord(entity.key, fillComputedDefaults(entity, validated.value));
  if (!created) return fail(500, "create_failed", "تعذّر حفظ السجل.");

  // نسجّل الحدث والمعرّف فقط، لا محتوى السجل (القرار G8)
  console.info(`[light] created ${entity.key} ${created.id}`);
  return ok(created, 201);
}

/** الحذف يقع على السجل لا على المجموعة — نردّ صراحةً بدل 500 غامض */
export async function DELETE() {
  return fail(405, "method_not_allowed", "الحذف يتم على /api/<entity>/<id>.");
}
