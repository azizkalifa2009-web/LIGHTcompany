// ============================================================================
// الهيكل الجذري — الخطوط، اتجاه الصفحة، وتثبيت الوضع الداكن قبل أول رسم
// ----------------------------------------------------------------------------
// اللغة والاتجاه يأتيان من app.spec.ts: تطبيق إنجليزي يغيّر dir إلى "ltr"
// في المواصفة فقط، دون لمس أي ملف آخر.
//
// السكربت المضمّن أدناه ليس زينة: بدونه تُرسم الصفحة فاتحة ثم تقفز إلى
// الداكن بعد تحميل JavaScript. وميض أبيض في وجه مستخدم اختار الوضع الداكن
// يُقرأ كعطب. السكربت يقرأ التفضيل ويضع الصنف قبل رسم أي بكسل.
// ============================================================================

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { spec } from "@/app.spec";

// الخط مستضاف محلياً في app/fonts بدل next/font/google.
// السبب عملي: التحميل من Google Fonts يحدث وقت البناء، فيفشل البناء كلياً
// خلف وكيل أو في قاعة تدريب بلا إنترنت. ملفان بحجم ٦٤ كيلوبايت يزيلان
// هذا الاعتماد نهائياً، ويجعلان البناء والنشر يعملان دون شبكة.
//
// عائلتان منفصلتان لا واحدة: كل ملف يحمل نطاق محارف مختلفاً، والمتصفح
// يختار لكل حرف أول عائلة تملك شكله — العربية من الأولى واللاتينية من
// الثانية. الترتيب معرّف في globals.css.
const cairoArabic = localFont({
  src: "./fonts/cairo-arabic.woff2",
  variable: "--font-arabic",
  weight: "200 1000", // ملف متغيّر يغطي كل الأوزان
  display: "swap",
});

const cairoLatin = localFont({
  src: "./fonts/cairo-latin.woff2",
  variable: "--font-latin",
  weight: "200 1000",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: spec.app.name,
    template: `%s — ${spec.app.company}`,
  },
  description: `${spec.app.nameEn} — منصة إدارة ومراقبة مشاريع الطاقة الشمسية. بيانات اصطناعية بالكامل.`,
  applicationName: spec.app.company,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
};

const THEME_SCRIPT = `
try {
  var saved = localStorage.getItem('light-theme');
  if (saved === 'dark') document.documentElement.classList.add('dark');
} catch (e) {}
`.trim();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang={spec.app.locale}
      dir={spec.app.dir}
      className={`${cairoArabic.variable} ${cairoLatin.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-bg text-text antialiased">{children}</body>
    </html>
  );
}
