"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type AuthMethod = "magic" | "password";
type PasswordMode = "signin" | "signup";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [authMethod, setAuthMethod] = React.useState<AuthMethod>("magic");
  const [passwordMode, setPasswordMode] = React.useState<PasswordMode>("signin");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  const [status, setStatus] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [devLink, setDevLink] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [oauthState, setOauthState] = React.useState<{
    google: boolean;
    github: boolean;
    smtp: boolean;
  } | null>(null);
  const [showOauthGuide, setShowOauthGuide] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/auth/providers-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setOauthState(d);
      })
      .catch(() => {});
  }, []);

  // Auto-complete magic link when redirected with ?email=...&token=...
  React.useEffect(() => {
    const qEmail = searchParams.get("email");
    const qToken = searchParams.get("token");
    const qError = searchParams.get("error");
    if (qError) {
      setErrorMsg("Sign-in could not be completed. Please try again.");
    }
    if (!qEmail || !qToken) return;

    setBusy(true);
    setErrorMsg(null);
    signIn("magic-link", {
      email: qEmail,
      token: qToken,
      redirect: false,
    })
      .then((res) => {
        if (res?.ok && !res.error) {
          router.push("/today");
          router.refresh();
        } else {
          setErrorMsg("That sign-in link has expired or already been used.");
        }
      })
      .catch(() => {
        setErrorMsg("Could not verify your sign-in link.");
      })
      .finally(() => setBusy(false));
  }, [searchParams, router]);

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    setErrorMsg(null);
    setDevLink(null);
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        devVerifyUrl?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not send link.");
      } else {
        setStatus(
          data.devVerifyUrl
            ? "Magic link generated! Click the button below to sign in right away:"
            : "Check your inbox for your one-click sign-in link."
        );
        if (data.devVerifyUrl) setDevLink(data.devVerifyUrl);
      }
    } catch {
      setErrorMsg("Network error sending sign-in link.");
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    setErrorMsg(null);
    try {
      if (passwordMode === "signup") {
        const regRes = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name || undefined, email, password }),
        });
        const regData = (await regRes.json()) as { ok?: boolean; error?: string };
        if (!regRes.ok) {
          setErrorMsg(regData.error || "Could not create account.");
          return;
        }
      }

      const res = await signIn("password", {
        email,
        password,
        redirect: false,
      });

      if (res?.ok && !res.error) {
        router.push("/today");
        router.refresh();
      } else {
        setErrorMsg("Invalid email or password.");
      }
    } catch {
      setErrorMsg("Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthClick = (provider: "google" | "github") => {
    const enabled = provider === "google" ? oauthState?.google : oauthState?.github;
    if (!enabled) {
      setShowOauthGuide(true);
      setErrorMsg(
        `${provider === "google" ? "Google" : "GitHub"} OAuth keys are not configured in .env yet. Use Magic Link or Email & Password above.`
      );
      return;
    }
    signIn(provider, { callbackUrl: "/today" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <Link
            href="/"
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"
            aria-label={siteConfig.name}
          >
            <Compass className="h-6 w-6" aria-hidden="true" />
          </Link>
          <CardTitle className="mt-3 text-2xl">
            Sign in to {siteConfig.name}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Save your roadmap, spaced revision schedule, and streak across devices.
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            role="tablist"
            aria-label="Sign in method"
            className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMethod === "magic"}
              onClick={() => {
                setAuthMethod("magic");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                authMethod === "magic"
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Magic link
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMethod === "password"}
              onClick={() => {
                setAuthMethod("password");
                setErrorMsg(null);
                setStatus(null);
                setDevLink(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                authMethod === "password"
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Email &amp; password
            </button>
          </div>

          {authMethod === "magic" ? (
            <form onSubmit={handleMagicLinkSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="signin-email"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Email address
                </label>
                <Input
                  id="signin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="mt-1"
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                {busy ? "Working..." : "Send magic sign-in link"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  {passwordMode === "signin"
                    ? "Sign in with your account"
                    : "Create a free account"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordMode((m) => (m === "signin" ? "signup" : "signin"));
                    setErrorMsg(null);
                  }}
                  className="font-semibold text-primary hover:underline cursor-pointer"
                >
                  {passwordMode === "signin"
                    ? "Need an account? Sign up"
                    : "Already have one? Sign in"}
                </button>
              </div>

              {passwordMode === "signup" && (
                <div>
                  <label
                    htmlFor="signup-name"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Name
                  </label>
                  <Input
                    id="signup-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="mt-1"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="pw-email"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Email address
                </label>
                <Input
                  id="pw-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="mt-1"
                />
              </div>

              <div>
                <label
                  htmlFor="pw-password"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Password (min 8 characters)
                </label>
                <Input
                  id="pw-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1"
                />
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {passwordMode === "signup" ? (
                  <>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {busy ? "Creating account..." : "Create account & sign in"}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    {busy ? "Signing in..." : "Sign in"}
                  </>
                )}
              </Button>
            </form>
          )}

          {status && (
            <div className="rounded-xl border border-primary/30 bg-primary-soft/40 p-3.5 text-xs text-foreground space-y-2.5">
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                {status}
              </p>
              {devLink && (
                <a
                  href={devLink}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Open magic link &amp; sign in now
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-soft/50 p-3 text-xs text-foreground"
            >
              {errorMsg}
            </div>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOAuthClick("google")}
              className="justify-between"
            >
              <span>Google</span>
              <Badge variant={oauthState?.google ? "success" : "neutral"}>
                {oauthState?.google ? "Ready" : "Setup"}
              </Badge>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOAuthClick("github")}
              className="justify-between"
            >
              <span>GitHub</span>
              <Badge variant={oauthState?.github ? "success" : "neutral"}>
                {oauthState?.github ? "Ready" : "Setup"}
              </Badge>
            </Button>
          </div>

          {showOauthGuide && (
            <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Enable Google &amp; GitHub OAuth
              </p>
              <p>
                Add <code>AUTH_GOOGLE_ID</code>, <code>AUTH_GOOGLE_SECRET</code>,{" "}
                <code>AUTH_GITHUB_ID</code>, and <code>AUTH_GITHUB_SECRET</code> in{" "}
                <code>.env</code> and restart the server.
              </p>
            </div>
          )}

          <div className="pt-2 text-center text-xs text-muted-foreground">
            Want to explore first?{" "}
            <Link href="/today" className="font-semibold text-primary hover:underline">
              Continue in Guest mode
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SignInPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <SignInContent />
    </React.Suspense>
  );
}
