"use client";

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const STATUS_COLORS: Record<string, string> = {
  "On track": "var(--success)",
  "Needs attention": "var(--warning)",
  "At risk": "var(--danger)",
};

export function PortfolioHealthDonut({ green, yellow, red }: { green: number; yellow: number; red: number }) {
  const total = green + yellow + red;
  const data = [
    { name: "On track", value: green },
    { name: "Needs attention", value: yellow },
    { name: "At risk", value: red },
  ].filter((d) => d.value > 0);

  if (total === 0) return null;

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={3} strokeWidth={0}>
            {data.map((d) => (
              <Cell key={d.name} fill={STATUS_COLORS[d.name]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 13,
            }}
            labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            iconSize={8}
            formatter={(value) => <span className="text-xs text-text-muted">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[164px] flex-col items-center justify-center">
        <span className="font-heading text-2xl font-bold text-foreground">{total}</span>
        <span className="text-[11px] text-text-muted">portfolios</span>
      </div>
    </div>
  );
}
