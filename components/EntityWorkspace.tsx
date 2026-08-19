"use client";

// ============================================================================
// مساحة عمل الكيان — الجدول والفلاتر والنموذج والتفاصيل في مكان واحد
// ----------------------------------------------------------------------------
// مكوّن واحد يخدم عشرة كيانات لأن كل ما يميّزها موصوف في المواصفة: الأعمدة،
// الفلاتر، أنواع الحقول، الحالات، الصلاحيات. إضافة كيان جديد لا تحتاج
// مكوّناً جديداً.
//
// الحالة موزّعة عمداً:
//   • الفلاتر والفرز والصفحة في عنوان URL — الشاشة تُشارَك كرابط، وزر الرجوع
//     يعمل كما يتوقّع المستخدم (القرار B6).
//   • فتح النموذج والتفاصيل في useState — حالة عابرة لا تستحق أن تُحفظ.
//
// الكتابة تمرّ دائماً عبر الـ API لا عبر إجراء خادمي: نفس المسار الذي
// سيستخدمه أي نظام خارجي، فما نختبره في المتصفح هو ما نسلّمه للتكامل.
// ============================================================================

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import AlertTriage from "@/components/AlertTriage";
import Icon from "@/components/Icon";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Notice,
  ProgressBar,
  Select,
  TextArea,
  TextInput,
} from "@/components/ui";
import { formatDateTime, formatValue } from "@/lib/format";
import {
  fieldTone,
  filterFields,
  formFields,
  statusValue,
  tableFields,
  type EntitySpec,
  type FieldSpec,
  type RecordRow,
} from "@/lib/spec";

export interface RefOption {
  id: string;
  label: string;
}

export interface WorkspaceProps {
  entity: EntitySpec;
  rows: RecordRow[];
  /** إجمالي المطابق قبل التقسيم على الصفحات */
  matched: number;
  total: number;
  page: number;
  totalPages: number;
  sort: string;
  dir: "asc" | "desc";
  refOptions: Record<string, RefOption[]>;
  refLabels: Record<string, Record<string, string>>;
  canManage: boolean;
  canUpdate: boolean;
  /**
   * تفعيل لوحة الفرز الآلي داخل تفاصيل السجل (شاشة التنبيهات).
   * علم منطقي لا دالة: الدوال لا تعبر الحدّ بين مكوّن الخادم ومكوّن العميل.
   */
  aiTriage?: boolean;
}

type Mode = { kind: "closed" } | { kind: "create" } | { kind: "edit"; row: RecordRow } | { kind: "view"; row: RecordRow };

