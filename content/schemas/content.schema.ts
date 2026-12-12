import { z } from "zod";

export const DifficultySchema = z.enum(["Easy", "Medium", "Hard"]);
export const LevelSchema = z.enum([
  "BEGINNER",
  "SOME_BASICS",
  "INTERMEDIATE",
  "ADVANCED",
]);

export const ResourceSchema = z.object({
  id: z.string().min(2),
  title: z.string().min(2),
  creator: z.string().min(2),
  type: z.enum(["video", "article", "docs", "interactive"]),
  languageOfInstruction: z.string().default("English"),
  programmingLanguage: z.string().default("any"),
  durationMinutes: z.number().int().positive(),
  level: LevelSchema,
  topicTags: z.array(z.string()).min(1),
  url: z.string().url(),
  tier: z.enum(["Primary", "Alternative"]),
  verifyNote: z.string().optional(),
});

export const ResourcesFileSchema = z.object({
  version: z.string(),
  resources: z.array(ResourceSchema),
});

export const ProblemSchema = z.object({
  id: z.string().min(2),
  number: z.number().int().positive().optional(),
  title: z.string().min(2),
  platform: z.enum([
    "LeetCode",
    "GeeksforGeeks",
    "Codeforces",
    "HackerRank",
    "AtCoder",
    "CSES",
    "SQLZoo",
    "Exercism",
    "FrontendMentor",
    "Project",
  ]),
  url: z.string().url(),
  difficulty: DifficultySchema,
  topic: z.string().min(2),
  patternTag: z.string().min(2),
  estimatedMinutes: z.number().int().positive(),
  priority: z.enum(["Must-do", "Should-do", "Challenge"]),
  verifyNote: z.string().optional(),
});

export const ProblemsFileSchema = z.object({
  version: z.string(),
  problems: z.array(ProblemSchema),
});

export const TopicTemplateSchema = z.object({
  slug: z.string().min(2),
  title: z.string().min(2),
  description: z.string().min(10),
  whyItMatters: z.string().min(10),
  prerequisites: z.array(z.string()),
  estimatedHours: z.number().positive(),
  difficulty: LevelSchema,
  track: z.enum(["core", "extended"]),
  resourceIds: z.object({
    primary: z.string().min(2),
    alternative: z.string().min(2).optional(),
    shortPrimary: z.string().min(2).optional(),
  }),
  problemIds: z.array(z.string()),
  projectIdea: z
    .object({
      title: z.string(),
      description: z.string(),
      estimatedMinutes: z.number().int().positive(),
    })
    .optional(),
});

export const PhaseTemplateSchema = z.object({
  id: z.string().min(2),
  title: z.string().min(2),
  description: z.string().min(5),
  order: z.number().int().positive(),
  topics: z.array(TopicTemplateSchema).min(1),
});

export const RoadmapTemplateSchema = z.object({
  id: z.string().min(2),
  version: z.string().min(1),
  goal: z.string().min(2),
  language: z.string().min(1),
  title: z.string().min(2),
  description: z.string().min(10),
  phases: z.array(PhaseTemplateSchema).min(1),
});

export type ResourceItem = z.infer<typeof ResourceSchema>;
export type ProblemItem = z.infer<typeof ProblemSchema>;
export type TopicTemplate = z.infer<typeof TopicTemplateSchema>;
export type PhaseTemplate = z.infer<typeof PhaseTemplateSchema>;
export type RoadmapTemplate = z.infer<typeof RoadmapTemplateSchema>;

