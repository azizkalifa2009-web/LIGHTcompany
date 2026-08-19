"use client";

// ============================================================================
// البحث الشامل — يبحث في كل الكيانات دفعة واحدة
// ----------------------------------------------------------------------------
// البحث يقع في الخادم (/api/search) لا في المتصفح: إرسال كل السجلات إلى
// المتصفح ليبحث فيها يعني تسريب بيانات لا يراها المستخدم أصلاً، ويعني
// أن الصفحة تثقل كلما كبرت قاعدة البيانات.
//
// المؤقّت (debounce) هنا ليس تحسيناً تجميلياً: بدونه يرسل حرفٌ واحد طلباً.
// ============================================================================

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

interface Hit {
  entityKey: string;
  entityLabel: string;
  icon: string;
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export default function GlobalSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = query.trim();
    // أقل من حرفين: لا طلب ولا تصفير حالة هنا. القائمة نفسها لا تُرسم في هذه
    // الحالة، والتصفير يقع في معالج الكتابة — الأثر الجانبي يتزامن مع الشبكة
    // فقط، ولا يُستخدم لاشتقاق حالة كان يمكن حسابها مباشرة.
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("search_failed");
        const data = (await res.json()) as { hits: Hit[] };
        setHits(data.hits ?? []);
        setError("");
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError("تعذّر تنفيذ البحث الآن.");
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      // اختصار المشرفين: الضغط على "/" ينقل التركيز إلى البحث
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        boxRef.current?.querySelector("input")?.focus();
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <div className="relative">
        <Icon
          name="search"
          size={16}
          className="pointer-events-none absolute inset-y-0 start-2.5 my-auto text-muted"
        />
        <input
          value={query}
          onChange={(e) => {
            const value = e.target.value;
            setQuery(value);
            setOpen(true);
            // نتائج الكلمة السابقة لا تخصّ الكلمة الجديدة
            if (value.trim().length < 2) {
              setHits([]);
              setError("");
              setLoading(false);
            }
          }}
          onFocus={() => setOpen(true)}
          placeholder="ابحث في المشاريع والعملاء والتنبيهات… (اضغط /)"
          aria-label="بحث شامل"
          className="h-9 w-full rounded-lg border border-border bg-inset ps-8 pe-3 text-sm text-text placeholder:text-muted focus:border-brand focus:bg-surface"
        />
      </div>

      {open && query.trim().length >= 2 ? (
        <div className="absolute top-[calc(100%+6px)] z-50 max-h-96 w-full overflow-y-auto rounded-[12px] border border-border bg-surface p-1 shadow-float">
          {loading ? (
            <p className="px-3 py-3 text-sm text-muted">جارٍ البحث…</p>
          ) : error ? (
            <p className="px-3 py-3 text-sm text-bad">{error}</p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted">
              لا نتائج مطابقة لـ «{query.trim()}». جرّب اسم مشروع أو معرّفاً مثل PRJ-1004.
            </p>
          ) : (
            hits.map((hit) => (
              <button
                key={`${hit.entityKey}-${hit.id}`}
                type="button"
                onClick={() => go(hit.href)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition hover:bg-inset"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-inset text-muted">
                  <Icon name={hit.icon} size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-text">{hit.title}</span>
                  <span className="block truncate text-xs text-muted">{hit.subtitle}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted">{hit.id}</span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
