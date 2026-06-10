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

export type BodyPoint = {
  date: string; // ISO
  weight: number;
  fat: number | null;
  muscle: number | null;
};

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
  unit,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  unit: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-fog">{fmtDay(label)}</p>
      <p className="mt-0.5 font-mono text-sm font-bold text-snow">
        {payload[0].value.toLocaleString("it-IT", {
          maximumFractionDigits: 1,
        })}{" "}
        <span className="font-sans font-medium text-fog">{unit}</span>
      </p>
    </div>
  );
}

function TrendCard({
  title,
  unit,
  color,
  gradientId,
  data,
  dataKey,
  delay,
}: {
  title: string;
  unit: string;
  color: string;
  gradientId: string;
  data: BodyPoint[];
  dataKey: "weight" | "fat" | "muscle";
  delay: number;
}) {
  const reduced = useReducedMotion();
  const points = data.filter((d) => d[dataKey] != null);
  if (points.length < 2) return null;

  return (
    <section
      className="glass animate-rise p-4"
      style={{ animationDelay: `${delay}ms` }}
    >
      <header className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-fog">{title}</h2>
        <span className="font-mono text-xs text-fog/70">{unit}</span>
      </header>
      <div className="mt-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={points}
            margin={{ top: 6, right: 4, bottom: 0, left: -18 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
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
              domain={["dataMin - 1", "dataMax + 1"]}
              tick={{ fill: "#8b94a6", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) =>
                v.toLocaleString("it-IT", { maximumFractionDigits: 1 })
              }
            />
            <Tooltip
              content={<ChartTooltip unit={unit} />}
              cursor={{ stroke: "#8b94a6", strokeDasharray: "3 3" }}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              isAnimationActive={!reduced}
              animationDuration={1100}
              animationEasing="ease-out"
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function BodyCharts({ data }: { data: BodyPoint[] }) {
  return (
    <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 [&>section:first-child]:lg:col-span-2">
      <TrendCard
        title="Peso"
        unit="kg"
        color="#c9f73a"
        gradientId="g-weight"
        data={data}
        dataKey="weight"
        delay={150}
      />
      <TrendCard
        title="Massa grassa"
        unit="%"
        color="#fb7185"
        gradientId="g-fat"
        data={data}
        dataKey="fat"
        delay={220}
      />
      <TrendCard
        title="Massa muscolare"
        unit="kg"
        color="#4fd8c4"
        gradientId="g-muscle"
        data={data}
        dataKey="muscle"
        delay={290}
      />
    </div>
  );
}
