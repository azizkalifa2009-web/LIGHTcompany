// ============================================================================
// تطبيق البحث والفلترة والفرز والتقسيم على الصفحات
// ----------------------------------------------------------------------------
// منطق واحد يستخدمه الـ API والصفحات معاً. لو كُتب مرتين لاختلف الرقم بين
// الجدول والمؤشرات يوماً ما — وهذا نوع الخطأ الذي يستغرق ساعة لاكتشافه.
// ============================================================================

import type { EntitySpec, RecordRow } from "@/lib/spec";
import type { ListQuery } from "@/lib/validate";

export interface QueryResult {
  rows: RecordRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  /** العدد قبل التقسيم على الصفحات — يُستخدم في نص "٥ من ١٢٨" */
  matched: number;
}

export function applyQuery(
  all: RecordRow[],
  q: ListQuery,
  entity: EntitySpec,
  /** خرائط أسماء السجلات المرجعية، حتى يبحث المستخدم باسم العميل لا بمعرّفه */
  refLabels: Record<string, Record<string, string>> = {},
): QueryResult {
  let rows = all;

  if (q.search) {
    const needle = q.search.toLowerCase();
    const searchable = entity.fields.filter(
      (f) => f.type === "text" || f.type === "longtext" || f.type === "enum" || f.type === "ref",
    );
    rows = rows.filter((row) => {
      const parts = [String(row.id)];
      for (const field of searchable) {
        const raw = String(row[field.name] ?? "");
        parts.push(raw);
        if (field.type === "ref" && field.ref) {
          parts.push(refLabels[field.ref]?.[raw] ?? "");
        }
      }
      return parts.join(" ").toLowerCase().includes(needle);
    });
  }

  for (const [field, value] of Object.entries(q.filters)) {
    rows = rows.filter((row) => String(row[field] ?? "") === value);
  }

  if (q.status) rows = rows.filter((row) => row.status === q.status);

  const factor = q.dir === "asc" ? 1 : -1;
  rows = [...rows].sort((a, b) => {
    const av = a[q.sort];
    const bv = b[q.sort];
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
    return String(av ?? "").localeCompare(String(bv ?? ""), "ar") * factor;
  });

  const matched = rows.length;
  const totalPages = Math.max(1, Math.ceil(matched / q.pageSize));
  const page = Math.min(q.page, totalPages);
  const start = (page - 1) * q.pageSize;

  return {
    rows: rows.slice(start, start + q.pageSize),
    total: all.length,
    matched,
    page,
    pageSize: q.pageSize,
    totalPages,
  };
}

/** خريطة معرّف إلى اسم معروض، لكل كيان — تُبنى مرة وتُمرَّر للجدول والفلاتر */
export function buildRefLabels(
  data: Record<string, RecordRow[]>,
  entities: readonly EntitySpec[],
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const entity of entities) {
    const map: Record<string, string> = {};
    for (const row of data[entity.key] ?? []) {
      map[String(row.id)] = String(row[entity.titleField] ?? row.id);
    }
    out[entity.key] = map;
  }
  return out;
}
