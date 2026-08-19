// ============================================================================
// المخزن — الجزء الوحيد في التطبيق الذي يقرأ ويكتب البيانات
// ----------------------------------------------------------------------------
// ثلاثة أوضاع، يختار التطبيق بينها من متغيّرات البيئة وحدها. لا شيء لتعديله
// في الشيفرة عند الترقية من وضع إلى آخر:
//
//   memory    (الافتراضي، صفر إعداد) — البيانات في ذاكرة الخادم، تضيع عند إعادة التشغيل.
//   file      (محلي فقط) — ملفات داخل .data/. لا تعمل على Vercel: نظام الملفات
//             هناك للقراءة فقط ويُعاد ضبطه مع كل نشر.
//   supabase  — قاعدة بيانات فعلية عبر واجهة REST المدمجة، بلا أي حزمة إضافية.
//
// أمان: المفتاح الخادمي يُقرأ من process.env ولا يصل إلى المتصفح أبداً، لأن هذا
// الملف لا يُستورد إلا من مكوّنات خادمية (لا يحمل "use client").
//
// هذا هو الحد الفاصل الذي يجعل ربط الأجهزة الحقيقية لاحقاً تغييراً في ملف واحد:
// عدّاد أو مسجّل بيانات فعلي يكتب عبر نفس الدوال، وبقية التطبيق لا يلاحظ.
// ============================================================================

import { promises as fs } from "node:fs";
import path from "node:path";
import { entities, entityByKey } from "@/app.spec";
import type { EntitySpec, RecordRow } from "@/lib/spec";
import { generateAll, nextId } from "@/lib/synthetic";

export type StorageMode = "memory" | "file" | "supabase";

const DATA_DIR = path.join(process.cwd(), ".data");

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

export function storageMode(): StorageMode {
  if (supabaseConfig()) return "supabase";
  if (process.env.DATA_FILE === "1") return "file";
  return "memory";
}

export function storageExplanation(): string {
  switch (storageMode()) {
    case "supabase":
      return "قاعدة بيانات Supabase — البيانات تبقى بعد إعادة التشغيل وبعد النشر.";
    case "file":
      return "ملفات محلية داخل .data/ — تبقى بعد إعادة التشغيل محلياً فقط، ولا تعمل على Vercel.";
    default:
      return "ذاكرة الخادم — البيانات تعود إلى بيانات العرض عند إعادة تشغيل الخادم.";
  }
}

// ---------------------------------------------------------------------------
// وضع الذاكرة
// ---------------------------------------------------------------------------

// globalThis يمنع ضياع البيانات مع إعادة التحميل الساخن أثناء التطوير،
// وهي أكثر مفاجأة تربك المتدرّب في أول ساعة.
const globalStore = globalThis as unknown as { __lightData?: Record<string, RecordRow[]> };

function memory(): Record<string, RecordRow[]> {
  if (!globalStore.__lightData) globalStore.__lightData = generateAll();
  return globalStore.__lightData;
}

// ---------------------------------------------------------------------------
// وضع الملف
// ---------------------------------------------------------------------------

function filePath(entity: EntitySpec): string {
  return path.join(DATA_DIR, `${entity.key}.json`);
}

async function readFileRows(entity: EntitySpec): Promise<RecordRow[]> {
  try {
    const raw = await fs.readFile(filePath(entity), "utf8");
    return JSON.parse(raw) as RecordRow[];
  } catch {
    // أول تشغيل: نكتب بيانات العرض إلى القرص ثم نقرأها
    const seeded = generateAll()[entity.key] ?? [];
    await writeFileRows(entity, seeded);
    return seeded;
  }
}

async function writeFileRows(entity: EntitySpec, rows: RecordRow[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(filePath(entity), JSON.stringify(rows, null, 2), "utf8");
}

// ---------------------------------------------------------------------------
// وضع Supabase — نداء HTTP عادي، بلا مكتبة عميل
// ---------------------------------------------------------------------------

async function supabase(pathAndQuery: string, init?: RequestInit) {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error("supabase_not_configured");
  const res = await fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`supabase_${res.status}`);
  return res;
}

// ---------------------------------------------------------------------------
// الواجهة الموحّدة — كل باقي التطبيق يستخدم هذه الدوال فقط
// ---------------------------------------------------------------------------

