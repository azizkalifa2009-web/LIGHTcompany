"use client";

// ============================================================================
// شريط أدوات التقارير: اختيار النوع، الترشيح، التصدير، الطباعة
// ----------------------------------------------------------------------------
// التصدير رابط عادي لا نداء fetch: المتصفح يتولّى التنزيل، ولا نبني الملف
// في الذاكرة ثم نحوّله إلى blob بلا داعٍ. الرابط نفسه يحمل الترشيح، فما
// يُنزَّل مطابق لما يُعرض.
// ============================================================================

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import Icon from "@/components/Icon";
import { Button, Card, Field, Select, TextInput } from "@/components/ui";

interface Option {
  id: string;
  label: string;
}

export default function ReportToolbar({
  types,
  active,
  filters,
  projectOptions,
  customerOptions,
}: {
  types: { key: string; label: string; description: string; icon: string }[];
  active: string;
  filters: { from: string; to: string; project: string; customer: string };
  projectOptions: Option[];
  customerOptions: Option[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const setParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    startTransition(() => router.push(`/reports?${next.toString()}`));
  };

  const exportHref = (format: "csv" | "excel") => {
    const params = new URLSearchParams({ type: active, format });
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.project) params.set("project", filters.project);
    if (filters.customer) params.set("customer", filters.customer);
    return `/api/reports/export?${params.toString()}`;
  };

  const hasFilters = Boolean(filters.from || filters.to || filters.project || filters.customer);

  return (
    <div className="no-print flex flex-col gap-3">
      {/* اختيار نوع التقرير */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((type) => (
          <button
            key={type.key}
            type="button"
            onClick={() => setParams({ type: type.key })}
            className={`flex items-start gap-2.5 rounded-[12px] border p-3 text-start transition ${
              active === type.key
                ? "border-brand bg-brand/10"
                : "border-border bg-surface hover:bg-inset"
            }`}
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                active === type.key ? "bg-brand/20 text-brand-ink" : "bg-inset text-muted"
              }`}
            >
              <Icon name={type.icon} size={16} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-text">{type.label}</span>
              <span className="block text-xs leading-snug text-muted">{type.description}</span>
            </span>
          </button>
        ))}
      </div>

      {/* الترشيح والتصدير */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field id="from" label="من تاريخ">
            <TextInput
              id="from"
              type="date"
              value={filters.from}
              onChange={(e) => setParams({ from: e.target.value || null })}
            />
          </Field>
          <Field id="to" label="إلى تاريخ">
            <TextInput
              id="to"
              type="date"
              value={filters.to}
              onChange={(e) => setParams({ to: e.target.value || null })}
            />
          </Field>
          <Field id="project" label="المشروع">
            <Select
              id="project"
              value={filters.project}
              onChange={(e) => setParams({ project: e.target.value || null })}
            >
              <option value="">كل المشاريع</option>
              {projectOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="customer" label="العميل">
            <Select
              id="customer"
              value={filters.customer}
              onChange={(e) => setParams({ customer: e.target.value || null })}
            >
              <option value="">كل العملاء</option>
              {customerOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <a
            href={exportHref("csv")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-brand-contrast transition hover:brightness-105"
          >
            <Icon name="download" size={15} />
            تصدير CSV
          </a>
          <a
            href={exportHref("excel")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm text-text transition hover:bg-inset"
          >
            <Icon name="download" size={15} />
            تصدير Excel
          </a>
          <Button variant="ghost" icon="printer" onClick={() => window.print()}>
            طباعة أو حفظ PDF
          </Button>

          {hasFilters ? (
            <Button
              variant="quiet"
              icon="x"
              onClick={() => startTransition(() => router.push(`/reports?type=${active}`))}
            >
              مسح الترشيح
            </Button>
          ) : null}

          {pending ? <span className="text-xs text-muted">جارٍ التحديث…</span> : null}
        </div>
      </Card>
    </div>
  );
}
