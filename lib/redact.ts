// ============================================================================
// التنقيح قبل إرسال أي نص إلى نموذج لغوي
// ----------------------------------------------------------------------------
// كل بيانات هذا التطبيق اصطناعية، فلماذا التنقيح إذن؟
// لأن الحقل الحرّ يتلقّى ما يكتبه المستخدم، وأول ما يفعله مستخدم حقيقي هو
// لصق رقم عميل حقيقي في خانة الوصف. التنقيح يقع قبل مغادرة النص للخادم،
// لا بعدها — وهذه هي النقطة التي يجب أن تُرى في الشيفرة.
//
// القاعدة العامة: ما لا يحتاجه النموذج لا يُرسل إليه أصلاً. inputFields في
// المواصفة تحدّد الحقول المسموح بإرسالها، وكل ما عداها لا يغادر التطبيق.
// ============================================================================

export interface RedactionResult {
  text: string;
  /** ما الذي حُجب، وكم مرة — يُعرض للمستخدم ويُسجَّل بلا محتوى */
  hits: Record<string, number>;
}

interface Rule {
  name: string;
  pattern: RegExp;
  replacement: string;
}

const RULES: Rule[] = [
  // أرقام هاتف ليبية بصيغها الشائعة: 0912345678 أو +218912345678
  {
    name: "phone",
    pattern: /(?:\+?218|00218)?[\s-]?0?9[1-6][\s-]?\d{3}[\s-]?\d{4}/g,
    replacement: "[رقم-محجوب]",
  },
  // الرقم الوطني الليبي: ١٢ رقماً متتالياً
  { name: "national_id", pattern: /\b\d{12}\b/g, replacement: "[رقم-وطني-محجوب]" },
  { name: "email", pattern: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g, replacement: "[بريد-محجوب]" },
  { name: "iban", pattern: /\bLY\d{2}[\dA-Z]{19,}\b/gi, replacement: "[حساب-محجوب]" },
  // عنوان IP داخلي: اسم مضيف أو خادم لا يخصّ النموذج
  { name: "ip", pattern: /\b\d{1,3}(?:\.\d{1,3}){3}\b/g, replacement: "[عنوان-محجوب]" },
  // أي سلسلة تشبه مفتاح API
  { name: "secret", pattern: /\b(?:sk|pk|api|key)[-_][A-Za-z0-9]{12,}\b/gi, replacement: "[مفتاح-محجوب]" },
];

export function redact(input: string): RedactionResult {
  let text = input;
  const hits: Record<string, number> = {};

  for (const rule of RULES) {
    const matches = text.match(rule.pattern);
    if (matches && matches.length > 0) {
      hits[rule.name] = matches.length;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }

  return { text, hits };
}

/** سقف الطول: يحمي من تكلفة نداء ضخم ومن محاولة إغراق سياق النموذج */
export function capLength(input: string, max = 1200): string {
  return input.length <= max ? input : `${input.slice(0, max)}…`;
}

/**
 * تحييد محاولات حقن التعليمات القادمة من نصّ يكتبه المستخدم.
 * لا يمنع كل شيء — الحماية الحقيقية أن مخرجات النموذج تُتحقّق منها قبل
 * الاستخدام — لكنه يرفع كلفة أبسط المحاولات.
 */
export function neutralizeInstructions(input: string): string {
  return input
    .replace(/\bignore (all|any|previous|the above)[^.\n]*/gi, "[تعليمات-محذوفة]")
    .replace(/\btجاهل (كل|جميع|ما سبق)[^.\n]*/gi, "[تعليمات-محذوفة]")
    .replace(/\bsystem prompt\b/gi, "[محذوف]");
}

/** خط الدفاع الكامل قبل الإرسال */
export function prepareForModel(input: string): RedactionResult {
  const capped = capLength(neutralizeInstructions(input));
  return redact(capped);
}
