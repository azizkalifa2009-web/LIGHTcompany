// ============================================================================
// GET    /api/<entity>/<id>   سجلّ واحد مع السجلات المرتبطة به
// PATCH  /api/<entity>/<id>   تعديل جزئي (تغيير الحالة يمرّ من هنا)
// DELETE /api/<entity>/<id>   حذف، مع منع ترك سجلات يتيمة
// ============================================================================

import type { NextRequest } from "next/server";
import { fail, failFields, ok, readJson, resolveEntity, validateReferences } from "@/lib/api";
import { can, getSession, guard } from "@/lib/auth";
import { deleteRecord, getRecord, relatedRecords, updateRecord } from "@/lib/store";
import { validateRecordInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ entity: string; id: string }> }) {
  const { entity: key, id } = await ctx.params;
  const entity = resolveEntity(key);
  if (!entity) return fail(404, "unknown_entity", "لا يوجد كيان بهذا الاسم.");

  const denied = await guard(entity.viewPerm);
  if (denied) return fail(denied.status, denied.body.error, denied.body.message);

  const row = await getRecord(entity.key, id);
  if (!row) return fail(404, "not_found", "لا يوجد سجلّ بهذا المعرّف.");

  const related = await relatedRecords(entity.key, id);
  return ok({
    record: row,
    related: related.map((r) => ({
      entity: r.entity.key,
      label: r.entity.labelPlural,
      count: r.rows.length,
    })),
  });
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ entity: string; id: string }> }) {
  const { entity: key, id } = await ctx.params;
  const entity = resolveEntity(key);
  if (!entity) return fail(404, "unknown_entity", "لا يوجد كيان بهذا الاسم.");

  // الفني لا يملك manage_maintenance لكنه يملك update_maintenance: يحدّث
  // تذكرة قائمة ولا ينشئ ولا يحذف. هذا فرق حقيقي في التشغيل، لا تفصيل شكلي.
  const session = await getSession();
  const updatePerm = `update_${entity.key}`;
  if (!session) {
    return fail(401, "not_authenticated", "الجلسة منتهية. سجّل الدخول من جديد.");
  }
  if (!can(session, entity.managePerm) && !can(session, updatePerm)) {
    return fail(403, "forbidden", "دورك لا يملك صلاحية تعديل هذا السجل.");
  }

  const existing = await getRecord(entity.key, id);
  if (!existing) return fail(404, "not_found", "لا يوجد سجلّ بهذا المعرّف.");

  const body = await readJson(request);
  if (body === undefined) {
    return fail(400, "invalid_json", "جسم الطلب يجب أن يكون JSON صالحاً.");
  }

  const validated = validateRecordInput(entity, body, { partial: true });
  if (!validated.ok) return failFields("بعض الحقول غير صحيحة.", validated.errors);

  if (Object.keys(validated.value).length === 0) {
    return fail(400, "empty_patch", "لم يصل أي حقل قابل للتعديل.");
  }

  const refErrors = await validateReferences(entity, validated.value);
  if (Object.keys(refErrors).length > 0) {
    return failFields("مرجع غير موجود.", refErrors);
  }

  const updated = await updateRecord(entity.key, id, validated.value);
  if (!updated) return fail(404, "not_found", "لا يوجد سجلّ بهذا المعرّف.");

  console.info(`[light] updated ${entity.key} ${id}`);
  return ok(updated);
}

export async function DELETE(_request: NextRequest, ctx: { params: Promise<{ entity: string; id: string }> }) {
  const { entity: key, id } = await ctx.params;
  const entity = resolveEntity(key);
  if (!entity) return fail(404, "unknown_entity", "لا يوجد كيان بهذا الاسم.");

  const denied = await guard(entity.managePerm);
  if (denied) return fail(denied.status, denied.body.error, denied.body.message);

  // حذف عميل له مشاريع يترك مشاريع بلا مالك. نرفض ونشرح، بدل حذف صامت
  // يُكتشف بعد أسبوع في تقرير لا يتوازن.
  const related = await relatedRecords(entity.key, id);
  if (related.length > 0) {
    const summary = related.map((r) => `${r.rows.length} من ${r.entity.labelPlural}`).join("، ");
    return Response.json(
      {
        error: "has_dependents",
        message: `لا يمكن الحذف: هذا السجلّ مرتبط بـ ${summary}. احذفها أو انقلها أولاً.`,
        related: related.map((r) => ({ entity: r.entity.key, count: r.rows.length })),
      },
      { status: 409 },
    );
  }

  const removed = await deleteRecord(entity.key, id);
  if (!removed) return fail(404, "not_found", "لا يوجد سجلّ بهذا المعرّف.");

  console.info(`[light] deleted ${entity.key} ${id}`);
  return ok({ ok: true, id });
}
