// ============================================================================
// الإعدادات — الحالة الحقيقية للنظام، لا مفاتيح تجميلية
// ----------------------------------------------------------------------------
// كل ما في هذه الصفحة يقرأ الحالة الفعلية: وضع التخزين، مزوّد الذكاء
// الاصطناعي، قنوات التنبيه، الأدوار والصلاحيات. مفتاح لا يفعل شيئاً أسوأ من
// غياب المفتاح، لأنه يوهم المستخدم أنه ضبط شيئاً.
//
// ما ليس مفعّلاً مذكور صراحةً بأنه غير مفعّل وكيف يُفعَّل.
// ============================================================================

import { entities, spec } from "@/app.spec";
import { Badge, Card, EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import Icon from "@/components/Icon";
import { aiExplanation, aiMode, aiModel } from "@/lib/ai";
import { can, getSession, ROLES, type RoleName } from "@/lib/auth";
import { emailChannelStatus } from "@/lib/notify";
import { listAll, storageExplanation, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "الإعدادات" };

const ALL_PERMISSIONS = [
  "view_dashboard",
  "view_projects",
  "manage_projects",
  "view_customers",
  "manage_customers",
  "view_monitoring",
  "view_technicians",
  "manage_technicians",
  "view_maintenance",
  "manage_maintenance",
  "update_maintenance",
  "view_alerts",
  "update_alerts",
  "view_reports",
  "manage_reports",
  "view_settings",
  "manage_settings",
  "use_ai",
];

export default async function SettingsPage() {
  const session = await getSession();
  if (!can(session, "view_settings")) {
    return (
      <>
        <PageHeader title="الإعدادات" />
        <EmptyState
          icon="alert"
          title="الإعدادات متاحة لمدير النظام فقط"
          hint="دورك الحالي لا يملك صلاحية view_settings. تواصل مع مدير النظام إن احتجت الوصول."
        />
      </>
    );
  }

  const all = await listAll();
  const email = emailChannelStatus();

  const rows: { label: string; value: string; tone: "good" | "warn" | "muted"; note: string }[] = [
    {
      label: "وضع التخزين",
      value: storageMode(),
      tone: storageMode() === "memory" ? "warn" : "good",
      note: storageExplanation(),
    },
    {
      label: "مزوّد الذكاء الاصطناعي",
      value: aiMode() === "mock" ? "وهمي (mock)" : `بوابة — ${aiModel()}`,
      tone: aiMode() === "mock" ? "warn" : "good",
      note: aiExplanation(),
    },
    {
      label: "تنبيهات داخل التطبيق",
      value: "مفعّلة",
      tone: "good",
      note: "الجرس في الرأس وصفحة التنبيهات، محدّثة كل ثلاثين ثانية.",
    },
    {
      label: "تنبيهات البريد",
      value: email.enabled ? "مفعّلة" : "غير مفعّلة",
      tone: email.enabled ? "good" : "muted",
      note: email.explanation,
    },
    {
      label: "البثّ اللحظي",
      value: "SSE على /api/live",
      tone: "good",
      note: "قراءة كل ثلاث ثوانٍ، مع إعادة اتصال تلقائية وسقف خمس دقائق للاتصال الواحد.",
    },
    {
      label: "سرّ توقيع الجلسة",
      value: process.env.SESSION_SECRET ? "مضبوط" : "افتراضي للتطوير",
      tone: process.env.SESSION_SECRET ? "good" : "warn",
      note: process.env.SESSION_SECRET
        ? "الجلسات موقّعة بمفتاح من متغيّرات البيئة."
        : "اضبط SESSION_SECRET قبل النشر، وإلا كانت الجلسات قابلة للتزوير.",
    },
  ];

  return (
    <>
      <PageHeader
        title="الإعدادات"
        subtitle="حالة النظام الفعلية، والأدوار والصلاحيات، وما يلزم قبل النشر."
      />

      {/* حالة النظام */}
      <Card>
        <SectionTitle title="حالة النظام" hint="مقروءة من البيئة لحظة فتح الصفحة" />
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.label} className="flex flex-wrap items-start gap-2 py-2.5">
              <span className="w-44 shrink-0 text-sm text-muted">{row.label}</span>
              <span className="shrink-0">
                <Badge label={row.value} tone={row.tone} />
              </span>
              <span className="min-w-40 flex-1 text-xs leading-relaxed text-body">{row.note}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* الأدوار والصلاحيات */}
      <Card className="mt-4" padded={false}>
        <div className="p-4 pb-0">
          <SectionTitle
            title="الأدوار والصلاحيات"
            hint="الخادم يتحقّق من هذه الصلاحيات في كل معالج مسار — إخفاء الزر ليس حماية."
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-y border-border bg-inset">
                <th className="px-3 py-2.5 text-start text-xs font-medium text-muted">الصلاحية</th>
                {(Object.keys(ROLES) as RoleName[]).map((role) => (
                  <th key={role} className="px-3 py-2.5 text-center text-xs font-medium text-muted">
                    {ROLES[role].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ALL_PERMISSIONS.map((permission) => (
                <tr key={permission} className="hover:bg-inset/60">
                  <td className="px-3 py-2 font-mono text-[11px] text-body">{permission}</td>
                  {(Object.keys(ROLES) as RoleName[]).map((role) => {
                    const allowed =
                      ROLES[role].permissions.includes("all") ||
                      ROLES[role].permissions.includes(permission);
                    return (
                      <td key={role} className="px-3 py-2 text-center">
                        {allowed ? (
                          <Icon name="check" size={15} className="mx-auto text-good" />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border px-4 py-2.5 text-xs leading-relaxed text-muted">
          دورك الحالي: <span className="font-medium text-body">{ROLES[session!.role].label}</span> —{" "}
          {ROLES[session!.role].description}
        </p>
      </Card>

      {/* الكيانات وبيانات العرض */}
      <Card className="mt-4">
        <SectionTitle
          title="الكيانات وبيانات العرض"
          hint="كلها مولّدة من app.spec.ts ببذرة ثابتة: نفس الأرقام على كل جهاز."
        />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {entities.map((entity) => (
            <div key={entity.key} className="rounded-lg border border-border bg-inset/40 p-2.5">
              <div className="flex items-center gap-2">
                <Icon name={entity.icon} size={15} className="text-muted" />
                <span className="text-sm font-medium text-text">{entity.labelPlural}</span>
                <span className="tabular ms-auto text-sm text-body">
                  {(all[entity.key] ?? []).length}
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-muted">
                /api/{entity.key} · بذرة {entity.seed.randomSeed}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* الهوية */}
      <Card className="mt-4">
        <SectionTitle
          title="الهوية البصرية"
          hint="غيّر هذه القيم في app/globals.css وapp.spec.ts معاً."
        />
        <div className="flex flex-wrap gap-3">
          {[
            { label: "اللون الأساسي", value: spec.brand.primary },
            { label: "اللون الثانوي", value: spec.brand.secondary },
            { label: "لون التمييز", value: spec.brand.accent },
          ].map((color) => (
            <div key={color.label} className="flex items-center gap-2">
              <span
                className="h-8 w-8 rounded-lg border border-border"
                style={{ background: color.value }}
              />
              <span className="text-xs">
                <span className="block text-body">{color.label}</span>
                <span className="block font-mono text-muted">{color.value}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* ما يلزم قبل النشر */}
      <Card className="mt-4">
        <SectionTitle title="قبل النشر إلى بيئة حقيقية" hint="قائمة صريحة، لا افتراضات" />
        <ul className="flex flex-col gap-2 text-sm text-body">
          {[
            "اضبط SESSION_SECRET بقيمة عشوائية طويلة في متغيّرات البيئة.",
            "احذف حسابات العرض الأربعة واستبدلها بمزوّد هوية حقيقي (Supabase Auth).",
            "استبدل SHA-256 في lib/auth.ts بخوارزمية اشتقاق بطيئة مثل scrypt أو Argon2.",
            "انقل التخزين إلى Supabase: وضع الذاكرة يفقد البيانات مع كل إعادة تشغيل.",
            "راجع أن كل البيانات المرفوعة اصطناعية — لا أسماء عملاء ولا أرقام حقيقية.",
            "شغّل npm run build محلياً قبل أي نشر، واقرأ الأخطاء هنا لا في سجلّ المنصّة.",
          ].map((item) => (
            <li key={item} className="flex gap-2">
              <Icon name="chevron" size={14} className="mt-1 shrink-0 rotate-180 text-muted" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
