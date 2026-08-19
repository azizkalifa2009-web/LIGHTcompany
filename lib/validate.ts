// ============================================================================
// التحقق من المدخلات — يعمل في الخادم دائماً
// ----------------------------------------------------------------------------
// قاعدة: عناصر التحكم في الواجهة اقتراح، والخادم هو القاعدة.
// كل قيمة قادمة من المتصفح تمرّ من هنا قبل أن تُحفظ أو تُستخدم في استعلام،
// حتى لو كان النموذج قد تحقّق منها بالفعل.
//
// القواعد نفسها ليست مكتوبة يدوياً — تُشتق من app.spec.ts، فتعديل الحقل
// في المواصفة يعدّل التحقق تلقائياً.
// ============================================================================

import type { EntitySpec, FieldSpec } from "@/lib/spec";

const MAX_TEXT = 2000;
const MAX_SEARCH = 64;

/** يزيل محارف التحكم غير المرئية القادمة من لصق نص خارجي */
export function stripControlChars(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 32 && code !== 127) out += ch;
  }
  return out;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: Record<string, string> };

function validateField(
  field: FieldSpec,
  raw: unknown,
  errors: Record<string, string>,
): unknown {
  const missing = raw === undefined || raw === null || raw === "";

  if (missing) {
    if (field.required) errors[field.name] = `${field.label} مطلوب.`;
    return undefined;
  }

  switch (field.type) {
    case "enum": {
      const value = String(raw);
      if (!(field.options ?? []).includes(value)) {
        errors[field.name] = `${field.label}: قيمة غير مسموحة.`;
        return undefined;
      }
      return value;
    }
    case "ref": {
      // شكل المعرّف فقط هنا؛ التحقق من وجوده فعلياً يتم في طبقة الـ API
      const value = stripControlChars(String(raw)).trim().slice(0, 40);
      if (!/^[A-Z]{2,4}-\d{3,6}$/.test(value)) {
        errors[field.name] = `${field.label}: معرّف غير صالح.`;
        return undefined;
      }
      return value;
    }
    case "number": {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        errors[field.name] = `${field.label} يجب أن يكون رقماً.`;
        return undefined;
      }
      if (field.min !== undefined && n < field.min) {
        errors[field.name] = `${field.label} لا يقل عن ${field.min}.`;
        return undefined;
      }
      if (field.max !== undefined && n > field.max) {
        errors[field.name] = `${field.label} لا يزيد عن ${field.max}.`;
        return undefined;
      }
      return n;
    }
    case "boolean":
      return raw === true || raw === "true" || raw === "on" || raw === 1;
    case "date": {
      const value = stripControlChars(String(raw)).trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        errors[field.name] = `${field.label}: التاريخ يجب أن يكون بصيغة YYYY-MM-DD.`;
        return undefined;
      }
      if (Number.isNaN(new Date(value).getTime())) {
        errors[field.name] = `${field.label}: تاريخ غير موجود.`;
        return undefined;
      }
      return value;
    }
    default: {
      const limit = Math.min(field.maxLength ?? MAX_TEXT, MAX_TEXT);
      const value = stripControlChars(String(raw)).trim();
      if (value.length > limit) {
        errors[field.name] = `${field.label} أطول من ${limit} حرفاً.`;
        return undefined;
      }
      return value;
    }
  }
}

/**
 * يتحقق من جسم طلب إنشاء أو تعديل سجل.
 * partial = true يعني تعديلاً جزئياً: الحقول الغائبة تُترك كما هي بدل رفضها.
 * الحقول غير المعرّفة في المواصفة تُتجاهل ولا تُحفظ (القرار D7).
 */
export function validateRecordInput(
  entity: EntitySpec,
  body: unknown,
  options: { partial?: boolean } = {},
): ValidationResult<Record<string, unknown>> {
  const errors: Record<string, string> = {};

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: { body: "جسم الطلب يجب أن يكون كائن JSON." } };
  }
  const input = body as Record<string, unknown>;
  const value: Record<string, unknown> = {};

  for (const field of entity.fields) {
    const raw = input[field.name];
    if (options.partial && raw === undefined) continue;
    // الحقول المحسوبة لا تُقبل من المتصفح إطلاقاً — يولّدها الخادم
    if (field.computed && !options.partial) continue;
    if (field.computed && options.partial) continue;
    const parsed = validateField(field, raw, errors);
    if (parsed !== undefined) value[field.name] = parsed;
  }

  const rawStatus = input.status;
  if (rawStatus !== undefined) {
    const allowed = entity.status?.values.map((v) => v.value) ?? [];
    if (!allowed.includes(String(rawStatus))) {
      errors.status = `حالة غير صالحة. المسموح: ${allowed.join("، ")}.`;
    } else {
      value.status = String(rawStatus);
    }
  } else if (!options.partial) {
    value.status = entity.status?.initial ?? "";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value };
}

// ---------------------------------------------------------------------------
// معاملات قائمة السجلات
// ---------------------------------------------------------------------------

export interface ListQuery {
  search: string;
  filters: Record<string, string>;
  status: string | null;
  sort: string;
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
}

/**
 * يحوّل query string غير موثوق إلى كائن بقيم ضمن نطاقات معروفة.
 * الفرز مقيّد بقائمة بيضاء: اسم عمود عشوائي من المتصفح لا يصل إلى المخزن أبداً
 * (القرار D12 — هذا متجه حقن حقيقي وليس احتياطاً نظرياً).
 */
export function parseListQuery(sp: URLSearchParams, entity: EntitySpec): ListQuery {
  const get = (k: string) => (sp.get(k) ?? "").trim();

  const filters: Record<string, string> = {};
  for (const field of entity.fields) {
    if (!field.filter) continue;
    const raw = get(field.name);
    if (!raw) continue;
    if (field.type === "enum" && (field.options ?? []).includes(raw)) {
      filters[field.name] = raw;
    } else if (field.type === "ref" && /^[A-Z]{2,4}-\d{3,6}$/.test(raw)) {
      filters[field.name] = raw;
    }
  }

  const statusRaw = get("status");
  const statusAllowed = entity.status?.values.map((v) => v.value) ?? [];

  const sortable = ["created_at", "updated_at", "id", ...entity.fields.map((f) => f.name)];
  const sortRaw = get("sort");

  const page = Number.parseInt(get("page"), 10);
  const pageSize = Number.parseInt(get("pageSize"), 10);

  return {
    search: stripControlChars(get("search")).slice(0, MAX_SEARCH),
    filters,
    status: statusAllowed.includes(statusRaw) ? statusRaw : null,
    sort: sortable.includes(sortRaw) ? sortRaw : "created_at",
    dir: get("dir") === "asc" ? "asc" : "desc",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? Math.min(pageSize, 100) : 20,
  };
}
