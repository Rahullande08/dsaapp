"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  GitBranch,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import { useAppState, type GuestProblemRecord } from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { formatMinutes } from "@/lib/utils";

export default function TopicDetailPage() {
  const params = useParams<{ slug: string }>();
  const t = useTranslations("topic");
  const tc = useTranslations("common");
  const { state, toggleResourceDone, saveProblemProgress } = useAppState();
  const { plan, loading } = usePlan();

  const [notesOpen, setNotesOpen] = React.useState<Record<string, boolean>>({});
  const [mentorQuestion, setMentorQuestion] = React.useState("");
  const [mentorReply, setMentorReply] = React.useState<string | null>(null);
  const [mentorLoading, setMentorLoading] = React.useState(false);

  if (loading && !plan) {
    return <div className="h-64 rounded-2xl bg-surface-muted animate-pulse" />;
  }

  const topic = plan?.topics.find((tp) => tp.slug === params.slug);

  if (!plan || !topic) {
    return (
      <Card className="mx-auto mt-8 max-w-xl text-center">
        <CardContent className="py-10">
          <h1 className="text-xl font-bold">Topic not found in active roadmap</h1>
          <Link
            href="/roadmap"
            className={buttonVariants({ variant: "outline", className: "mt-4" })}
          >
            Back to Roadmap
          </Link>
        </CardContent>
      </Card>
    );
  }

  const primaryDone = state.completedResourceIds.includes(topic.primaryResource.id);
  const altDone = topic.alternativeResource
    ? state.completedResourceIds.includes(topic.alternativeResource.id)
    : false;

  const topicRevisions = topic.problems.filter((p) => {
    const rec = state.problemProgress[p.id];
    return (
      rec &&
      (rec.status === "SOLVED_WITH_HELP" || rec.status === "NEED_REVISION") &&
      rec.nextRevisionAt
    );
  });

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorQuestion.trim()) return;
    setMentorLoading(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicTitle: topic.title,
          topicDescription: topic.description,
          whyItMatters: topic.whyItMatters,
          language: state.profile?.language || "cpp",
          goal: state.profile?.goal || "dsa-interviews",
          question: mentorQuestion,
        }),
      });
      const data = (await res.json()) as { reply?: string };
      setMentorReply(data.reply ?? t("mentorUnavailable"));
    } catch {
      setMentorReply(t("mentorUnavailable"));
    } finally {
      setMentorLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/roadmap"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Roadmap
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {topic.title}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {topic.description}
        </p>
      </div>

      <Card className="border-primary/25 bg-primary-soft/30">
        <CardContent className="pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {t("whyMatters")}
          </p>
          <p className="mt-1 text-sm text-foreground">{topic.whyItMatters}</p>
        </CardContent>
      </Card>

      {/* LEARN SECTION: max 1 Primary + 1 Alternative */}
      <section aria-labelledby="learn-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="learn-heading" className="text-lg font-semibold flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            {t("learnSection")}
          </h2>
          <Badge variant="default">{tc("recommendedBy")}</Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {[
            { resource: topic.primaryResource, tier: "Primary", done: primaryDone },
            ...(topic.alternativeResource
              ? [
                  {
                    resource: topic.alternativeResource,
                    tier: "Alternative",
                    done: altDone,
                  },
                ]
              : []),
          ].map(({ resource, tier, done }) => (
            <Card key={resource.id}>
              <CardContent className="pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={tier === "Primary" ? "default" : "neutral"}>
                    {tier} · {resource.type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatMinutes(resource.durationMinutes)}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold">{resource.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {resource.creator} · {resource.languageOfInstruction}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ size: "sm" })}
                  >
                    {tc("openResource")}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <Button
                    size="sm"
                    variant={done ? "secondary" : "outline"}
                    onClick={() =>
                      toggleResourceDone(resource.id, resource.durationMinutes)
                    }
                  >
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${done ? "text-success" : ""}`}
                      aria-hidden="true"
                    />
                    {done ? "Completed" : "Mark done"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* PRACTICE SECTION */}
      <section aria-labelledby="practice-heading" className="space-y-3">
        <h2 id="practice-heading" className="text-lg font-semibold flex items-center gap-2">
          <Code2 className="h-5 w-5 text-primary" aria-hidden="true" />
          {t("practiceSection")}
        </h2>

        <div className="space-y-3">
          {topic.problems.map((prob) => {
            const rec = state.problemProgress[prob.id] ?? {
              problemId: prob.id,
              topicSlug: topic.slug,
              status: "TODO" as const,
              revisionStage: 0 as const,
            };

            const setStatus = (status: GuestProblemRecord["status"]) => {
              saveProblemProgress(
                { ...rec, status, topicSlug: topic.slug },
                prob.estimatedMinutes
              );
            };

            return (
              <Card key={prob.id}>
                <CardContent className="pt-5 space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            prob.difficulty === "Easy"
                              ? "success"
                              : prob.difficulty === "Medium"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {prob.difficulty}
                        </Badge>
                        <Badge variant="outline">{prob.priority}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {prob.platform} · {prob.patternTag} ·{" "}
                          {formatMinutes(prob.estimatedMinutes)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold">
                        {prob.number ? `${prob.number}. ` : ""}
                        {prob.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={prob.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ size: "sm" })}
                      >
                        {tc("openProblem")}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      <Link
                        href={`/github?topic=${encodeURIComponent(
                          topic.slug
                        )}&problem=${encodeURIComponent(prob.title)}&number=${
                          prob.number ?? ""
                        }&url=${encodeURIComponent(prob.url)}&pattern=${encodeURIComponent(
                          prob.patternTag
                        )}&difficulty=${prob.difficulty}`}
                        className={buttonVariants({ size: "sm", variant: "outline" })}
                      >
                        <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                        Push
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                    {(
                      [
                        { id: "TODO", label: "To do" },
                        { id: "SOLVED_ALONE", label: "Solved alone" },
                        { id: "SOLVED_WITH_HELP", label: "Solved with help" },
                        { id: "NEED_REVISION", label: "Need revision" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatus(opt.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          rec.status === opt.id
                            ? "bg-primary text-primary-foreground"
                            : "bg-surface-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setNotesOpen((prev) => ({
                          ...prev,
                          [prob.id]: !prev[prob.id],
                        }))
                      }
                      className="ms-auto text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      {notesOpen[prob.id] ? "Hide notes" : "Time & notes"}
                    </button>
                  </div>

                  {notesOpen[prob.id] && (
                    <div className="grid gap-3 pt-2 sm:grid-cols-4">
                      <div>
                        <label
                          htmlFor={`time-${prob.id}`}
                          className="text-xs text-muted-foreground"
                        >
                          Minutes taken
                        </label>
                        <Input
                          id={`time-${prob.id}`}
                          type="number"
                          min={1}
                          value={rec.timeTakenMinutes ?? ""}
                          placeholder={`${prob.estimatedMinutes}`}
                          onChange={(e) =>
                            saveProblemProgress({
                              ...rec,
                              timeTakenMinutes: Number(e.target.value) || undefined,
                            })
                          }
                          className="mt-1"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`notes-${prob.id}`}
                          className="text-xs text-muted-foreground"
                        >
                          Key takeaway / edge case note
                        </label>
                        <Textarea
                          id={`notes-${prob.id}`}
                          value={rec.notes ?? ""}
                          placeholder="What pattern unlocked this problem?"
                          onChange={(e) =>
                            saveProblemProgress({ ...rec, notes: e.target.value })
                          }
                          className="mt-1 min-h-[60px]"
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* REVISE SECTION */}
      <section aria-labelledby="revise-heading">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle id="revise-heading" className="text-base flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("reviseSection")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {topicRevisions.length === 0 ? (
              <p>
                Any problem marked &ldquo;Solved with help&rdquo; or &ldquo;Need revision&rdquo; is automatically scheduled at 3, 14, and 60 days.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {topicRevisions.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span className="font-medium text-foreground">{p.title}</span>
                    <Badge variant="warning">
                      Next review: {state.problemProgress[p.id]?.nextRevisionAt}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {/* TOPIC-SCOPED MENTOR */}
      <section aria-labelledby="mentor-heading">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle id="mentor-heading" className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("mentorSection")}
            </CardTitle>
            <p className="text-xs text-muted-foreground">{t("mentorHint")}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleAskMentor} className="flex gap-2">
              <Input
                value={mentorQuestion}
                onChange={(e) => setMentorQuestion(e.target.value)}
                placeholder={t("mentorPlaceholder")}
                aria-label={t("mentorPlaceholder")}
              />
              <Button type="submit" disabled={mentorLoading}>
                {mentorLoading ? "Asking..." : "Ask"}
              </Button>
            </form>
            {mentorReply && (
              <div className="rounded-xl border border-border bg-background p-3.5 text-sm text-foreground">
                {mentorReply}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

