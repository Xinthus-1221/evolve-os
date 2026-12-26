"use client";

import * as React from "react";
import { Download, HardDriveDownload, Upload } from "lucide-react";
import { db } from "@/lib/db";
import { toDateKey } from "@/lib/date";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/stores/toast-store";

export function DataBackupCard() {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleExport = async () => {
    setBusy(true);
    try {
      const payload = {
        app: "Evolve OS",
        version: 1,
        exported_at: new Date().toISOString(),
        data: {
          profiles: await db.profiles.toArray(),
          habits: await db.habits.toArray(),
          habit_categories: await db.habit_categories.toArray(),
          habit_logs: await db.habit_logs.toArray(),
          journal_entries: await db.journal_entries.toArray(),
          goals: await db.goals.toArray(),
          tasks: await db.tasks.toArray(),
        },
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `evolve-os-backup-${toDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast("Backup exported", {
        description: "Saved as JSON on your device.",
        variant: "success",
      });
    } catch {
      toast("Export failed", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        data?: {
          profiles?: Record<string, unknown>[];
          habits?: Record<string, unknown>[];
          habit_categories?: Record<string, unknown>[];
          habit_logs?: Record<string, unknown>[];
          journal_entries?: Record<string, unknown>[];
          goals?: Record<string, unknown>[];
          tasks?: Record<string, unknown>[];
        };
      };

      if (!parsed.data || typeof parsed.data !== "object") {
        throw new Error("Invalid backup file format.");
      }

      const d = parsed.data;
      await db.transaction(
        "rw",
        [
          db.profiles,
          db.habits,
          db.habit_categories,
          db.habit_logs,
          db.journal_entries,
          db.goals,
          db.tasks,
        ],
        async () => {
          if (Array.isArray(d.profiles) && d.profiles.length) {
            await db.profiles.bulkPut(d.profiles as never[]);
          }
          if (Array.isArray(d.habit_categories) && d.habit_categories.length) {
            await db.habit_categories.bulkPut(d.habit_categories as never[]);
          }
          if (Array.isArray(d.habits) && d.habits.length) {
            await db.habits.bulkPut(d.habits as never[]);
          }
          if (Array.isArray(d.habit_logs) && d.habit_logs.length) {
            await db.habit_logs.bulkPut(d.habit_logs as never[]);
          }
          if (Array.isArray(d.journal_entries) && d.journal_entries.length) {
            await db.journal_entries.bulkPut(d.journal_entries as never[]);
          }
          if (Array.isArray(d.goals) && d.goals.length) {
            await db.goals.bulkPut(d.goals as never[]);
          }
          if (Array.isArray(d.tasks) && d.tasks.length) {
            await db.tasks.bulkPut(d.tasks as never[]);
          }
        }
      );

      toast("Backup restored", {
        description: "All records merged into your local workspace.",
        variant: "success",
      });
    } catch (err) {
      toast("Restore failed", {
        description:
          err instanceof Error ? err.message : "Could not read backup file.",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDriveDownload className="h-4 w-4 text-primary" />
          Data Export &amp; Backup
        </CardTitle>
        <CardDescription>
          Download a complete JSON snapshot of your habits, journal, goals, and
          tasks, or restore a previous backup anytime.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2.5">
        <Button size="sm" onClick={handleExport} disabled={busy}>
          <Download className="h-3.5 w-3.5" />
          Export JSON backup
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImport}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" />
          Restore from JSON
        </Button>
      </CardContent>
    </Card>
  );
}
