"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, User } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";
import { Logo } from "@/components/layout/logo";
import { NavIcon } from "@/components/layout/nav-icon";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";

export function MobileHeader() {
  const pathname = usePathname();
  const mobileNavOpen = useUIStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="eos-glass sticky top-0 z-40 flex h-14 items-center justify-between border-x-0 border-t-0 px-4 md:hidden">
      <div className="flex items-center gap-2.5">
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" aria-describedby={undefined}>
            <div className="flex h-14 items-center border-b border-sidebar-border px-4">
              <SheetTitle className="sr-only">Evolve OS Navigation</SheetTitle>
              <Logo />
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">
              <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75">
                Workspace
              </p>
              <ul className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileNavOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-all",
                          active
                            ? "eos-nav-active"
                            : "border border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                        )}
                      >
                        <NavIcon
                          icon={item.icon}
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-primary" : "text-muted-foreground"
                          )}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="space-y-3 p-3">
              <ThemeToggle align="start" />
              <Separator />
              <Link
                href="/settings"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-sidebar-accent"
              >
                <div className="eos-btn-raised flex h-8 w-8 items-center justify-center rounded-full text-primary">
                  <User className="h-4 w-4" />
                </div>
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-medium text-foreground">
                    Local Workspace
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Offline-ready profile
                  </span>
                </div>
              </Link>
            </div>
          </SheetContent>
        </Sheet>

        <Link href="/" className="flex items-center">
          <Logo />
        </Link>
      </div>

      <ThemeToggle collapsed align="end" />
    </header>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const primaryItems = NAV_ITEMS.filter((item) => item.mobilePrimary);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="eos-glass fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 md:hidden"
    >
      <ul className="grid grid-cols-4 h-16 px-2">
        {primaryItems.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <NavIcon icon={item.icon} className="h-4.5 w-4.5" />
                <span>
                  {item.title === "Daily Planner" ? "Planner" : item.title}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
