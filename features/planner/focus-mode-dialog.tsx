"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Square, Timer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCountdown, useFocusStore } from "@/stores/focus-store";
import { cn } from "@/lib/utils";

const PRESETS = [
  { label: "15m", hours: 0, minutes: 15 },
  { label: "25m", hours: 0, minutes: 25 },
  { label: "45m", hours: 0, minutes: 45 },
  { label: "1h", hours: 1, minutes: 0 },
  { label: "1h 30m", hours: 1, minutes: 30 },
];

export function FocusModeDialog() {
  const active = useFocusStore((s) => s.active);
  const running = useFocusStore((s) => s.running);
  const dialogOpen = useFocusStore((s) => s.dialogOpen);
  const label = useFocusStore((s) => s.label);
  const totalSeconds = useFocusStore((s) => s.totalSeconds);
  const secondsLeft = useFocusStore((s) => s.secondsLeft);
  const setDialogOpen = useFocusStore((s) => s.setDialogOpen);
  const startSession = useFocusStore((s) => s.startSession);
  const toggleRunning = useFocusStore((s) => s.toggleRunning);
  const resetSession = useFocusStore((s) => s.resetSession);
  const stopSession = useFocusStore((s) => s.stopSession);

  const [sessionLabel, setSessionLabel] = React.useState("");
  const [hoursInput, setHoursInput] = React.useState("0");
  const [minutesInput, setMinutesInput] = React.useState("25");
  const [showSetup, setShowSetup] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!dialogOpen) return;
    setShowSetup(!active);
    setError(null);
  }, [dialogOpen, active]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Math.max(0, Number(hoursInput) || 0);
    const mins = Math.max(0, Number(minutesInput) || 0);
    const computed = Math.round(hrs * 3600 + mins * 60);

    if (computed <= 0) {
      setError("Enter at least 1 minute or hour to start.");
      return;
    }
    if (computed > 24 * 3600) {
      setError("Maximum focus session is 24 hours.");
      return;
    }

    setError(null);
    startSession(sessionLabel, computed);
    setShowSetup(false);
  };

  const progressPct = Math.round(
    ((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100
  );

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-center pr-0">
          <DialogTitle className="flex items-center justify-center gap-2 text-lg">
            <Timer className="h-5 w-5 text-primary" />
            {showSetup ? "Focus Mode" : label || "Deep Focus"}
          </DialogTitle>
          <DialogDescription>
            {showSetup
              ? "Set your focus duration in hours and minutes."
              : "Close this window anytime — the countdown stays visible at the bottom."}
          </DialogDescription>
        </DialogHeader>

        {showSetup ? (
          <form onSubmit={handleStart} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="focus-label">What are you focusing on? (optional)</Label>
              <Input
                id="focus-label"
                placeholder="e.g. Deep study session"
                value={sessionLabel}
                onChange={(e) => setSessionLabel(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="focus-hours">Hours</Label>
                <Input
                  id="focus-hours"
                  type="number"
                  min="0"
                  max="23"
                  step="any"
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  className="text-center text-base font-semibold tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="focus-minutes">Minutes</Label>
                <Input
                  id="focus-minutes"
                  type="number"
                  min="0"
                  max="59"
                  step="any"
                  value={minutesInput}
                  onChange={(e) => setMinutesInput(e.target.value)}
                  autoFocus
                  className="text-center text-base font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {PRESETS.map((p) => {
                const isSelected =
                  Number(hoursInput) === p.hours &&
                  Number(minutesInput) === p.minutes;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setHoursInput(String(p.hours));
                      setMinutesInput(String(p.minutes));
                      setError(null);
                    }}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-all",
                      isSelected
                        ? "eos-btn-primary"
                        : "eos-inset text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {error && (
              <p role="alert" className="text-center text-xs font-medium text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full rounded-full">
              <Play className="h-4 w-4" />
              Start Focus
            </Button>
          </form>
        ) : (
          <div className="space-y-6 pt-2 text-center">
            <div className="text-5xl font-bold tracking-tight tabular-nums text-foreground sm:text-6xl">
              {formatCountdown(secondsLeft)}
            </div>

            <div className="eos-progress-track mx-auto h-2 max-w-xs">
              <div
                className="eos-progress-fill h-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Reset timer"
                onClick={resetSession}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                className="rounded-full px-8"
                onClick={toggleRunning}
              >
                {running ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Resume
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Stop session"
                onClick={() => {
                  stopSession();
                  setShowSetup(true);
                }}
              >
                <Square className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
