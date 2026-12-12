"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Award, Flag, Plus, Shield, Users } from "lucide-react";
import {
  useAppState,
  type GuestChallengeRecord,
} from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { addDaysToKey } from "@/lib/utils";

export default function ChallengesPage() {
  const t = useTranslations("challenges");
  const { state, addChallenge, cancelChallenge, useStreakFreeze } = useAppState();
  const { plan, todayKey } = usePlan();

  const [preset, setPreset] = React.useState<"PROBLEM_COUNT" | "FINISH_PHASE" | "COMPLETE_PLAN">(
    "PROBLEM_COUNT"
  );
  const [title, setTitle] = React.useState("Solve 50 problems in 30 days");
  const [targetCount, setTargetCount] = React.useState(50);
  const [deadlineDate, setDeadlineDate] = React.useState(() =>
    addDaysToKey(new Date().toISOString().slice(0, 10), 30)
  );
  const [buddyEmail, setBuddyEmail] = React.useState("");
  const [isPublic, setIsPublic] = React.useState(false);
  const [optInLeaderboard, setOptInLeaderboard] = React.useState(false);
  const [leaderboard, setLeaderboard] = React.useState<
    Array<{
      id: string;
      title: string;
      displayName: string;
      targetCount: number;
      deadlineDate: string;
    }>
  >([]);
  const [certificateOpen, setCertificateOpen] = React.useState<GuestChallengeRecord | null>(
    null
  );

  React.useEffect(() => {
    fetch("/api/challenges")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.leaderboard) setLeaderboard(d.leaderboard);
      })
      .catch(() => {});
  }, []);

  const solvedTotal = Object.values(state.problemProgress).filter(
    (p) => p.status !== "TODO"
  ).length;

  const handlePresetChange = (
    next: "PROBLEM_COUNT" | "FINISH_PHASE" | "COMPLETE_PLAN"
  ) => {
    setPreset(next);
    if (next === "PROBLEM_COUNT") {
      setTitle("Solve 50 problems in 30 days");
      setTargetCount(50);
      setDeadlineDate(addDaysToKey(todayKey, 30));
    } else if (next === "FINISH_PHASE") {
      setTitle("Finish Phase 1 Foundations in 3 weeks");
      setTargetCount(12);
      setDeadlineDate(addDaysToKey(todayKey, 21));
    } else {
      const total = plan?.items.filter((i) => i.itemType !== "REVISE_PROBLEM").length ?? 30;
      setTitle("Complete my full roadmap");
      setTargetCount(total);
      setDeadlineDate(plan?.projectedEndDate ?? addDaysToKey(todayKey, 90));
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const record: GuestChallengeRecord = {
      id: `ch-${Date.now()}`,
      title,
      type: preset,
      targetRef: preset,
      targetCount: Math.max(1, targetCount),
      startDate: todayKey,
      deadlineDate,
      status: "ACTIVE",
      isPublic,
      optInLeaderboard,
      buddyEmail: buddyEmail.trim() || undefined,
    };
    addChallenge(record);
    fetch("/api/challenges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    }).catch(() => {});
    setBuddyEmail("");
  };

  const evaluateStatus = (ch: GuestChallengeRecord) => {
    const completed =
      ch.type === "COMPLETE_PLAN"
        ? plan?.items.filter((i) => i.status === "DONE").length ?? solvedTotal
        : solvedTotal;
    const pct = Math.min(100, Math.round((completed / Math.max(1, ch.targetCount)) * 100));
    const totalSpan = Math.max(
      1,
      (new Date(ch.deadlineDate).getTime() - new Date(ch.startDate).getTime()) /
        86400000
    );
    const elapsed = Math.max(
      0,
      (new Date(todayKey).getTime() - new Date(ch.startDate).getTime()) / 86400000
    );
    const expectedPct = Math.min(100, Math.round((elapsed / totalSpan) * 100));
    const gap = expectedPct - pct;

    if (pct >= 100) return { pct: 100, status: "Completed", variant: "success" as const, suggestion: "Ready to share your completion certificate!" };
    if (gap <= 10) return { pct, status: t("onTrack"), variant: "success" as const, suggestion: "Keep your daily pace—you are right on target." };
    if (gap <= 25) return { pct, status: t("slightlyBehind"), variant: "warning" as const, suggestion: "Add 1 extra Easy problem this weekend to catch up smoothly." };
    return { pct, status: t("behind"), variant: "danger" as const, suggestion: "Trim to Must-do problems or shift your deadline by 7 days." };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            Commit to a clear deadline without financial stakes or toxic pressure.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={state.streakFreezesLeft <= 0}
          onClick={() => useStreakFreeze(todayKey)}
        >
          <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
          Use streak freeze ({state.streakFreezesLeft} left)
        </Button>
      </div>

      {/* Create Challenge */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("createBtn")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "PROBLEM_COUNT", label: "50 problems in 30 days" },
                  { id: "FINISH_PHASE", label: "Finish a phase in 3 weeks" },
                  { id: "COMPLETE_PLAN", label: "Complete full plan by date" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetChange(opt.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    preset === opt.id
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Challenge goal
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Deadline date
                </label>
                <Input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Accountability buddy email (optional)
                </label>
                <Input
                  type="email"
                  value={buddyEmail}
                  onChange={(e) => setBuddyEmail(e.target.value)}
                  placeholder="friend@university.edu (gets Sunday summary)"
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-end gap-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  Show on my public accountability page
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={optInLeaderboard}
                    onChange={(e) => setOptInLeaderboard(e.target.checked)}
                  />
                  {t("leaderboardOptIn")} (opt-in only)
                </label>
              </div>
            </div>

            <Button type="submit">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Commit to deadline
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active Challenges */}
      <div className="space-y-3">
        {state.challenges
          .filter((c) => c.status !== "CANCELLED")
          .map((ch) => {
            const evalRes = evaluateStatus(ch);
            return (
              <Card key={ch.id}>
                <CardContent className="pt-5 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
                        <h2 className="text-base font-semibold">{ch.title}</h2>
                        <Badge variant={evalRes.variant}>{evalRes.status}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Target: {ch.targetCount} · Deadline: {ch.deadlineDate}
                        {ch.buddyEmail ? ` · Buddy: ${ch.buddyEmail}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCertificateOpen(ch)}
                      >
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        Certificate
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancelChallenge(ch.id)}
                      >
                        End
                      </Button>
                    </div>
                  </div>
                  <Progress value={evalRes.pct} label={ch.title} />
                  <p className="text-xs text-muted-foreground">{evalRes.suggestion}</p>
                </CardContent>
              </Card>
            );
          })}
      </div>

      {/* Shareable Certificate Preview */}
      {certificateOpen && (
        <Card className="border-primary bg-surface">
          <CardContent className="py-8 text-center space-y-3">
            <Award className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {siteConfig.name} Milestone Certificate
            </p>
            <h3 className="text-2xl font-bold">{certificateOpen.title}</h3>
            <p className="text-sm text-muted-foreground">
              Committed {certificateOpen.startDate} · Target {certificateOpen.deadlineDate}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCertificateOpen(null)}
            >
              Close preview
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Opt-in Community Leaderboard */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            {t("leaderboardOptIn")}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Only learners who explicitly opt in appear here.
          </p>
        </CardHeader>
        <CardContent>
          {leaderboard.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No public opt-in challengers active yet. Opt in above to share your goal!
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {leaderboard.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2"
                >
                  <span className="font-medium">{entry.displayName}</span>
                  <span className="text-xs text-muted-foreground">
                    {entry.title} · due {entry.deadlineDate}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

