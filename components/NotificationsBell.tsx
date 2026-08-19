"use client";

// ============================================================================
// جرس التنبيهات
// ----------------------------------------------------------------------------
// العدد الأولي يأتي من الخادم مع أول رسم (فلا يظهر صفر ثم يقفز)، ثم يُحدَّث
// كل نصف دقيقة. هذا استقصاء بسيط عن قصد: البث اللحظي محجوز لصفحة المراقبة
// حيث تتغيّر الأرقام كل ثانية، أما عدّاد التنبيهات فلا يستحق اتصالاً دائماً.
// ============================================================================

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

interface AlertItem {
  id: string;
  title: string;
  message: string;
  severity: string;
  tone: "bad" | "warn" | "info" | "muted" | "good";
  project: string;
  when: string;
}

const TONE_TEXT: Record<string, string> = {
  bad: "text-bad",
  warn: "text-warn",
  info: "text-info",
  good: "text-good",
  muted: "text-muted",
};

export default function NotificationsBell({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<AlertItem[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const ref = useRef<HTMLDivElement>(null);

  const load = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { unread: number; items: AlertItem[] };
      setUnread(data.unread);
      setItems(data.items);
      setState("idle");
    } catch {
      setState("error");
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      // نحدّث العدّاد في الخلفية فقط عندما تكون اللسان ظاهرة — لا داعي
      // لاستهلاك الشبكة على تبويب مخفي
      if (document.visibilityState === "visible") void load();
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // الجلب يقع في معالج الفتح لا في أثر جانبي: الفتح فعل من المستخدم،
  // ووصفه كـ "أثر على تغيّر open" التفاف على الحدث الحقيقي.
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
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void load();
        }}
        aria-expanded={open}
        aria-label={`التنبيهات${unread > 0 ? ` — ${unread} غير مقروء` : ""}`}
        className="relative grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-body transition hover:bg-inset hover:text-text"
      >
        <Icon name="bell" size={17} />
        {unread > 0 ? (
          <span
            className="absolute -top-1 -start-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white"
            style={{ background: "var(--bad)" }}
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute top-[calc(100%+6px)] z-50 w-80 rounded-[12px] border border-border bg-surface p-1 shadow-float">
          <div className="flex items-center justify-between border-b border-border px-2 pb-2 pt-1.5">
            <p className="text-sm font-semibold text-text">آخر التنبيهات</p>
            <span className="text-xs text-muted">{unread} غير مقروء</span>
          </div>

          {state === "loading" && items.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">جارٍ التحميل…</p>
          ) : state === "error" ? (
            <div className="px-3 py-4 text-sm">
              <p className="text-bad">تعذّر تحميل التنبيهات.</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-1 text-xs text-brand-ink underline"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : items.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">لا تنبيهات جديدة. الأنظمة تعمل بشكل طبيعي.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/alerts?focus=${item.id}`}
                    onClick={() => setOpen(false)}
                    className="flex gap-2 rounded-lg px-2 py-2 transition hover:bg-inset"
                  >
                    <Icon
                      name="alert"
                      size={15}
                      className={`mt-0.5 shrink-0 ${TONE_TEXT[item.tone] ?? "text-muted"}`}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-text">
                        {item.title}
                      </span>
                      <span className="line-clamp-2 block text-xs text-body">{item.message}</span>
                      <span className="mt-0.5 block text-[11px] text-muted">
                        {item.project} · {item.when}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link
            href="/alerts"
            onClick={() => setOpen(false)}
            className="mt-1 block rounded-lg bg-inset px-2 py-2 text-center text-xs font-medium text-text hover:bg-border"
          >
            عرض كل التنبيهات
          </Link>
        </div>
      ) : null}
    </div>
  );
}
