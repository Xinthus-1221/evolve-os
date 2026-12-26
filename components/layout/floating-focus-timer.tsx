"use client";

import * as React from "react";
import { Pause, Play, Timer, X } from "lucide-react";
import { formatCountdown, useFocusStore } from "@/stores/focus-store";
import { toast } from "@/stores/toast-store";
import { cn } from "@/lib/utils";

export function FloatingFocusTimer() {
  const active = useFocusStore((s) => s.active);
  const running = useFocusStore((s) => s.running);
  const dialogOpen = useFocusStore((s) => s.dialogOpen);
  const label = useFocusStore((s) => s.label);
  const secondsLeft = useFocusStore((s) => s.secondsLeft);
  const tick = useFocusStore((s) => s.tick);
  const toggleRunning = useFocusStore((s) => s.toggleRunning);
  const stopSession = useFocusStore((s) => s.stopSession);
  const setDialogOpen = useFocusStore((s) => s.setDialogOpen);

  // Global interval so the countdown runs across every page
  React.useEffect(() => {
    if (!active || !running) return;
    const id = setInterval(() => {
      const finished = tick();
      if (finished) {
        toast("Focus session complete!", {
          description: label || "Great focused work.",
          variant: "success",
        });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [active, running, tick, label]);

  // Hide the floating pill while the Focus modal itself is open
  if (!active || dialogOpen) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="eos-glass fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-primary/35 px-3.5 py-2 shadow-lg md:bottom-5"
    >
      <button
        type="button"
        onClick={() => setDialogOpen(true)}
        className="flex items-center gap-2 text-left focus-visible:outline-none"
        title="Open Focus Mode"
      >
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            running ? "bg-primary animate-pulse" : "bg-amber-400"
          )}
        />
        <Timer className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="max-w-[120px] truncate text-xs font-medium text-foreground hidden sm:inline">
          {label}
        </span>
        <span className="font-mono text-sm font-bold tabular-nums text-foreground">
          {formatCountdown(secondsLeft)}
        </span>
      </button>

      <span className="h-4 w-px bg-border" />

      <button
        type="button"
        aria-label={running ? "Pause focus timer" : "Resume focus timer"}
        onClick={toggleRunning}
        className="flex h-6 w-6 items-center justify-center rounded-full text-foreground hover:bg-accent"
      >
        {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>

      <button
        type="button"
        aria-label="Stop focus timer"
        onClick={stopSession}
        className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
