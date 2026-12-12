import { describe, expect, it } from "vitest";
import {
  buildCommitMessage,
  buildSolutionFilePath,
  buildSolutionWithHeader,
  generateRepoReadme,
} from "../../src/lib/github/client";
import { calculateStreak } from "../../src/lib/progress/metrics";

describe("GitHub Portfolio Helpers", () => {
  it("builds deterministic file paths and commit messages", () => {
    const path = buildSolutionFilePath({
      topicSlug: "arrays",
      problemNumber: 1,
      problemTitle: "Two Sum",
      language: "cpp",
    });
    expect(path).toBe("arrays/1-two-sum/solution.cpp");

    const msg = buildCommitMessage({
      problemNumber: 1,
      problemTitle: "Two Sum",
      topicSlug: "arrays",
      difficulty: "Easy",
    });
    expect(msg).toBe("Add: 1 Two Sum (Arrays, Easy)");
  });

  it("prepends language-appropriate comment headers and generates README table", () => {
    const pyCode = buildSolutionWithHeader({
      code: "def twoSum(nums, target):\n    pass",
      language: "python",
      problemTitle: "Two Sum",
      problemUrl: "https://leetcode.com/problems/two-sum/",
      patternTag: "Hash Map",
      timeComplexity: "O(n)",
      spaceComplexity: "O(n)",
      date: "2026-12-12",
    });
    expect(pyCode.startsWith("# Problem: Two Sum")).toBe(true);

    const readme = generateRepoReadme({
      roadmapTitle: "DSA for Coding Interviews (Python)",
      language: "python",
      totalSolved: 5,
      easyCount: 3,
      mediumCount: 2,
      hardCount: 0,
      streakDays: 4,
      topicRows: [{ topicTitle: "Arrays", solved: 3, total: 5 }],
    });
    expect(readme).toContain("| Arrays | 3 / 5 | 60% |");
    expect(readme).toContain("Current Streak:** 4 day(s)");
  });
});

describe("Streak & Freeze Metrics", () => {
  it("counts consecutive days including streak freezes", () => {
    const streak = calculateStreak(
      {
        "2026-12-10": { date: "2026-12-10", minutesSpent: 30, problemsSolved: 1, resourcesCompleted: 0 },
        "2026-12-11": { date: "2026-12-11", minutesSpent: 0, problemsSolved: 0, resourcesCompleted: 0, streakFreezeUsed: true },
        "2026-12-12": { date: "2026-12-12", minutesSpent: 45, problemsSolved: 2, resourcesCompleted: 1 },
      },
      "2026-12-12"
    );
    expect(streak).toBe(3);
  });
});

