// ============================================================================
// هيكل المنطقة المحمية
// ----------------------------------------------------------------------------
// كل صفحة داخل المجموعة (app) تمرّ من هنا: بلا جلسة صالحة لا يُرسم شيء،
// ويُحوَّل المستخدم إلى صفحة الدخول. هذا الحارس على الخادم، فلا تكفي محاولة
// الوصول المباشر إلى المسار لتجاوزه.
//
// تنبيه تعليمي: هذا يحمي *الصفحات*. الـ API يحمي نفسه بنفسه في كل معالج
// عبر guard() — لأن أي شخص يستطيع نداء /api/projects مباشرة بلا متصفح.
// ============================================================================

import { redirect } from "next/navigation";
import { spec } from "@/app.spec";
import AppShell from "@/components/AppShell";
import { can, getSession, ROLES } from "@/lib/auth";
import { listRecords } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  // القائمة تُرشَّح بالصلاحيات: المستخدم لا يرى رابطاً لا يستطيع فتحه.
  // الإخفاء راحة بصرية، والمنع الحقيقي في الخادم.
  const nav = spec.nav.filter((item) => can(session, item.perm));

  const alerts = can(session, "view_alerts") ? await listRecords("alerts") : [];
  const unread = alerts.filter((a) => a.is_read !== true).length;

  return (
    <AppShell
      nav={nav}
      appName={spec.app.company}
      slogan={spec.app.slogan}
      unreadCount={unread}
      user={{
        name: session.name,
        username: session.username,
        role: session.role,
        roleLabel: ROLES[session.role].label,
      }}
    >
      {children}
    </AppShell>
  );
}