export async function listRecords(entityKey: string): Promise<RecordRow[]> {
  const entity = entityByKey(entityKey);
  if (!entity) return [];

  switch (storageMode()) {
    case "supabase": {
      const res = await supabase(`${entity.key}?select=*&order=created_at.desc`);
      return (await res.json()) as RecordRow[];
    }
    case "file":
      return readFileRows(entity);
    default:
      return memory()[entity.key] ?? [];
  }
}

/** كل الكيانات دفعة واحدة — تستخدمه اللوحة والتقارير والبحث الشامل */
export async function listAll(): Promise<Record<string, RecordRow[]>> {
  if (storageMode() === "memory") return memory();
  const out: Record<string, RecordRow[]> = {};
  for (const entity of entities) out[entity.key] = await listRecords(entity.key);
  return out;
}

export async function getRecord(
  entityKey: string,
  id: string,
): Promise<RecordRow | null> {
  const rows = await listRecords(entityKey);
  return rows.find((r) => String(r.id) === id) ?? null;
}

export async function createRecord(
  entityKey: string,
  values: Record<string, unknown>,
): Promise<RecordRow | null> {
  const entity = entityByKey(entityKey);
  if (!entity) return null;

  const now = new Date().toISOString();
  const existing = await listRecords(entityKey);

  const row: RecordRow = {
    ...values,
    id: nextId(existing, entity),
    status: String(values.status ?? entity.status?.initial ?? ""),
    created_at: now,
    updated_at: now,
    ai: (values.ai as RecordRow["ai"]) ?? null,
  };

  switch (storageMode()) {
    case "supabase": {
      const res = await supabase(entity.key, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify([row]),
      });
      const [saved] = (await res.json()) as RecordRow[];
      return saved ?? row;
    }
    case "file": {
      await writeFileRows(entity, [row, ...existing]);
      return row;
    }
    default:
      memory()[entity.key].unshift(row);
      return row;
  }
}

export async function updateRecord(
  entityKey: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<RecordRow | null> {
  const entity = entityByKey(entityKey);
  if (!entity) return null;
  const now = new Date().toISOString();

  switch (storageMode()) {
    case "supabase": {
      const res = await supabase(`${entity.key}?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ ...patch, updated_at: now }),
      });
      const [saved] = (await res.json()) as RecordRow[];
      return saved ?? null;
    }
    case "file": {
      const rows = await readFileRows(entity);
      const index = rows.findIndex((r) => String(r.id) === id);
      if (index === -1) return null;
      rows[index] = { ...rows[index], ...patch, updated_at: now };
      await writeFileRows(entity, rows);
      return rows[index];
    }
    default: {
      const rows = memory()[entity.key];
      const index = rows.findIndex((r) => String(r.id) === id);
      if (index === -1) return null;
      rows[index] = { ...rows[index], ...patch, updated_at: now };
      return rows[index];
    }
  }
}

/**
 * الحذف هنا حقيقي لأن المواصفة تطلب delete صراحةً في المشاريع والعملاء.
 * لو أردت حذفاً قابلاً للتراجع أثناء عرض حي، غيّر الحالة بدل استدعاء هذه الدالة.
 */
export async function deleteRecord(entityKey: string, id: string): Promise<boolean> {
  const entity = entityByKey(entityKey);
  if (!entity) return false;

  switch (storageMode()) {
    case "supabase": {
      await supabase(`${entity.key}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    }
    case "file": {
      const rows = await readFileRows(entity);
      const next = rows.filter((r) => String(r.id) !== id);
      if (next.length === rows.length) return false;
      await writeFileRows(entity, next);
      return true;
    }
    default: {
      const rows = memory()[entity.key];
      const index = rows.findIndex((r) => String(r.id) === id);
      if (index === -1) return false;
      rows.splice(index, 1);
      return true;
    }
  }
}

/**
 * السجلات التي تشير إلى سجلّ معيّن — يُستخدم قبل الحذف وفي صفحة التفاصيل.
 * حذف عميل له مشاريع يترك مشاريع بلا مالك، وهذا خطأ بيانات صامت.
 */
export async function relatedRecords(
  entityKey: string,
  id: string,
): Promise<{ entity: EntitySpec; rows: RecordRow[] }[]> {
  const out: { entity: EntitySpec; rows: RecordRow[] }[] = [];
  for (const other of entities) {
    const refFields = other.fields.filter((f) => f.type === "ref" && f.ref === entityKey);
    if (refFields.length === 0) continue;
    const rows = (await listRecords(other.key)).filter((r) =>
      refFields.some((f) => String(r[f.name] ?? "") === id),
    );
    if (rows.length > 0) out.push({ entity: other, rows });
  }
  return out;
}
