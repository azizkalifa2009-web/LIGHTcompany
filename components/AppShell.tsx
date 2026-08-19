"use client";

// ============================================================================
// الهيكل العام: شريط جانبي يمين + رأس صفحة + درج للجوال
// ----------------------------------------------------------------------------
// مكوّن عميل لأنه يحمل حالة: طيّ الشريط، فتح الدرج، الوضع الداكن، القوائم
// المنسدلة. البيانات التي يعرضها تأتي جاهزة من الخادم عبر props — الشريط
// نفسه لا يجلب شيئاً.
//
// الاتجاه: الشريط على اليمين لأن الواجهة RTL. لاحظ أننا نستخدم خصائص
// منطقية (border-s، ps، me) لا يمين/يسار صريحة: لو صار dir = ltr في
// المواصفة انعكس التخطيط كاملاً بلا تعديل صنف واحد.
// ============================================================================

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import GlobalSearch from "@/components/GlobalSearch";
import NotificationsBell from "@/components/NotificationsBell";
import { useDarkMode, useRailCollapsed } from "@/components/preferences";
import type { NavItem } from "@/lib/spec";
import type { RoleName } from "@/lib/auth";

export interface ShellUser {
  name: string;
  username: string;
  role: RoleName;
  roleLabel: string;
}

// ---------------------------------------------------------------------------
// الوضع الداكن — الحالة تُقرأ من DOM عبر useSyncExternalStore (انظر preferences.ts)
// ---------------------------------------------------------------------------

