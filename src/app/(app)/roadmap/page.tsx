"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import type { PlanMode } from "@/config/site";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatMinutes } from "@/lib/utils";

const MODES: PlanMode[] = ["RELAXED", "BALANCED", "INTENSIVE"];

export default function RoadmapPage() {
  const t = useTranslations("roadmap");
  const { state, setMode, setProfileAndStart } = useAppState();
  const { plan, loading, overdueCount, rescheduleRemaining } = usePlan();

  const [expandedTopics, setExpandedTopics] = React.useState<Record<string, boolean>>({});
  const [showAdjust, setShowAdjust] = React.useState(false);

  if (loading && !plan) {
    return <div className="h-64 rounded-2xl bg-surface-muted animate-pulse" />;
  }

  if (!state.profile || !plan) {
    return (
      <Card className="mx-auto mt-8 max-w-xl text-center">
        <CardContent className="py-10">
          <h1 className="text-xl font-bold">No roadmap yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your personalized learning path in under 2 minutes.
          </p>
          <Link
            href="/onboarding"
            className={buttonVariants({ className: "mt-5" })}
          >
            Build my plan
          </Link>
        </CardContent>
      </Card>
    );
  }

  const phasesMap = new Map<
    string,
    {
      phaseId: string;
      phaseTitle: string;
      phaseOrder: number;
      topics: typeof plan.topics;
    }
  >();

  for (const topic of plan.topics) {
    const existing = phasesMap.get(topic.phaseId) ?? {
      phaseId: topic.phaseId,
      phaseTitle: topic.phaseTitle,
      phaseOrder: topic.phaseOrder,
      topics: [],
    };
    existing.topics.push(topic);
    phasesMap.set(topic.phaseId, existing);
  }

  const phases = Array.from(phasesMap.values()).sort(
    (a, b) => a.phaseOrder - b.phaseOrder
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {plan.templateTitle}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {plan.totalTopics} topics · {plan.totalWeeks} weeks ·{" "}
            {plan.hoursPerWeek} hrs/week · Ends ~{plan.projectedEndDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t("modeLabel")}
            className="inline-flex rounded-xl border border-border bg-surface p-1"
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  state.mode === m
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(`modes.${m}`)}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdjust((v) => !v)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Adjust time
          </Button>

          {overdueCount > 0 && (
            <Button size="sm" onClick={rescheduleRemaining}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t("rescheduleBtn")}
            </Button>
          )}
        </div>
      </div>

      {showAdjust && state.profile && (
        <Card>
          <CardContent className="pt-5 flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="adj-hours"
                className="block text-xs font-medium text-muted-foreground"
              >
                Hours per day
              </label>
              <select
                id="adj-hours"
                value={state.profile.hoursPerDay}
                onChange={(e) =>
                  setProfileAndStart(
                    { ...state.profile!, hoursPerDay: Number(e.target.value) },
                    state.mode
                  )
                }
                className="mt-1 h-10 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                {[0.5, 1, 2, 3, 4].map((h) => (
                  <option key={h} value={h}>
                    {h === 0.5 ? "30 min" : `${h} hr${h > 1 ? "s" : ""}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="adj-weeks"
                className="block text-xs font-medium text-muted-foreground"
              >
                Timeline
              </label>
              <select
                id="adj-weeks"
                value={state.profile.durationWeeks}
                onChange={(e) =>
                  setProfileAndStart(
                    { ...state.profile!, durationWeeks: Number(e.target.value) },
                    state.mode
                  )
                }
                className="mt-1 h-10 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value={4}>1 month (4 weeks)</option>
                <option value={12}>3 months (12 weeks)</option>
                <option value={24}>6 months (24 weeks)</option>
                <option value={52}>1 year (52 weeks)</option>
              </select>
            </div>

            <Badge variant={plan.isCompressed ? "accent" : "success"}>
              {plan.isCompressed ? "Core compressed plan" : "Complete track"}
            </Badge>
          </CardContent>
        </Card>
      )}

      <div className="space-y-6">
        {phases.map((phase) => {
          const phaseItems = plan.items.filter(
            (i) => i.phaseId === phase.phaseId && i.itemType !== "REVISE_PROBLEM"
          );
          const doneCount = phaseItems.filter((i) => i.status === "DONE").length;
          const pct =
            phaseItems.length > 0
              ? Math.round((doneCount / phaseItems.length) * 100)
              : 0;

          return (
            <Card key={phase.phaseId}>
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-lg">{phase.phaseTitle}</CardTitle>
                  <span className="text-xs font-medium text-muted-foreground">
                    {doneCount}/{phaseItems.length} tasks ({pct}%)
                  </span>
                </div>
                <Progress value={pct} label={phase.phaseTitle} className="mt-2" />
              </CardHeader>

              <CardContent className="space-y-3">
                {phase.topics.map((topic) => {
                  const topicItems = phaseItems.filter(
                    (i) => i.topicSlug === topic.slug
                  );
                  const topicDone = topicItems.filter(
                    (i) => i.status === "DONE"
                  ).length;
                  const hasRevision = topicItems.some(
                    (i) => i.status === "NEEDS_REVISION"
                  );

                  let statusKey:
                    | "DONE"
                    | "NEEDS_REVISION"
                    | "IN_PROGRESS"
                    | "NOT_STARTED" = "NOT_STARTED";
                  if (hasRevision) statusKey = "NEEDS_REVISION";
                  else if (topicItems.length > 0 && topicDone === topicItems.length)
                    statusKey = "DONE";
                  else if (topicDone > 0) statusKey = "IN_PROGRESS";

                  const isExpanded = Boolean(expandedTopics[topic.slug]);

                  return (
                    <div
                      key={topic.slug}
                      className="rounded-xl border border-border bg-background"
                    >
                      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`Toggle tasks for ${topic.title}`}
                            onClick={() =>
                              setExpandedTopics((prev) => ({
                                ...prev,
                                [topic.slug]: !prev[topic.slug],
                              }))
                            }
                            className="mt-0.5 rounded-lg p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>

                          <div>
                            <Link
                              href={`/topics/${topic.slug}`}
                              className="text-base font-semibold hover:text-primary"
                            >
                              {topic.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {topic.problems.length} problems ·{" "}
                              {formatMinutes(topic.totalMinutes)}
                              {topic.collapsedByLevel ? " · Quick verify" : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              statusKey === "DONE"
                                ? "success"
                                : statusKey === "NEEDS_REVISION"
                                  ? "warning"
                                  : statusKey === "IN_PROGRESS"
                                    ? "default"
                                    : "neutral"
                            }
                          >
                            {t(`statuses.${statusKey}`)}
                          </Badge>
                          <Link
                            href={`/topics/${topic.slug}`}
                            className={buttonVariants({ size: "sm", variant: "outline" })}
                          >
                            Open
                          </Link>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border px-4 py-3 space-y-2">
                          {topicItems.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    it.status === "DONE"
                                      ? "bg-success"
                                      : it.status === "NEEDS_REVISION"
                                        ? "bg-warning"
                                        : "bg-border"
                                  }`}
                                />
                                <span className="font-medium text-foreground">
                                  {it.title}
                                  {it.partLabel ? ` (${it.partLabel})` : ""}
                                </span>
                                <span className="text-muted-foreground">
                                  · {it.scheduledDate}
                                </span>
                              </div>
                              {it.url && (
                                <a
                                  href={it.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline inline-flex items-center gap-1"
                                >
                                  Open
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

