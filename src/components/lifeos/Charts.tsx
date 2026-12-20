import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayHours } from "@/lib/lifeos/logic";
import type { CategoryStyle } from "@/lib/lifeos/category-ui";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--foreground)",
  boxShadow: "var(--shadow-pop)",
};

export function WeeklyHoursChart({ data }: { data: DayHours[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} unit="h" />
          <Tooltip
            cursor={{ fill: "var(--accent)", opacity: 0.4 }}
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--muted-foreground)", marginBottom: 4 }}
            formatter={(v: number, name: string) => [`${v}h`, name === "planned" ? "Planned" : "Completed"]}
          />
          <Bar dataKey="planned" fill="var(--muted)" stroke="var(--input)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="completed" fill="var(--signal)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HabitConsistencyChart({
  data,
}: {
  data: { name: string; pct: number; completed: number; possible: number }[];
}) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-xs text-subtle">No habits tracked this week.</p>;
  }
  return (
    <ul className="space-y-3">
      {data.map((h) => (
        <li key={h.name}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="truncate text-foreground">{h.name}</span>
            <span className="font-mono text-muted-foreground">
              {h.completed}/{h.possible} · {h.pct}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-signal transition-all" style={{ width: `${h.pct}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CategoryPie({ hours, categories }: { hours: Record<string, number>; categories: CategoryStyle[] }) {
  const data = categories
    .map((c) => ({ id: c.id, name: c.label, value: hours[c.id] ?? 0, color: c.color }))
    .filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col 2xl:flex-row">
      <div className="relative size-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={3} stroke="var(--card)" strokeWidth={2}>
              {data.map((d) => (
                <Cell key={d.id} fill={d.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "var(--foreground)" }} formatter={(v: number) => `${v}h`} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="font-mono text-2xl font-semibold text-foreground">{Math.round(total)}h</div>
            <div className="text-[11px] text-muted-foreground">this week</div>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {categories.map((c) => {
          const v = hours[c.id] ?? 0;
          const pct = total ? Math.round((v / total) * 100) : 0;
          return (
            <li key={c.id} className="flex items-center gap-2.5 text-sm">
              <span className="size-2.5 rounded-sm" style={c.dotStyle} />
              <span className="min-w-0 flex-1 truncate text-foreground">{c.label}</span>
              <span className="font-mono text-xs text-muted-foreground">{v}h</span>
              <span className="w-9 text-right font-mono text-xs" style={c.textStyle}>
                {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}