"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface MonthlyDonutProps {
  percent: number;
  completed: number;
  left: number;
  className?: string;
}

export function MonthlyDonut({
  percent,
  completed,
  left,
  className,
}: MonthlyDonutProps) {
  const gradId = React.useId();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const size = 128;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn(
        "eos-surface flex flex-col items-center justify-between rounded-2xl p-5",
        className
      )}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Monthly Progress
      </span>

      <div className="relative my-3 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`Monthly progress ${clamped} percent done`}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-emerald)" />
              <stop offset="55%" stopColor="var(--accent-cyan)" />
              <stop offset="100%" stopColor="var(--accent-violet)" />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--progress-track-bg)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-out dark:drop-shadow-[0_0_10px_rgba(34,211,238,0.48)]"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="text-2xl font-bold tracking-tight text-foreground">
            {clamped}%
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Done
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-aurora-emerald" />
          Completed <strong className="font-semibold text-foreground">{completed}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-muted-foreground/45" />
          Left <strong className="font-semibold text-foreground">{left}</strong>
        </span>
      </div>
    </div>
  );
}
