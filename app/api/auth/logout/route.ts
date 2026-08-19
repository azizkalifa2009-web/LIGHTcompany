// ============================================================================
// POST /api/auth/logout
// ----------------------------------------------------------------------------
// POST لا GET: رابط خروج بطريقة GET يمكن تفعيله بصورة مضمّنة في صفحة أخرى
// فيخرج المستخدم دون قصده. الخروج تغيير حالة، والتغيير لا يكون بـ GET.
// ============================================================================

import { NextResponse } from "next/server";
import { clearedSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cookie = clearedSessionCookie();
  // النموذج في الرأس يرسل طلباً عادياً لا AJAX، فنعيد تحويلاً لا JSON
  const response = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
