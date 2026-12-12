"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Flag,
  RefreshCw,
  Sparkles,
  Target,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import { calculateStreak, calculateWeeklyMetrics } from "@/lib/progress/metrics";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatMinutes } from "@/lib/utils";

export default function TodayPage() {
  const t = useTranslations("today");
  const tc = useTranslations("common");
  const {
    state,
    hydrated,
    toggleResourceDone,
    saveProblemProgress,
  } = useAppState();
  const {
    plan,
    loading,
    todayKey,
    overdueCount,
    todaysItems,
    reviseItems,
    rescheduleRemaining,
  } = usePlan();

  const [rescheduling, setRescheduling] = React.useState(false);

  if (!hydrated || (state.profile && loading && !plan)) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-8 w-48 rounded-xl bg-surface-muted" />
        <div className="h-52 w-full rounded-2xl bg-surface-muted" />
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="h-24 rounded-2xl bg-surface-muted" />
          <div className="h-24 rounded-2xl bg-surface-muted" />
          <div className="h-24 rounded-2xl bg-surface-muted" />
          <div className="h-24 rounded-2xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  if (!state.profile || !plan) {
    return (
      <Card className="mx-auto mt-8 max-w-xl text-center">
        <CardContent className="py-12">
          <Sparkles className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            Ready for your personalized plan?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Answer 5 quick questions and get one clear daily step built around your time.
          </p>
          <Link
            href="/onboarding"
            className={buttonVariants({ size: "lg", className: "mt-6" })}
          >
            Build my plan
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  const primaryTask = todaysItems[0];
  const remainingToday = todaysItems.slice(1);

  const streak = calculateStreak(state.activityByDate, todayKey);
  const weekly = calculateWeeklyMetrics(
    state.activityByDate,
    todayKey,
    plan.hoursPerWeek
  );
  const weeklyPct = Math.min(
    100,
    Math.round((weekly.hoursCompleted / Math.max(1, weekly.plannedHours)) * 100)
  );

  const nextMilestone = plan.topics.find((topic) =>
    plan.items.some(
      (i) =>
        i.topicSlug === topic.slug &&
        i.itemType !== "REVISE_PROBLEM" &&
        i.status !== "DONE"
    )
  );

  const activeChallenge = state.challenges.find((c) => c.status === "ACTIVE");

  const handleReschedule = async () => {
    setRescheduling(true);
    try {
      await rescheduleRemaining();
    } finally {
      setRescheduling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Link
          href="/roadmap"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          View full roadmap
        </Link>
      </div>

      {overdueCount > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-soft/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              {t("missedDaysPrompt", { count: overdueCount })} Want to move them cleanly into your upcoming days?
            </p>
          </div>
          <Button
            size="sm"
            variant="default"
            disabled={rescheduling}
            onClick={handleReschedule}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {rescheduling ? "Rescheduling..." : t("rescheduleBtn")}
          </Button>
        </div>
      )}

      {/* Single hero card: ONE clear Today's task */}
      <Card className="border-primary/30 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="default">{t("primaryTask")}</Badge>
            {primaryTask && (
              <Badge variant="neutral">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatMinutes(primaryTask.estimatedMinutes)}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {primaryTask ? (
            <div className="space-y-4">
              <div>
                <Link
                  href={`/topics/${primaryTask.topicSlug}`}
                  className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  {primaryTask.topicTitle}
                </Link>
                <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                  {primaryTask.title}
                  {primaryTask.partLabel ? ` (${primaryTask.partLabel})` : ""}
                </h2>
                {primaryTask.subtitle && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {primaryTask.subtitle}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {primaryTask.url ? (
                  <a
                    href={primaryTask.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ size: "lg" })}
                  >
                    {primaryTask.itemType === "LEARN_RESOURCE"
                      ? tc("openResource")
                      : tc("openProblem")}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    href={`/topics/${primaryTask.topicSlug}`}
                    className={buttonVariants({ size: "lg" })}
                  >
                    Open topic guide
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}

                {primaryTask.itemType === "LEARN_RESOURCE" ||
                primaryTask.itemType === "PROJECT" ? (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() =>
                      toggleResourceDone(
                        primaryTask.refId,
                        primaryTask.estimatedMinutes
                      )
                    }
                  >
                    <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                    Mark completed
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        saveProblemProgress(
                          {
                            problemId: primaryTask.refId,
                            topicSlug: primaryTask.topicSlug,
                            status: "SOLVED_ALONE",
                            revisionStage: 4,
                          },
                          primaryTask.estimatedMinutes
                        )
                      }
                    >
                      <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                      Solved alone
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        saveProblemProgress(
                          {
                            problemId: primaryTask.refId,
                            topicSlug: primaryTask.topicSlug,
                            status: "SOLVED_WITH_HELP",
                            revisionStage: 0,
                          },
                          primaryTask.estimatedMinutes
                        )
                      }
                    >
                      Solved with help
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        saveProblemProgress(
                          {
                            problemId: primaryTask.refId,
                            topicSlug: primaryTask.topicSlug,
                            status: "NEED_REVISION",
                            revisionStage: 0,
                          },
                          primaryTask.estimatedMinutes
                        )
                      }
                    >
                      Need revision
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-4">
              <h2 className="text-xl font-bold">{t("allDoneTitle")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("allDoneBody")}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Up next today (only if multiple small tasks share today's slot) */}
      {remainingToday.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              Also fitted into your daily budget
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {remainingToday.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
              >
                <div>
                  <Link
                    href={`/topics/${item.topicSlug}`}
                    className="text-sm font-medium hover:text-primary"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {item.topicTitle} · {formatMinutes(item.estimatedMinutes)}
                  </p>
                </div>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Spaced Revision queue */}
      {reviseItems.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{t("reviseSection")}</CardTitle>
              <Badge variant="warning">{reviseItems.length} due</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{t("reviseHint")}</p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {reviseItems.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold">{rev.title}</p>
                  <p className="text-xs text-muted-foreground">{rev.subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  {rev.url && (
                    <a
                      href={rev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ size: "sm", variant: "outline" })}
                    >
                      {tc("openProblem")}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                  <Button
                    size="sm"
                    onClick={() =>
                      saveProblemProgress({
                        problemId: rev.refId,
                        topicSlug: rev.topicSlug,
                        status: "SOLVED_ALONE",
                        revisionStage:
                          state.problemProgress[rev.refId]?.revisionStage ?? 1,
                      })
                    }
                  >
                    Reviewed
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Calm 4-card overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{t("streakLabel")}</span>
              <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold">{streak} days</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {state.streakFreezesLeft} streak freezes available
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{t("weeklyProgressLabel")}</span>
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold">
              {weekly.hoursCompleted}h{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {weekly.plannedHours}h
              </span>
            </p>
            <Progress value={weeklyPct} label="Weekly hours" className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{t("nextMilestoneLabel")}</span>
              <Target className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm font-semibold line-clamp-1">
              {nextMilestone ? nextMilestone.title : "Roadmap complete!"}
            </p>
            {nextMilestone && (
              <Link
                href={`/topics/${nextMilestone.slug}`}
                className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
              >
                Open topic →
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{t("activeChallengeLabel")}</span>
              <Flag className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            {activeChallenge ? (
              <>
                <p className="mt-2 text-sm font-semibold line-clamp-1">
                  {activeChallenge.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Due {activeChallenge.deadlineDate}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-medium text-muted-foreground">
                  No active deadline
                </p>
                <Link
                  href="/challenges"
                  className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Start a challenge →
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

