"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cloud, KeyRound, Mail, ShieldCheck } from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { migrateLocalDataToAccount } from "@/lib/sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/stores/toast-store";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup" | "reset";

export function AuthPanel() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = React.useState<AuthMode>("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data.user) {
          await migrateLocalDataToAccount(data.user.id);
        }
        toast("Signed in", {
          description: "Your workspace is now connected to the cloud.",
          variant: "success",
        });
        router.push("/settings");
      } else if (mode === "signup") {
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          return;
        }
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || email.split("@")[0] },
          },
        });
        if (err) throw err;
        if (data.session && data.user) {
          await migrateLocalDataToAccount(data.user.id);
          toast("Account created", { variant: "success" });
          router.push("/settings");
        } else {
          setNotice(
            "Check your email inbox to confirm your account, then sign in to sync your local data."
          );
        }
      } else {
        const redirectTo =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth`
            : undefined;
        const { error: err } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo }
        );
        if (err) throw err;
        setNotice("Password reset link sent. Check your email inbox.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/25 bg-brand-soft text-primary">
          <Cloud className="h-5 w-5" />
        </div>
        <CardTitle className="text-lg">
          {mode === "signin"
            ? "Sign in to Evolve OS"
            : mode === "signup"
              ? "Create your cloud account"
              : "Reset your password"}
        </CardTitle>
        <CardDescription>
          Optional cloud sync across devices. Your local workspace always works
          offline without an account.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!configured && (
          <div className="eos-inset rounded-xl p-3 text-xs leading-relaxed text-muted-foreground">
            <strong className="font-medium text-foreground">
              Local-only mode active:
            </strong>{" "}
            Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
            <code className="font-mono">.env.local</code> and apply{" "}
            <code className="font-mono">supabase/migrations/0001_init_evolve_os.sql</code>{" "}
            to enable cloud sign-in.
          </div>
        )}

        <div className="eos-inset grid grid-cols-2 gap-1 rounded-xl p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setNotice(null);
            }}
            className={cn(
              "rounded-lg py-1.5 text-xs font-medium transition-all",
              mode === "signin"
                ? "eos-btn-raised text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setNotice(null);
            }}
            className={cn(
              "rounded-lg py-1.5 text-xs font-medium transition-all",
              mode === "signup"
                ? "eos-btn-raised text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">Display name</Label>
              <Input
                id="auth-name"
                type="text"
                placeholder="Your name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email" className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              Email
            </Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {mode !== "reset" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-password" className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                Password
              </Label>
              <Input
                id="auth-password"
                type="password"
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-xs font-medium text-primary">{notice}</p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={submitting || !configured}
          >
            {submitting
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in & sync"
                : mode === "signup"
                  ? "Create account"
                  : "Send reset link"}
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          {mode === "signin" ? (
            <button
              type="button"
              onClick={() => {
                setMode("reset");
                setError(null);
                setNotice(null);
              }}
              className="hover:text-foreground hover:underline"
            >
              Forgot password?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setNotice(null);
              }}
              className="hover:text-foreground hover:underline"
            >
              Back to sign in
            </button>
          )}
          <Link href="/" className="hover:text-foreground hover:underline">
            Continue local-only
          </Link>
        </div>

        <div className="flex items-start gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Row Level Security ensures only your account can read or modify your
            cloud records.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
