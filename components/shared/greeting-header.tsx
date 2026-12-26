"use client";

import * as React from "react";
import { formatLongDate, getGreeting } from "@/lib/utils";
import { APP_TAGLINE } from "@/lib/constants";

export function GreetingHeader({ action }: { action?: React.ReactNode }) {
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => {
    setNow(new Date());
  }, []);

  const greeting = now ? getGreeting(now) : "Welcome";
  const dateLabel = now ? formatLongDate(now) : "\u00A0";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{dateLabel}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[26px]">
          {greeting}
        </h1>
        <p className="text-sm text-muted-foreground">{APP_TAGLINE}</p>
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
