// الجذر لا يعرض شيئاً: المواصفة تحدّد /dashboard كأول شاشة.
// من ليس مسجّلاً سيُحوَّل من هناك إلى /login بواسطة هيكل المجموعة (app).

import { redirect } from "next/navigation";

export default function RootPage() {
  redirect("/dashboard");
}
