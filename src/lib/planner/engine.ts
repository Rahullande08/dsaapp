import type {
  ProblemItem,
  ResourceItem,
  RoadmapTemplate,
  TopicTemplate,
} from "../../../content/schemas/content.schema";
import type { LevelId, PlanMode, SituationId } from "@/config/site";
import { addDaysToKey } from "@/lib/utils";

export type PlanItemType =
  | "LEARN_RESOURCE"
  | "SOLVE_PROBLEM"
  | "REVISE_PROBLEM"
  | "PROJECT";

export type PlanItemStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "DONE"
  | "NEEDS_REVISION";

export interface GeneratedPlanItem {
  id: string;
  phaseId: string;
  phaseTitle: string;
  phaseOrder: number;
  topicSlug: string;
  topicTitle: string;
  itemType: PlanItemType;
  refId: string;
  title: string;
  subtitle?: string;
  partLabel?: string;
  scheduledDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  orderIndex: number;
  status: PlanItemStatus;
  url?: string;
  difficulty?: "Easy" | "Medium" | "Hard";
  platform?: string;
  patternTag?: string;
  priority?: "Must-do" | "Should-do" | "Challenge";
}

export interface GeneratedTopicSummary {
  slug: string;
  title: string;
  description: string;
  whyItMatters: string;
  phaseId: string;
  phaseTitle: string;
  phaseOrder: number;
  track: "core" | "extended";
  collapsedByLevel: boolean;
  primaryResource: ResourceItem;
  alternativeResource?: ResourceItem;
  problems: ProblemItem[];
  totalMinutes: number;
}

export interface GeneratedPlan {
  templateId: string;
  templateVersion: string;
  templateTitle: string;
  mode: PlanMode;
  profileStrategy: "interview-sprint" | "deep-foundations" | "balanced";
  isCompressed: boolean;
  overCapacityMessage?: string;
  totalTopics: number;
  totalWeeks: number;
  projectedEndDate: string;
  hoursPerWeek: number;
  dailyLimitMinutes: number;
  deterministicSummary: string;
  topics: GeneratedTopicSummary[];
  items: GeneratedPlanItem[];
}

export interface PlannerInput {
  template: RoadmapTemplate;
  resourcesById: Record<string, ResourceItem>;
  problemsById: Record<string, ProblemItem>;
  profile: {
    language: string;
    goal: string;
    level: LevelId;
    knownTopicSlugs: string[];
    hoursPerDay: number;
    daysPerWeek: number;
    durationWeeks: number;
    situation: SituationId;
  };
  mode: PlanMode;
  startDate: string; // YYYY-MM-DD
  completedResourceIds?: string[];
  problemStatusMap?: Record<
    string,
    { status: "TODO" | "SOLVED_ALONE" | "SOLVED_WITH_HELP" | "NEED_REVISION"; nextRevisionAt?: string }
  >;
  scheduleOverrides?: Record<string, string>;
}

const MODE_MULTIPLIER: Record<PlanMode, number> = {
  RELAXED: 0.8,
  BALANCED: 1.0,
  INTENSIVE: 1.2,
};

const DIFFICULTY_RANK: Record<"Easy" | "Medium" | "Hard", number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
};