function ThemeToggle() {
  const [dark, toggle] = useDarkMode();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      title={dark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-body transition hover:bg-inset hover:text-text"
    >
      <Icon name={dark ? "sun" : "moon"} size={17} />
      <span className="sr-only">تبديل الوضع الداكن</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// قائمة منسدلة صغيرة تُغلق بالنقر خارجها أو بـ Escape
// ---------------------------------------------------------------------------

function Dropdown({
  label,
  children,
  trigger,
  align = "start",
}: {
  label: string;
  children: React.ReactNode;
  trigger: React.ReactNode;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2 text-body transition hover:bg-inset hover:text-text"
        style={{ height: 36 }}
      >
        {trigger}
      </button>
      {open ? (
        <div
          role="menu"
          className={`absolute top-[calc(100%+6px)] z-50 min-w-52 rounded-[12px] border border-border bg-surface p-1 shadow-float ${align === "end" ? "start-0" : "end-0"}`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// الهيكل
// ---------------------------------------------------------------------------

export default function AppShell({
  children,
  nav,
  user,
  appName,
  slogan,
  unreadCount,
}: {
  children: React.ReactNode;
  nav: NavItem[];
  user: ShellUser;
  appName: string;
  slogan: string;
  unreadCount: number;
}) {
  const pathname = usePathname();
  const [railCollapsed, toggleRail] = useRailCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (route: string) =>
    pathname === route || (route !== "/dashboard" && pathname.startsWith(`${route}/`));

  const navList = (collapsed: boolean) => (
    <nav className="flex flex-col gap-0.5 px-2 pb-4">
      {nav.map((item) => {
        const active = isActive(item.route);
        return (
          <Link
            key={item.route}
            href={item.route}
            // إغلاق الدرج عند اختيار وجهة، بدل أثر جانبي يراقب المسار:
            // النقر هو الحدث الحقيقي، والمراقبة كانت وصفاً غير مباشر له
            onClick={() => setDrawerOpen(false)}
            title={collapsed ? item.name : undefined}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
              active
                ? "bg-brand/15 font-semibold text-brand-ink"
                : "text-body hover:bg-inset hover:text-text"
            } ${collapsed ? "justify-center" : ""}`}
          >
            <Icon name={item.icon} size={17} className="shrink-0" />
            {collapsed ? null : <span className="truncate">{item.name}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const brandBlock = (collapsed: boolean) => (
    <div className={`flex items-center gap-2.5 px-4 py-4 ${collapsed ? "justify-center px-2" : ""}`}>
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-bold"
        style={{ background: "var(--brand)", color: "var(--brand-contrast)" }}
      >
        L
      </span>
      {collapsed ? null : (
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold tracking-tight text-text">
            {appName}
          </span>
          <span className="block truncate text-[11px] text-muted">{slogan}</span>
        </span>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      {/* الشريط الجانبي — يمين الشاشة في وضع RTL */}
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 border-s border-border bg-surface transition-[width] duration-200 lg:block ${
          railCollapsed ? "w-[68px]" : "w-60"
        }`}
      >
        <div className="flex h-full flex-col">
          {brandBlock(railCollapsed)}
          <div className="min-h-0 flex-1 overflow-y-auto">{navList(railCollapsed)}</div>
          <button
            type="button"
            onClick={toggleRail}
            className="m-2 flex items-center justify-center gap-2 rounded-lg border border-border px-2 py-1.5 text-xs text-muted transition hover:bg-inset hover:text-text"
          >
            <Icon name="chevron" size={14} className={railCollapsed ? "rotate-180" : ""} />
            {railCollapsed ? null : "طيّ القائمة"}
          </button>
        </div>
      </aside>

      {/* درج الجوال */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-y-0 end-0 flex w-64 flex-col overflow-y-auto border-s border-border bg-surface shadow-float">
            <div className="flex items-center justify-between">
              {brandBlock(false)}
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="me-3 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-inset"
                aria-label="إغلاق"
              >
                <Icon name="x" size={17} />
              </button>
            </div>
            {navList(false)}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* الرأس */}
        <header className="no-print sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur">
          <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-body lg:hidden"
              aria-label="فتح القائمة"
            >
              <Icon name="menu" size={18} />
            </button>

            <GlobalSearch />

            <div className="ms-auto flex items-center gap-1.5">
              <NotificationsBell initialUnread={unreadCount} />

              <Dropdown
                label="اللغة"
                trigger={
                  <>
                    <span className="text-xs font-medium">ع</span>
                    <Icon name="chevron" size={13} className="rotate-90" />
                  </>
                }
              >
                <div className="px-2 py-1.5 text-xs text-muted">لغة الواجهة</div>
                <div className="flex items-center gap-2 rounded-lg bg-inset px-2 py-1.5 text-sm text-text">
                  <Icon name="check" size={14} /> العربية
                </div>
                <div
                  className="mt-0.5 flex cursor-not-allowed items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted"
                  title="غير مفعّلة في هذا الإصدار"
                >
                  English
                  <span className="ms-auto text-[10px]">قريباً</span>
                </div>
              </Dropdown>

              <ThemeToggle />

              <Dropdown
                label="حساب المستخدم"
                trigger={
                  <>
                    <span
                      className="grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold"
                      style={{ background: "var(--brand)", color: "var(--brand-contrast)" }}
                    >
                      {user.name.trim().charAt(0)}
                    </span>
                    <span className="hidden text-xs font-medium text-text sm:inline">
                      {user.name}
                    </span>
                    <Icon name="chevron" size={13} className="rotate-90" />
                  </>
                }
              >
                <div className="border-b border-border px-2 pb-2 pt-1">
                  <p className="text-sm font-medium text-text">{user.name}</p>
                  <p className="text-xs text-muted">
                    {user.roleLabel} · {user.username}
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="mt-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-body hover:bg-inset hover:text-text"
                >
                  <Icon name="settings" size={15} /> الإعدادات والصلاحيات
                </Link>
                <form action="/api/auth/logout" method="post">
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm text-bad hover:bg-bad/10"
                  >
                    <Icon name="logout" size={15} /> تسجيل الخروج
                  </button>
                </form>
              </Dropdown>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <div className="print-full mx-auto max-w-[1400px] px-3 py-5 sm:px-5">{children}</div>
        </main>

        <footer className="no-print px-4 pb-6 text-center text-xs text-muted">
          بيانات اصطناعية بالكامل — نظام تدريبي، غير معتمد للاستخدام الإنتاجي.
        </footer>
      </div>
    </div>
  );
}
