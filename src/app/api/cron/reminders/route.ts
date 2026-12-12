import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { siteConfig } from "@/config/site";
import { addDaysToKey, toLocalDateKey } from "@/lib/utils";

export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const profiles = await prisma.profile.findMany({
    where: { reminderTime: { not: null } },
    include: { user: true },
  });

  let remindersSent = 0;
  for (const profile of profiles) {
    if (!profile.user.email) continue;
    await sendEmail({
      to: profile.user.email,
      subject: `${siteConfig.name}: Today's focused coding step`,
      text: `Hi ${profile.user.name || "there"}, your daily ${profile.hoursPerDay}h plan for ${profile.goal} is ready on ${siteConfig.name}.`,
    });
    remindersSent += 1;
  }

  // Sunday accountability buddy summaries
  const isSunday = now.getUTCDay() === 0;
  let buddySummariesSent = 0;
  if (isSunday) {
    const activeChallenges = await prisma.challenge.findMany({
      where: { status: "ACTIVE", buddyEmail: { not: null } },
      include: { user: true },
    });

    const todayKey = toLocalDateKey(now);
    const weekAgoKey = addDaysToKey(todayKey, -7);

    for (const ch of activeChallenges) {
      if (!ch.buddyEmail) continue;
      const logs = await prisma.activityLog.findMany({
        where: {
          userId: ch.userId,
          activityDate: { gte: weekAgoKey, lte: todayKey },
        },
      });
      const solved = logs.reduce((s, l) => s + l.problemsSolved, 0);
      const minutes = logs.reduce((s, l) => s + l.minutesSpent, 0);

      await sendEmail({
        to: ch.buddyEmail,
        subject: `${siteConfig.name} Weekly Buddy Update: ${ch.user.name || "Your friend"}`,
        text: `Challenge: ${ch.title} (deadline ${ch.deadlineDate})\nThis week: ${solved} problems solved, ${Math.round(minutes / 60)} hrs studied.`,
      });
      buddySummariesSent += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    remindersSent,
    buddySummariesSent,
  });
}

