import { NextResponse } from "next/server";
import { z } from "zod";
import { loadContentCatalog, selectRoadmapTemplate } from "@/lib/content/loader";
import { generatePlan } from "@/lib/planner/engine";
import { generatePlanMotivationText } from "@/lib/ai";
import type { GoalId, LanguageId } from "@/config/site";

const PreviewRequestSchema = z.object({
  profile: z.object({
    language: z.string(),
    goal: z.string(),
    level: z.enum(["BEGINNER", "SOME_BASICS", "INTERMEDIATE", "ADVANCED"]),
    knownTopicSlugs: z.array(z.string()).default([]),
    hoursPerDay: z.number().min(0.5).max(12),
    daysPerWeek: z.number().int().min(1).max(7),
    durationWeeks: z.number().int().min(1).max(104),
    situation: z.enum([
      "SCHOOL",
      "COLLEGE_1",
      "COLLEGE_2",
      "COLLEGE_3",
      "COLLEGE_FINAL",
      "GRADUATE",
      "WORKING",
      "CAREER_SWITCHER",
    ]),
    timezone: z.string().default("UTC"),
  }),
  mode: z.enum(["RELAXED", "BALANCED", "INTENSIVE"]).default("BALANCED"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completedResourceIds: z.array(z.string()).default([]),
  problemStatusMap: z
    .record(
      z.string(),
      z.object({
        status: z.enum([
          "TODO",
          "SOLVED_ALONE",
          "SOLVED_WITH_HELP",
          "NEED_REVISION",
        ]),
        nextRevisionAt: z.string().optional(),
      })
    )
    .default({}),
  scheduleOverrides: z.record(z.string(), z.string()).default({}),
  withAiSummary: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = PreviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      profile,
      mode,
      startDate,
      completedResourceIds,
      problemStatusMap,
      scheduleOverrides,
      withAiSummary,
    } = parsed.data;

    const catalog = loadContentCatalog();
    const template = selectRoadmapTemplate(
      catalog,
      profile.goal as GoalId,
      profile.language as LanguageId
    );

    const plan = generatePlan({
      template,
      resourcesById: catalog.resourcesById,
      problemsById: catalog.problemsById,
      profile,
      mode,
      startDate,
      completedResourceIds,
      problemStatusMap,
      scheduleOverrides,
    });

    if (withAiSummary) {
      plan.deterministicSummary = await generatePlanMotivationText({
        templateTitle: plan.templateTitle,
        language: profile.language,
        goal: profile.goal,
        situation: profile.situation,
        totalTopics: plan.totalTopics,
        totalWeeks: plan.totalWeeks,
        isCompressed: plan.isCompressed,
        deterministicSummary: plan.deterministicSummary,
      });
    }

    return NextResponse.json({ plan });
  } catch {
    return NextResponse.json(
      { error: "Failed to build plan" },
      { status: 500 }
    );
  }
}