export default function EntityWorkspace(props: WorkspaceProps) {
  const {
    entity,
    rows,
    matched,
    total,
    page,
    totalPages,
    sort,
    dir,
    refOptions,
    refLabels,
    canManage,
    canUpdate,
    aiTriage = false,
  } = props;

  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<Mode>({ kind: "closed" });
  const [banner, setBanner] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [searchDraft, setSearchDraft] = useState(searchParams.get("search") ?? "");

  const columns = useMemo(() => tableFields(entity), [entity]);
  const filters = useMemo(() => filterFields(entity), [entity]);

  // ?focus=ID قادم من البحث الشامل أو من جرس التنبيهات: نفتح السجل مباشرة.
  // مشتقّ لا أثر جانبي — اللوحة تُرسم مفتوحة من أول رسمة بدل أن تُفتح بعدها.
  const focusId = searchParams.get("focus");
  const [dismissedFocus, setDismissedFocus] = useState<string | null>(null);
  const focusRow =
    focusId && focusId !== dismissedFocus
      ? (rows.find((r) => String(r.id) === focusId) ?? null)
      : null;
  const activeMode: Mode =
    mode.kind !== "closed" ? mode : focusRow ? { kind: "view", row: focusRow } : { kind: "closed" };

  const closePanel = () => {
    // نتذكّر أن هذا المعرّف أُغلق، وإلا أعاد ?focus فتح اللوحة فوراً
    if (focusId) setDismissedFocus(focusId);
    setMode({ kind: "closed" });
  };

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(timer);
  }, [banner]);

  const setParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    // أي تغيير في الترشيح يعيدنا إلى الصفحة الأولى، وإلا ظهرت صفحة فارغة
    if (!("page" in changes)) next.delete("page");
    startTransition(() => router.push(`${entity.route}?${next.toString()}`));
  };

  const toggleSort = (name: string) => {
    const nextDir = sort === name && dir === "desc" ? "asc" : "desc";
    setParams({ sort: name, dir: nextDir });
  };

  const refresh = () => startTransition(() => router.refresh());

  // -------------------------------------------------------------------------
  // عمليات الكتابة
  // -------------------------------------------------------------------------

  const changeStatus = async (row: RecordRow, status: string) => {
    const res = await fetch(`/api/${entity.key}/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setBanner({ tone: "good", text: `تم تحديث حالة ${row.id}.` });
      refresh();
    } else {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      setBanner({ tone: "bad", text: data.message ?? "تعذّر تحديث الحالة." });
    }
  };

  const remove = async (row: RecordRow) => {
    const label = String(row[entity.titleField] ?? row.id);
    if (!confirm(`حذف «${label}» نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    const res = await fetch(`/api/${entity.key}/${row.id}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (res.ok) {
      setBanner({ tone: "good", text: `تم حذف ${row.id}.` });
      closePanel();
      refresh();
    } else {
      setBanner({ tone: "bad", text: data.message ?? "تعذّر الحذف." });
    }
  };

  // -------------------------------------------------------------------------
  // العرض
  // -------------------------------------------------------------------------

  const cellContent = (row: RecordRow, field: FieldSpec) => {
    const raw = row[field.name];

    if (field.name === entity.titleField) {
      return <span className="font-medium text-text">{String(raw ?? "—")}</span>;
    }
    if (field.progress) {
      return <ProgressBar value={Number(raw ?? 0)} />;
    }
    if (field.badge && field.type === "enum") {
      return <Badge label={String(raw ?? "—")} tone={fieldTone(field, raw)} />;
    }
    if (field.type === "boolean") {
      return raw ? (
        <Icon name="check" size={15} className="text-good" />
      ) : (
        <span className="text-xs text-muted">لا</span>
      );
    }
    if (field.type === "ref" && field.ref) {
      const label = refLabels[field.ref]?.[String(raw ?? "")] ?? "";
      return <span className="text-body">{label || "—"}</span>;
    }
    return (
      <span className={field.type === "number" ? "tabular text-body" : "text-body"}>
        {formatValue(raw, field)}
      </span>
    );
  };

  const activeFilterCount =
    filters.filter((f) => searchParams.get(f.name)).length + (searchParams.get("status") ? 1 : 0);

  return (
    <div className="flex flex-col gap-4">
      {banner ? (
        <Notice tone={banner.tone === "good" ? "good" : "bad"} icon={banner.tone === "good" ? "check" : "alert"}>
          {banner.text}
        </Notice>
      ) : null}

      {/* شريط الأدوات */}
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setParams({ search: searchDraft.trim() || null });
            }}
            className="relative min-w-52 flex-1"
          >
            <Icon
              name="search"
              size={15}
              className="pointer-events-none absolute inset-y-0 start-2.5 my-auto text-muted"
            />
            <TextInput
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder={`ابحث في ${entity.labelPlural}…`}
              aria-label={`بحث في ${entity.labelPlural}`}
              className="ps-8"
            />
          </form>

          {entity.status ? (
            <Select
              value={searchParams.get("status") ?? ""}
              onChange={(e) => setParams({ status: e.target.value || null })}
              aria-label={entity.status.label}
              className="w-auto min-w-32"
            >
              <option value="">كل {entity.status.label}</option>
              {entity.status.values.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          ) : null}

          {filters.map((field) => (
            <Select
              key={field.name}
              value={searchParams.get(field.name) ?? ""}
              onChange={(e) => setParams({ [field.name]: e.target.value || null })}
              aria-label={field.label}
              className="w-auto min-w-32"
            >
              <option value="">كل {field.label}</option>
              {field.type === "ref" && field.ref
                ? (refOptions[field.ref] ?? []).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))
                : (field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
            </Select>
          ))}

          {activeFilterCount > 0 || searchParams.get("search") ? (
            <Button
              variant="quiet"
              icon="x"
              onClick={() => {
                setSearchDraft("");
                startTransition(() => router.push(entity.route));
              }}
            >
              مسح الترشيح
            </Button>
          ) : null}

          {canManage ? (
            <Button icon="plus" onClick={() => setMode({ kind: "create" })} className="ms-auto">
              إضافة {entity.label}
            </Button>
          ) : null}
        </div>

        <p className="text-xs text-muted">
          {pending ? (
            "جارٍ التحديث…"
          ) : (
            <>
              عرض <span className="tabular font-medium text-body">{rows.length}</span> من{" "}
              <span className="tabular font-medium text-body">{matched}</span> مطابق
              {matched !== total ? (
                <>
                  {" "}
                  (الإجمالي <span className="tabular">{total}</span>)
                </>
              ) : null}
            </>
          )}
        </p>
      </Card>

      {/* الجدول */}
      {rows.length === 0 ? (
        <EmptyState
          title={
            matched === 0 && total > 0
              ? "لا نتائج مطابقة لهذا الترشيح"
              : `لا توجد ${entity.labelPlural} بعد`
          }
          hint={
            matched === 0 && total > 0
              ? "جرّب توسيع الترشيح أو امسحه للعودة إلى القائمة الكاملة."
              : canManage
                ? `ابدأ بإضافة أول ${entity.label} من الزر أعلاه.`
                : "لا توجد بيانات، ودورك لا يسمح بالإضافة."
          }
          action={
            matched === 0 && total > 0 ? (
              <Button variant="ghost" icon="refresh" onClick={() => router.push(entity.route)}>
                مسح الترشيح
              </Button>
            ) : canManage ? (
              <Button icon="plus" onClick={() => setMode({ kind: "create" })}>
                إضافة {entity.label}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-inset text-start">
                  <th className="px-3 py-2.5 text-start text-xs font-medium text-muted">المعرّف</th>
                  {columns.map((field) => {
                    const active = sort === field.name;
                    return (
                      <th key={field.name} className="px-3 py-2.5 text-start text-xs font-medium text-muted">
                        <button
                          type="button"
                          onClick={() => toggleSort(field.name)}
                          className="inline-flex items-center gap-1 hover:text-text"
                          title={`الفرز حسب ${field.label}`}
                        >
                          {field.label}
                          {active ? (
                            <Icon name="chevron" size={12} className={dir === "asc" ? "-rotate-90" : "rotate-90"} />
                          ) : null}
                        </button>
                      </th>
                    );
                  })}
                  {entity.status ? (
                    <th className="px-3 py-2.5 text-start text-xs font-medium text-muted">
                      {entity.status.label}
                    </th>
                  ) : null}
                  <th className="px-3 py-2.5 text-start text-xs font-medium text-muted">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const status = statusValue(entity, String(row.status));
                  return (
                    <tr key={String(row.id)} className="transition hover:bg-inset/60">
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setMode({ kind: "view", row })}
                          className="font-mono text-[11px] text-muted underline-offset-2 hover:text-brand-ink hover:underline"
                        >
                          {String(row.id)}
                        </button>
                      </td>
                      {columns.map((field) => (
                        <td key={field.name} className="max-w-56 truncate px-3 py-2.5">
                          {cellContent(row, field)}
                        </td>
                      ))}
                      {entity.status ? (
                        <td className="px-3 py-2.5">
                          {canManage || canUpdate ? (
                            <select
                              value={String(row.status)}
                              onChange={(e) => void changeStatus(row, e.target.value)}
                              aria-label={`${entity.status.label} للسجل ${row.id}`}
                              className="rounded-full border border-border bg-surface px-2 py-1 text-xs text-text"
                            >
                              {entity.status.values.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge label={status.label} tone={status.tone} />
                          )}
                        </td>
                      ) : null}
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setMode({ kind: "view", row })}
                            title="عرض التفاصيل"
                            className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-inset hover:text-text"
                          >
                            <Icon name="eye" size={15} />
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setMode({ kind: "edit", row })}
                                title="تعديل"
                                className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-inset hover:text-text"
                              >
                                <Icon name="edit" size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void remove(row)}
                                title="حذف"
                                className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-bad/10 hover:text-bad"
                              >
                                <Icon name="trash" size={15} />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
              <Button
                variant="ghost"
                disabled={page <= 1}
                onClick={() => setParams({ page: String(page - 1) })}
              >
                السابق
              </Button>
              <span className="tabular text-xs text-muted">
                صفحة {page} من {totalPages}
              </span>
              <Button
                variant="ghost"
                disabled={page >= totalPages}
                onClick={() => setParams({ page: String(page + 1) })}
              >
                التالي
              </Button>
            </div>
          ) : null}
        </Card>
      )}

      {/* اللوحة الجانبية: إنشاء أو تعديل أو تفاصيل */}
      {activeMode.kind !== "closed" ? (
        <SidePanel
          title={
            activeMode.kind === "create"
              ? `إضافة ${entity.label}`
              : activeMode.kind === "edit"
                ? `تعديل ${entity.label}`
                : String(activeMode.row[entity.titleField] ?? activeMode.row.id)
          }
          onClose={closePanel}
        >
          {activeMode.kind === "view" ? (
            <DetailView
              entity={entity}
              row={activeMode.row}
              refLabels={refLabels}
              canManage={canManage}
              onEdit={() => setMode({ kind: "edit", row: activeMode.row })}
              onDelete={() => void remove(activeMode.row)}
              extra={aiTriage ? <AlertTriage row={activeMode.row} /> : null}
            />
          ) : (
            <RecordForm
              entity={entity}
              row={activeMode.kind === "edit" ? activeMode.row : null}
              refOptions={refOptions}
              onCancel={closePanel}
              onSaved={(message) => {
                setBanner({ tone: "good", text: message });
                closePanel();
                refresh();
              }}
            />
          )}
        </SidePanel>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// اللوحة الجانبية
// ---------------------------------------------------------------------------

function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    // منع تمرير الصفحة خلف اللوحة
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="إغلاق" onClick={onClose} className="flex-1 bg-black/40" />
      <div className="flex w-full max-w-lg flex-col overflow-y-auto border-s border-border bg-surface shadow-float">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
          <h2 className="truncate text-base font-semibold text-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-inset hover:text-text"
          >
            <Icon name="x" size={17} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// عرض التفاصيل
// ---------------------------------------------------------------------------

function DetailView({
  entity,
  row,
  refLabels,
  canManage,
  onEdit,
  onDelete,
  extra,
}: {
  entity: EntitySpec;
  row: RecordRow;
  refLabels: Record<string, Record<string, string>>;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
  extra?: React.ReactNode;
}) {
  const status = statusValue(entity, String(row.status));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted">{String(row.id)}</span>
        {entity.status ? <Badge label={status.label} tone={status.tone} /> : null}
      </div>

      <dl className="divide-y divide-border rounded-lg border border-border">
        {entity.fields.map((field) => {
          const raw = row[field.name];
          const label =
            field.type === "ref" && field.ref
              ? (refLabels[field.ref]?.[String(raw ?? "")] ?? String(raw ?? "—"))
              : formatValue(raw, field);
          return (
            <div key={field.name} className="flex gap-3 px-3 py-2 text-sm">
              <dt className="w-36 shrink-0 text-muted">{field.label}</dt>
              <dd className="min-w-0 flex-1 break-words text-text">{label || "—"}</dd>
            </div>
          );
        })}
        <div className="flex gap-3 px-3 py-2 text-sm">
          <dt className="w-36 shrink-0 text-muted">أُنشئ في</dt>
          <dd className="flex-1 text-text">{formatDateTime(String(row.created_at))}</dd>
        </div>
        <div className="flex gap-3 px-3 py-2 text-sm">
          <dt className="w-36 shrink-0 text-muted">آخر تحديث</dt>
          <dd className="flex-1 text-text">{formatDateTime(String(row.updated_at))}</dd>
        </div>
      </dl>

      {extra}

      {canManage ? (
        <div className="flex gap-2">
          <Button icon="edit" onClick={onEdit}>
            تعديل
          </Button>
          <Button variant="danger" icon="trash" onClick={onDelete}>
            حذف
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// نموذج الإنشاء والتعديل
// ---------------------------------------------------------------------------

function RecordForm({
  entity,
  row,
  refOptions,
  onCancel,
  onSaved,
}: {
  entity: EntitySpec;
  row: RecordRow | null;
  refOptions: Record<string, RefOption[]>;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const fields = useMemo(() => formFields(entity), [entity]);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const field of fields) {
      const raw = row?.[field.name];
      initial[field.name] =
        raw === undefined || raw === null ? "" : field.type === "boolean" ? String(raw) : String(raw);
    }
    return initial;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError("");

    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const raw = values[field.name] ?? "";
      if (field.type === "boolean") payload[field.name] = raw === "true";
      else if (field.type === "number") payload[field.name] = raw === "" ? "" : Number(raw);
      else payload[field.name] = raw;
    }

    const url = row ? `/api/${entity.key}/${row.id}` : `/api/${entity.key}`;
    try {
      const res = await fetch(url, {
        method: row ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        fields?: Record<string, string>;
        id?: string;
      };
      if (!res.ok) {
        setErrors(data.fields ?? {});
        setFormError(data.message ?? "تعذّر الحفظ.");
        return;
      }
      onSaved(row ? `تم تحديث ${row.id}.` : `تمت إضافة ${data.id ?? entity.label}.`);
    } catch {
      setFormError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      {formError ? (
        <Notice tone="bad" icon="alert">
          {formError}
        </Notice>
      ) : null}

      {fields.map((field) => {
        const id = `${entity.key}-${field.name}`;
        const value = values[field.name] ?? "";
        const common = { id, name: field.name, "aria-invalid": Boolean(errors[field.name]) };

        return (
          <Field
            key={field.name}
            id={id}
            label={field.label}
            required={field.required}
            error={errors[field.name]}
            help={field.help}
          >
            {field.type === "longtext" ? (
              <TextArea
                {...common}
                value={value}
                maxLength={field.maxLength}
                onChange={(e) => set(field.name, e.target.value)}
              />
            ) : field.type === "enum" ? (
              <Select {...common} value={value} onChange={(e) => set(field.name, e.target.value)}>
                <option value="">— اختر —</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            ) : field.type === "ref" ? (
              <Select {...common} value={value} onChange={(e) => set(field.name, e.target.value)}>
                <option value="">— اختر —</option>
                {(refOptions[field.ref ?? ""] ?? []).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            ) : field.type === "boolean" ? (
              <Select {...common} value={value || "false"} onChange={(e) => set(field.name, e.target.value)}>
                <option value="false">لا</option>
                <option value="true">نعم</option>
              </Select>
            ) : (
              <TextInput
                {...common}
                type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                value={value}
                min={field.min}
                max={field.max}
                maxLength={field.maxLength}
                step={field.decimals ? 0.1 : undefined}
                onChange={(e) => set(field.name, e.target.value)}
              />
            )}
          </Field>
        );
      })}

      <p className="rounded-lg bg-inset px-3 py-2 text-xs text-muted">
        التحقق النهائي يقع في الخادم. حتى لو تجاوزت هذا النموذج ونادَيت الـ API
        مباشرة، القواعد نفسها تُطبَّق.
      </p>

      <div className="flex gap-2 pt-1">
        <Button type="submit" disabled={busy}>
          {busy ? "جارٍ الحفظ…" : row ? "حفظ التعديلات" : "إضافة"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          إلغاء
        </Button>
      </div>
    </form>
  );
}
