"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Copy,
  FileCode2,
  GitBranch,
  Lock,
  Upload,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppProvider";
import { usePlan } from "@/hooks/usePlan";
import { calculateStreak } from "@/lib/progress/metrics";
import {
  buildCommitMessage,
  buildSolutionFilePath,
  buildSolutionWithHeader,
  generateProfileReadmeSnippet,
  generateRepoReadme,
} from "@/lib/github/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";

function GitHubContent() {
  const t = useTranslations("github");
  const searchParams = useSearchParams();
  const { state } = useAppState();
  const { plan, todayKey } = usePlan();

  const [ghStatus, setGhStatus] = React.useState<{
    authenticated: boolean;
    connected: boolean;
    oauthConfigured: boolean;
    connection?: {
      githubUsername: string;
      repoOwner: string;
      repoName: string;
    } | null;
  } | null>(null);

  const [repoName, setRepoName] = React.useState(
    () =>
      state.profile?.language
        ? `${state.profile.language}-practice`
        : "dsa-solutions"
  );
  const [isPrivate, setIsPrivate] = React.useState(false);

  const [topicSlug, setTopicSlug] = React.useState(
    searchParams.get("topic") || "arrays"
  );
  const [problemNumber, setProblemNumber] = React.useState(
    searchParams.get("number") || "1"
  );
  const [problemTitle, setProblemTitle] = React.useState(
    searchParams.get("problem") || "Two Sum"
  );
  const [problemUrl, setProblemUrl] = React.useState(
    searchParams.get("url") || "https://leetcode.com/problems/two-sum/"
  );
  const [patternTag, setPatternTag] = React.useState(
    searchParams.get("pattern") || "Hash Map / Array"
  );
  const [difficulty, setDifficulty] = React.useState<"Easy" | "Medium" | "Hard">(
    (searchParams.get("difficulty") as "Easy" | "Medium" | "Hard") || "Easy"
  );
  const [timeComplexity, setTimeComplexity] = React.useState("O(n)");
  const [spaceComplexity, setSpaceComplexity] = React.useState("O(n)");
  const [code, setCode] = React.useState(
    `// Paste or upload your accepted solution here\n`
  );
  const [includeProfileSnippet, setIncludeProfileSnippet] = React.useState(false);
  const [pushResult, setPushResult] = React.useState<string | null>(null);
  const [pushing, setPushing] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/github/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setGhStatus(data);
          if (data.connection?.repoName) setRepoName(data.connection.repoName);
        }
      })
      .catch(() => {});
  }, []);

  const language = state.profile?.language || "cpp";
  const streak = calculateStreak(state.activityByDate, todayKey);

  const stats = React.useMemo(() => {
    const solvedIds = new Set(
      Object.values(state.problemProgress)
        .filter((p) => p.status !== "TODO")
        .map((p) => p.problemId)
    );
    let easy = 0;
    let medium = 0;
    let hard = 0;
    const topicRows = (plan?.topics ?? []).map((tp) => {
      let solved = 0;
      for (const p of tp.problems) {
        if (solvedIds.has(p.id)) {
          solved += 1;
          if (p.difficulty === "Easy") easy += 1;
          else if (p.difficulty === "Medium") medium += 1;
          else hard += 1;
        }
      }
      return { topicTitle: tp.title, solved, total: tp.problems.length };
    });

    return {
      totalSolved: Math.max(solvedIds.size, 1),
      easy,
      medium,
      hard,
      topicRows,
    };
  }, [plan, state.problemProgress]);

  const parsedNum = Number(problemNumber) || undefined;
  const previewPath = buildSolutionFilePath({
    topicSlug,
    problemNumber: parsedNum,
    problemTitle,
    language,
  });
  const previewCommit = buildCommitMessage({
    problemNumber: parsedNum,
    problemTitle,
    topicSlug,
    difficulty,
  });
  const previewReadme = generateRepoReadme({
    roadmapTitle: plan?.templateTitle || "DSA for Coding Interviews",
    language,
    totalSolved: stats.totalSolved,
    easyCount: stats.easy,
    mediumCount: stats.medium,
    hardCount: stats.hard,
    streakDays: streak,
    topicRows: stats.topicRows,
  });
  const profileSnippet = generateProfileReadmeSnippet({
    roadmapTitle: plan?.templateTitle || "DSA for Coding Interviews",
    totalSolved: stats.totalSolved,
    streakDays: streak,
    repoUrl: `https://github.com/${
      ghStatus?.connection?.githubUsername || "your-username"
    }/${repoName}`,
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCode(text);
  };

  const handlePush = async () => {
    setPushing(true);
    setPushResult(null);
    try {
      const res = await fetch("/api/github/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoName,
          isPrivate,
          topicSlug,
          problemNumber: parsedNum,
          problemTitle,
          problemUrl,
          difficulty,
          patternTag,
          language,
          timeComplexity,
          spaceComplexity,
          code,
          roadmapTitle: plan?.templateTitle || "DSA for Coding Interviews",
          totalSolved: stats.totalSolved,
          easyCount: stats.easy,
          mediumCount: stats.medium,
          hardCount: stats.hard,
          streakDays: streak,
          topicRows: stats.topicRows,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        filePath?: string;
        commitMessage?: string;
      };
      if (!res.ok) {
        setPushResult(data.error || "Could not push to GitHub.");
      } else {
        setPushResult(
          `Committed ${data.filePath} and updated README.md (${data.commitMessage})`
        );
      }
    } catch {
      setPushResult("Network error pushing to GitHub.");
    } finally {
      setPushing(false);
    }
  };

  const handleDisconnect = async () => {
    await fetch("/api/github/disconnect", { method: "POST" });
    setGhStatus((prev) =>
      prev ? { ...prev, connected: false, connection: null } : prev
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          Build a clean, recruiter-ready GitHub portfolio with one explicit click per solution.
        </p>
      </div>

      {/* Connection Status */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-primary" aria-hidden="true" />
              Repository Connection
            </CardTitle>
            <Badge variant={ghStatus?.connected ? "success" : "neutral"}>
              {ghStatus?.connected
                ? `Connected: @${ghStatus.connection?.githubUsername}`
                : "Not connected"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground flex items-start gap-2">
            <Lock className="h-4 w-4 shrink-0 mt-0.5 text-primary" aria-hidden="true" />
            <span>{t("scopeExplanation")}</span>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {ghStatus?.connected ? (
              <Button variant="outline" size="sm" onClick={handleDisconnect}>
                {t("disconnectBtn")}
              </Button>
            ) : (
              <a
                href={`/api/github/connect?private=${isPrivate ? "1" : "0"}`}
                className={buttonVariants({ size: "sm" })}
              >
                {t("connectBtn")}
              </a>
            )}
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
              />
              Use a private repository (requires `repo` scope)
            </label>
          </div>

          {ghStatus && !ghStatus.oauthConfigured && (
            <details className="rounded-xl border border-border bg-background p-3.5 text-xs text-muted-foreground">
              <summary className="cursor-pointer font-semibold text-foreground">
                OAuth App Setup Instructions (for self-hosting / local dev)
              </summary>
              <ol className="mt-2 list-decimal space-y-1 ps-4">
                <li>
                  Create a GitHub OAuth App at GitHub Settings → Developer settings → OAuth Apps.
                </li>
                <li>
                  Set Authorization callback URL to{" "}
                  <code>http://localhost:3000/api/github/callback</code>.
                </li>
                <li>
                  Set <code>GITHUB_REPO_CLIENT_ID</code> and{" "}
                  <code>GITHUB_REPO_CLIENT_SECRET</code> in your <code>.env</code> file.
                </li>
              </ol>
            </details>
          )}
        </CardContent>
      </Card>

      {/* Solution Push Box */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-primary" aria-hidden="true" />
              Push a Solution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">
                  Repository name
                </label>
                <Input
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Topic folder</label>
                <Input
                  value={topicSlug}
                  onChange={(e) => setTopicSlug(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Problem #</label>
                <Input
                  value={problemNumber}
                  onChange={(e) => setProblemNumber(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="col-span-2">
                <label className="text-xs text-muted-foreground">
                  Problem title
                </label>
                <Input
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as "Easy" | "Medium" | "Hard")
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">
                  Time complexity
                </label>
                <Input
                  value={timeComplexity}
                  onChange={(e) => setTimeComplexity(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">
                  Space complexity
                </label>
                <Input
                  value={spaceComplexity}
                  onChange={(e) => setSpaceComplexity(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Pattern tag</label>
                <Input
                  value={patternTag}
                  onChange={(e) => setPatternTag(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Problem URL</label>
                <Input
                  value={problemUrl}
                  onChange={(e) => setProblemUrl(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="solution-code"
                  className="text-xs text-muted-foreground"
                >
                  Solution code
                </label>
                <label className="inline-flex items-center gap-1 text-xs font-medium text-primary cursor-pointer hover:underline">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Upload file
                  <input
                    type="file"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
              <Textarea
                id="solution-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1 min-h-[180px] font-mono text-xs"
              />
            </div>

            <Button
              onClick={handlePush}
              disabled={pushing || !ghStatus?.connected}
              className="w-full"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              {pushing
                ? "Pushing..."
                : ghStatus?.connected
                  ? t("pushBtn")
                  : "Connect GitHub above to enable push"}
            </Button>

            {pushResult && (
              <p className="rounded-xl border border-border bg-surface-muted p-3 text-xs text-foreground flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                <span>{pushResult}</span>
              </p>
            )}
          </CardContent>
        </Card>

        {/* Live Commit & README Preview */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Commit Preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <p>
                <span className="text-muted-foreground">Path: </span>
                <code className="rounded bg-surface-muted px-1.5 py-0.5">
                  /{previewPath}
                </code>
              </p>
              <p>
                <span className="text-muted-foreground">Message: </span>
                <code className="rounded bg-surface-muted px-1.5 py-0.5">
                  {previewCommit}
                </code>
              </p>
              <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-border bg-background p-3 font-mono text-[11px]">
                {buildSolutionWithHeader({
                  code,
                  language,
                  problemTitle,
                  problemUrl,
                  patternTag,
                  timeComplexity,
                  spaceComplexity,
                  date: todayKey,
                })}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Auto-Generated Repo README Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="max-h-48 overflow-auto rounded-xl border border-border bg-background p-3 font-mono text-[11px]">
                {previewReadme}
              </pre>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeProfileSnippet}
                  onChange={(e) => setIncludeProfileSnippet(e.target.checked)}
                />
                Add to my GitHub profile README (show snippet)
              </label>

              {includeProfileSnippet && (
                <div className="space-y-2">
                  <pre className="overflow-auto rounded-xl border border-border bg-background p-3 font-mono text-[11px]">
                    {profileSnippet}
                  </pre>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigator.clipboard?.writeText(profileSnippet)}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy profile snippet
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function GitHubPage() {
  return (
    <React.Suspense fallback={<div className="h-64 rounded-2xl bg-surface-muted animate-pulse" />}>
      <GitHubContent />
    </React.Suspense>
  );
}

