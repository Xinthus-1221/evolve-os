"use client";

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore } from "@/stores/toast-store";
import { cn } from "@/lib/utils";

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-5 md:right-5 max-w-xs w-full pointer-events-none"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            "eos-glass pointer-events-auto flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs text-foreground animate-in fade-in-0 slide-in-from-bottom-2"
          )}
        >
          {item.variant === "success" && (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          )}
          {item.variant === "error" && (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          )}
          {item.variant === "default" && (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-aurora-cyan" />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium leading-tight">{item.title}</p>
            {item.description && (
              <p className="text-[11px] text-muted-foreground leading-snug">
                {item.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
