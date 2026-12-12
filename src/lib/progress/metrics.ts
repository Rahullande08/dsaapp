import type {
  GuestActivityDay,
  GuestProblemRecord,
} from "@/components/providers/AppProvider";
import type { GeneratedPlan } from "@/lib/planner/engine";
import { addDaysToKey } from "@/lib/utils";

export interface EarnedBadge {
  slug: string;
  title: string;
  description: string;
  earned: boolean;
  category: "PHASE" | "STREAK" | "VOLUME";
}

export function calculateStreak(
  activityByDate: Record<string, GuestActivityDay>,
  todayKey: string
): number {
  let streak = 0;
  let cursor = todayKey;

  // Allow today to not yet have activity if yesterday did
  const todayHas =
    (activityByDate[todayKey]?.minutesSpent ?? 0) > 0 ||
    Boolean(activityByDate[todayKey]?.streakFreezeUsed);
  if (!todayHas) {
    cursor = addDaysToKey(todayKey, -1);
  }

  for (let i = 0; i < 365; i++) {
    const day = activityByDate[cursor];
    if (day && (day.minutesSpent > 0 || day.streakFreezeUsed)) {
      streak += 1;
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function calculateWeeklyMetrics(
  activityByDate: Record<string, GuestActivityDay>,
  todayKey: string,
  plannedHoursPerWeek: number
) {
  let minutesLast7 = 0;
  let solvedLast7 = 0;
  let activeDaysLast7 = 0;
  for (let i = 0; i < 7; i++) {
    const key = addDaysToKey(todayKey, -i);
    const day = activityByDate[key];
    if (day) {
      minutesLast7 += day.minutesSpent;
      solvedLast7 += day.problemsSolved;
      if (day.minutesSpent > 0) activeDaysLast7 += 1;
    }
  }
  return {
    hoursCompleted: Number((minutesLast7 / 60).toFixed(1)),
    plannedHours: plannedHoursPerWeek,
    solvedLast7,
    activeDaysLast7,
  };
}

export function computeBadges(
  plan: GeneratedPlan | null,
  problemProgress: Record<string, GuestProblemRecord>,
  streak: number
): EarnedBadge[] {
  const solvedCount = Object.values(problemProgress).filter(
    (p) => p.status !== "TODO"
  ).length;

  let finishedAPhase = false;
  if (plan) {
    const phaseMap = new Map<string, { total: number; done: number }>();
    for (const it of plan.items) {
      if (it.itemType === "REVISE_PROBLEM") continue;
      const cur = phaseMap.get(it.phaseId) ?? { total: 0, done: 0 };
      cur.total += 1;
      if (it.status === "DONE") cur.done += 1;
      phaseMap.set(it.phaseId, cur);
    }
    finishedAPhase = Array.from(phaseMap.values()).some(
      (p) => p.total > 0 && p.done === p.total
    );
  }

  return [
    {
      slug: "first-phase",
      title: "Phase Finisher",
      description: "Complete every task in a roadmap phase.",
      earned: finishedAPhase,
      category: "PHASE",
    },
    {
      slug: "streak-7",
      title: "7-Day Momentum",
      description: "Study consistently for 7 consecutive days.",
      earned: streak >= 7,
      category: "STREAK",
    },
    {
      slug: "streak-30",
      title: "30-Day Builder",
      description: "Maintain a 30-day learning streak.",
      earned: streak >= 30,
      category: "STREAK",
    },
    {
      slug: "streak-100",
      title: "100-Day Mastery",
      description: "Reach a 100-day study streak.",
      earned: streak >= 100,
      category: "STREAK",
    },
    {
      slug: "problems-100",
      title: "Century Solver",
      description: "Solve 100 curated problems.",
      earned: solvedCount >= 100,
      category: "VOLUME",
    },
  ];
}

