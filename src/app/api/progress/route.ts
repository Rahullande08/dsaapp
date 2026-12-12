import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDaysToKey, toLocalDateKey } from "@/lib/utils";

const ProblemUpdateSchema = z.object({
  type: z.literal("problem"),
  problemId: z.string(),
  topicSlug: z.string(),
  status: z.enum(["TODO", "SOLVED_ALONE", "SOLVED_WITH_HELP", "NEED_REVISION"]),
  timeTakenMinutes: z.number().int().positive().optional(),
  notes: z.string().max(4000).optional(),
  estimatedMinutes: z.number().int().positive().default(25),
});

const ResourceUpdateSchema = z.object({
  type: z.literal("resource"),
  resourceId: z.string(),
  topicSlug: z.string(),
  completed: z.boolean(),
  durationMinutes: z.number().int().positive().default(20),
});

const UpdateSchema = z.discriminatedUnion("type", [
  ProblemUpdateSchema,
  ResourceUpdateSchema,
]);

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ persisted: "guest" }, { status: 200 });
  }

  const body = await req.json();
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const userId = session.user.id;
  const profile = await prisma.profile.findUnique({ where: { userId } });
  const todayKey = toLocalDateKey(new Date(), profile?.timezone);

  if (parsed.data.type === "resource") {
    const { resourceId, topicSlug, completed, durationMinutes } = parsed.data;
    await prisma.resourceProgress.upsert({
      where: { userId_resourceId: { userId, resourceId } },
      update: { completed, completedAt: completed ? new Date() : null },
      create: {
        userId,
        resourceId,
        topicSlug,
        completed,
        completedAt: completed ? new Date() : null,
      },
    });

    if (completed) {
      await prisma.activityLog.upsert({
        where: { userId_activityDate: { userId, activityDate: todayKey } },
        update: {
          minutesSpent: { increment: durationMinutes },
          resourcesCompleted: { increment: 1 },
        },
        create: {
          userId,
          activityDate: todayKey,
          minutesSpent: durationMinutes,
          resourcesCompleted: 1,
        },
      });
    }

    return NextResponse.json({ persisted: "database" });
  }

  const { problemId, topicSlug, status, timeTakenMinutes, notes, estimatedMinutes } =
    parsed.data;
  const existing = await prisma.problemProgress.findUnique({
    where: { userId_problemId: { userId, problemId } },
  });

  const needsReview =
    status === "SOLVED_WITH_HELP" || status === "NEED_REVISION";
  let nextStage = existing?.revisionStage ?? 0;
  let nextRevisionAt: string | null = null;

  if (needsReview) {
    const offsets = [3, 14, 60];
    nextStage = Math.min(4, nextStage + 1);
    if (nextStage < 4) {
      nextRevisionAt = addDaysToKey(todayKey, offsets[Math.max(0, nextStage - 1)]);
    }
  } else if (status === "SOLVED_ALONE") {
    nextStage = 4;
    nextRevisionAt = null;
  } else {
    nextStage = 0;
    nextRevisionAt = null;
  }

  await prisma.problemProgress.upsert({
    where: { userId_problemId: { userId, problemId } },
    update: {
      status,
      timeTakenMinutes,
      notes,
      solvedAt: status !== "TODO" ? new Date() : null,
      nextRevisionAt,
      revisionStage: nextStage,
    },
    create: {
      userId,
      problemId,
      topicSlug,
      status,
      timeTakenMinutes,
      notes,
      solvedAt: status !== "TODO" ? new Date() : null,
      nextRevisionAt,
      revisionStage: nextStage,
    },
  });

  if (status !== "TODO" && (!existing || existing.status === "TODO")) {
    await prisma.activityLog.upsert({
      where: { userId_activityDate: { userId, activityDate: todayKey } },
      update: {
        minutesSpent: { increment: timeTakenMinutes ?? estimatedMinutes },
        problemsSolved: { increment: 1 },
      },
      create: {
        userId,
        activityDate: todayKey,
        minutesSpent: timeTakenMinutes ?? estimatedMinutes,
        problemsSolved: 1,
      },
    });
  }

  return NextResponse.json({ persisted: "database", nextRevisionAt });
}