const STUDY_WEEKDAYS_BY_COUNT: Record<number, number[]> = {
  1: [6], // Sat
  2: [2, 6],
  3: [1, 3, 5],
  4: [1, 2, 4, 6],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

function isStudyWeekday(dateKey: string, daysPerWeek: number): boolean {
  const clamped = Math.max(1, Math.min(7, Math.round(daysPerWeek)));
  const allowed = STUDY_WEEKDAYS_BY_COUNT[clamped] ?? STUDY_WEEKDAYS_BY_COUNT[5];
  const [y, m, d] = dateKey.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return allowed.includes(weekday);
}

function nextStudyDate(fromKey: string, daysPerWeek: number): string {
  let cursor = fromKey;
  for (let i = 0; i < 14; i++) {
    if (isStudyWeekday(cursor, daysPerWeek)) return cursor;
    cursor = addDaysToKey(cursor, 1);
  }
  return fromKey;
}

function advanceStudyDate(currentKey: string, daysPerWeek: number): string {
  return nextStudyDate(addDaysToKey(currentKey, 1), daysPerWeek);
}

function determineStrategy(
  situation: SituationId,
  durationWeeks: number
): GeneratedPlan["profileStrategy"] {
  if (
    (situation === "COLLEGE_FINAL" || situation === "GRADUATE" || situation === "WORKING") &&
    durationWeeks <= 10
  ) {
    return "interview-sprint";
  }
  if (
    (situation === "SCHOOL" || situation === "COLLEGE_1") &&
    durationWeeks >= 16
  ) {
    return "deep-foundations";
  }
  return "balanced";
}

function shouldCollapseTopicForLevel(
  topic: TopicTemplate,
  level: LevelId,
  knownTopicSlugs: string[]
): boolean {
  if (knownTopicSlugs.includes(topic.slug)) return true;
  if (level === "ADVANCED" && topic.difficulty === "BEGINNER") return true;
  if (
    level === "INTERMEDIATE" &&
    topic.difficulty === "BEGINNER" &&
    (topic.slug === "complexity" || topic.slug.startsWith("fundamentals-"))
  ) {
    return true;
  }
  return false;
}

export function generatePlan(input: PlannerInput): GeneratedPlan {
  const {
    template,
    resourcesById,
    problemsById,
    profile,
    mode,
    startDate,
    completedResourceIds = [],
    problemStatusMap = {},
    scheduleOverrides = {},
  } = input;

  const multiplier = MODE_MULTIPLIER[mode];
  const strategy = determineStrategy(profile.situation, profile.durationWeeks);

  // Situation-aware gentle daily cap for school students
  const rawDailyMinutes = Math.round(profile.hoursPerDay * 60 * multiplier);
  const dailyLimitMinutes = Math.max(
    20,
    profile.situation === "SCHOOL" ? Math.min(rawDailyMinutes, 120) : rawDailyMinutes
  );

  const hoursPerWeek = Number(
    ((dailyLimitMinutes / 60) * profile.daysPerWeek).toFixed(1)
  );
  const totalAvailableMinutes = Math.round(
    hoursPerWeek * profile.durationWeeks * 60
  );

  // Build candidate topic payloads (full vs compressed)
  const allTopicsFlat = [...template.phases]
    .sort((a, b) => a.order - b.order)
    .flatMap((phase) =>
      phase.topics.map((topic) => ({
        phaseId: phase.id,
        phaseTitle: phase.title,
        phaseOrder: phase.order,
        topic,
      }))
    );

  const estimateTopicMinutes = (
    topic: TopicTemplate,
    compressed: boolean,
    collapsed: boolean
  ): {
    primary: ResourceItem;
    alternative?: ResourceItem;
    problems: ProblemItem[];
    includeLearn: boolean;
    includeProject: boolean;
    minutes: number;
  } => {
    const primaryCandidate = resourcesById[topic.resourceIds.primary];
    const altCandidate = topic.resourceIds.alternative
      ? resourcesById[topic.resourceIds.alternative]
      : undefined;

    // When compressed, pick shorter resource if alternative is shorter
    const primary =
      compressed &&
      altCandidate &&
      altCandidate.durationMinutes < primaryCandidate.durationMinutes
        ? altCandidate
        : primaryCandidate;
    const alternative =
      primary.id === primaryCandidate.id ? altCandidate : primaryCandidate;

    const allTopicProblems = topic.problemIds
      .map((id) => problemsById[id])
      .filter((p): p is ProblemItem => Boolean(p))
      .sort(
        (a, b) =>
          DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]
      );

    let selectedProblems: ProblemItem[];
    if (collapsed) {
      // Just 1 verification problem for topics the user already knows
      selectedProblems = allTopicProblems.slice(-1);
    } else if (compressed) {
      const mustDo = allTopicProblems.filter((p) => p.priority === "Must-do");
      selectedProblems =
        mustDo.length > 0 ? mustDo.slice(0, 2) : allTopicProblems.slice(0, 1);
    } else {
      selectedProblems = allTopicProblems;
    }

    const includeLearn = !collapsed;
    const includeProject =
      Boolean(topic.projectIdea) &&
      !compressed &&
      strategy !== "interview-sprint";

    const minutes =
      (includeLearn ? primary.durationMinutes : 0) +
      selectedProblems.reduce((sum, p) => sum + p.estimatedMinutes, 0) +
      (includeProject && topic.projectIdea ? topic.projectIdea.estimatedMinutes : 0);

    return {
      primary,
      alternative,
      problems: selectedProblems,
      includeLearn,
      includeProject,
      minutes,
    };
  };

  // First evaluate full plan minutes
  const fullMinutes = allTopicsFlat.reduce((sum, entry) => {
    const collapsed = shouldCollapseTopicForLevel(
      entry.topic,
      profile.level,
      profile.knownTopicSlugs
    );
    return sum + estimateTopicMinutes(entry.topic, false, collapsed).minutes;
  }, 0);

  const isCompressed =
    fullMinutes > totalAvailableMinutes ||
    (strategy === "interview-sprint" && fullMinutes > totalAvailableMinutes * 0.9);

  const activeEntries = isCompressed
    ? allTopicsFlat.filter((e) => e.topic.track === "core")
    : allTopicsFlat;

  const topicSummaries: GeneratedTopicSummary[] = [];
  const rawAtomicItems: Array<Omit<GeneratedPlanItem, "scheduledDate" | "orderIndex">> = [];

  for (const entry of activeEntries) {
    const collapsed = shouldCollapseTopicForLevel(
      entry.topic,
      profile.level,
      profile.knownTopicSlugs
    );
    const planData = estimateTopicMinutes(entry.topic, isCompressed, collapsed);

    topicSummaries.push({
      slug: entry.topic.slug,
      title: entry.topic.title,
      description: entry.topic.description,
      whyItMatters: entry.topic.whyItMatters,
      phaseId: entry.phaseId,
      phaseTitle: entry.phaseTitle,
      phaseOrder: entry.phaseOrder,
      track: entry.topic.track,
      collapsedByLevel: collapsed,
      primaryResource: planData.primary,
      alternativeResource: planData.alternative,
      problems: planData.problems,
      totalMinutes: planData.minutes,
    });

    if (planData.includeLearn) {
      const done = completedResourceIds.includes(planData.primary.id);
      rawAtomicItems.push({
        id: `learn-${entry.topic.slug}-${planData.primary.id}`,
        phaseId: entry.phaseId,
        phaseTitle: entry.phaseTitle,
        phaseOrder: entry.phaseOrder,
        topicSlug: entry.topic.slug,
        topicTitle: entry.topic.title,
        itemType: "LEARN_RESOURCE",
        refId: planData.primary.id,
        title: planData.primary.title,
        subtitle: `${planData.primary.creator} · ${planData.primary.type}`,
        estimatedMinutes: planData.primary.durationMinutes,
        status: done ? "DONE" : "NOT_STARTED",
        url: planData.primary.url,
      });
    }

    for (const prob of planData.problems) {
      const pState = problemStatusMap[prob.id];
      let status: PlanItemStatus = "NOT_STARTED";
      if (pState?.status === "SOLVED_ALONE") status = "DONE";
      else if (pState?.status === "SOLVED_WITH_HELP") status = "DONE";
      else if (pState?.status === "NEED_REVISION") status = "NEEDS_REVISION";

      rawAtomicItems.push({
        id: `prob-${entry.topic.slug}-${prob.id}`,
        phaseId: entry.phaseId,
        phaseTitle: entry.phaseTitle,
        phaseOrder: entry.phaseOrder,
        topicSlug: entry.topic.slug,
        topicTitle: entry.topic.title,
        itemType: "SOLVE_PROBLEM",
        refId: prob.id,
        title: prob.title,
        subtitle: `${prob.platform} · ${prob.patternTag}`,
        estimatedMinutes: prob.estimatedMinutes,
        status,
        url: prob.url,
        difficulty: prob.difficulty,
        platform: prob.platform,
        patternTag: prob.patternTag,
        priority: prob.priority,
      });
    }

    if (planData.includeProject && entry.topic.projectIdea) {
      const projId = `project-${entry.topic.slug}`;
      const done = completedResourceIds.includes(projId);
      rawAtomicItems.push({
        id: projId,
        phaseId: entry.phaseId,
        phaseTitle: entry.phaseTitle,
        phaseOrder: entry.phaseOrder,
        topicSlug: entry.topic.slug,
        topicTitle: entry.topic.title,
        itemType: "PROJECT",
        refId: projId,
        title: `Mini Project: ${entry.topic.projectIdea.title}`,
        subtitle: entry.topic.projectIdea.description,
        estimatedMinutes: entry.topic.projectIdea.estimatedMinutes,
        status: done ? "DONE" : "NOT_STARTED",
      });
    }
  }

  // Split any single item exceeding dailyLimitMinutes so NO task exceeds daily budget
  const chunkedItems: Array<Omit<GeneratedPlanItem, "scheduledDate" | "orderIndex">> = [];
  for (const item of rawAtomicItems) {
    if (item.estimatedMinutes <= dailyLimitMinutes) {
      chunkedItems.push(item);
      continue;
    }
    const parts = Math.ceil(item.estimatedMinutes / dailyLimitMinutes);
    let remaining = item.estimatedMinutes;
    for (let p = 1; p <= parts; p++) {
      const chunkMins = Math.min(dailyLimitMinutes, remaining);
      remaining -= chunkMins;
      chunkedItems.push({
        ...item,
        id: `${item.id}-part-${p}`,
        partLabel: `Part ${p} of ${parts}`,
        estimatedMinutes: chunkMins,
      });
    }
  }

  // Pack items greedily across study days
  const scheduledItems: GeneratedPlanItem[] = [];
  let cursorDate = nextStudyDate(startDate, profile.daysPerWeek);
  let usedOnCursor = 0;

  for (let i = 0; i < chunkedItems.length; i++) {
    const item = chunkedItems[i];
    if (
      usedOnCursor > 0 &&
      usedOnCursor + item.estimatedMinutes > dailyLimitMinutes
    ) {
      cursorDate = advanceStudyDate(cursorDate, profile.daysPerWeek);
      usedOnCursor = 0;
    }

    const overrideDate = scheduleOverrides[item.id];
    const assignedDate = overrideDate || cursorDate;

    scheduledItems.push({
      ...item,
      scheduledDate: assignedDate,
      orderIndex: i,
    });

    if (!overrideDate) {
      usedOnCursor += item.estimatedMinutes;
    }
  }

  // Inject spaced revision items (due today or upcoming)
  for (const [problemId, pState] of Object.entries(problemStatusMap)) {
    if (
      (pState.status === "SOLVED_WITH_HELP" || pState.status === "NEED_REVISION") &&
      pState.nextRevisionAt
    ) {
      const prob = problemsById[problemId];
      if (!prob) continue;
      scheduledItems.push({
        id: `revise-${problemId}-${pState.nextRevisionAt}`,
        phaseId: "revision",
        phaseTitle: "Spaced Revision",
        phaseOrder: 99,
        topicSlug: prob.topic,
        topicTitle: prob.topic,
        itemType: "REVISE_PROBLEM",
        refId: prob.id,
        title: prob.title,
        subtitle: `Spaced review · ${prob.patternTag}`,
        scheduledDate: pState.nextRevisionAt,
        estimatedMinutes: Math.min(dailyLimitMinutes, prob.estimatedMinutes),
        orderIndex: scheduledItems.length,
        status: "NEEDS_REVISION",
        url: prob.url,
        difficulty: prob.difficulty,
        platform: prob.platform,
        patternTag: prob.patternTag,
        priority: prob.priority,
      });
    }
  }

  const totalScheduledMinutes = chunkedItems.reduce(
    (s, it) => s + it.estimatedMinutes,
    0
  );
  const actualWeeks = Math.max(
    1,
    Math.ceil(totalScheduledMinutes / Math.max(60, hoursPerWeek * 60))
  );

  const lastStudyItem = scheduledItems
    .filter((it) => it.itemType !== "REVISE_PROBLEM")
    .at(-1);
  const projectedEndDate = lastStudyItem?.scheduledDate ?? startDate;

  let overCapacityMessage: string | undefined;
  if (totalScheduledMinutes > totalAvailableMinutes * 1.1) {
    const neededWeeks = Math.ceil(
      totalScheduledMinutes / Math.max(60, hoursPerWeek * 60)
    );
    overCapacityMessage = `At ${profile.hoursPerDay}h/day (${profile.daysPerWeek} days/wk), the core track takes about ${neededWeeks} weeks. Everything stays inside your daily limit.`;
  }

  const strategyLabel =
    strategy === "interview-sprint"
      ? "focused interview sprint"
      : strategy === "deep-foundations"
        ? "deep foundation track with mini projects"
        : "steady balanced track";

  const deterministicSummary = `${template.title} tailored as a ${strategyLabel} (${isCompressed ? "core-only compressed" : "complete"} plan). ${topicSummaries.length} topics across ${actualWeeks} weeks at ${hoursPerWeek} hrs/week.`;

  return {
    templateId: template.id,
    templateVersion: template.version,
    templateTitle: template.title,
    mode,
    profileStrategy: strategy,
    isCompressed,
    overCapacityMessage,
    totalTopics: topicSummaries.length,
    totalWeeks: actualWeeks,
    projectedEndDate,
    hoursPerWeek,
    dailyLimitMinutes,
    deterministicSummary,
    topics: topicSummaries,
    items: scheduledItems,
  };
}

