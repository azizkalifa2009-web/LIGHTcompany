"use client";

// ============================================================================
// المراقبة المباشرة — مستقبِل بثّ SSE
// ----------------------------------------------------------------------------
// EventSource جزء من المتصفح: لا حزمة، ولا مقبس ويب، ولا خادم منفصل. يعيد
// الاتصال تلقائياً عند انقطاع الشبكة، وهو بالضبط السلوك المطلوب في شاشة
// تُترك مفتوحة طوال اليوم على حائط غرفة التحكّم.
//
// اللقطة الأولى تأتي من الخادم مع رسم الصفحة: لا يرى المستخدم شبكة فارغة
// أو أصفاراً تقفز، بل أرقاماً صحيحة تبدأ بالتحرّك.
// ============================================================================

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Sparkline } from "@/components/Charts";
import { Card, SectionTitle } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import type { LiveSnapshot } from "@/lib/energy";

type Connection = "connecting" | "live" | "retrying" | "stopped";

const TONE_CLASS: Record<string, string> = {
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
  info: "text-info",
  muted: "text-muted",
};

export default function LiveMonitor({ initial }: { initial: LiveSnapshot }) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot>(initial);
  const [streamState, setStreamState] = useState<Connection>("connecting");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // الإيقاف لا يحتاج setState هنا: تنظيف التشغيل السابق يغلق الاتصال،
    // وحالة العرض "متوقف" مشتقّة أدناه من paused مباشرة.
    if (paused) return;

    const source = new EventSource("/api/live");

    source.onopen = () => setStreamState("live");
    source.onmessage = (event) => {
      try {
        setSnapshot(JSON.parse(event.data) as LiveSnapshot);
        setStreamState("live");
      } catch {
        // رسالة تالفة واحدة لا تُسقط الشاشة — ننتظر التالية
      }
    };
    source.onerror = () => {
      // المتصفح يعيد المحاولة من تلقائه؛ نُعلم المستخدم فقط
      setStreamState("retrying");
    };

    return () => source.close();
  }, [paused]);

  const connection: Connection = paused ? "stopped" : streamState;

  const stamp = new Date(snapshot.at);
  const timeLabel = Number.isNaN(stamp.getTime())
    ? "—"
    : new Intl.DateTimeFormat("ar-u-nu-latn", { timeStyle: "medium" }).format(stamp);

  return (
    <Card>
      <SectionTitle
        title="المراقبة المباشرة"
        hint={`آخر قراءة ${timeLabel} · ${snapshot.online} نظاماً متصلاً`}
        action={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                connection === "live"
                  ? "border-good/25 bg-good/10 text-good"
                  : connection === "retrying"
                    ? "border-warn/25 bg-warn/10 text-warn"
                    : "border-border bg-inset text-muted"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${connection === "live" ? "live-dot bg-good" : connection === "retrying" ? "bg-warn" : "bg-muted"}`}
              />
              {connection === "live"
                ? "بثّ مباشر"
                : connection === "retrying"
                  ? "إعادة الاتصال…"
                  : connection === "stopped"
                    ? "متوقف"
                    : "جارٍ الاتصال…"}
            </span>
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="grid h-7 w-7 place-items-center rounded-md border border-border text-muted hover:bg-inset hover:text-text"
              title={paused ? "استئناف البثّ" : "إيقاف البثّ مؤقتاً"}
              aria-label={paused ? "استئناف البثّ" : "إيقاف البثّ مؤقتاً"}
            >
              <Icon name={paused ? "refresh" : "x"} size={14} />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {snapshot.metrics.map((metric) => (
          <div key={metric.key} className="rounded-lg border border-border bg-inset/50 px-3 py-2.5">
            <p className="truncate text-[11px] text-muted">{metric.label}</p>
            <p
              className={`tabular mt-1 text-lg font-semibold ${TONE_CLASS[metric.tone] ?? "text-text"}`}
            >
              {formatNumber(metric.value, metric.decimals)}
              <span className="text-xs font-normal text-muted">{metric.suffix}</span>
            </p>
          </div>
        ))}
      </div>

      <div className="mt-3 border-t border-border pt-3">
        <p className="mb-1 text-[11px] text-muted">القدرة اللحظية — آخر دقيقة</p>
        <Sparkline values={snapshot.spark} />
      </div>
    </Card>
  );
}
