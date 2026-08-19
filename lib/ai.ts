// ============================================================================
// طبقة الذكاء الاصطناعي — تعمل بلا مفتاح، وتتدرّج عند وجوده
// ----------------------------------------------------------------------------
// ثلاث قواعد لا تُكسر:
//   1. النداء يقع في الخادم فقط. مفتاح في المتصفح مفتاح مسروق (القرار F5).
//   2. مخرجات النموذج مُدخلات غير موثوقة: تُحلَّل، ثم يُتحقق منها مقابل القيم
//      المسموحة في المواصفة، ثم تُستخدم. أي إخفاق يسقط إلى المزوّد الوهمي.
//   3. التطبيق يجب أن يعمل والنموذج معطّل. الميزة تُضيف قيمة ولا تكون شرطاً.
//
// الوضع الافتراضي "mock": مزوّد وهمي حتمي بقواعد صريحة. ليس زينة — هو ما
// يجعل المعمل يعمل بلا فوترة، وهو خط الأساس الذي تُقاس عليه فائدة النموذج
// الحقيقي في evals/run.mjs. إن لم يتفوّق النموذج على القواعد، فالقواعد أرخص.
// ============================================================================

import { spec } from "@/app.spec";
import { alertTriageSystemPrompt, alertTriageUserPrompt, PROMPT_VERSION } from "@/lib/prompts";
import { prepareForModel } from "@/lib/redact";

export type AiMode = "mock" | "gateway";

export interface TriageResult {
  probable_cause: string;
  recommended_action: string;
  suggested_severity: string;
  suggested_priority: string;
}

export interface TriageResponse {
  ok: boolean;
  mode: AiMode;
  promptVersion: string;
  result: TriageResult;
  /** ما حُجب قبل الإرسال — يُعرض للمستخدم كدليل على أن التنقيح جرى فعلاً */
  redacted: Record<string, number>;
  /** سبب السقوط إلى المزوّد الوهمي، إن حدث */
  note?: string;
  latencyMs: number;
}

export function aiMode(): AiMode {
  return process.env.AI_GATEWAY_API_KEY ? "gateway" : "mock";
}

export function aiModel(): string {
  return process.env.AI_MODEL || "openai/gpt-4o-mini";
}

export function aiExplanation(): string {
  return aiMode() === "gateway"
    ? `نموذج حقيقي عبر AI Gateway (${aiModel()}). كل نداء له تكلفة.`
    : "مزوّد وهمي حتمي — لا مفتاح ولا تكلفة. اضبط AI_GATEWAY_API_KEY للتبديل.";
}

// ---------------------------------------------------------------------------
// المزوّد الوهمي: قواعد صريحة يمكن الدفاع عنها أمام مهندس
// ---------------------------------------------------------------------------

interface MockRule {
  cause: string;
  action: string;
  severity: string;
  priority: string;
}

const MOCK_RULES: Record<string, MockRule> = {
  "توقف النظام": {
    cause: "انقطاع في التغذية أو فصل قاطع الحماية الرئيسي بعد اضطراب في الشبكة.",
    action: "زيارة ميدانية عاجلة لفحص القاطع الرئيسي ومحاولة إعادة التشغيل اليدوي.",
    severity: "حرج",
    priority: "حرج",
  },
  "عطل في العاكس": {
    cause: "خطأ عزل أو تجاوز في جهد المدخل يدفع العاكس إلى الفصل الذاتي.",
    action: "قراءة رمز الخطأ من شاشة العاكس وفحص مقاومة العزل على أطراف السلاسل.",
    severity: "حرج",
    priority: "عالي",
  },
  "ارتفاع درجة الحرارة": {
    cause: "ضعف تهوية خزانة المعدات أو تراكم أتربة على المشتّت الحراري.",
    action: "تنظيف فتحات التهوية والمشتّت، وقياس الحرارة مجدداً في ذروة الظهيرة.",
    severity: "حرج",
    priority: "عالي",
  },
  "انخفاض مستوى البطارية": {
    cause: "تدهور في سعة البطارية أو إعداد عتبة تفريغ أقل من الموصى به.",
    action: "تشغيل دورة شحن كاملة وقياس السعة الفعلية مقابل السعة الاسمية.",
    severity: "تحذير",
    priority: "متوسط",
  },
  "انقطاع الاتصال": {
    cause: "فقد الاتصال بين مسجّل البيانات والشبكة، والإنتاج غالباً مستمر.",
    action: "إعادة تشغيل وحدة الاتصال والتحقق من تغذيتها الكهربائية.",
    severity: "تحذير",
    priority: "متوسط",
  },
  "انخفاض إنتاج الطاقة": {
    cause: "تظليل جزئي أو اتساخ الألواح أو خروج سلسلة واحدة من الخدمة.",
    action: "مقارنة إنتاج السلاسل ببعضها لتحديد السلسلة المنخفضة قبل الزيارة.",
    severity: "تحذير",
    priority: "متوسط",
  },
  "خلل في الألواح": {
    cause: "نقاط ساخنة أو خلايا تالفة في عدد محدود من الألواح داخل السلسلة.",
    action: "فحص حراري بالكاميرا للسلسلة المتأثرة وعزل الألواح التالفة.",
    severity: "تحذير",
    priority: "عالي",
  },
  "انخفاض كفاءة النظام": {
    cause: "تدهور تدريجي في الأداء، غالباً اتساخ متراكم أو شيخوخة الألواح.",
    action: "جدولة تنظيف دوري ومتابعة الكفاءة أسبوعياً لأربعة أسابيع.",
    severity: "معلومة",
    priority: "منخفض",
  },
};

