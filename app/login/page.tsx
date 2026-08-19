// ============================================================================
// صفحة الدخول — الشاشة الوحيدة خارج الحماية
// ============================================================================

import { redirect } from "next/navigation";
import { spec } from "@/app.spec";
import { getSession } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export const metadata = { title: "تسجيل الدخول" };

export default async function LoginPage() {
  // من لديه جلسة صالحة لا يرى نموذج الدخول أصلاً
  if (await getSession()) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span
            className="mb-3 grid h-14 w-14 place-items-center rounded-2xl text-2xl font-bold shadow-card"
            style={{ background: "var(--brand)", color: "var(--brand-contrast)" }}
          >
            L
          </span>
          <h1 className="text-xl font-bold tracking-tight text-text">{spec.app.name}</h1>
          <p className="mt-1 text-sm text-muted">{spec.app.slogan}</p>
        </div>

        <LoginForm />

        <p className="mt-6 text-center text-xs leading-relaxed text-muted">
          نظام تدريبي ببيانات اصطناعية بالكامل.
          <br />
          غير معتمد للاستخدام الإنتاجي ولا لربط بيانات عملاء حقيقيين.
        </p>
      </div>
    </div>
  );
}
