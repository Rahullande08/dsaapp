import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadContentCatalog, selectRoadmapTemplate } from "@/lib/content/loader";
import { generatePlan } from "@/lib/planner/engine";
import type { GoalId, LanguageId, LevelId, PlanMode, SituationId } from "@/config/site";

const SyncSchema = z.object({
  profile: z
    .object({
      language: z.string(),
      goal: z.string(),
      level: z.string(),
      diagnosticScore: z.number().int().optional(),
      knownTopicSlugs: z.array(z.string()).default([]),
      hoursPerDay: z.number(),
      daysPerWeek: z.number().int(),
      durationWeeks: z.number().int(),
      targetDate: z.string().optional(),
      situation: z.string(),
      timezone: z.string().default("UTC"),
    })
    .nullable(),
  mode: z.enum(["RELAXED", "BALANCED", "INTENSIVE"]).default("BALANCED"),
  startDate: z.string().optional(),
  completedResourceIds: z.array(z.string()).default([]),
  problemProgress: z
    .record(
      z.string(),
      z.object({
        problemId: z.string(),
        topicSlug: z.string(),
        status: z.enum(["TODO", "SOLVED_ALONE", "SOLVED_WITH_HELP", "NEED_REVISION"]),
        timeTakenMinutes: z.number().int().optional(),
        notes: z.string().optional(),
        solvedAt: z.string().optional(),
        nextRevisionAt: z.string().optional(),
        revisionStage: z.number().int().default(0),
      })
    )
    .default({}),
  activityByDate: z
    .record(
      z.string(),
      z.object({
        date: z.string(),
        minutesSpent: z.number().int(),
        problemsSolved: z.number().int(),
        resourcesCompleted: z.number().int(),
        streakFreezeUsed: z.boolean().optional(),
      })
    )
    .default({}),
  challenges: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        type: z.string(),
        targetRef: z.string(),
        targetCount: z.number().int(),
        startDate: z.string(),
        deadlineDate: z.string(),
        status: z.string(),
        isPublic: z.boolean(),
        optInLeaderboard: z.boolean(),
        buddyEmail: z.string().optional(),
      })
    )
    .default([]),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      profile: true,
      roadmaps: { where: { isActive: true }, take: 1, orderBy: { createdAt: "desc" } },
      problemProgress: true,
      resourceProgress: { where: { completed: true } },
      challenges: { orderBy: { createdAt: "desc" } },
      activityLogs: true,
      githubConnection: {
        select: {
          githubUsername: true,
          repoOwner: true,
          repoName: true,
          defaultBranch: true,
          includeProfileReadme: true,
          connectedAt: true,
        },
      },
    },
  });

  if (!user) return NextResponse.json({ authenticated: false }, { status: 401 });

  return NextResponse.json({ authenticated: true, user });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = SyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
  }

  const userId = session.user.id;
  const data = parsed.data;

  if (data.profile) {
    await prisma.profile.upsert({
      where: { userId },
      update: {
        language: data.profile.language,
        goal: data.profile.goal,
        level: data.profile.level,
        diagnosticScore: data.profile.diagnosticScore,
        knownTopicSlugs: data.profile.knownTopicSlugs,
        hoursPerDay: data.profile.hoursPerDay,
        daysPerWeek: data.profile.daysPerWeek,
        durationWeeks: data.profile.durationWeeks,
        targetDate: data.profile.targetDate
          ? new Date(data.profile.targetDate)
          : null,
        situation: data.profile.situation,
        timezone: data.profile.timezone,
      },
      create: {
        userId,
        language: data.profile.language,
        goal: data.profile.goal,
        level: data.profile.level,
        diagnosticScore: data.profile.diagnosticScore,
        knownTopicSlugs: data.profile.knownTopicSlugs,
        hoursPerDay: data.profile.hoursPerDay,
        daysPerWeek: data.profile.daysPerWeek,
        durationWeeks: data.profile.durationWeeks,
        targetDate: data.profile.targetDate
          ? new Date(data.profile.targetDate)
          : null,
        situation: data.profile.situation,
        timezone: data.profile.timezone,
      },
    });

    const catalog = loadContentCatalog();
    const template = selectRoadmapTemplate(
      catalog,
      data.profile.goal as GoalId,
      data.profile.language as LanguageId
    );
    const startDate = data.startDate || new Date().toISOString().slice(0, 10);
    const plan = generatePlan({
      template,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: data.profile.language,
        goal: data.profile.goal,
        level: data.profile.level as LevelId,
        knownTopicSlugs: data.profile.knownTopicSlugs,
        hoursPerDay: data.profile.hoursPerDay,
        daysPerWeek: data.profile.daysPerWeek,
        durationWeeks: data.profile.durationWeeks,
        situation: data.profile.situation as SituationId,
      },
      mode: data.mode as PlanMode,
      startDate,
      completedResourceIds: data.completedResourceIds,
    });

    await prisma.roadmap.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    await prisma.roadmap.create({
      data: {
        userId,
        templateId: plan.templateId,
        templateVersion: plan.templateVersion,
        mode: plan.mode,
        isCompressed: plan.isCompressed,
        totalWeeks: plan.totalWeeks,
        hoursPerWeek: plan.hoursPerWeek,
        summaryText: plan.deterministicSummary,
        startDate,
        isActive: true,
        items: {
          create: plan.items.map((it) => ({
            externalId: it.id,
            phaseIndex: it.phaseOrder,
            topicSlug: it.topicSlug,
            itemType: it.itemType,
            refId: it.refId,
            scheduledDate: it.scheduledDate,
            estimatedMinutes: it.estimatedMinutes,
            orderIndex: it.orderIndex,
            status: it.status,
          })),
        },
      },
    });
  }

  for (const resId of data.completedResourceIds) {
    await prisma.resourceProgress.upsert({
      where: { userId_resourceId: { userId, resourceId: resId } },
      update: { completed: true, completedAt: new Date() },
      create: {
        userId,
        resourceId: resId,
        topicSlug: "synced",
        completed: true,
        completedAt: new Date(),
      },
    });
  }

  for (const rec of Object.values(data.problemProgress)) {
    await prisma.problemProgress.upsert({
      where: { userId_problemId: { userId, problemId: rec.problemId } },
      update: {
        status: rec.status,
        timeTakenMinutes: rec.timeTakenMinutes,
        notes: rec.notes,
        solvedAt: rec.solvedAt ? new Date(rec.solvedAt) : null,
        nextRevisionAt: rec.nextRevisionAt,
        revisionStage: rec.revisionStage,
      },
      create: {
        userId,
        problemId: rec.problemId,
        topicSlug: rec.topicSlug,
        status: rec.status,
        timeTakenMinutes: rec.timeTakenMinutes,
        notes: rec.notes,
        solvedAt: rec.solvedAt ? new Date(rec.solvedAt) : null,
        nextRevisionAt: rec.nextRevisionAt,
        revisionStage: rec.revisionStage,
      },
    });
  }

  for (const act of Object.values(data.activityByDate)) {
    await prisma.activityLog.upsert({
      where: { userId_activityDate: { userId, activityDate: act.date } },
      update: {
        minutesSpent: act.minutesSpent,
        problemsSolved: act.problemsSolved,
        resourcesCompleted: act.resourcesCompleted,
        streakFreezeUsed: Boolean(act.streakFreezeUsed),
      },
      create: {
        userId,
        activityDate: act.date,
        minutesSpent: act.minutesSpent,
        problemsSolved: act.problemsSolved,
        resourcesCompleted: act.resourcesCompleted,
        streakFreezeUsed: Boolean(act.streakFreezeUsed),
      },
    });
  }

  return NextResponse.json({ ok: true });
}

