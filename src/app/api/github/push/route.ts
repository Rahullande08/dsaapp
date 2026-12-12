import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import {
  buildCommitMessage,
  buildSolutionFilePath,
  buildSolutionWithHeader,
  ensureGithubRepo,
  generateRepoReadme,
  upsertGithubFile,
} from "@/lib/github/client";
import { checkRateLimit } from "@/lib/rate-limit";

const PushSchema = z.object({
  repoName: z.string().min(2).max(100),
  isPrivate: z.boolean().default(false),
  topicSlug: z.string().min(2),
  problemNumber: z.number().int().positive().optional(),
  problemTitle: z.string().min(2),
  problemUrl: z.string().url(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Easy"),
  patternTag: z.string().default("General"),
  language: z.string().default("cpp"),
  timeComplexity: z.string().default("O(n)"),
  spaceComplexity: z.string().default("O(n)"),
  code: z.string().min(1).max(100_000),
  roadmapTitle: z.string().default("DSA for Coding Interviews"),
  totalSolved: z.number().int().nonnegative().default(1),
  easyCount: z.number().int().nonnegative().default(1),
  mediumCount: z.number().int().nonnegative().default(0),
  hardCount: z.number().int().nonnegative().default(0),
  streakDays: z.number().int().nonnegative().default(1),
  topicRows: z
    .array(
      z.object({
        topicTitle: z.string(),
        solved: z.number().int().nonnegative(),
        total: z.number().int().nonnegative(),
      })
    )
    .default([]),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const rl = checkRateLimit(`gh-push:${session.user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body = await req.json();
  const parsed = PushSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid push payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const conn = await prisma.githubConnection.findUnique({
    where: { userId: session.user.id },
  });
  if (!conn) {
    return NextResponse.json(
      { error: "GitHub repository access is not connected" },
      { status: 400 }
    );
  }

  const token = decryptSecret(
    conn.encryptedAccessToken,
    conn.tokenIv,
    conn.tokenTag
  );

  const data = parsed.data;
  const repoInfo = await ensureGithubRepo({
    token,
    owner: conn.repoOwner,
    repoName: data.repoName,
    isPrivate: data.isPrivate,
  });

  if (conn.repoName !== data.repoName || conn.defaultBranch !== repoInfo.defaultBranch) {
    await prisma.githubConnection.update({
      where: { id: conn.id },
      data: {
        repoName: data.repoName,
        defaultBranch: repoInfo.defaultBranch,
      },
    });
  }

  const filePath = buildSolutionFilePath({
    topicSlug: data.topicSlug,
    problemNumber: data.problemNumber,
    problemTitle: data.problemTitle,
    language: data.language,
  });

  const today = new Date().toISOString().slice(0, 10);
  const fullCode = buildSolutionWithHeader({
    code: data.code,
    language: data.language,
    problemTitle: data.problemTitle,
    problemUrl: data.problemUrl,
    patternTag: data.patternTag,
    timeComplexity: data.timeComplexity,
    spaceComplexity: data.spaceComplexity,
    date: today,
  });

  const commitMessage = buildCommitMessage({
    problemNumber: data.problemNumber,
    problemTitle: data.problemTitle,
    topicSlug: data.topicSlug,
    difficulty: data.difficulty,
  });

  const codeCommit = await upsertGithubFile({
    token,
    owner: conn.repoOwner,
    repoName: data.repoName,
    branch: repoInfo.defaultBranch,
    path: filePath,
    content: fullCode,
    message: commitMessage,
  });

  const readmeContent = generateRepoReadme({
    roadmapTitle: data.roadmapTitle,
    language: data.language,
    totalSolved: data.totalSolved,
    easyCount: data.easyCount,
    mediumCount: data.mediumCount,
    hardCount: data.hardCount,
    streakDays: data.streakDays,
    topicRows: data.topicRows,
  });

  await upsertGithubFile({
    token,
    owner: conn.repoOwner,
    repoName: data.repoName,
    branch: repoInfo.defaultBranch,
    path: "README.md",
    content: readmeContent,
    message: `Docs: update progress README (${data.totalSolved} solved)`,
  });

  return NextResponse.json({
    ok: true,
    filePath,
    commitMessage,
    repoUrl: repoInfo.htmlUrl,
    commitUrl: codeCommit.htmlUrl,
  });
}

