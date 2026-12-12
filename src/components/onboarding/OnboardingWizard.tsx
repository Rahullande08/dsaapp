"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Sparkles,
} from "lucide-react";
import {
  EXPERIENCE_LEVELS,
  LEARNING_GOALS,
  PROGRAMMING_LANGUAGES,
  USER_SITUATIONS,
  siteConfig,
  type GoalId,
  type LanguageId,
  type LevelId,
  type SituationId,
} from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { DiagnosticQuiz } from "@/components/onboarding/DiagnosticQuiz";
import { useAppState, type UserProfileInput } from "@/components/providers/AppProvider";
import type { GeneratedPlan } from "@/lib/planner/engine";
import { formatMinutes, toLocalDateKey } from "@/lib/utils";

const TOTAL_STEPS = 5;

const HOURS_OPTIONS = [
  { value: 0.5, label: "30 min" },
  { value: 1, label: "1 hr" },
  { value: 2, label: "2 hrs" },
  { value: 3, label: "3 hrs" },
  { value: 4, label: "4+ hrs" },
];

const DURATION_OPTIONS = [
  { weeks: 4, label: "1 month" },
  { weeks: 12, label: "3 months" },
  { weeks: 24, label: "6 months" },
  { weeks: 52, label: "1 year" },
];

