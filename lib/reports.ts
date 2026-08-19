// ============================================================================
// بناء التقارير
// ----------------------------------------------------------------------------
// كل تقرير دالة واحدة تُعيد رؤوس أعمدة وصفوفاً. نفس الدالة تغذّي الجدول على
// الشاشة وملف التصدير، فلا يمكن أن يختلف ما يراه المستخدم عمّا يُنزّله —
// وهذا فرق يُكتشف عادة في اجتماع، لا في اختبار.
// ============================================================================

import type { RecordRow } from "@/lib/spec";
import { effectiveCapacityKw } from "@/lib/energy";

export type ReportKey =
  | "energy_production"
  | "energy_consumption"
  | "project_performance"
  | "maintenance"
  | "faults"
  | "system_efficiency";

export const REPORT_TYPES: {
  key: ReportKey;
  label: string;
  description: string;
  icon: string;
}[] = [
  {
    key: "energy_production",
    label: "تقرير إنتاج الطاقة",
    description: "إنتاج كل نظام اليوم والشهر والتراكمي، مرتّباً بالأعلى إنتاجاً.",
    icon: "sun",
  },
  {
    key: "energy_consumption",
    label: "تقرير استهلاك الطاقة",
    description: "الاستهلاك مقابل الإنتاج ونسبة الاكتفاء الذاتي والمُصدَّر للشبكة.",
    icon: "zap",
  },
  {
    key: "project_performance",
    label: "تقرير أداء المشاريع",
    description: "القدرة ونسبة الإنجاز وعدد الأنظمة والتنبيهات المفتوحة لكل مشروع.",
    icon: "solar-panel",
  },
  {
    key: "maintenance",
    label: "تقرير الصيانة",
    description: "تذاكر الصيانة بالحالة والأولوية والفني المكلّف وزمن البقاء مفتوحة.",
    icon: "wrench",
  },
  {
    key: "faults",
    label: "تقرير الأعطال",
    description: "العاكسات والبطاريات والألواح في حالة عطل أو تحذير.",
    icon: "alert",
  },
  {
    key: "system_efficiency",
    label: "تقرير كفاءة الأنظمة",
    description: "الكفاءة والحرارة لكل نظام، مع تمييز ما دون العتبة المتعاقد عليها.",
    icon: "gauge",
  },
];

export interface ReportFilters {
  from?: string;
  to?: string;
  project?: string;
  customer?: string;
}

export interface Report {
  key: ReportKey;
  label: string;
  headers: string[];
  rows: (string | number)[][];
  /** ملخّص يظهر أعلى التقرير */
  summary: { label: string; value: string }[];
  note?: string;
}

type Data = Record<string, RecordRow[]>;

function nameMap(rows: RecordRow[], field: string): Map<string, string> {
  return new Map(rows.map((r) => [String(r.id), String(r[field] ?? r.id)]));
}

/** ترشيح مشترك: النطاق الزمني على created_at، والمشروع والعميل على العلاقة */
function filterProjects(data: Data, f: ReportFilters): RecordRow[] {
  let projects = data.projects ?? [];
  if (f.project) projects = projects.filter((p) => String(p.id) === f.project);
  if (f.customer) projects = projects.filter((p) => String(p.customer_id) === f.customer);
  return projects;
}

function inRange(iso: string, f: ReportFilters): boolean {
  const day = String(iso).slice(0, 10);
  if (f.from && day < f.from) return false;
  if (f.to && day > f.to) return false;
  return true;
}

