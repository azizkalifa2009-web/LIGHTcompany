// ============================================================================
// GET /api/live   بثّ لحظي عبر Server-Sent Events
// ----------------------------------------------------------------------------
// لماذا SSE لا WebSocket؟
//   • الاتجاه هنا واحد: الخادم يدفع قراءات والمتصفح يستقبل. WebSocket
//     يحلّ مشكلة ثنائية الاتجاه التي لا نملكها.
//   • SSE بروتوكول HTTP عادي: يمرّ من الوسطاء، ويعمل على Vercel، ولا
//     يحتاج خادماً منفصلاً ولا حزمة إضافية.
//   • المتصفح يعيد الاتصال تلقائياً عند انقطاع الشبكة.
//
// عند وصول أجهزة حقيقية: استبدل مصدر liveSnapshot بقراءة من طابور أو من
// مسجّل بيانات. شكل الرسالة هو العقد مع الواجهة.
// ============================================================================

import { fail } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { liveSnapshot } from "@/lib/energy";
import { listRecords } from "@/lib/store";

export const dynamic = "force-dynamic";

const TICK_MS = 3000;
// سقف زمني للاتصال: بلا سقف يبقى الاتصال مفتوحاً إلى الأبد ويستهلك موارد
// دالة الخادم. المتصفح يعيد الاتصال من تلقائه، فالسقف غير مرئي للمستخدم.
const MAX_DURATION_MS = 5 * 60 * 1000;

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "view_monitoring") && !can(session, "view_dashboard")) {
    return fail(403, "forbidden", "دورك لا يشمل المراقبة اللحظية.");
  }

  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      // مرجع بدل متغيّر يُعاد إسناده: المؤقّت يُنشأ بعد أول قراءة، ودالة
      // الإغلاق تحتاج الوصول إليه قبل ذلك وبعده.
      const timerRef: { id?: ReturnType<typeof setInterval> } = {};

      const finish = () => {
        if (closed) return;
        closed = true;
        if (timerRef.id) clearInterval(timerRef.id);
        try {
          controller.close();
        } catch {
          /* أُغلق بالفعل من الطرف الآخر */
        }
      };

      const send = async () => {
        if (closed) return;
        try {
          const [systems, inverters, batteries] = await Promise.all([
            listRecords("systems"),
            listRecords("inverters"),
            listRecords("batteries"),
          ]);
          const snapshot = liveSnapshot(systems, inverters, batteries, Date.now());
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(snapshot)}\n\n`));
        } catch {
          // لا نُسقط الاتصال بسبب قراءة فاشلة واحدة — التالية قد تنجح
          controller.enqueue(encoder.encode(`event: warn\ndata: {"note":"read_failed"}\n\n`));
        }
        if (Date.now() - startedAt > MAX_DURATION_MS) finish();
      };

      // أول قراءة فوراً: المستخدم لا ينتظر ثلاث ثوانٍ ليرى شيئاً
      await send();
      timerRef.id = setInterval(() => void send(), TICK_MS);
      request.signal.addEventListener("abort", finish);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // يمنع الوسطاء من تجميع البثّ في مخزن مؤقت فيصل متأخراً دفعة واحدة
      "X-Accel-Buffering": "no",
    },
  });
}
