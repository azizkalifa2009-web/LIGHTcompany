// ============================================================================
// الهوية والصلاحيات
// ----------------------------------------------------------------------------
// المستوى المطبَّق هنا هو T1: حسابات عرض توضيحي تُقارَن في الخادم، وجلسة
// موقّعة داخل كوكي HttpOnly. يكفي لعرض فكرة الأدوار والصلاحيات دون إدخال
// مزوّد هوية كامل إلى ورشة تدريب.
//
// ما يعلّمه هذا الملف عملياً:
//   1. كلمة المرور لا تُقارَن في المتصفح أبداً.
//   2. الكوكي HttpOnly + SameSite=Lax، فلا تقرأه أي شيفرة في الصفحة.
//   3. الجلسة موقّعة بـ HMAC: تغيير الدور داخل الكوكي يُبطل التوقيع.
//   4. إخفاء زر في الواجهة ليس صلاحية — التحقق يقع في معالج المسار (القرار G7).
//
// ★ ليس جاهزاً للإنتاج ★
// قبل أي استخدام حقيقي: انقل المستخدمين إلى Supabase Auth مع Row Level
// Security، واستبدل SHA-256 بخوارزمية اشتقاق مفاتيح بطيئة مثل scrypt أو
// Argon2. تفاصيل الترقية في SECURITY-SIGNOFF.md.
// ============================================================================

import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "light_session";
const SESSION_MAX_AGE = 60 * 60 * 8; // ثماني ساعات — يوم عمل واحد
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

export type RoleName = "admin" | "manager" | "engineer" | "technician";

export interface Role {
  name: RoleName;
  label: string;
  description: string;
  permissions: readonly string[];
}

// ---------------------------------------------------------------------------
// الأدوار والصلاحيات
// ---------------------------------------------------------------------------
// المواصفة الأصلية عدّدت صلاحيات الإدارة (manage_*) دون صلاحيات المشاهدة
// المقابلة. أضفناها هنا لأن "من يعدّل يرى"، وإلا رأى المدير زرّ التعديل
// وصفحةً فارغة. الإضافات موثّقة في PROJECT.md تحت سجل القرارات.

export const ROLES: Record<RoleName, Role> = {
  admin: {
    name: "admin",
    label: "مدير النظام",
    description: "صلاحية كاملة على كل الشاشات والبيانات والإعدادات.",
    permissions: ["all"],
  },
  manager: {
    name: "manager",
    label: "مدير تشغيل",
    description: "يدير المشاريع والعملاء والتقارير، ويطّلع على المراقبة.",
    permissions: [
      "view_dashboard",
      "view_projects",
      "manage_projects",
      "view_customers",
      "manage_customers",
      "view_monitoring",
      "view_technicians",
      "view_maintenance",
      "view_alerts",
      "update_alerts",
      "view_reports",
      "manage_reports",
      "use_ai",
    ],
  },
  engineer: {
    name: "engineer",
    label: "مهندس",
    description: "يتابع المشاريع والمراقبة ويدير الصيانة.",
    permissions: [
      "view_dashboard",
      "view_projects",
      "view_monitoring",
      "view_technicians",
      "view_maintenance",
      "manage_maintenance",
      "view_alerts",
      "update_alerts",
      "view_reports",
      "use_ai",
    ],
  },
  technician: {
    name: "technician",
    label: "فني",
    description: "يرى المشاريع المسندة إليه، ويحدّث تذاكر الصيانة والتنبيهات.",
    permissions: [
      "view_dashboard",
      "view_projects",
      "view_maintenance",
      "update_maintenance",
      "view_alerts",
      "update_alerts",
    ],
  },
};

export interface Session {
  username: string;
  name: string;
  role: RoleName;
  /** معرّف الفني المرتبط بالحساب — يُستخدم لتقييد "المشاريع المسندة إليّ" */
  technicianId?: string;
  issuedAt: number;
}

export function can(session: Session | null, permission: string): boolean {
  if (!session) return false;
  const role = ROLES[session.role];
  if (!role) return false;
  return role.permissions.includes("all") || role.permissions.includes(permission);
}

