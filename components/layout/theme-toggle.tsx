"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Laptop, Moon, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DARK_STYLE_PRESETS } from "@/lib/constants";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  collapsed?: boolean;
  align?: "start" | "end" | "center";
  className?: string;
}

export function ThemeToggle({
  collapsed = false,
  align = "end",
  className,
}: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const darkStyle = useUIStore((s) => s.darkStyle);
  const setDarkStyle = useUIStore((s) => s.setDarkStyle);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const currentLabel = !mounted
    ? "Theme"
    : theme === "dark"
      ? "Dark"
      : theme === "light"
        ? "Light"
        : "System";

  const triggerButton = (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        aria-label="Switch theme"
        className={cn(
          "flex h-8 items-center rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed ? "w-8 justify-center" : "w-full justify-between px-2",
          className
        )}
      >
        <span className="flex items-center gap-2">
          <span className="relative flex h-4 w-4 items-center justify-center">
            <Sun className="h-3.5 w-3.5 rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-3.5 w-3.5 rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
          </span>
          {!collapsed && <span>Theme</span>}
        </span>
        {!collapsed && (
          <span className="text-[11px] text-muted-foreground/85">
            {currentLabel}
          </span>
        )}
      </button>
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
          <TooltipContent side="right">Theme ({currentLabel})</TooltipContent>
        </Tooltip>
      ) : (
        triggerButton
      )}
      <DropdownMenuContent align={align} className="w-52">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun className="text-muted-foreground" />
          <span>Light</span>
          {mounted && theme === "light" && (
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon className="text-muted-foreground" />
          <span>Dark</span>
          {mounted && theme === "dark" && (
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          <Laptop className="text-muted-foreground" />
          <span>System</span>
          {mounted && theme === "system" && (
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuLabel>Dark UI Presets</DropdownMenuLabel>
        {DARK_STYLE_PRESETS.map((preset) => {
          const active = mounted && darkStyle === preset.id;
          return (
            <DropdownMenuItem
              key={preset.id}
              onClick={() => {
                setDarkStyle(preset.id);
                if (resolvedTheme !== "dark") setTheme("dark");
              }}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                style={{ backgroundColor: preset.accent }}
              />
              <span className="truncate">{preset.name}</span>
              {active && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ThemeSegmentedControl() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const options = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Laptop },
  ] as const;

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="eos-inset inline-flex items-center gap-1 rounded-xl p-1"
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150",
              active
                ? "eos-btn-raised text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className={cn("h-3.5 w-3.5", active && "text-primary")} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DarkStyleGrid() {
  const { resolvedTheme, setTheme } = useTheme();
  const darkStyle = useUIStore((s) => s.darkStyle);
  const setDarkStyle = useUIStore((s) => s.setDarkStyle);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {DARK_STYLE_PRESETS.map((preset) => {
        const active = mounted && darkStyle === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              setDarkStyle(preset.id);
              if (resolvedTheme !== "dark") setTheme("dark");
            }}
            className={cn(
              "group flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-all",
              active
                ? "border-primary bg-brand-soft ring-1 ring-primary/40"
                : "eos-inset border-border/60 hover:border-primary/40"
            )}
          >
            {/* Mini palette preview bar */}
            <div
              className="relative flex h-12 w-full items-center gap-2 overflow-hidden rounded-lg border border-white/10 px-2.5"
              style={{ backgroundColor: preset.background }}
            >
              <div
                className="h-7 flex-1 rounded-md border border-white/10"
                style={{ backgroundColor: preset.card }}
              />
              <div
                className="h-7 w-7 shrink-0 rounded-md"
                style={{ backgroundColor: preset.accent }}
              />
              {active && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {preset.name}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {preset.accent}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {preset.description}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
