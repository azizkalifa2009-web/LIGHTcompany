// ============================================================================
// قنوات التنبيه
// ----------------------------------------------------------------------------
// القناة داخل التطبيق مبنية بالكامل: التنبيهات كيان في المخزن، والجرس في
// الرأس يقرأها، وصفحة التنبيهات تديرها.
//
// قناة البريد ليست مفعّلة، وهذا مذكور صراحةً في صفحة الإعدادات بدل أن
// يكتشفه المستخدم يوم يحتاجها. إرسال البريد يحتاج حساباً لدى مزوّد
// (SMTP أو خدمة بريد معاملات)، وهو قرار تشغيلي لا يملكه التطبيق.
//
// ما هو مبني هنا: نقطة الاستدعاء وشكل الرسالة. عند توفّر المزوّد، يتغيّر
// جسم sendEmail وحده — ولا يتغيّر أي مُستدعٍ.
// ============================================================================

export interface NotificationEvent {
  /** الحدث المطابق لما ورد في المواصفة */
  type:
    | "system_failure"
    | "maintenance_due"
    | "low_energy_production"
    | "battery_low"
    | "inverter_fault";
  subject: string;
  body: string;
  /** معرّف السجل المرتبط — للسجلات، بلا محتوى */
  recordId: string;
}

export interface ChannelStatus {
  enabled: boolean;
  explanation: string;
}

export function emailChannelStatus(): ChannelStatus {
  const configured = Boolean(process.env.SMTP_URL || process.env.EMAIL_API_KEY);
  return {
    enabled: configured,
    explanation: configured
      ? "مزوّد البريد مضبوط عبر متغيّرات البيئة."
      : "لا مزوّد بريد مضبوط، فالرسائل تُسجَّل ولا تُرسَل. اضبط SMTP_URL أو EMAIL_API_KEY لتفعيلها.",
  };
}

/**
 * يرسل بريداً إن كان المزوّد مضبوطاً، وإلا يسجّل نية الإرسال.
 * لا نرمي خطأ عند غياب المزوّد: تعطيل قناة تنبيه لا يجوز أن يُسقط عملية
 * حفظ ناجحة. نُرجع ما حدث فعلاً حتى لا يفترض المستدعي أن الرسالة وصلت.
 */
export async function sendEmail(
  to: string,
  event: NotificationEvent,
): Promise<{ sent: boolean; reason: string }> {
  const status = emailChannelStatus();

  if (!status.enabled) {
    // نسجّل النوع والمعرّف فقط — لا نص الرسالة ولا العنوان الكامل (القرار G8)
    console.info(`[light] email_skipped type=${event.type} record=${event.recordId}`);
    return { sent: false, reason: "no_provider" };
  }

  // ★ غير مُنفَّذ ولم يُختبر ★
  // عند إضافة مزوّد فعلي: ضع نداء HTTP إليه هنا. تُرك فارغاً عن قصد بدل
  // كتابة شيفرة تبدو عاملة ولم تُجرَّب أبداً.
  console.warn(`[light] email_provider_not_implemented type=${event.type}`);
  return { sent: false, reason: "provider_not_implemented" };
}

/** يبني نص الرسالة من الحدث — مشترك بين قناة البريد وأي قناة قادمة */
export function buildMessage(
  type: NotificationEvent["type"],
  context: { project: string; detail: string; recordId: string },
): NotificationEvent {
  const subjects: Record<NotificationEvent["type"], string> = {
    system_failure: "توقف نظام",
    maintenance_due: "صيانة مستحقة",
    low_energy_production: "انخفاض في الإنتاج",
    battery_low: "انخفاض شحن بطارية",
    inverter_fault: "عطل في عاكس",
  };

  return {
    type,
    recordId: context.recordId,
    subject: `LIGHT — ${subjects[type]}: ${context.project}`,
    body: [
      `المشروع: ${context.project}`,
      `التفاصيل: ${context.detail}`,
      `المرجع: ${context.recordId}`,
      "",
      "رسالة آلية من نظام LIGHT لإدارة الطاقة الشمسية (بيانات اصطناعية).",
    ].join("\n"),
  };
}