export function OnboardingWizard() {
  const router = useRouter();
  const t = useTranslations("onboarding");
  const { setProfileAndStart } = useAppState();

  const [step, setStep] = React.useState(1);
  const [language, setLanguage] = React.useState<LanguageId>("cpp");
  const [goal, setGoal] = React.useState<GoalId>("dsa-interviews");
  const [level, setLevel] = React.useState<LevelId>("BEGINNER");
  const [diagnosticScore, setDiagnosticScore] = React.useState<number | undefined>();
  const [knownTopicSlugs, setKnownTopicSlugs] = React.useState<string[]>([]);
  const [showDiagnostic, setShowDiagnostic] = React.useState(false);

  const [hoursPerDay, setHoursPerDay] = React.useState<number>(1);
  const [daysPerWeek, setDaysPerWeek] = React.useState<number>(5);
  const [durationWeeks, setDurationWeeks] = React.useState<number>(12);
  const [customDate, setCustomDate] = React.useState<string>("");
  const [situation, setSituation] = React.useState<SituationId>("COLLEGE_3");

  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = React.useState<GeneratedPlan | null>(null);

  const detectedTz = React.useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  const handleCustomDateChange = (val: string) => {
    setCustomDate(val);
    if (!val) return;
    const today = new Date();
    const target = new Date(val);
    const diffDays = Math.max(7, Math.ceil((target.getTime() - today.getTime()) / 86400000));
    setDurationWeeks(Math.max(1, Math.min(104, Math.ceil(diffDays / 7))));
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    const profile: UserProfileInput = {
      language,
      goal,
      level,
      diagnosticScore,
      knownTopicSlugs,
      hoursPerDay,
      daysPerWeek,
      durationWeeks,
      targetDate: customDate || undefined,
      situation,
      timezone: detectedTz,
    };

    try {
      const startDate = toLocalDateKey(new Date(), detectedTz);
      const res = await fetch("/api/plan/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          mode: "BALANCED",
          startDate,
          withAiSummary: true,
        }),
      });
      if (!res.ok) throw new Error("Could not generate roadmap");
      const data = (await res.json()) as { plan: GeneratedPlan };
      setProfileAndStart(profile, "BALANCED");
      setGeneratedPlan(data.plan);
    } catch {
      setError("Something went wrong generating your plan. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  // Group first 7 distinct study days for the summary preview
  const firstSevenDays = React.useMemo(() => {
    if (!generatedPlan) return [];
    const byDate = new Map<string, typeof generatedPlan.items>();
    for (const item of generatedPlan.items) {
      if (item.itemType === "REVISE_PROBLEM") continue;
      const list = byDate.get(item.scheduledDate) ?? [];
      list.push(item);
      byDate.set(item.scheduledDate, list);
    }
    return Array.from(byDate.entries()).slice(0, 7);
  }, [generatedPlan]);

  if (generatedPlan) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <Badge variant={generatedPlan.isCompressed ? "accent" : "success"}>
            {generatedPlan.isCompressed
              ? t("summaryCompressed")
              : t("summaryExtended")}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setGeneratedPlan(null)}
          >
            Adjust inputs
          </Button>
        </div>

        <h1 className="text-3xl font-bold tracking-tight">
          {t("summaryTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {generatedPlan.deterministicSummary}
        </p>

        {generatedPlan.overCapacityMessage && (
          <div className="mt-4 rounded-xl border border-accent/30 bg-accent-soft/60 p-3.5 text-sm text-foreground">
            {generatedPlan.overCapacityMessage}
          </div>
        )}

        <div className="mt-6 grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">Total topics</p>
              <p className="mt-1 text-2xl font-bold">
                {generatedPlan.totalTopics}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">Total weeks</p>
              <p className="mt-1 text-2xl font-bold">
                {generatedPlan.totalWeeks}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs text-muted-foreground">Hours / week</p>
              <p className="mt-1 text-2xl font-bold">
                {generatedPlan.hoursPerWeek}h
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6">
          <CardContent className="pt-6">
            <h2 className="text-base font-semibold">Your first 7 study days</h2>
            <div className="mt-4 space-y-3">
              {firstSevenDays.map(([dateKey, items], idx) => (
                <div
                  key={dateKey}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs font-semibold text-primary">
                      Day {idx + 1} · {dateKey}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-foreground">
                      {items.map((it) => it.title).join(" + ")}
                    </p>
                  </div>
                  <Badge variant="neutral" className="w-fit shrink-0">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatMinutes(
                      items.reduce((s, it) => s + it.estimatedMinutes, 0)
                    )}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 flex justify-end">
          <Button size="lg" onClick={() => router.push("/today")}>
            {t("startTodayBtn")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
            <Compass className="h-4 w-4" aria-hidden="true" />
            {siteConfig.name}
          </span>
          <span>{t("stepOf", { current: step, total: TOTAL_STEPS })}</span>
        </div>
        <Progress
          value={(step / TOTAL_STEPS) * 100}
          label="Onboarding progress"
          className="mt-3"
        />
      </div>

      {step === 1 && (
        <section aria-labelledby="step1-heading">
          <h1 id="step1-heading" className="text-2xl font-bold tracking-tight">
            {t("step1Title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {t("step1Hint")}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {PROGRAMMING_LANGUAGES.map((lang) => {
              const selected = language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguage(lang.id)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-start transition-colors cursor-pointer ${
                    selected
                      ? "border-primary bg-primary-soft/60"
                      : "border-border bg-surface hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-base font-semibold">{lang.name}</span>
                    {selected && (
                      <CheckCircle2
                        className="h-4 w-4 text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="mt-1 text-xs font-medium text-primary">
                    {lang.badge}
                  </span>
                  <span className="mt-1.5 text-xs text-muted-foreground">
                    {lang.note}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="step2-heading">
          <h1 id="step2-heading" className="text-2xl font-bold tracking-tight">
            {t("step2Title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {t("step2Hint")}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {LEARNING_GOALS.map((g) => {
              const selected = goal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGoal(g.id)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-start transition-colors cursor-pointer ${
                    selected
                      ? "border-primary bg-primary-soft/60"
                      : "border-border bg-surface hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{g.title}</span>
                    {selected && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {g.shortDesc}
                  </p>
                  <span className="mt-2 text-[11px] font-medium text-primary">
                    {g.recommendedFor}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="step3-heading">
          <h1 id="step3-heading" className="text-2xl font-bold tracking-tight">
            {t("step3Title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {t("step3Hint")}
          </p>

          <div className="mt-6 space-y-3">
            {EXPERIENCE_LEVELS.map((lvl) => {
              const selected = level === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setLevel(lvl.id)}
                  className={`flex w-full items-start justify-between rounded-2xl border p-4 text-start transition-colors cursor-pointer ${
                    selected
                      ? "border-primary bg-primary-soft/60"
                      : "border-border bg-surface hover:bg-surface-muted"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold">{lvl.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {lvl.description}
                    </p>
                  </div>
                  {selected && (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDiagnostic((v) => !v)}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {showDiagnostic ? t("hideDiagnostic") : t("takeDiagnostic")}
            </Button>
            {diagnosticScore !== undefined && (
              <span className="ms-3 text-xs font-medium text-success">
                Placed via diagnostic ({diagnosticScore}/8)
              </span>
            )}
          </div>

          {showDiagnostic && (
            <DiagnosticQuiz
              onCancel={() => setShowDiagnostic(false)}
              onApply={(res) => {
                setLevel(res.level);
                setDiagnosticScore(res.score);
                setKnownTopicSlugs(res.knownTopicSlugs);
                setShowDiagnostic(false);
              }}
            />
          )}
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="step4-heading" className="space-y-6">
          <div>
            <h1 id="step4-heading" className="text-2xl font-bold tracking-tight">
              {t("step4Title")}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {t("step4Hint")}
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold">{t("hoursPerDayLabel")}</p>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {HOURS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setHoursPerDay(opt.value)}
                  className={`rounded-xl border py-2.5 text-sm font-medium cursor-pointer ${
                    hoursPerDay === opt.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold">{t("daysPerWeekLabel")}</p>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {[3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDaysPerWeek(d)}
                  className={`rounded-xl border py-2.5 text-sm font-medium cursor-pointer ${
                    daysPerWeek === d
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {d} days
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold">{t("durationLabel")}</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.weeks}
                  type="button"
                  onClick={() => {
                    setDurationWeeks(opt.weeks);
                    setCustomDate("");
                  }}
                  className={`rounded-xl border py-2.5 text-sm font-medium cursor-pointer ${
                    durationWeeks === opt.weeks && !customDate
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <label
                htmlFor="custom-target-date"
                className="text-xs font-medium text-muted-foreground"
              >
                {t("customDateLabel")}
              </label>
              <Input
                id="custom-target-date"
                type="date"
                value={customDate}
                onChange={(e) => handleCustomDateChange(e.target.value)}
                className="mt-1.5 max-w-xs"
              />
            </div>
          </div>
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="step5-heading">
          <h1 id="step5-heading" className="text-2xl font-bold tracking-tight">
            {t("step5Title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {t("step5Hint")}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {USER_SITUATIONS.map((sit) => {
              const selected = situation === sit.id;
              return (
                <button
                  key={sit.id}
                  type="button"
                  onClick={() => setSituation(sit.id)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-start transition-colors cursor-pointer ${
                    selected
                      ? "border-primary bg-primary-soft/60"
                      : "border-border bg-surface hover:bg-surface-muted"
                  }`}
                >
                  <span className="text-sm font-semibold">{sit.title}</span>
                  <span className="mt-1 text-xs text-muted-foreground">
                    {sit.paceHint}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
        <Button
          type="button"
          variant="ghost"
          onClick={() => (step === 1 ? router.push("/") : setStep(step - 1))}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Button>

        {step < TOTAL_STEPS ? (
          <Button type="button" size="lg" onClick={() => setStep(step + 1)}>
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            disabled={generating}
            onClick={handleGenerate}
          >
            {generating ? "Generating..." : t("generateBtn")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

