import fs from "fs";
import path from "path";
import {
  ProblemsFileSchema,
  ResourcesFileSchema,
  RoadmapTemplateSchema,
  type ProblemItem,
  type ResourceItem,
  type RoadmapTemplate,
} from "../../../content/schemas/content.schema";
import type { GoalId, LanguageId } from "@/config/site";

export interface ContentCatalog {
  roadmaps: RoadmapTemplate[];
  resourcesById: Record<string, ResourceItem>;
  problemsById: Record<string, ProblemItem>;
}

let cachedCatalog: ContentCatalog | null = null;

function readJsonDir<T>(dirPath: string): T[] {
  if (!fs.existsSync(dirPath)) return [];
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith(".json"))
    .sort();
  return files.map((file) => {
    const raw = fs.readFileSync(path.join(dirPath, file), "utf-8");
    return JSON.parse(raw) as T;
  });
}

export function loadContentCatalog(forceReload = false): ContentCatalog {
  if (cachedCatalog && !forceReload) return cachedCatalog;

  const contentRoot = path.join(process.cwd(), "content");
  const resourceFiles = readJsonDir<unknown>(path.join(contentRoot, "resources"));
  const problemFiles = readJsonDir<unknown>(path.join(contentRoot, "problems"));
  const roadmapFiles = readJsonDir<unknown>(path.join(contentRoot, "roadmaps"));

  const resourcesById: Record<string, ResourceItem> = {};
  for (const rf of resourceFiles) {
    const parsed = ResourcesFileSchema.parse(rf);
    for (const r of parsed.resources) {
      resourcesById[r.id] = r;
    }
  }

  const problemsById: Record<string, ProblemItem> = {};
  for (const pf of problemFiles) {
    const parsed = ProblemsFileSchema.parse(pf);
    for (const p of parsed.problems) {
      problemsById[p.id] = p;
    }
  }

  const roadmaps: RoadmapTemplate[] = roadmapFiles.map((rm) =>
    RoadmapTemplateSchema.parse(rm)
  );

  cachedCatalog = { roadmaps, resourcesById, problemsById };
  return cachedCatalog;
}

export function selectRoadmapTemplate(
  catalog: ContentCatalog,
  goal: GoalId,
  language: LanguageId
): RoadmapTemplate {
  // 1. Exact match on goal + language
  const exact = catalog.roadmaps.find(
    (r) => r.goal === goal && r.language === language
  );
  if (exact) return exact;

  // 2. Language-agnostic match for the goal
  const goalAny = catalog.roadmaps.find(
    (r) => r.goal === goal && r.language === "any"
  );
  if (goalAny) return goalAny;

  // 3. DSA fallback (e.g. DSA in Go/Rust/JS uses DSA-Python/C++ structure)
  if (goal === "dsa-interviews") {
    const dsaFallback =
      catalog.roadmaps.find((r) => r.id === "dsa-cpp") ??
      catalog.roadmaps.find((r) => r.goal === "dsa-interviews");
    if (dsaFallback) return dsaFallback;
  }

  // 4. Learn programming fallback
  if (goal === "learn-programming") {
    const learnFallback = catalog.roadmaps.find(
      (r) => r.goal === "learn-programming"
    );
    if (learnFallback) return learnFallback;
  }

  return catalog.roadmaps[0];
}

