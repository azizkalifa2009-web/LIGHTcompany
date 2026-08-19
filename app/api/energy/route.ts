// ============================================================================
// GET /api/energy?period=today|week|month|year&project=PRJ-1004
// ----------------------------------------------------------------------------
// السلاسل الزمنية للإنتاج والاستهلاك. عند ربط عدّادات حقيقية لاحقاً، يبقى
// هذا المسار كما هو ويتغيّر lib/energy.ts وحده.
// ============================================================================

import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { can, getSession } from "@/lib/auth";
import { effectiveCapacityKw, energySeries, PERIODS, type Period } from "@/lib/energy";
import { listRecords } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return fail(401, "not_authenticated", "الجلسة منتهية.");
  if (!can(session, "view_monitoring") && !can(session, "view_dashboard")) {
    return fail(403, "forbidden", "دورك لا يشمل بيانات الطاقة.");
  }

  const raw = request.nextUrl.searchParams.get("period") ?? "today";
  const period = (PERIODS.some((p) => p.key === raw) ? raw : "today") as Period;

  const projectFilter = request.nextUrl.searchParams.get("project") ?? "";
  let systems = await listRecords("systems");
  if (/^[A-Z]{2,4}-\d{3,6}$/.test(projectFilter)) {
    systems = systems.filter((s) => String(s.project_id) === projectFilter);
  }

  const now = Date.now();
  const series = energySeries(systems, period, now);
  const totalProduction = series.reduce((sum, p) => sum + p.production, 0);
  const totalConsumption = series.reduce((sum, p) => sum + p.consumption, 0);

  return ok({
    period,
    unit: "kWh",
    series,
    totals: {
      production: Math.round(totalProduction),
      consumption: Math.round(totalConsumption),
      selfUse:
        totalProduction > 0
          ? Math.round((Math.min(totalConsumption, totalProduction) / totalProduction) * 100)
          : 0,
    },
    basis: { systems: systems.length, effectiveCapacityKw: Math.round(effectiveCapacityKw(systems)) },
    generatedAt: new Date(now).toISOString(),
  });
}
