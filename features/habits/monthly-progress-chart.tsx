"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DailyProgressPoint {
  day: number;
  dateKey: string;
  label: string;
  percent: number;
  completed: number;
  scheduled: number;
}

interface MonthlyProgressChartProps {
  points: DailyProgressPoint[];
  avgPercent: number;
  className?: string;
}

const Y_TICKS = [100, 75, 50, 25, 0];

export function MonthlyProgressChart({
  points,
  avgPercent,
  className,
}: MonthlyProgressChartProps) {
  const [hovered, setHovered] = React.useState<DailyProgressPoint | null>(null);
  const gradientId = React.useId();
  const lineGradId = React.useId();

  const width = 760;
  const height = 160;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 12;
  const padBottom = 24;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const total = Math.max(1, points.length - 1);
  const xFor = (idx: number) => padLeft + (idx / total) * innerW;
  const yFor = (pct: number) => padTop + ((100 - Math.max(0, Math.min(100, pct))) / 100) * innerH;

  const linePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(pt.percent).toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${xFor(points.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : "";

  const xTicks = React.useMemo(() => {
    const lastDay = points.length;
    const base = [1, 5, 10, 15, 20, 25];
    const filtered = base.filter((d) => d < lastDay - 2);
    if (lastDay > 0) filtered.push(lastDay);
    return filtered;
  }, [points.length]);

  return (
    <div className={cn("eos-surface flex flex-col rounded-2xl p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Daily Progress
        </span>
        <div className="flex items-center gap-2">
          {hovered && (
            <span className="text-[11px] text-muted-foreground">
              {hovered.label}:{" "}
              <strong className="font-semibold text-foreground">
                {hovered.percent}%
              </strong>{" "}
              ({hovered.completed}/{hovered.scheduled})
            </span>
          )}
          <span className="eos-inset rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            Avg {avgPercent}%
          </span>
        </div>
      </div>

      <div className="relative flex-1 min-h-[140px]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Daily progress chart averaging ${avgPercent} percent`}
          onMouseLeave={() => setHovered(null)}
        >
          <defs>
            <linearGradient id={lineGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent-emerald)" />
              <stop offset="55%" stopColor="var(--accent-cyan)" />
              <stop offset="100%" stopColor="var(--accent-violet)" />
            </linearGradient>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-emerald)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent-emerald)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal dashed grid lines */}
          {Y_TICKS.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={tick === 0 ? 0.16 : 0.1}
                  strokeDasharray={tick === 0 ? undefined : "3 4"}
                  className="text-muted-foreground"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

          {/* Main line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={`url(#${lineGradId})`}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="dark:drop-shadow-[0_0_8px_rgba(34,211,238,0.55)]"
            />
          )}

          {/* X-axis tick labels */}
          {xTicks.map((day) => {
            const idx = day - 1;
            if (idx < 0 || idx >= points.length) return null;
            return (
              <text
                key={day}
                x={xFor(idx)}
                y={height - 4}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {day}
              </text>
            );
          })}

          {/* Interactive hover targets */}
          {points.map((pt, i) => {
            const cx = xFor(i);
            const cy = yFor(pt.percent);
            const isHovered = hovered?.day === pt.day;
            const colW = innerW / Math.max(1, points.length);
            return (
              <g key={pt.dateKey}>
                {isHovered && (
                  <>
                    <line
                      x1={cx}
                      y1={padTop}
                      x2={cx}
                      y2={padTop + innerH}
                      stroke="var(--primary)"
                      strokeOpacity="0.35"
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="4.5"
                      fill="var(--primary)"
                      stroke="var(--background)"
                      strokeWidth="2"
                    />
                  </>
                )}
                <rect
                  x={cx - colW / 2}
                  y={padTop}
                  width={colW}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHovered(pt)}
                  onFocus={() => setHovered(pt)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
