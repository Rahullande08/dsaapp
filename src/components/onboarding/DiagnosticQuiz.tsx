"use client";

import * as React from "react";
import type { LevelId } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Question {
  id: string;
  prompt: string;
  topicHint: string;
  options: Array<{ label: string; correct?: boolean }>;
}

const DIAGNOSTIC_QUESTIONS: Question[] = [
  {
    id: "q1",
    prompt: "What does a loop from 0 to n-1 usually cost in Big-O time?",
    topicHint: "complexity",
    options: [
      { label: "O(1)" },
      { label: "O(n)", correct: true },
      { label: "O(n^2)" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q2",
    prompt: "Which structure gives average O(1) lookup by key?",
    topicHint: "hashing",
    options: [
      { label: "Unsorted array" },
      { label: "Hash map / dictionary", correct: true },
      { label: "Linked list" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q3",
    prompt: "Binary search works reliably when the search space is:",
    topicHint: "binary-search",
    options: [
      { label: "Sorted or monotonic", correct: true },
      { label: "Randomly shuffled" },
      { label: "Stored in a stack" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q4",
    prompt: "Which traversal uses a Queue (FIFO) level by level?",
    topicHint: "trees-bst",
    options: [
      { label: "Depth-First Search (DFS)" },
      { label: "Breadth-First Search (BFS)", correct: true },
      { label: "Postorder recursion" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q5",
    prompt: "In a stack, which element is removed first?",
    topicHint: "stack-queue",
    options: [
      { label: "First inserted" },
      { label: "Most recently inserted (LIFO)", correct: true },
      { label: "Smallest value" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q6",
    prompt: "What makes a problem a candidate for Dynamic Programming?",
    topicHint: "dynamic-programming",
    options: [
      { label: "Overlapping subproblems & optimal substructure", correct: true },
      { label: "Only constant memory allowed" },
      { label: "It uses recursion without base cases" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q7",
    prompt: "Detecting a cycle in a linked list in O(1) extra space uses:",
    topicHint: "linked-list",
    options: [
      { label: "Two pointers moving at different speeds", correct: true },
      { label: "Sorting the list" },
      { label: "A min-heap" },
      { label: "Not sure yet" },
    ],
  },
  {
    id: "q8",
    prompt: "Which data structure keeps the smallest/largest item at the top in O(log n) push/pop?",
    topicHint: "heap",
    options: [
      { label: "Binary Heap (Priority Queue)", correct: true },
      { label: "Circular Queue" },
      { label: "Doubly Linked List" },
      { label: "Not sure yet" },
    ],
  },
];

export function DiagnosticQuiz({
  onApply,
  onCancel,
}: {
  onApply: (result: {
    level: LevelId;
    score: number;
    knownTopicSlugs: string[];
  }) => void;
  onCancel: () => void;
}) {
  const [answers, setAnswers] = React.useState<Record<string, number>>({});

  const answeredCount = Object.keys(answers).length;

  const handleSubmit = () => {
    let score = 0;
    const knownTopicSlugs: string[] = [];

    for (const q of DIAGNOSTIC_QUESTIONS) {
      const idx = answers[q.id];
      if (idx !== undefined && q.options[idx]?.correct) {
        score += 1;
        if (["complexity", "hashing", "stack-queue"].includes(q.topicHint)) {
          knownTopicSlugs.push(q.topicHint);
        }
      }
    }

    let level: LevelId = "BEGINNER";
    if (score >= 7) level = "ADVANCED";
    else if (score >= 5) level = "INTERMEDIATE";
    else if (score >= 3) level = "SOME_BASICS";

    onApply({ level, score, knownTopicSlugs });
  };

  return (
    <Card className="mt-4 border-primary/30 bg-surface">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          Quick 8-question level check ({answeredCount}/8 answered)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {DIAGNOSTIC_QUESTIONS.map((q, qIdx) => (
          <fieldset key={q.id} className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              {qIdx + 1}. {q.prompt}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((opt, optIdx) => {
                const selected = answers[q.id] === optIdx;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                    }
                    className={`rounded-xl border px-3 py-2 text-start text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={answeredCount < 4}
            onClick={handleSubmit}
          >
            Apply my level
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

