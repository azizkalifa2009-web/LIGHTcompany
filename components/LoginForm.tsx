"use client";

// ============================================================================
// نموذج الدخول
// ----------------------------------------------------------------------------
// كلمة المرور لا تُقارَن هنا. النموذج يرسلها إلى /api/auth/login والخادم
// وحده يقرّر. لو كانت المقارنة في هذا الملف لكانت قائمة المستخدمين
// وكلماتهم قد شُحنت إلى كل متصفّح — وهذا أشهر خطأ في تطبيقات المتدرّبين.
//
// حسابات العرض معروضة عمداً: النظام تدريبي وبياناته اصطناعية. في تطبيق
// حقيقي هذا الجزء يُحذف أولاً.
// ============================================================================

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Button, Field, Notice, TextInput } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { username: "admin", label: "مدير النظام", note: "كل الشاشات والإعدادات" },
  { username: "manager", label: "مدير تشغيل", note: "المشاريع والعملاء والتقارير" },
  { username: "engineer", label: "مهندس", note: "المراقبة والصيانة" },
  { username: "technician", label: "فني", note: "التذاكر والتنبيهات فقط" },
];

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("Light@2026");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, remember }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "تعذّر تسجيل الدخول.");
        return;
      }
      // refresh قبل push حتى يلتقط هيكل المنطقة المحمية الجلسة الجديدة
      router.refresh();
      router.push("/dashboard");
    } catch {
      setError("تعذّر الوصول إلى الخادم. تحقّق من أن التطبيق يعمل.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[12px] border border-border bg-surface p-5 shadow-card">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field id="username" label="اسم المستخدم" required>
          <TextInput
            id="username"
            name="username"
            value={username}
            autoComplete="username"
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </Field>

        <Field id="password" label="كلمة المرور" required>
          <div className="relative">
            <TextInput
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              required
              className="pe-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              className="absolute inset-y-0 end-2 my-auto grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-inset"
            >
              <Icon name="eye" size={15} />
            </button>
          </div>
        </Field>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-body">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 accent-[var(--brand)]"
          />
          تذكّرني على هذا الجهاز
        </label>

        {error ? (
          <Notice tone="bad" icon="alert">
            {error}
          </Notice>
        ) : null}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "جارٍ التحقق…" : "تسجيل الدخول"}
        </Button>

        <button
          type="button"
          onClick={() => setForgotOpen((v) => !v)}
          className="text-xs text-muted underline hover:text-body"
        >
          نسيت كلمة المرور؟
        </button>

        {forgotOpen ? (
          <Notice tone="info" icon="info">
            هذا نظام تدريبي بحسابات عرض ثابتة، فلا توجد آلية استرجاع بالبريد.
            كلمة المرور للحسابات الأربعة هي <span className="font-mono">Light@2026</span>،
            ويمكن تغييرها عبر متغيّر البيئة <span className="font-mono">DEMO_PASSWORD</span>.
            الاسترجاع الحقيقي يأتي مع Supabase Auth في المستوى T2.
          </Notice>
        ) : null}
      </form>

      <div className="mt-5 border-t border-border pt-4">
        <p className="mb-2 text-xs font-medium text-muted">
          حسابات العرض — اضغط لتعبئة الحقول (كلمة المرور واحدة للجميع)
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.username}
              type="button"
              onClick={() => {
                setUsername(account.username);
                setPassword("Light@2026");
                setError("");
              }}
              className={`rounded-lg border px-2 py-1.5 text-start text-xs transition ${
                username === account.username
                  ? "border-brand bg-brand/10 text-brand-ink"
                  : "border-border text-body hover:bg-inset"
              }`}
            >
              <span className="block font-medium">{account.label}</span>
              <span className="block text-[10px] text-muted">{account.note}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
