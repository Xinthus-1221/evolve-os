"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, User } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";
import { Logo } from "@/components/layout/logo";
import { NavIcon } from "@/components/layout/nav-icon";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function Sidebar() {
  const pathname = usePathname();
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);

  const primaryItems = NAV_ITEMS.filter((item) => item.href !== "/settings");
  const settingsItem = NAV_ITEMS.find((item) => item.href === "/settings");

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "eos-sidebar hidden md:flex shrink-0 flex-col border sticky top-3 my-3 ml-3 h-[calc(100dvh-1.5rem)] rounded-3xl shadow-[var(--surface-shadow)]",
        sidebarCollapsed ? "w-[66px]" : "w-[238px]"
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 items-center shrink-0 border-b border-sidebar-border/80",
          sidebarCollapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/"
          className="flex items-center min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <Logo collapsed={sidebarCollapsed} />
        </Link>
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Collapse sidebar"
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        {!sidebarCollapsed && (
          <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75">
            Workspace
          </p>
        )}
        <ul className="space-y-1">
          {primaryItems.map((item) => {
            const active = isActive(item.href);
            const linkEl = (
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sidebarCollapsed
                    ? "h-9 w-9 mx-auto justify-center"
                    : "h-9 px-2.5",
                  active
                    ? "eos-nav-active"
                    : "border border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                )}
              >
                {active && !sidebarCollapsed && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary shadow-[0_0_8px_var(--primary)]"
                  />
                )}
                <NavIcon
                  icon={item.icon}
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                {!sidebarCollapsed && (
                  <span className="truncate">{item.title}</span>
                )}
              </Link>
            );

            return (
              <li key={item.href}>
                {sidebarCollapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                    <TooltipContent side="right">{item.title}</TooltipContent>
                  </Tooltip>
                ) : (
                  linkEl
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom utilities */}
      <div className="shrink-0 space-y-2 px-2.5 pb-3 pt-1">
        {settingsItem && (
          <div>
            {sidebarCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={settingsItem.href}
                    aria-current={isActive(settingsItem.href) ? "page" : undefined}
                    className={cn(
                      "flex h-9 w-9 mx-auto items-center justify-center rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive(settingsItem.href)
                        ? "eos-nav-active"
                        : "border border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                    )}
                  >
                    <NavIcon
                      icon={settingsItem.icon}
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive(settingsItem.href)
                          ? "text-primary"
                          : "text-muted-foreground"
                      )}
                    />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {settingsItem.title}
                </TooltipContent>
              </Tooltip>
            ) : (
              <Link
                href={settingsItem.href}
                aria-current={isActive(settingsItem.href) ? "page" : undefined}
                className={cn(
                  "group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive(settingsItem.href)
                    ? "eos-nav-active"
                    : "border border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                )}
              >
                {isActive(settingsItem.href) && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary shadow-[0_0_8px_var(--primary)]"
                  />
                )}
                <NavIcon
                  icon={settingsItem.icon}
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive(settingsItem.href)
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                <span>{settingsItem.title}</span>
              </Link>
            )}
          </div>
        )}

        <div
          className={cn(
            "flex items-center",
            sidebarCollapsed ? "justify-center" : "px-0.5"
          )}
        >
          <ThemeToggle collapsed={sidebarCollapsed} align="start" />
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        <Separator />

        {/* User profile section */}
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            sidebarCollapsed && "justify-center"
          )}
        >
          <div className="eos-btn-raised flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-primary">
            <User className="h-3.5 w-3.5" />
          </div>
          {!sidebarCollapsed && (
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="truncate text-xs font-medium text-foreground">
                Local Workspace
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                Offline-ready profile
              </span>
            </div>
          )}
        </Link>
      </div>
    </aside>
  );
}
