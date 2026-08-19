// ============================================================================
// أدوات مشتركة لمعالجات المسارات
// ----------------------------------------------------------------------------
// شكل الخطأ موحّد في كل نقاط النهاية: { error, message } مع رمز حالة حقيقي.
// رمز الخطأ للآلة والرسالة للإنسان — واحد يُقارَن في الشيفرة والآخر يُعرض
// في الواجهة، ولا يُخلط بينهما (القرار D8).
//
// لا نُعيد أبداً نص استثناء أو أثر مكدّس إلى المتصفح: هذا يسرّب بنية
// الخادم، ويعلّم عادة سيّئة يصعب التخلّص منها لاحقاً (القرار D10).
// ============================================================================

import { NextResponse } from "next/server";
import { entityByKey } from "@/app.spec";
import type { EntitySpec, RecordRow } from "@/lib/spec";
import { listRecords } from "@/lib/store";

export function fail(status: number, error: string, message: string) {
  return NextResponse.json({ error, message }, { status });
}

/** خطأ تحقق: نفس الشكل، مع خريطة أخطاء لكل حقل تعرضها الواجهة بجانب المدخل */
export function failFields(message: string, fields: Record<string, string>) {
  return NextResponse.json(
    { error: "validation_failed", message, fields },
    { status: 400 },
  );
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** يحوّل مفتاح المسار إلى كيان معروف، أو يرفض بـ 404 */
export function resolveEntity(key: string): EntitySpec | null {
  return entityByKey(key) ?? null;
}

export async function readJson(request: Request): Promise<unknown | undefined> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * يتحقق أن كل حقل مرجعي يشير إلى سجلّ موجود فعلاً.
 * التحقق من الشكل يقع في validate.ts؛ هنا نتحقق من الوجود، وهو ما يمنع
 * ظهور "مشروع بلا عميل" في الجدول بعد استدعاء مباشر للـ API.
 */
export async function validateReferences(
  entity: EntitySpec,
  value: Record<string, unknown>,
): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const field of entity.fields) {
    if (field.type !== "ref" || !field.ref) continue;
    const raw = value[field.name];
    if (raw === undefined || raw === "") continue;
    const rows = await listRecords(field.ref);
    if (!rows.some((r) => String(r.id) === String(raw))) {
      errors[field.name] = `${field.label}: لا يوجد سجلّ بهذا المعرّف.`;
    }
  }
  return errors;
}

/** الحقول المحسوبة يولّدها الخادم عند الإنشاء — لا تُقبل من المتصفح */
export function fillComputedDefaults(
  entity: EntitySpec,
  value: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...value };
  for (const field of entity.fields) {
    if (!field.computed || out[field.name] !== undefined) continue;
    switch (field.type) {
      case "number":
        out[field.name] = field.min ?? 0;
        break;
      case "boolean":
        out[field.name] = false;
        break;
      default:
        out[field.name] = "";
    }
  }
  return out;
}

/** يزيل الحقول التي لا يجوز أن يراها العميل مطلقاً (لا يوجد حالياً، لكن المكان محجوز) */
export function toPublic(row: RecordRow): RecordRow {
  return row;
}
