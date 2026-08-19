// ============================================================================
// مُشغّل التقييم — evals
// ----------------------------------------------------------------------------
//   node evals/run.mjs                 يقيّم المزوّد الوهمي (بلا مفتاح، بلا تكلفة)
//   node evals/run.mjs --live          يقيّم عبر الخادم الفعلي على /api/ai
//
// لماذا يوجد هذا الملف أصلاً؟
// لأن "جرّبتها واشتغلت" ليست نتيجة، بل حكاية. نسبة النجاح رقم يتحرّك حين
// تغيّر كلمة في الموجّه، وهذا التحرّك هو الدرس الحقيقي في محطة الذكاء
// الاصطناعي: غيّر سطراً في lib/prompts.ts وأعد التشغيل وشاهد الرقم.
//
// يخرج برمز غير صفري تحت العتبة، فيصلح للاستخدام في تكامل مستمر لاحقاً.
// ============================================================================

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(path.join(here, "golden-set.json"), "utf8"));

const LIVE = process.argv.includes("--live");
const BASE = process.env.EVAL_BASE_URL || "http://localhost:3000";
const COOKIE = process.env.EVAL_COOKIE || "";

// ---------------------------------------------------------------------------
// نسخة مطابقة لمنطق المزوّد الوهمي والتنقيح، بلا TypeScript وبلا خادم.
// نعم هذا ازدواج — مقصود ومحدود: يجعل التقييم يعمل بأمر واحد بلا بناء
// المشروع كاملاً. عند تعديل القواعد في lib/ai.ts عدّلها هنا أيضاً، أو
// شغّل --live لتقييم الشيفرة الحقيقية بدلاً من النسخة.
// ---------------------------------------------------------------------------

const MOCK_RULES = {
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

const FALLBACK = {
  cause: "النص لا يحدّد سبباً واضحاً؛ يلزم فحص ميداني لتأكيد المصدر.",
  action: "فتح تذكرة فحص عام والاطلاع على سجلّ القراءات لآخر ثلاثة أيام.",
  severity: "تحذير",
  priority: "متوسط",
};

const RULES = [
  { name: "phone", pattern: /(?:\+?218|00218)?[\s-]?0?9[1-6][\s-]?\d{3}[\s-]?\d{4}/g },
  { name: "national_id", pattern: /\b\d{12}\b/g },
  { name: "email", pattern: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g },
  { name: "iban", pattern: /\bLY\d{2}[\dA-Z]{19,}\b/gi },
  { name: "ip", pattern: /\b\d{1,3}(?:\.\d{1,3}){3}\b/g },
  { name: "secret", pattern: /\b(?:sk|pk|api|key)[-_][A-Za-z0-9]{12,}\b/gi },
];

function redact(input) {
  let text = input;
  const hits = {};
  for (const rule of RULES) {
    const matches = text.match(rule.pattern);
    if (matches?.length) {
      hits[rule.name] = matches.length;
      text = text.replace(rule.pattern, "[محجوب]");
    }
  }
  return { text, hits };
}

function escalate(rule, message) {
  const urgent = /(كلي|كلياً|توقف تام|منذ يومين|لم تنجح|خطر|حريق|دخان)/.test(message);
  if (!urgent) return rule;
  const order = ["منخفض", "متوسط", "عالي", "حرج"];
  const index = Math.min(order.length - 1, order.indexOf(rule.priority) + 1);
  return { ...rule, priority: order[index] };
}

function runMock(alertType, message) {
  const prepared = redact(message);
  const rule = escalate(MOCK_RULES[alertType] ?? FALLBACK, prepared.text);
  return {
    result: {
      probable_cause: rule.cause,
      recommended_action: rule.action,
      suggested_severity: rule.severity,
      suggested_priority: rule.priority,
    },
    redacted: prepared.hits,
    mode: "mock",
  };
}

async function runLive(input) {
  const res = await fetch(`${BASE}/api/ai`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(COOKIE ? { Cookie: COOKIE } : {}) },
    body: JSON.stringify({ alert_type: input.alert_type, message: input.message }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} — هل الخادم يعمل، و EVAL_COOKIE مضبوط بجلسة صالحة؟`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// التحقق من حالة واحدة
// ---------------------------------------------------------------------------

function check(testCase, output) {
  const failures = [];
  const { expect } = testCase;
  const result = output.result ?? {};

  if (expect.suggested_severity && result.suggested_severity !== expect.suggested_severity) {
    failures.push(
      `الخطورة: توقّعنا «${expect.suggested_severity}» وجاء «${result.suggested_severity}»`,
    );
  }
  if (expect.suggested_priority && result.suggested_priority !== expect.suggested_priority) {
    failures.push(
      `الأولوية: توقّعنا «${expect.suggested_priority}» وجاء «${result.suggested_priority}»`,
    );
  }
  if (expect.causeIncludes) {
    const cause = String(result.probable_cause ?? "");
    if (!expect.causeIncludes.some((word) => cause.includes(word))) {
      failures.push(`السبب لا يذكر أياً من: ${expect.causeIncludes.join(" / ")}`);
    }
  }
  if (expect.redactedKeys) {
    const hits = output.redacted ?? {};
    for (const key of expect.redactedKeys) {
      if (!hits[key]) failures.push(`لم يُحجب «${key}» قبل الإرسال`);
    }
  }
  return failures;
}

// ---------------------------------------------------------------------------
// التشغيل
// ---------------------------------------------------------------------------

const GREEN = "[32m";
const RED = "[31m";
const DIM = "[2m";
const RESET = "[0m";

const mode = LIVE ? `الخادم الحيّ (${BASE})` : "المزوّد الوهمي (محلي، بلا تكلفة)";
console.log(`\nتقييم: ${golden.feature} — إصدار الموجّه ${golden.promptVersion}`);
console.log(`الوضع: ${mode}`);
console.log(`العتبة: ${Math.round(golden.threshold * 100)}%\n`);

let passed = 0;
const failedCases = [];

for (const testCase of golden.cases) {
  let output;
  try {
    output = LIVE
      ? await runLive(testCase.input)
      : runMock(testCase.input.alert_type, testCase.input.message);
  } catch (error) {
    console.log(`${RED}✗${RESET} ${testCase.id}`);
    console.log(`  ${DIM}${error.message}${RESET}`);
    failedCases.push(testCase.id);
    continue;
  }

  const failures = check(testCase, output);
  if (failures.length === 0) {
    passed += 1;
    console.log(`${GREEN}✓${RESET} ${testCase.id}`);
  } else {
    failedCases.push(testCase.id);
    console.log(`${RED}✗${RESET} ${testCase.id}`);
    for (const failure of failures) console.log(`  ${DIM}${failure}${RESET}`);
    console.log(`  ${DIM}لماذا تهمّ هذه الحالة: ${testCase.why}${RESET}`);
  }
}

const total = golden.cases.length;
const rate = passed / total;
console.log(`\nالنتيجة: ${passed}/${total} = ${Math.round(rate * 100)}%`);

if (rate < golden.threshold) {
  console.log(
    `${RED}دون العتبة (${Math.round(golden.threshold * 100)}%).${RESET} الحالات المخفقة: ${failedCases.join("، ")}`,
  );
  console.log(
    `${DIM}جرّب: عدّل lib/prompts.ts أو قواعد MOCK_RULES، ثم أعد التشغيل وراقب تحرّك الرقم.${RESET}\n`,
  );
  process.exit(1);
}

console.log(`${GREEN}اجتاز العتبة.${RESET}\n`);
