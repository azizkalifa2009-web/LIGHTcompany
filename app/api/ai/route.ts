// ============================================================================
// POST /api/ai   فرز تنبيه واقتراح إجراء
// ----------------------------------------------------------------------------
// النداء إلى النموذج يقع هنا وحده، في الخادم. لو نادى المتصفح المزوّد
// مباشرة لظهر المفتاح في أدوات المطوّر لدى أي مستخدم (القرار F5).
//
// ضبط التكلفة: نداء واحد لكل إجراء يبدأه المستخدم، بلا حلقات ولا نداء
// تلقائي عند فتح الصفحة، مع سقف على طول المدخل والمخرج وحدّ للمعدّل.
// ============================================================================

import { fail, ok, readJson } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { aiExplanation, aiMode, triageAlert } from "@/lib/ai";
import { entityByKey } from "@/app.spec";
import { getRecord } from "@/lib/store";

export const dynamic = "force-dynamic";

// حدّ معدّل بسيط داخل العملية: النداء الذي يكلّف مالاً يستحق حدّاً حتى في
// تطبيق تدريبي — أشهر فاتورة أولى مفاجئة سببها حلقة لا حدّ لها (القرار F14).
const calls = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 60_000;
const MAX_CALLS = 12;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "use_ai")) {
    return fail(403, "forbidden", "دورك لا يملك صلاحية استخدام المساعدة الآلية.");
  }

  const now = Date.now();
  const entry = calls.get(session.username);
  if (!entry || now - entry.first > WINDOW_MS) {
    calls.set(session.username, { count: 1, first: now });
  } else if (++entry.count > MAX_CALLS) {
    return fail(429, "rate_limited", "عدد كبير من الطلبات. انتظر دقيقة ثم أعد المحاولة.");
  }

  const body = await readJson(request);
  if (body === undefined) return fail(400, "invalid_json", "جسم الطلب يجب أن يكون JSON.");

  const input = body as Record<string, unknown>;
  const alertId = typeof input.alertId === "string" ? input.alertId : "";

  let alertType = "";
  let message = "";

  if (alertId) {
    // المسار المعتاد: نقرأ السجل من المخزن بدل الوثوق بما أرسله المتصفح
    const row = await getRecord("alerts", alertId);
    if (!row) return fail(404, "not_found", "لا يوجد تنبيه بهذا المعرّف.");
    alertType = String(row.alert_type ?? "");
    message = String(row.message ?? "");
  } else {
    alertType = String(input.alert_type ?? "").slice(0, 120);
    message = String(input.message ?? "").slice(0, 1500);
  }

  if (!message.trim()) {
    return fail(400, "missing_input", "نص التنبيه مطلوب لتشغيل الفرز.");
  }

  // نتحقق أن نوع التنبيه ضمن القائمة المعرّفة — لا نمرّر نصاً حرّاً كتصنيف
  const alerts = entityByKey("alerts");
  const allowedTypes = alerts?.fields.find((f) => f.name === "alert_type")?.options ?? [];
  if (alertType && !allowedTypes.includes(alertType)) alertType = "";

  const response = await triageAlert(alertType, message, now);

  return ok({
    ...response,
    explanation: aiExplanation(),
    configuredMode: aiMode(),
  });
}

export async function GET() {
  // نقطة فحص: تخبر الواجهة بوضع المزوّد بلا استهلاك أي نداء نموذج
  return ok({ mode: aiMode(), explanation: aiExplanation() });
}