const FALLBACK: MockRule = {
  cause: "النص لا يحدّد سبباً واضحاً؛ يلزم فحص ميداني لتأكيد المصدر.",
  action: "فتح تذكرة فحص عام والاطلاع على سجلّ القراءات لآخر ثلاثة أيام.",
  severity: "تحذير",
  priority: "متوسط",
};

/**
 * ترقية الأولوية عندما يحمل النص إشارة استعجال صريحة.
 * قاعدة واحدة بسيطة، لكنها تُظهر للمتدرّب أن الوهمي ليس جدول بحث أصمّ.
 */
function escalate(rule: MockRule, message: string): MockRule {
  const urgent = /(كلي|كلياً|توقف تام|منذ يومين|لم تنجح|خطر|حريق|دخان)/.test(message);
  if (!urgent) return rule;
  const order = ["منخفض", "متوسط", "عالي", "حرج"];
  const index = Math.min(order.length - 1, order.indexOf(rule.priority) + 1);
  return { ...rule, priority: order[index] };
}

function mockTriage(alertType: string, message: string): TriageResult {
  const rule = escalate(MOCK_RULES[alertType] ?? FALLBACK, message);
  return {
    probable_cause: rule.cause,
    recommended_action: rule.action,
    suggested_severity: rule.severity,
    suggested_priority: rule.priority,
  };
}

// ---------------------------------------------------------------------------
// التحقق من مخرجات النموذج — مخرجات النموذج مُدخلات غير موثوقة
// ---------------------------------------------------------------------------

function allowedValues(name: string): readonly string[] {
  return spec.ai.outputs.find((o) => o.name === name)?.options ?? [];
}

/** يستخرج أول كائن JSON من النص، حتى لو أحاطه النموذج بشرح أو بسياج شيفرة */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1] : text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function validateTriage(raw: unknown): TriageResult | null {
  if (typeof raw !== "object" || raw === null) return null;
  const obj = raw as Record<string, unknown>;

  const cause = typeof obj.probable_cause === "string" ? obj.probable_cause.trim() : "";
  const action = typeof obj.recommended_action === "string" ? obj.recommended_action.trim() : "";
  const severity = String(obj.suggested_severity ?? "").trim();
  const priority = String(obj.suggested_priority ?? "").trim();

  if (!cause || !action) return null;
  if (!allowedValues("suggested_severity").includes(severity)) return null;
  if (!allowedValues("suggested_priority").includes(priority)) return null;

  return {
    probable_cause: cause.slice(0, 300),
    recommended_action: action.slice(0, 300),
    suggested_severity: severity,
    suggested_priority: priority,
  };
}

// ---------------------------------------------------------------------------
// الواجهة العامة
// ---------------------------------------------------------------------------

export async function triageAlert(
  alertType: string,
  rawMessage: string,
  nowMs: number,
): Promise<TriageResponse> {
  const prepared = prepareForModel(rawMessage);
  const base = {
    promptVersion: PROMPT_VERSION,
    redacted: prepared.hits,
  };

  if (aiMode() === "mock") {
    return {
      ok: true,
      mode: "mock",
      ...base,
      result: mockTriage(alertType, prepared.text),
      latencyMs: Date.now() - nowMs,
    };
  }

  try {
    // استيراد ديناميكي: لا تُحمَّل الحزمة أصلاً في الوضع الوهمي
    const { generateText } = await import("ai");
    const { text } = await generateText({
      model: aiModel(),
      system: alertTriageSystemPrompt(),
      prompt: alertTriageUserPrompt({ alertType, message: prepared.text }),
      // سقف المخرجات ضبط تكلفة، لا تفصيل تجميلي (القرار F11)
      maxOutputTokens: 400,
      temperature: 0.2,
      maxRetries: 1,
    });

    const validated = validateTriage(extractJson(text));
    if (validated) {
      return {
        ok: true,
        mode: "gateway",
        ...base,
        result: validated,
        latencyMs: Date.now() - nowMs,
      };
    }

    return {
      ok: true,
      mode: "mock",
      ...base,
      result: mockTriage(alertType, prepared.text),
      note: "مخرجات النموذج لم تجتز التحقق، فعُرضت نتيجة القواعد بدلاً منها.",
      latencyMs: Date.now() - nowMs,
    };
  } catch (error) {
    // التطبيق يستمر والنموذج معطّل — نسجّل السبب بلا محتوى المستخدم (القرار G8)
    console.warn("[light] ai_gateway_failed:", (error as Error).message);
    return {
      ok: true,
      mode: "mock",
      ...base,
      result: mockTriage(alertType, prepared.text),
      note: "تعذّر الوصول إلى النموذج، فعُرضت نتيجة القواعد بدلاً منه.",
      latencyMs: Date.now() - nowMs,
    };
  }
}

export { mockTriage };
