// ============================================================================
// شاشة الألواح الشمسية
// ----------------------------------------------------------------------------
// الصفحة رقيقة عمداً: كل ما يميّز هذا الكيان موصوف في app.spec.ts، والمنطق
// المشترك في EntityScreen. إضافة عمود أو فلتر تعديلٌ في المواصفة لا هنا.
// ============================================================================

import EntityScreen, { type SearchParams } from "@/components/EntityScreen";

export const dynamic = "force-dynamic";
export const metadata = { title: "الألواح الشمسية" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return <EntityScreen entityKey="panels" searchParams={await searchParams} />;
}
