import { loadContentCatalog } from "../src/lib/content/loader";

function main() {
  const catalog = loadContentCatalog(true);
  const errors: string[] = [];

  console.log(
    `Loaded ${catalog.roadmaps.length} roadmaps, ${Object.keys(catalog.resourcesById).length} resources, ${Object.keys(catalog.problemsById).length} problems.`
  );

  for (const rm of catalog.roadmaps) {
    const topicSlugs = new Set<string>();
    for (const phase of rm.phases) {
      for (const topic of phase.topics) {
        if (topicSlugs.has(topic.slug)) {
          errors.push(`[${rm.id}] Duplicate topic slug: ${topic.slug}`);
        }
        topicSlugs.add(topic.slug);

        if (!catalog.resourcesById[topic.resourceIds.primary]) {
          errors.push(
            `[${rm.id}/${topic.slug}] Missing primary resource: ${topic.resourceIds.primary}`
          );
        }
        if (
          topic.resourceIds.alternative &&
          !catalog.resourcesById[topic.resourceIds.alternative]
        ) {
          errors.push(
            `[${rm.id}/${topic.slug}] Missing alternative resource: ${topic.resourceIds.alternative}`
          );
        }
        for (const pid of topic.problemIds) {
          if (!catalog.problemsById[pid]) {
            errors.push(`[${rm.id}/${topic.slug}] Missing problem: ${pid}`);
          }
        }
      }
    }

    // Verify prerequisites exist within the same roadmap
    for (const phase of rm.phases) {
      for (const topic of phase.topics) {
        for (const pre of topic.prerequisites) {
          if (!topicSlugs.has(pre)) {
            errors.push(
              `[${rm.id}/${topic.slug}] Prerequisite "${pre}" not found in roadmap`
            );
          }
          if (pre === topic.slug) {
            errors.push(`[${rm.id}/${topic.slug}] Self-referencing prerequisite`);
          }
        }
      }
    }
  }

  // Verify DSA C++, Python, Java have exact 17-topic canonical ordering
  const expectedDsaOrder = [
    "complexity",
    "arrays",
    "strings",
    "hashing",
    "sorting",
    "binary-search",
    "recursion-backtracking",
    "linked-list",
    "stack-queue",
    "trees-bst",
    "heap",
    "graphs",
    "dynamic-programming",
    "greedy",
    "trie",
    "bit-manipulation",
    "interview-mode",
  ];

  for (const id of ["dsa-cpp", "dsa-python", "dsa-java"]) {
    const rm = catalog.roadmaps.find((r) => r.id === id);
    if (!rm) {
      errors.push(`Missing required roadmap: ${id}`);
      continue;
    }
    const slugs = rm.phases
      .sort((a, b) => a.order - b.order)
      .flatMap((p) => p.topics.map((t) => t.slug));
    if (JSON.stringify(slugs) !== JSON.stringify(expectedDsaOrder)) {
      errors.push(
        `[${id}] Topic order mismatch.\nExpected: ${expectedDsaOrder.join(",")}\nActual:   ${slugs.join(",")}`
      );
    }
  }

  if (errors.length > 0) {
    console.error("Content validation FAILED:\n" + errors.join("\n"));
    process.exit(1);
  }

  console.log("All content schemas and cross-references validated successfully.");
}

main();

