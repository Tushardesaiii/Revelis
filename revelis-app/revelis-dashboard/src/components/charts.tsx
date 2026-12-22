"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const NEON = ["#ff3e9e", "#b05cff", "#2c7bff", "#45c7ff", "#8f5cff", "#f556b2"];

const axis = { stroke: "#6d7280", fontSize: 11 };
const grid = { stroke: "#2a2d36", strokeDasharray: "3 3" };
const tooltipStyle = {
  background: "#11131a",
  border: "1px solid #2a2d36",
  borderRadius: 12,
  color: "#f6f7fb",
  fontSize: 12,
};
// Recharts colors the label and each item separately from contentStyle —
// force both to white so tooltip text stays legible on the dark surface.
const tooltipLabelStyle = { color: "#f6f7fb", fontWeight: 600 };
const tooltipItemStyle = { color: "#f6f7fb" };

export function AreaTrend({
  data,
  dataKey = "value",
  height = 240,
}: {
  data: Record<string, number | string>[];
  dataKey?: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff3e9e" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#ff3e9e" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...grid} vertical={false} />
        <XAxis dataKey="label" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} cursor={{ stroke: "#2a2d36" }} />
        <Area type="monotone" dataKey={dataKey} stroke="#ff3e9e" strokeWidth={2.5} fill="url(#grad)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function MultiLine({
  data,
  keys,
  height = 260,
}: {
  data: Record<string, number | string>[];
  keys: { key: string; color?: string; label?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid {...grid} vertical={false} />
        <XAxis dataKey="label" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} cursor={{ stroke: "#2a2d36" }} />
        {keys.map((k, i) => (
          <Line
            key={k.key}
            type="monotone"
            dataKey={k.key}
            name={k.label ?? k.key}
            stroke={k.color ?? NEON[i % NEON.length]}
            strokeWidth={2.5}
            dot={false}
            strokeDasharray={k.key === "predicted" ? "5 4" : undefined}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MultiArea({
  data,
  keys,
  height = 260,
}: {
  data: Record<string, number | string>[];
  keys: { key: string; color?: string; label?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid {...grid} vertical={false} />
        <XAxis dataKey="label" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} cursor={{ stroke: "#2a2d36" }} />
        {keys.map((k, i) => (
          <Area
            key={k.key}
            type="monotone"
            dataKey={k.key}
            name={k.label ?? k.key}
            stroke={k.color ?? NEON[i % NEON.length]}
            strokeWidth={2}
            fillOpacity={0.12}
            fill={k.color ?? NEON[i % NEON.length]}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({
  data,
  dataKey = "value",
  height = 240,
}: {
  data: Record<string, number | string>[];
  dataKey?: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid {...grid} vertical={false} />
        <XAxis dataKey="label" {...axis} tickLine={false} axisLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
        <Bar dataKey={dataKey} radius={[6, 6, 0, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={NEON[i % NEON.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({
  data,
  height = 240,
}: {
  data: { label: string; value: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius="58%"
          outerRadius="85%"
          paddingAngle={3}
          stroke="none"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={NEON[i % NEON.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function Legend({ items }: { items: { label: string; color?: string }[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
      {items.map((it, i) => (
        <div key={it.label} className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: it.color ?? NEON[i % NEON.length] }}
          />
          {it.label}
        </div>
      ))}
    </div>
  );
}
