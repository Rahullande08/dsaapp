"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Award, Calendar, Clock, ShieldCheck, TrendingUp } from "lucide-react";
import { useAppState } from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import {
  calculateStreak,
  calculateWeeklyMetrics,
  computeBadges,
} from "@/lib/progress/metrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { addDaysToKey } from "@/lib/utils";

export default function ProgressPage() {
  const t = useTranslations("progress");
  const { state } = useAppState();
  const { plan, todayKey, overdueCount } = usePlan();

  const streak = calculateStreak(state.activityByDate, todayKey);
  const weekly = calculateWeeklyMetrics(
    state.activityByDate,
    todayKey,
    plan?.hoursPerWeek ?? 5
  );
  const badges = computeBadges(plan, state.problemProgress, streak);

  // Build 12-week (84-day) heatmap
  const heatmapDays = React.useMemo(() => {
    const days: Array<{ date: string; minutes: number; solved: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const date = addDaysToKey(todayKey, -i);
      const act = state.activityByDate[date];
      days.push({
        date,
        minutes: act?.minutesSpent ?? 0,
        solved: act?.problemsSolved ?? 0,
      });
    }
    return days;
  }, [state.activityByDate, todayKey]);

  // Difficulty breakdown
  const diffStats = React.useMemo(() => {
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    if (!plan) return counts;
    const problemLookup = new Map(
      plan.topics.flatMap((tp) => tp.problems.map((p) => [p.id, p]))
    );
    for (const rec of Object.values(state.problemProgress)) {
      if (rec.status === "TODO") continue;
      const p = problemLookup.get(rec.problemId);
      if (p) counts[p.difficulty] += 1;
    }
    return counts;
  }, [plan, state.problemProgress]);

  // Topic strength based on "solved alone" ratio
  const topicStrengths = React.useMemo(() => {
    if (!plan) return [];
    return plan.topics.slice(0, 8).map((tp) => {
      const total = tp.problems.length || 1;
      const alone = tp.problems.filter(
        (p) => state.problemProgress[p.id]?.status === "SOLVED_ALONE"
      ).length;
      return {
        slug: tp.slug,
        title: tp.title,
        pct: Math.round((alone / total) * 100),
      };
    });
  }, [plan, state.problemProgress]);

  // Medium problem time trend
  const mediumTimes = React.useMemo(() => {
    if (!plan) return [];
    const problemLookup = new Map(
      plan.topics.flatMap((tp) => tp.problems.map((p) => [p.id, p]))
    );
    return Object.values(state.problemProgress)
      .filter((r) => {
        const p = problemLookup.get(r.problemId);
        return (
          p?.difficulty === "Medium" &&
          r.status !== "TODO" &&
          typeof r.timeTakenMinutes === "number"
        );
      })
      .slice(-6)
      .map((r) => ({
        title: problemLookup.get(r.problemId)?.title ?? r.problemId,
        minutes: r.timeTakenMinutes as number,
      }));
  }, [plan, state.problemProgress]);

  const isSunday = new Date().getDay() === 0;
  const reviewSuggestion =
    overdueCount > 0
      ? "Use 'Reschedule remaining plan' on your Today page so Monday starts fresh."
      : weekly.hoursCompleted < weekly.plannedHours * 0.7
        ? "Try switching to Relaxed pace for one week to rebuild effortless consistency."
        : "Your consistency is strong—keep locking in 1 Medium problem per study day.";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          Calm, honest feedback on consistency, independence, and speed.
        </p>
      </div>

      {/* Weekly Sunday Review */}
      <Card className={isSunday ? "border-primary/40 bg-primary-soft/25" : ""}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("sundayReviewTitle")}
            </CardTitle>
            {isSunday && <Badge variant="default">Sunday check-in</Badge>}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              What you did
            </p>
            <p className="mt-1 font-medium">
              {weekly.solvedLast7} problems solved · {weekly.hoursCompleted}h across{" "}
              {weekly.activeDaysLast7} active days
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              What slipped
            </p>
            <p className="mt-1 font-medium">
              {overdueCount > 0
                ? `${overdueCount} scheduled item(s) still open`
                : "Nothing missed — all caught up"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              One suggestion
            </p>
            <p className="mt-1 text-muted-foreground">{reviewSuggestion}</p>
          </div>
        </CardContent>
      </Card>

      {/* Consistency Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t("heatmapTitle")}</CardTitle>
            <span className="text-xs font-medium text-muted-foreground">
              Last 12 weeks · {streak} day streak
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div
            role="grid"
            aria-label="12 week study consistency calendar"
            className="grid grid-cols-12 gap-1.5 sm:grid-cols-[repeat(21,minmax(0,1fr))]"
          >
            {heatmapDays.map((d) => {
              const level =
                d.minutes >= 60
                  ? "bg-primary"
                  : d.minutes >= 25
                    ? "bg-primary/65"
                    : d.minutes > 0
                      ? "bg-primary/30"
                      : "bg-surface-muted";
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.minutes}m, ${d.solved} solved`}
                  className={`h-4 w-full rounded-sm ${level}`}
                />
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Weekly Hours & Difficulty */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("difficultyTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-success-soft/50 p-3">
                <p className="text-xs text-muted-foreground">Easy</p>
                <p className="mt-1 text-2xl font-bold text-success">
                  {diffStats.Easy}
                </p>
              </div>
              <div className="rounded-xl bg-warning-soft/50 p-3">
                <p className="text-xs text-muted-foreground">Medium</p>
                <p className="mt-1 text-2xl font-bold text-warning">
                  {diffStats.Medium}
                </p>
              </div>
              <div className="rounded-xl bg-danger-soft/50 p-3">
                <p className="text-xs text-muted-foreground">Hard</p>
                <p className="mt-1 text-2xl font-bold text-danger">
                  {diffStats.Hard}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span>Weekly hours vs plan</span>
                <span>
                  {weekly.hoursCompleted}h / {weekly.plannedHours}h
                </span>
              </div>
              <Progress
                value={Math.min(
                  100,
                  (weekly.hoursCompleted / Math.max(1, weekly.plannedHours)) * 100
                )}
              />
            </div>
          </CardContent>
        </Card>

        {/* Topic Strength (Solved Alone ratio) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("radarTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {topicStrengths.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Build a plan to see per-topic independence scores.
              </p>
            ) : (
              topicStrengths.map((ts) => (
                <div key={ts.slug} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{ts.title}</span>
                    <span className="text-muted-foreground">{ts.pct}% alone</span>
                  </div>
                  <Progress value={ts.pct} label={ts.title} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Medium time trend */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t("mediumTrendTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {mediumTimes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Log your solve minutes in a topic&apos;s &ldquo;Time &amp; notes&rdquo; box on Medium problems to see your speed trend.
            </p>
          ) : (
            <div className="flex items-end gap-3 h-28 pt-2">
              {mediumTimes.map((m, idx) => {
                const heightPct = Math.min(100, Math.max(15, (m.minutes / 60) * 100));
                return (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {m.minutes}m
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-lg bg-primary"
                      style={{ height: `${heightPct}%` }}
                      title={`${m.title}: ${m.minutes} min`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Milestones & Badges */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="h-4 w-4 text-accent" aria-hidden="true" />
            {t("badgesTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {badges.map((b) => (
            <div
              key={b.slug}
              className={`rounded-xl border p-3.5 ${
                b.earned
                  ? "border-primary/40 bg-primary-soft/30"
                  : "border-border bg-background opacity-70"
              }`}
            >
              <div className="flex items-center justify-between">
                <ShieldCheck
                  className={`h-4 w-4 ${
                    b.earned ? "text-primary" : "text-muted-foreground"
                  }`}
                  aria-hidden="true"
                />
                <Badge variant={b.earned ? "success" : "neutral"}>
                  {b.earned ? "Earned" : "Locked"}
                </Badge>
              </div>
              <p className="mt-2 text-sm font-semibold">{b.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {b.description}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

