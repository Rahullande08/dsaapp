"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  Sun,
  Map,
  BarChart3,
  Flag,
  GitBranch,
  User,
  Compass,
  LogOut,
  Sparkles,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { useAppState } from "@/components/providers/AppProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ICONS = {
  Sun,
  Map,
  BarChart3,
  Flag,
  GitBranch,
  User,
} as const;

export function AppShell({
  children,
  userEmail,
}: {
  children: React.ReactNode;
  userEmail?: string | null;
}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const { state, setAnalyticsConsent } = useAppState();

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/today"
            className="flex items-center gap-2.5 font-semibold text-foreground"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg tracking-tight">{siteConfig.name}</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            {siteConfig.navItems.map((item) => {
              const Icon = ICONS[item.icon];
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{t(item.key)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {userEmail ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{userEmail}</span>
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Sign out"
                  onClick={() => signOut({ callbackUrl: "/" })}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Badge variant="neutral" className="hidden sm:inline-flex">
                  {tc("guestBadge")}
                </Badge>
                <Link
                  href="/auth/signin"
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  {tc("signInToSave")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10"
      >
        {children}
      </main>

      {state.analyticsConsent === null && (
        <aside
          aria-label="Privacy preference"
          className="fixed bottom-20 end-4 start-4 z-30 mx-auto max-w-lg rounded-2xl border border-border bg-surface p-4 shadow-lg md:bottom-4 md:start-auto"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              <p className="font-semibold text-foreground flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Privacy-first analytics
              </p>
              <p className="mt-0.5">
                Allow anonymous feature usage metrics? Your code and notes stay private either way.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAnalyticsConsent(false)}
              >
                Decline
              </Button>
              <Button size="sm" onClick={() => setAnalyticsConsent(true)}>
                Allow
              </Button>
            </div>
          </div>
        </aside>
      )}

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-6">
          {siteConfig.navItems.map((item) => {
            const Icon = ICONS[item.icon];
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

