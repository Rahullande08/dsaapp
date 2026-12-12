import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const CreateChallengeSchema = z.object({
  title: z.string().min(3).max(120),
  type: z.enum(["FINISH_PHASE", "PROBLEM_COUNT", "COMPLETE_PLAN"]),
  targetRef: z.string().min(1),
  targetCount: z.number().int().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deadlineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isPublic: z.boolean().default(false),
  optInLeaderboard: z.boolean().default(false),
  buddyEmail: z.string().email().optional(),
});

export async function GET() {
  const session = await auth();
  const optInEntries = await prisma.challenge
    .findMany({
      where: { optInLeaderboard: true, status: "ACTIVE" },
      take: 15,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, username: true } },
      },
    })
    .catch(() => []);

  if (!session?.user?.id) {
    return NextResponse.json({
      challenges: [],
      leaderboard: optInEntries.map((c) => ({
        id: c.id,
        title: c.title,
        displayName: c.user.username || c.user.name || "Learner",
        targetCount: c.targetCount,
        deadlineDate: c.deadlineDate,
      })),
    });
  }

  const challenges = await prisma.challenge.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    challenges,
    leaderboard: optInEntries.map((c) => ({
      id: c.id,
      title: c.title,
      displayName: c.user.username || c.user.name || "Learner",
      targetCount: c.targetCount,
      deadlineDate: c.deadlineDate,
    })),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to sync challenges to server" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = CreateChallengeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid challenge" }, { status: 400 });
  }

  const buddyInviteToken = parsed.data.buddyEmail
    ? crypto.randomBytes(12).toString("hex")
    : null;

  const created = await prisma.challenge.create({
    data: {
      userId: session.user.id,
      title: parsed.data.title,
      type: parsed.data.type,
      targetRef: parsed.data.targetRef,
      targetCount: parsed.data.targetCount,
      startDate: parsed.data.startDate,
      deadlineDate: parsed.data.deadlineDate,
      isPublic: parsed.data.isPublic,
      optInLeaderboard: parsed.data.optInLeaderboard,
      buddyEmail: parsed.data.buddyEmail,
      buddyInviteToken,
    },
  });

  return NextResponse.json({ challenge: created });
}

