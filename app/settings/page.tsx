import type { Metadata } from "next";
import { Palette, ShieldCheck, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  DarkStyleGrid,
  ThemeSegmentedControl,
} from "@/components/layout/theme-toggle";
import { CloudSyncCard } from "@/features/settings/cloud-sync-card";
import { DataBackupCard } from "@/features/settings/data-backup-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { APP_NAME, APP_TAGLINE, APP_VERSION } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Settings"
        description="Manage appearance, local workspace preferences, and application details."
      />

      {/* Appearance & Dual Theme System */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            Appearance &amp; Dual Theme System
          </CardTitle>
          <CardDescription>
            Light uses soft Neumorphism + Glassmorphism. Dark uses Neon Aurora + Glassmorphism.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">Theme</p>
              <p className="text-xs text-muted-foreground">
                Switch between light, dark, or match your system preference.
              </p>
            </div>
            <ThemeSegmentedControl />
          </div>

          <Separator />

          {/* Dark theme preset switcher */}
          <div className="space-y-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                Dark Theme Presets
              </p>
              <p className="text-xs text-muted-foreground">
                Test any of the 7 dark-mode UI palettes live across the entire app.
              </p>
            </div>
            <DarkStyleGrid />
          </div>

          <Separator />

          {/* Live token & component surface preview */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-aurora-emerald" />
                Primary / Sage · Emerald
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-aurora-cyan" />
                Secondary / Powder · Cyan
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-aurora-violet" />
                Reflect / Lavender · Violet
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Progress indicator preview</span>
                <span className="font-medium text-foreground">68%</span>
              </div>
              <ProgressBar value={68} label="Theme progress indicator preview" />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Input
                type="search"
                placeholder="Inset search & input preview..."
                aria-label="Theme input preview"
                className="sm:max-w-xs"
              />
              <div className="flex items-center gap-2">
                <Button size="sm">Primary</Button>
                <Button size="sm" variant="outline">
                  Raised
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Storage & Sync status */}
      <CloudSyncCard />

      {/* Export & Backup */}
      <DataBackupCard />

      {/* Privacy & About */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            About {APP_NAME}
          </CardTitle>
          <CardDescription>{APP_TAGLINE}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>Version</span>
            <span className="font-mono text-foreground">v{APP_VERSION}</span>
          </div>
          <Separator />
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p className="leading-relaxed">
              Privacy-first by architecture. No private journal content is ever
              exposed publicly, and Supabase service-role credentials are never
              bundled in client code.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