/** كل صلاحيات الدور مفرودة — تُستخدم في صفحة الإعدادات وفي الواجهة */
export function permissionsOf(role: RoleName): readonly string[] {
  return ROLES[role]?.permissions ?? [];
}

// ---------------------------------------------------------------------------
// حسابات العرض التوضيحي
// ---------------------------------------------------------------------------
// كلمة المرور واحدة للحسابات الأربعة عن قصد: الهدف تجربة الأدوار، لا اختبار
// إدارة كلمات المرور. البصمة محسوبة عند التحميل لأن كتابة بصمة ثابتة في
// الشيفرة تخفي كلمة المرور دون أن تحميها — والوضوح هنا أنفع من الإيهام.

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "Light@2026";

export interface DemoUser {
  username: string;
  name: string;
  role: RoleName;
  technicianId?: string;
}

export const DEMO_USERS: DemoUser[] = [
  { username: "admin", name: "سالم العابد", role: "admin" },
  { username: "manager", name: "هالة بن شعبان", role: "manager" },
  { username: "engineer", name: "م. سعاد الفيتوري", role: "engineer" },
  { username: "technician", name: "عبد الرحمن الفيتوري", role: "technician", technicianId: "TEC-1000" },
];

function sha256(input: string): Buffer {
  return createHash("sha256").update(input, "utf8").digest();
}

/** مقارنة ثابتة الزمن — لا تسرّب طول التطابق عبر زمن الاستجابة */
function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyCredentials(username: string, password: string): DemoUser | null {
  const user = DEMO_USERS.find((u) => u.username === username.trim().toLowerCase());
  // نحسب البصمة دائماً، حتى مع مستخدم غير موجود، حتى لا يكشف زمن الرد وجوده
  const expected = sha256(DEMO_PASSWORD);
  const provided = sha256(password);
  const passwordOk = safeEqual(expected, provided);
  return user && passwordOk ? user : null;
}

// ---------------------------------------------------------------------------
// توقيع الجلسة
// ---------------------------------------------------------------------------

function sessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  // احتياطي للتطوير المحلي فقط. في النشر: اضبط SESSION_SECRET في Vercel.
  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[light] SESSION_SECRET غير مضبوط في بيئة الإنتاج — الجلسات قابلة للتزوير.",
    );
  }
  return "light-dev-only-secret-not-for-production";
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function encode(session: Session): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(token: string): Session | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (!safeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.username !== "string" || !ROLES[parsed.role as RoleName]) {
      return null;
    }
    return parsed as Session;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// قراءة وكتابة الجلسة
// ---------------------------------------------------------------------------

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? decode(token) : null;
}

export function buildSessionCookie(user: DemoUser, remember: boolean) {
  const session: Session = {
    username: user.username,
    name: user.name,
    role: user.role,
    technicianId: user.technicianId,
    issuedAt: Date.now(),
  };
  return {
    name: SESSION_COOKIE,
    value: encode(session),
    options: {
      httpOnly: true, // شيفرة الصفحة لا تستطيع قراءته
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: remember ? REMEMBER_MAX_AGE : SESSION_MAX_AGE,
    },
  };
}

export function clearedSessionCookie() {
  return {
    name: SESSION_COOKIE,
    value: "",
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    },
  };
}

// ---------------------------------------------------------------------------
// حرّاس للاستخدام في معالجات المسارات
// ---------------------------------------------------------------------------

export interface Denied {
  status: number;
  body: { error: string; message: string };
}

/** يعيد null عند السماح، أو كائن رفض جاهز للإرسال */
export async function guard(permission: string): Promise<Denied | null> {
  const session = await getSession();
  if (!session) {
    return {
      status: 401,
      body: { error: "not_authenticated", message: "الجلسة منتهية. سجّل الدخول من جديد." },
    };
  }
  if (!can(session, permission)) {
    return {
      status: 403,
      body: {
        error: "forbidden",
        message: `دورك (${ROLES[session.role].label}) لا يملك صلاحية تنفيذ هذا الإجراء.`,
      },
    };
  }
  return null;
}
