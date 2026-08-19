// ============================================================================
// شاشة الكيان — الجزء الخادمي
// ----------------------------------------------------------------------------
// يجلب البيانات ويحسب المؤشرات ويبني خيارات العلاقات، ثم يسلّم كل شيء
// جاهزاً إلى مكوّن العميل. المكوّنات العرضية لا تجلب بياناتها بنفسها
// (القرار B5): مكان واحد يُفتح عندما يكون الرقم خاطئاً.
//
// النداء هنا يقرأ من المخزن مباشرة ولا يمرّ بـ HTTP: نداء التطبيق لنفسه عبر
// الشبكة تكلفة بلا فائدة. الـ API موجود للمتصفح وللأنظمة الخارجية.
// ============================================================================

import { entities, entityByKey } from "@/app.spec";
import EntityWorkspace, { type RefOption } from "@/components/EntityWorkspace";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { can, getSession } from "@/lib/auth";
import { applyQuery, buildRefLabels } from "@/lib/query";
import { computeMetrics } from "@/lib/spec";
import { listAll } from "@/lib/store";
import { parseListQuery } from "@/lib/validate";

export type SearchParams = Record<string, string | string[] | undefined>;

function toURLSearchParams(sp: SearchParams): URLSearchParams {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === "string") out.set(key, value);
    else if (Array.isArray(value) && value[0]) out.set(key, value[0]);
  }
  return out;
}

export default async function EntityScreen({
  entityKey,
  searchParams,
  aiTriage = false,
}: {
  entityKey: string;
  searchParams: SearchParams;
  /** يفعّل لوحة الفرز الآلي في تفاصيل السجل — تستخدمه شاشة التنبيهات */
  aiTriage?: boolean;
}) {
  const entity = entityByKey(entityKey);
  if (!entity) {
    return <EmptyState title="كيان غير معرّف" hint={`لا يوجد كيان باسم ${entityKey} في المواصفة.`} />;
  }

  const session = await getSession();
  if (!can(session, entity.viewPerm)) {
    return (
      <>
        <PageHeader title={entity.labelPlural} />
        <EmptyState
          icon="alert"
          title="لا تملك صلاحية عرض هذه الشاشة"
          hint={`تحتاج صلاحية ${entity.viewPerm}. راجع صفحة الإعدادات لمعرفة صلاحيات دورك.`}
        />
      </>
    );
  }

  const all = await listAll();
  const rows = all[entity.key] ?? [];
  const query = parseListQuery(toURLSearchParams(searchParams), entity);
  const result = applyQuery(rows, query, entity, buildRefLabels(all, entities));
  const metrics = computeMetrics(rows, entity.metrics ?? []);

  // خيارات القوائم المنسدلة للعلاقات. نحدّها بمئتي عنصر: قائمة بمئة وثمانية
  // وعشرين مشروعاً مقبولة، وقائمة بعشرة آلاف تجمّد المتصفح.
  const refOptions: Record<string, RefOption[]> = {};
  for (const field of entity.fields) {
    if (field.type !== "ref" || !field.ref || refOptions[field.ref]) continue;
    const target = entityByKey(field.ref);
    if (!target) continue;
    refOptions[field.ref] = (all[field.ref] ?? [])
      .slice(0, 200)
      .map((r) => ({ id: String(r.id), label: String(r[target.titleField] ?? r.id) }))
      .sort((a, b) => a.label.localeCompare(b.label, "ar"));
  }

  return (
    <>
      <PageHeader title={entity.labelPlural} subtitle={entity.description} />

      {metrics.length > 0 ? (
        <section className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <StatCard
              key={m.key}
              label={m.label}
              value={m.display}
              suffix={m.suffix}
              icon={m.icon}
              hint={`${m.basis} من ${m.total} سجل`}
            />
          ))}
        </section>
      ) : null}

      <EntityWorkspace
        entity={entity}
        rows={result.rows}
        matched={result.matched}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        sort={query.sort}
        dir={query.dir}
        refOptions={refOptions}
        refLabels={buildRefLabels(all, entities)}
        canManage={can(session, entity.managePerm)}
        canUpdate={can(session, `update_${entity.key}`)}
        aiTriage={aiTriage}
      />
    </>
  );
}
