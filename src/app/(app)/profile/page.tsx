"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { signOut } from "next-auth/react";
import { Download, RefreshCw, Trash2 } from "lucide-react";
import { useAppState } from "@/components/providers/AppProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const {
    state,
    setTheme,
    setRtl,
    setProfileAndStart,
    setAnalyticsConsent,
    resetAllLocal,
  } = useAppState();

  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const handleSyncToServer = async () => {
    setSyncMessage(null);
    const res = await fetch("/api/user/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: state.profile,
        mode: state.mode,
        startDate: state.startDate,
        completedResourceIds: state.completedResourceIds,
        problemProgress: state.problemProgress,
        activityByDate: state.activityByDate,
        challenges: state.challenges,
      }),
    });
    if (res.status === 401) {
      setSyncMessage("Sign in first to save your workspace to your account.");
    } else if (res.ok) {
      setSyncMessage("Workspace synced to your account.");
    } else {
      setSyncMessage("Could not sync right now.");
    }
  };

  const handleExportLocal = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "roadmentor-local-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    const res = await fetch("/api/user/delete", { method: "DELETE" });
    resetAllLocal();
    if (res.ok) {
      await signOut({ callbackUrl: "/" });
    }
    setConfirmDelete(false);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your study profile, appearance, timezone, and privacy controls.
        </p>
      </div>

      {/* Study Plan Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Active Study Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {state.profile ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">Language: </span>
                <strong className="uppercase">{state.profile.language}</strong>
              </p>
              <p>
                <span className="text-muted-foreground">Goal: </span>
                <strong>{state.profile.goal}</strong>
              </p>
              <p>
                <span className="text-muted-foreground">Pace: </span>
                <strong>
                  {state.profile.hoursPerDay}h/day · {state.profile.daysPerWeek} days/wk
                </strong>
              </p>
              <p>
                <span className="text-muted-foreground">Timezone: </span>
                <strong>{state.profile.timezone}</strong>
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground">No profile configured yet.</p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href="/onboarding"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              Re-run onboarding wizard
            </Link>
            <Button size="sm" onClick={handleSyncToServer}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Sync workspace to account
            </Button>
          </div>
          {syncMessage && (
            <p className="text-xs font-medium text-primary">{syncMessage}</p>
          )}
        </CardContent>
      </Card>

      {/* Appearance & Localization */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("appearanceTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <label className="flex items-center justify-between cursor-pointer">
            <span>{t("darkModeLabel")}</span>
            <input
              type="checkbox"
              checked={state.theme === "dark"}
              onChange={(e) => setTheme(e.target.checked ? "dark" : "light")}
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span>{t("rtlLabel")}</span>
            <input
              type="checkbox"
              checked={state.rtl}
              onChange={(e) => setRtl(e.target.checked)}
            />
          </label>

          {state.profile && (
            <div>
              <label
                htmlFor="tz-select"
                className="block text-xs font-medium text-muted-foreground"
              >
                {t("timezoneLabel")}
              </label>
              <select
                id="tz-select"
                value={state.profile.timezone}
                onChange={(e) =>
                  setProfileAndStart(
                    { ...state.profile!, timezone: e.target.value },
                    state.mode
                  )
                }
                className="mt-1 h-10 w-full max-w-xs rounded-xl border border-border bg-surface px-3 text-sm"
              >
                {[
                  "UTC",
                  "America/New_York",
                  "America/Los_Angeles",
                  "Europe/London",
                  "Asia/Kolkata",
                  "Asia/Tokyo",
                  "Asia/Singapore",
                ].map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Privacy & Data */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("privacyTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <label className="flex items-center justify-between cursor-pointer">
            <span>Allow anonymous analytics (optional)</span>
            <input
              type="checkbox"
              checked={Boolean(state.analyticsConsent)}
              onChange={(e) => setAnalyticsConsent(e.target.checked)}
            />
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button size="sm" variant="outline" onClick={handleExportLocal}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t("exportBtn")}
            </Button>

            <a
              href="/api/user/export"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              Export account DB (JSON)
            </a>

            <Link
              href="/privacy"
              className="text-xs font-medium text-primary hover:underline"
            >
              Read Privacy Policy
            </Link>
          </div>

          <div className="border-t border-border pt-4">
            {!confirmDelete ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("deleteBtn")}
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-danger font-medium">
                  Permanently clear all local &amp; account data?
                </span>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleDeleteAccount}
                >
                  Confirm delete
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

