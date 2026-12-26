"use client";

import * as React from "react";
import { AmbientBackground } from "@/components/layout/ambient-background";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileHeader, MobileBottomNav } from "@/components/layout/mobile-nav";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { FloatingFocusTimer } from "@/components/layout/floating-focus-timer";
import { FocusModeDialog } from "@/features/planner/focus-mode-dialog";
import { PwaManager } from "@/components/pwa/pwa-manager";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="relative flex min-h-dvh w-full bg-background text-foreground">
        <AmbientBackground />
        <div className="relative z-10 flex min-h-dvh w-full">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileHeader />
            <main className="flex-1 px-4 py-5 pb-24 sm:px-6 md:px-6 md:py-4 md:pb-8 lg:px-7">
              <div className="mx-auto w-full max-w-[1440px]">{children}</div>
            </main>
            <MobileBottomNav />
          </div>
        </div>
        <FloatingFocusTimer />
        <FocusModeDialog />
        <PwaManager />
        <Toaster />
      </div>
    </TooltipProvider>
  );
}