/**
 * One-click reschedule: keeps completed work untouched, moves overdue incomplete tasks
 * starting cleanly from `todayKey` forward respecting dailyLimitMinutes and daysPerWeek.
 */
export function computeRescheduleOverrides(
  items: GeneratedPlanItem[],
  todayKey: string,
  dailyLimitMinutes: number,
  daysPerWeek: number
): Record<string, string> {
  const overrides: Record<string, string> = {};
  const pendingToPack = items.filter(
    (it) =>
      it.itemType !== "REVISE_PROBLEM" &&
      it.status !== "DONE" &&
      it.scheduledDate <= todayKey
  );
  const futurePending = items.filter(
    (it) =>
      it.itemType !== "REVISE_PROBLEM" &&
      it.status !== "DONE" &&
      it.scheduledDate > todayKey
  );

  const queue = [...pendingToPack, ...futurePending];
  let cursorDate = nextStudyDate(todayKey, daysPerWeek);
  let usedToday = 0;

  for (const item of queue) {
    if (usedToday > 0 && usedToday + item.estimatedMinutes > dailyLimitMinutes) {
      cursorDate = advanceStudyDate(cursorDate, daysPerWeek);
      usedToday = 0;
    }
    overrides[item.id] = cursorDate;
    usedToday += item.estimatedMinutes;
  }

  return overrides;
}