export function buildReport(key: ReportKey, data: Data, f: ReportFilters = {}): Report {
  const meta = REPORT_TYPES.find((t) => t.key === key);
  const label = meta?.label ?? key;
  const projects = filterProjects(data, f);
  const projectIds = new Set(projects.map((p) => String(p.id)));
  const projectNames = nameMap(data.projects ?? [], "project_name");
  const customerNames = nameMap(data.customers ?? [], "name");
  const technicianNames = nameMap(data.technicians ?? [], "name");

  const systems = (data.systems ?? []).filter((s) => projectIds.has(String(s.project_id)));

  if (key === "energy_production") {
    const rows = [...systems]
      .sort((a, b) => Number(b.daily_energy_kwh) - Number(a.daily_energy_kwh))
      .map((s) => [
        String(s.id),
        String(s.system_name),
        projectNames.get(String(s.project_id)) ?? "—",
        String(s.status),
        Number(s.current_power_kw ?? 0),
        Number(s.daily_energy_kwh ?? 0),
        Number(s.monthly_energy_kwh ?? 0),
        Number(s.total_energy_mwh ?? 0),
      ]);
    const daily = rows.reduce((sum, r) => sum + Number(r[5]), 0);
    return {
      key,
      label,
      headers: ["المعرّف", "النظام", "المشروع", "الحالة", "القدرة الحالية kW", "إنتاج اليوم kWh", "إنتاج الشهر kWh", "التراكمي MWh"],
      rows,
      summary: [
        { label: "عدد الأنظمة", value: String(rows.length) },
        { label: "إنتاج اليوم", value: `${(daily / 1000).toFixed(2)} MWh` },
        { label: "القدرة الفعّالة", value: `${Math.round(effectiveCapacityKw(systems))} kW` },
      ],
    };
  }

  if (key === "energy_consumption") {
    const rows = systems.map((s) => {
      const production = Number(s.daily_energy_kwh ?? 0);
      const consumption = Number(s.consumption_kwh ?? 0);
      const selfUse = production > 0 ? Math.round((Math.min(consumption, production) / production) * 100) : 0;
      return [
        String(s.id),
        String(s.system_name),
        projectNames.get(String(s.project_id)) ?? "—",
        production,
        consumption,
        Number(s.grid_export_kwh ?? 0),
        selfUse,
      ];
    });
    const totalProduction = rows.reduce((sum, r) => sum + Number(r[3]), 0);
    const totalConsumption = rows.reduce((sum, r) => sum + Number(r[4]), 0);
    return {
      key,
      label,
      headers: ["المعرّف", "النظام", "المشروع", "الإنتاج kWh", "الاستهلاك kWh", "المُصدَّر kWh", "الاكتفاء الذاتي %"],
      rows,
      summary: [
        { label: "إجمالي الإنتاج", value: `${Math.round(totalProduction)} kWh` },
        { label: "إجمالي الاستهلاك", value: `${Math.round(totalConsumption)} kWh` },
        {
          label: "نسبة التصدير",
          value: `${totalProduction > 0 ? Math.round(((totalProduction - Math.min(totalConsumption, totalProduction)) / totalProduction) * 100) : 0}%`,
        },
      ],
    };
  }

  if (key === "project_performance") {
    const openAlerts = new Map<string, number>();
    for (const a of data.alerts ?? []) {
      if (a.status === "resolved") continue;
      const id = String(a.project_id);
      openAlerts.set(id, (openAlerts.get(id) ?? 0) + 1);
    }
    const systemsPerProject = new Map<string, number>();
    for (const s of data.systems ?? []) {
      const id = String(s.project_id);
      systemsPerProject.set(id, (systemsPerProject.get(id) ?? 0) + 1);
    }
    const rows = projects.map((p) => [
      String(p.id),
      String(p.project_name),
      customerNames.get(String(p.customer_id)) ?? "—",
      String(p.location),
      Number(p.capacity_kw ?? 0),
      Number(p.completion ?? 0),
      String(p.status),
      systemsPerProject.get(String(p.id)) ?? 0,
      openAlerts.get(String(p.id)) ?? 0,
    ]);
    const capacity = rows.reduce((sum, r) => sum + Number(r[4]), 0);
    return {
      key,
      label,
      headers: ["المعرّف", "المشروع", "العميل", "الموقع", "القدرة kW", "الإنجاز %", "الحالة", "الأنظمة", "تنبيهات مفتوحة"],
      rows,
      summary: [
        { label: "عدد المشاريع", value: String(rows.length) },
        { label: "إجمالي القدرة", value: `${(capacity / 1000).toFixed(2)} MW` },
        { label: "مشاريع نشطة", value: String(projects.filter((p) => p.status === "active").length) },
      ],
    };
  }

  if (key === "maintenance") {
    const tickets = (data.maintenance ?? []).filter(
      (t) => projectIds.has(String(t.project_id)) && inRange(String(t.created_at), f),
    );
    const now = Date.now();
    const rows = tickets.map((t) => {
      const ageDays = Math.max(
        0,
        Math.round((now - new Date(String(t.created_at)).getTime()) / 86400000),
      );
      return [
        String(t.id),
        String(t.title),
        projectNames.get(String(t.project_id)) ?? "—",
        technicianNames.get(String(t.technician_id)) ?? "غير مُسندة",
        String(t.priority),
        String(t.status),
        String(t.scheduled_date ?? "—"),
        ageDays,
      ];
    });
    const open = tickets.filter((t) => !["done", "cancelled"].includes(String(t.status)));
    return {
      key,
      label,
      headers: ["المعرّف", "العنوان", "المشروع", "الفني", "الأولوية", "الحالة", "الموعد", "العمر (يوم)"],
      rows,
      summary: [
        { label: "إجمالي التذاكر", value: String(rows.length) },
        { label: "مفتوحة", value: String(open.length) },
        { label: "حرجة", value: String(tickets.filter((t) => t.priority === "حرج").length) },
      ],
    };
  }

  if (key === "faults") {
    const rows: (string | number)[][] = [];
    const faulty = (list: RecordRow[], kind: string, titleField: string, bad: string[]) => {
      for (const item of list) {
        if (!projectIds.has(String(item.project_id))) continue;
        if (!bad.includes(String(item.status))) continue;
        rows.push([
          String(item.id),
          kind,
          String(item[titleField] ?? "—"),
          projectNames.get(String(item.project_id)) ?? "—",
          String(item.status),
          Number(item.temperature ?? 0),
          String(item.updated_at).slice(0, 10),
        ]);
      }
    };
    faulty(data.inverters ?? [], "عاكس", "model", ["fault", "warning", "offline"]);
    faulty(data.batteries ?? [], "بطارية", "model", ["fault"]);
    faulty(data.panels ?? [], "ألواح", "panel_model", ["faulty", "degraded"]);
    faulty(data.systems ?? [], "نظام", "system_name", ["critical", "offline"]);

    return {
      key,
      label,
      headers: ["المعرّف", "النوع", "الوحدة", "المشروع", "الحالة", "الحرارة °م", "آخر تحديث"],
      rows,
      summary: [
        { label: "إجمالي الأعطال", value: String(rows.length) },
        { label: "عاكسات", value: String(rows.filter((r) => r[1] === "عاكس").length) },
        { label: "ألواح", value: String(rows.filter((r) => r[1] === "ألواح").length) },
      ],
      note: rows.length === 0 ? "لا أعطال مسجّلة ضمن هذا الترشيح." : undefined,
    };
  }

  // system_efficiency
  const THRESHOLD = 85;
  const rows = [...systems]
    .sort((a, b) => Number(a.efficiency) - Number(b.efficiency))
    .map((s) => [
      String(s.id),
      String(s.system_name),
      projectNames.get(String(s.project_id)) ?? "—",
      Number(s.efficiency ?? 0),
      Number(s.temperature ?? 0),
      String(s.status),
      Number(s.efficiency ?? 0) < THRESHOLD ? "دون العتبة" : "مطابق",
    ]);
  const values = rows.map((r) => Number(r[3])).filter((n) => n > 0);
  const average = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

  return {
    key,
    label,
    headers: ["المعرّف", "النظام", "المشروع", "الكفاءة %", "الحرارة °م", "الحالة", "مقابل العتبة"],
    rows,
    summary: [
      { label: "متوسط الكفاءة", value: `${average.toFixed(1)}%` },
      { label: `دون ${THRESHOLD}%`, value: String(rows.filter((r) => r[6] === "دون العتبة").length) },
      { label: "عدد الأنظمة", value: String(rows.length) },
    ],
  };
}
