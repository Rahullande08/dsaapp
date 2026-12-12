import { PROGRAMMING_LANGUAGES, type LanguageId } from "@/config/site";
import { slugify } from "@/lib/utils";

export function getExtensionForLanguage(languageId: string): string {
  const found = PROGRAMMING_LANGUAGES.find((l) => l.id === languageId);
  return found?.extension ?? "txt";
}

export function buildSolutionFilePath(params: {
  topicSlug: string;
  problemNumber?: number;
  problemTitle: string;
  language: string;
}): string {
  const ext = getExtensionForLanguage(params.language);
  const numPrefix = params.problemNumber ? `${params.problemNumber}-` : "";
  const folder = `${numPrefix}${slugify(params.problemTitle)}`;
  return `${slugify(params.topicSlug)}/${folder}/solution.${ext}`;
}

export function buildCommitMessage(params: {
  problemNumber?: number;
  problemTitle: string;
  topicSlug: string;
  difficulty: string;
}): string {
  const num = params.problemNumber ? `${params.problemNumber} ` : "";
  const topicLabel = params.topicSlug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
  return `Add: ${num}${params.problemTitle} (${topicLabel}, ${params.difficulty})`;
}

export function buildSolutionWithHeader(params: {
  code: string;
  language: string;
  problemTitle: string;
  problemUrl: string;
  patternTag: string;
  timeComplexity: string;
  spaceComplexity: string;
  date: string;
}): string {
  const prefix = params.language === "python" ? "#" : "//";
  const headerLines = [
    `${prefix} Problem: ${params.problemTitle}`,
    `${prefix} Link: ${params.problemUrl}`,
    `${prefix} Pattern: ${params.patternTag}`,
    `${prefix} Time Complexity: ${params.timeComplexity} | Space Complexity: ${params.spaceComplexity}`,
    `${prefix} Solved via RoadMentor on ${params.date}`,
    "",
  ];
  return `${headerLines.join("\n")}${params.code.trimEnd()}\n`;
}

export interface ReadmeTopicRow {
  topicTitle: string;
  solved: number;
  total: number;
}

export function generateRepoReadme(params: {
  roadmapTitle: string;
  language: string;
  totalSolved: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  streakDays: number;
  topicRows: ReadmeTopicRow[];
}): string {
  const rows = params.topicRows
    .map(
      (r) =>
        `| ${r.topicTitle} | ${r.solved} / ${r.total} | ${
          r.total > 0 ? Math.round((r.solved / r.total) * 100) : 0
        }% |`
    )
    .join("\n");

  return `# ${params.roadmapTitle} — Practice Portfolio

Tracked and structured with **RoadMentor**.

## Summary

- **Language:** ${params.language.toUpperCase()}
- **Total Solved:** ${params.totalSolved} (Easy: ${params.easyCount} · Medium: ${params.mediumCount} · Hard: ${params.hardCount})
- **Current Streak:** ${params.streakDays} day(s)

## Progress by Topic

| Topic | Solved | Completion |
| :--- | :---: | :---: |
${rows}
`;
}

export function generateProfileReadmeSnippet(params: {
  roadmapTitle: string;
  totalSolved: number;
  streakDays: number;
  repoUrl: string;
}): string {
  return `<!-- ROADMENTOR-STATS:START -->
### Coding Practice Progress
- **Track:** ${params.roadmapTitle}
- **Problems Solved:** ${params.totalSolved}
- **Current Streak:** ${params.streakDays} days
- **Solutions Repo:** [View solutions](${params.repoUrl})
<!-- ROADMENTOR-STATS:END -->`;
}

async function githubFetch(
  token: string,
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.headers || {}),
    },
  });
}

export async function ensureGithubRepo(params: {
  token: string;
  owner: string;
  repoName: string;
  isPrivate: boolean;
}): Promise<{ defaultBranch: string; htmlUrl: string }> {
  const check = await githubFetch(
    params.token,
    `https://api.github.com/repos/${params.owner}/${params.repoName}`
  );

  if (check.ok) {
    const data = (await check.json()) as {
      default_branch: string;
      html_url: string;
    };
    return {
      defaultBranch: data.default_branch || "main",
      htmlUrl: data.html_url,
    };
  }

  const createRes = await githubFetch(
    params.token,
    "https://api.github.com/user/repos",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: params.repoName,
        private: params.isPrivate,
        auto_init: true,
        description: "Structured coding & DSA solutions synced from RoadMentor",
      }),
    }
  );

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create GitHub repo: ${errText}`);
  }

  const created = (await createRes.json()) as {
    default_branch: string;
    html_url: string;
  };
  return {
    defaultBranch: created.default_branch || "main",
    htmlUrl: created.html_url,
  };
}

export async function upsertGithubFile(params: {
  token: string;
  owner: string;
  repoName: string;
  branch: string;
  path: string;
  content: string;
  message: string;
}): Promise<{ commitSha?: string; htmlUrl?: string }> {
  const endpoint = `https://api.github.com/repos/${params.owner}/${params.repoName}/contents/${params.path}`;
  let existingSha: string | undefined;

  const getRes = await githubFetch(
    params.token,
    `${endpoint}?ref=${encodeURIComponent(params.branch)}`
  );
  if (getRes.ok) {
    const existing = (await getRes.json()) as { sha?: string };
    existingSha = existing.sha;
  }

  const putRes = await githubFetch(params.token, endpoint, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: params.message,
      content: Buffer.from(params.content, "utf8").toString("base64"),
      branch: params.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub commit failed: ${errText}`);
  }

  const result = (await putRes.json()) as {
    commit?: { sha?: string; html_url?: string };
  };
  return {
    commitSha: result.commit?.sha,
    htmlUrl: result.commit?.html_url,
  };
}

