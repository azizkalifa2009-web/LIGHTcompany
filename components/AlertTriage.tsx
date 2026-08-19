"use client";

// ============================================================================
// لوحة الفرز الآلي للتنبيه — واجهة ميزة الذكاء الاصطناعي
// ----------------------------------------------------------------------------
// ثلاث قواعد ظاهرة للمستخدم في هذه اللوحة:
//   1. الميزة لا تعمل تلقائياً عند فتح التنبيه — تحتاج ضغطة. النداء التلقائي
//      يعني نداءً لكل فتح، وفاتورة تنمو بلا سبب (القرار F11).
//   2. المخرجات مُعلَّمة كاقتراح آلي يحتاج مراجعة، مع إظهار المزوّد المستخدم.
//      المشغّل يجب أن يعرف ما لا يُوثق به كلياً (القرار F13).
//   3. ما حُجب قبل الإرسال يُعرض صراحة، فالتنقيح يصبح مرئياً لا وعداً.
// ============================================================================

import { useState } from "react";
import Icon from "@/components/Icon";
import { AiTag, Button, Notice } from "@/components/ui";
import type { RecordRow } from "@/lib/spec";

interface TriageResult {
  probable_cause: string;
  recommended_action: string;
  suggested_severity: string;
  suggested_priority: string;
}

interface TriageResponse {
  mode: "mock" | "gateway";
  result: TriageResult;
  redacted: Record<string, number>;
  note?: string;
  latencyMs: number;
  explanation: string;
  promptVersion: string;
}

const REDACTION_LABELS: Record<string, string> = {
  phone: "رقم هاتف",
  national_id: "رقم وطني",
  email: "بريد إلكتروني",
  iban: "رقم حساب",
  ip: "عنوان شبكة",
  secret: "مفتاح",
};

export default function AlertTriage({ row }: { row: RecordRow }) {
  const [data, setData] = useState<TriageResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId: String(row.id) }),
      });
      const body = (await res.json()) as TriageResponse & { message?: string };
      if (!res.ok) {
        setError(body.message ?? "تعذّر تشغيل الفرز الآلي.");
        return;
      }
      setData(body);
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(false);
    }
  };

  const redactionHits = data ? Object.entries(data.redacted) : [];

  return (
    <section className="rounded-[12px] border border-brand/30 bg-brand/5 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text">
          <Icon name="sparkles" size={15} className="text-brand-ink" />
          فرز التنبيه واقتراح إجراء
        </h3>
        <Button variant="ghost" icon="refresh" onClick={() => void run()} disabled={busy}>
          {busy ? "جارٍ التحليل…" : data ? "إعادة التحليل" : "شغّل الفرز"}
        </Button>
      </div>

      {!data && !busy && !error ? (
        <p className="text-xs leading-relaxed text-body">
          يقرأ نوع التنبيه ونصّه ويقترح السبب المرجّح والإجراء وأولوية تذكرة الصيانة.
          الاقتراح لا يغيّر شيئاً في السجل — القرار يبقى للمهندس.
        </p>
      ) : null}

      {busy ? (
        <div className="flex flex-col gap-2">
          <div className="h-3 w-3/4 animate-pulse rounded bg-inset" />
          <div className="h-3 w-full animate-pulse rounded bg-inset" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-inset" />
        </div>
      ) : null}

      {error ? (
        <Notice tone="bad" icon="alert">
          {error}
        </Notice>
      ) : null}

      {data && !busy ? (
        <div className="flex flex-col gap-2.5">
          <AiTag note={data.mode === "mock" ? "مزوّد وهمي" : "نموذج حقيقي"} />

          <dl className="flex flex-col gap-2 text-sm">
            <div>
              <dt className="text-xs text-muted">السبب المرجّح</dt>
              <dd className="text-text">{data.result.probable_cause}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">الإجراء الموصى به</dt>
              <dd className="text-text">{data.result.recommended_action}</dd>
            </div>
            <div className="flex gap-4">
              <div>
                <dt className="text-xs text-muted">الخطورة المقترحة</dt>
                <dd className="font-medium text-text">{data.result.suggested_severity}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">أولوية الصيانة المقترحة</dt>
                <dd className="font-medium text-text">{data.result.suggested_priority}</dd>
              </div>
            </div>
          </dl>

          {data.note ? (
            <Notice tone="warn" icon="info">
              {data.note}
            </Notice>
          ) : null}

          {redactionHits.length > 0 ? (
            <Notice tone="good" icon="check">
              حُجب قبل الإرسال:{" "}
              {redactionHits
                .map(([key, count]) => `${REDACTION_LABELS[key] ?? key} (${count})`)
                .join("، ")}
            </Notice>
          ) : null}

          <p className="text-[11px] leading-relaxed text-muted">
            {data.explanation} · إصدار الموجّه {data.promptVersion} · {data.latencyMs} م.ث
          </p>
        </div>
      ) : null}
    </section>
  );
}
