"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  getLastSyncTimestamp,
  migrateLocalDataToAccount,
  syncNow,
} from "@/lib/sync";
import { formatTimestamp } from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/stores/toast-store";

export function CloudSyncCard() {
  const configured = isSupabaseConfigured();
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [userId, setUserId] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [lastSync, setLastSync] = React.useState<string | null>(null);
  const [isOnline, setIsOnline] = React.useState(true);

  const pendingCount = useLiveQuery(() => db.sync_queue.count(), []) ?? 0;

  React.useEffect(() => {
    setLastSync(getLastSyncTimestamp());
    setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      if (userId) {
        void syncNow().then((res) => {
          if (res.ok) setLastSync(getLastSyncTimestamp());
        });
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }

    void supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setUserId(data.user?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setUserId(session?.user?.id ?? null);
    });

    return () => {
      subscription.unsubscribe();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [userId]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await syncNow();
      if (res.ok) {
        setLastSync(getLastSyncTimestamp());
        toast("Sync complete", {
          description: `Pushed ${res.pushed} · Pulled ${res.pulled}`,
          variant: "success",
        });
      } else {
        toast("Sync paused", {
          description: res.error,
          variant: "error",
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleMigrate = async () => {
    if (!userId) return;
    setSyncing(true);
    try {
      const res = await migrateLocalDataToAccount(userId);
      if (res.ok) {
        setLastSync(getLastSyncTimestamp());
        toast("Local data migrated", {
          description: `Uploaded ${res.pushed} records to your account.`,
          variant: "success",
        });
      } else {
        toast("Migration failed", {
          description: res.error,
          variant: "error",
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setUserId(null);
    toast("Signed out", {
      description: "Your local data remains safely stored on this device.",
    });
  };

  const badgeLabel = !configured
    ? "Local-Only"
    : !isOnline
      ? "Offline"
      : userEmail
        ? "Connected"
        : "Not Signed In";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            {isOnline && userEmail ? (
              <Cloud className="h-4 w-4 text-primary" />
            ) : (
              <CloudOff className="h-4 w-4 text-muted-foreground" />
            )}
            Storage &amp; Cloud Sync
          </CardTitle>
          <Badge variant={userEmail && isOnline ? "default" : "outline"}>
            {badgeLabel}
          </Badge>
        </div>
        <CardDescription>
          Local-first by default. Sign in with Supabase to synchronize across devices.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-4">
          <span>Local database (IndexedDB / Dexie.js)</span>
          <span className="font-medium text-primary">Active · Local-First</span>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span>Queued changes pending sync</span>
          <span className="font-medium tabular-nums text-foreground">
            {pendingCount}
          </span>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span>Supabase account</span>
          <span className="font-medium text-foreground">
            {userEmail ?? (configured ? "Not signed in" : "Env vars not set")}
          </span>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span>Last synced</span>
          <span className="font-medium text-foreground">
            {lastSync ? formatTimestamp(lastSync) : "Never"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3">
          {userEmail ? (
            <>
              <Button size="sm" onClick={handleSync} disabled={syncing}>
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing..." : "Sync now"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleMigrate}
                disabled={syncing}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Migrate local data
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleSignOut}
                className="ml-auto"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link href="/auth">
                <LogIn className="h-3.5 w-3.5" />
                {configured ? "Sign in / Create account" : "View account setup"}
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
