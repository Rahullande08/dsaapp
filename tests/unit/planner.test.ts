import { describe, expect, it } from "vitest";
import { loadContentCatalog, selectRoadmapTemplate } from "../../src/lib/content/loader";
import {
  computeRescheduleOverrides,
  generatePlan,
} from "../../src/lib/planner/engine";

const catalog = loadContentCatalog(true);
const dsaCpp = selectRoadmapTemplate(catalog, "dsa-interviews", "cpp");

describe("Deterministic Plan Generation Engine", () => {
  it("produces a smaller core-only compressed plan for 0.5h/day over 1 month than 3h/day over 6 months", () => {
    const tightPlan = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 0.5,
        daysPerWeek: 5,
        durationWeeks: 4,
        situation: "COLLEGE_FINAL",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
    });

    const deepPlan = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 3,
        daysPerWeek: 5,
        durationWeeks: 24,
        situation: "COLLEGE_1",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
    });

    expect(tightPlan.isCompressed).toBe(true);
    expect(deepPlan.isCompressed).toBe(false);
    expect(tightPlan.totalTopics).toBeLessThan(deepPlan.totalTopics);
    expect(tightPlan.items.length).toBeLessThan(deepPlan.items.length);

    // Every single scheduled task must never exceed daily budget
    for (const item of tightPlan.items) {
      expect(item.estimatedMinutes).toBeLessThanOrEqual(tightPlan.dailyLimitMinutes);
    }
  });

  it("handles 4h/day over 3 months cleanly without compression", () => {
    const plan = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "SOME_BASICS",
        knownTopicSlugs: [],
        hoursPerDay: 4,
        daysPerWeek: 6,
        durationWeeks: 12,
        situation: "GRADUATE",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
    });

    expect(plan.isCompressed).toBe(false);
    expect(plan.totalTopics).toBe(17);
  });

  it("gives school students a gentler daily cap and includes mini projects", () => {
    const schoolPlan = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 4,
        daysPerWeek: 5,
        durationWeeks: 24,
        situation: "SCHOOL",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
    });

    expect(schoolPlan.profileStrategy).toBe("deep-foundations");
    expect(schoolPlan.dailyLimitMinutes).toBeLessThanOrEqual(120);
    expect(schoolPlan.items.some((i) => i.itemType === "PROJECT")).toBe(true);
  });

  it("collapses known topics from diagnostic placement", () => {
    const plan = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "INTERMEDIATE",
        knownTopicSlugs: ["complexity", "arrays", "strings"],
        hoursPerDay: 2,
        daysPerWeek: 5,
        durationWeeks: 12,
        situation: "COLLEGE_3",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
    });

    const arraysTopic = plan.topics.find((t) => t.slug === "arrays");
    expect(arraysTopic?.collapsedByLevel).toBe(true);
    expect(arraysTopic?.problems.length).toBe(1);
    // Should not schedule LEARN_RESOURCE for collapsed topics
    expect(
      plan.items.some(
        (i) => i.topicSlug === "arrays" && i.itemType === "LEARN_RESOURCE"
      )
    ).toBe(false);
  });

  it("switches between Relaxed, Balanced, and Intensive without losing existing progress", () => {
    const completedResourceIds = ["res-complexity-primary"];
    const problemStatusMap = {
      "prob-arr-1": { status: "SOLVED_ALONE" as const },
    };

    const relaxed = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 2,
        daysPerWeek: 5,
        durationWeeks: 12,
        situation: "COLLEGE_2",
      },
      mode: "RELAXED",
      startDate: "2026-01-05",
      completedResourceIds,
      problemStatusMap,
    });

    const intensive = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 2,
        daysPerWeek: 5,
        durationWeeks: 12,
        situation: "COLLEGE_2",
      },
      mode: "INTENSIVE",
      startDate: "2026-01-05",
      completedResourceIds,
      problemStatusMap,
    });

    expect(relaxed.dailyLimitMinutes).toBeLessThan(intensive.dailyLimitMinutes);
    expect(
      intensive.items.find((i) => i.refId === "prob-arr-1")?.status
    ).toBe("DONE");
    expect(
      intensive.items.find((i) => i.refId === "res-complexity-primary")?.status
    ).toBe("DONE");
  });

  it("reschedules missed days cleanly without touching completed items", () => {
    const initial = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 1,
        daysPerWeek: 5,
        durationWeeks: 12,
        situation: "COLLEGE_2",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
      completedResourceIds: ["res-complexity-primary"],
    });

    const overrides = computeRescheduleOverrides(
      initial.items,
      "2026-01-20",
      initial.dailyLimitMinutes,
      5
    );

    const rescheduled = generatePlan({
      template: dsaCpp,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile: {
        language: "cpp",
        goal: "dsa-interviews",
        level: "BEGINNER",
        knownTopicSlugs: [],
        hoursPerDay: 1,
        daysPerWeek: 5,
        durationWeeks: 12,
        situation: "COLLEGE_2",
      },
      mode: "BALANCED",
      startDate: "2026-01-05",
      completedResourceIds: ["res-complexity-primary"],
      scheduleOverrides: overrides,
    });

    // Completed item stays on original date; pending items move >= 2026-01-20
    const completed = rescheduled.items.find(
      (i) => i.refId === "res-complexity-primary"
    );
    expect(completed?.scheduledDate).toBe("2026-01-05");

    const pending = rescheduled.items.filter(
      (i) => i.status !== "DONE" && i.itemType !== "REVISE_PROBLEM"
    );
    for (const p of pending) {
      expect(p.scheduledDate >= "2026-01-20").toBe(true);
    }
  });
});

