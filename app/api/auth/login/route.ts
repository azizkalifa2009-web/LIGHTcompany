// ============================================================================
// POST /api/auth/login
// ----------------------------------------------------------------------------
// التحقق يقع هنا وحده. الرد لا يفرّق بين "مستخدم غير موجود" و"كلمة مرور
// خاطئة": الرسالة الموحّدة تمنع استخدام النموذج لاكتشاف الحسابات الموجودة.
// ============================================================================

import { NextResponse } from "next/server";
import { buildSessionCookie, verifyCredentials } from "@/lib/auth";

export const dynamic = "force-dynamic";

// ذاكرة محاولات بسيطة داخل العملية: تُبطئ التخمين المتكرر أثناء العرض.
// ليست حماية إنتاجية — إعادة تشغيل الخادم تمسحها، والنشر متعدّد النسخ
// يعطي لكل نسخة عدّادها. الحل الحقيقي عند T2 هو تحديد المعدّل عند الحافة.
const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 8;

function tooManyAttempts(key: string, now: number): boolean {
  const entry = attempts.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(key, { count: 1, first: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "جسم الطلب يجب أن يكون JSON." },
      { status: 400 },
    );
  }

  const input = (body ?? {}) as Record<string, unknown>;
  const username = String(input.username ?? "").slice(0, 64);
  const password = String(input.password ?? "").slice(0, 200);
  const remember = input.remember === true;

  if (!username || !password) {
    return NextResponse.json(
      { error: "missing_credentials", message: "اسم المستخدم وكلمة المرور مطلوبان." },
      { status: 400 },
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  if (tooManyAttempts(`${ip}:${username}`, Date.now())) {
    return NextResponse.json(
      { error: "too_many_attempts", message: "محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة." },
      { status: 429 },
    );
  }

  const user = verifyCredentials(username, password);
  if (!user) {
    // سجلّ بلا كلمة مرور وبلا تفاصيل — السجلات تُلتقط في صور الشاشة (القرار G8)
    console.warn(`[light] login_failed user=${username.slice(0, 32)}`);
    return NextResponse.json(
      { error: "invalid_credentials", message: "اسم المستخدم أو كلمة المرور غير صحيحة." },
      { status: 401 },
    );
  }

  const cookie = buildSessionCookie(user, remember);
  const response = NextResponse.json({
    ok: true,
    user: { name: user.name, role: user.role },
  });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
