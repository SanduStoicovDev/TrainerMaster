"use client";

import { useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type E1RMPoint = { date: string; e1rm: number };

function fmtDay(iso: string) {
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "numeric",
    month: "short",
  });
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-fog">{fmtDay(label)}</p>
      <p className="mt-0.5 font-mono text-sm font-bold text-snow">
        {payload[0].value.toLocaleString("it-IT", { maximumFractionDigits: 1 })}{" "}
        <span className="font-sans font-medium text-fog">kg</span>
      </p>
    </div>
  );
}

export function E1RMChart({ data }: { data: E1RMPoint[] }) {
  const reduced = useReducedMotion();

  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: -14 }}>
          <defs>
            <linearGradient id="g-e1rm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c9f73a" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#c9f73a" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            tickFormatter={fmtDay}
            tick={{ fill: "#8b94a6", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            minTickGap={48}
          />
          <YAxis
            domain={["dataMin - 2", "dataMax + 2"]}
            tick={{ fill: "#8b94a6", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) =>
              v.toLocaleString("it-IT", { maximumFractionDigits: 0 })
            }
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: "#8b94a6", strokeDasharray: "3 3" }}
          />
          <Area
            type="monotone"
            dataKey="e1rm"
            stroke="#c9f73a"
            strokeWidth={2.5}
            fill="url(#g-e1rm)"
            isAnimationActive={!reduced}
            animationDuration={1100}
            animationEasing="ease-out"
            dot={{ r: 3, fill: "#c9f73a", strokeWidth: 0 }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
