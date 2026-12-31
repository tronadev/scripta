import type { SampleLanguage } from "../../constants/languages";
import type { SampleDocument } from "./types";

export const CODE_SAMPLES = {
  javascript: {
    filename: "sample.js",
    content: `// Scripta JavaScript Sample — Code Runner Console Showcase

/**
 * Computes basic summary statistics for a numeric array.
 * @param {number[]} values
 */
function summarize(values) {
  if (values.length === 0) {
    return { count: 0, sum: 0, average: 0, min: null, max: null };
  }

  const sum = values.reduce((acc, n) => acc + n, 0);
  return {
    count: values.length,
    sum,
    average: Number((sum / values.length).toFixed(2)),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

console.time("sample-run");

// 1. Plain objects & arrays (formatted JSON)
const scores = [88, 92, 79, 95, 84, 91];
console.log("Summary:", summarize(scores));

// 2. Log levels & assertions
console.info("Tip: Click Run or edit values above to inspect live output.");
console.warn("Example warning: score 79 is below target 80.");
console.debug("Debug mode captures low-priority diagnostics.");
console.assert(scores.length > 0, "Scores array must not be empty");

// 3. Structured tables
const team = [
  { name: "Alice", role: "Platform", score: 96.5 },
  { name: "Bao", role: "Design", score: 91.0 },
  { name: "Charlie", role: "Analytics", score: 88.4 },
];
console.table(team);

// 4. Built-in JS types: Map, Set, BigInt, RegExp, Date, Symbol
const uniqueRoles = new Set(team.map((m) => m.role));
const roleScores = new Map(team.map((m) => [m.name, m.score]));
const bigId = 9007199254740993n;
const tag = Symbol("scripta");

console.log("Set:", uniqueRoles);
console.log("Map:", roleScores);
console.log("Types:", { bigId, pattern: /scripta/i, now: new Date(), tag });

// 5. Counters & safe circular reference handling
console.count("checks");
console.count("checks");
console.countReset("checks");

const node = { name: "root" };
node.self = node;
console.log("Circular safe:", node);

// 6. Intentional error example (commented out so output stays clean)
// console.error(new Error("Demo error stack"));

console.timeEnd("sample-run");
`,
  },

  typescript: {
    filename: "sample.ts",
    content: `// Scripta TypeScript Sample — Types, Generics & Console Runner

export type Priority = "low" | "medium" | "high";

export interface TaskItem {
  id: string;
  title: string;
  priority: Priority;
  completed: boolean;
  estimateHours?: number;
}

export type TaskSummary = Pick<TaskItem, "id" | "title" | "priority">;

export function groupByPriority(
  tasks: readonly TaskItem[],
): Record<Priority, TaskItem[]> {
  return tasks.reduce<Record<Priority, TaskItem[]>>(
    (groups, task) => {
      groups[task.priority].push(task);
      return groups;
    },
    { low: [], medium: [], high: [] },
  );
}

export function pluck<T, K extends keyof T>(
  items: readonly T[],
  key: K,
): T[K][] {
  return items.map((item) => item[key]);
}

function createTask(
  id: string,
  title: string,
  overrides: Partial<TaskItem> = {},
): TaskItem {
  return {
    id,
    title,
    priority: "medium",
    completed: false,
    ...overrides,
  };
}

const sampleTasks: TaskItem[] = [
  createTask("1", "Review PR #42", { priority: "high", estimateHours: 2 }),
  createTask("2", "Update docs", { priority: "low", completed: true }),
  createTask("3", "Refactor parser", { estimateHours: 5 }),
  createTask("4", "Add regression tests", { priority: "high", estimateHours: 3 }),
];

const summaries: TaskSummary[] = sampleTasks.map((task) => ({
  id: task.id,
  title: task.title,
  priority: task.priority,
}));

console.table(summaries);
console.log("Titles:", pluck(sampleTasks, "title"));
console.log("Grouped:", groupByPriority(sampleTasks));
console.info(
  "Completed count:",
  sampleTasks.filter((t) => t.completed).length,
);
console.assert(sampleTasks.length > 0, "Expected at least one task");
`,
  },

  python: {
    filename: "sample.py",
    content: `# Scripta Python Sample — Pyodide WebAssembly Showcase
from collections import Counter
from dataclasses import dataclass
import json
import statistics
import sys


@dataclass
class Point:
    x: float
    y: float

    def distance_to_origin(self) -> float:
        return (self.x ** 2 + self.y ** 2) ** 0.5


def fibonacci(n: int) -> list[int]:
    seq: list[int] = []
    a, b = 0, 1
    for _ in range(n):
        seq.append(a)
        a, b = b, a + b
    return seq


def summarize_scores(scores: list[float]) -> dict[str, float]:
    return {
        "count": len(scores),
        "mean": round(statistics.mean(scores), 2),
        "median": statistics.median(scores),
        "min": min(scores),
        "max": max(scores),
    }


if __name__ == "__main__":
    print(f"Python {sys.version.split()[0]} (Pyodide WASM)")

    p = Point(3.0, 4.0)
    print(f"Distance from (0, 0) to ({p.x}, {p.y}): {p.distance_to_origin():.2f}")

    print("Fibonacci(8):", fibonacci(8))

    scores = [88.5, 92.0, 79.0, 95.5, 84.0, 91.0]
    print("Stats:", json.dumps(summarize_scores(scores)))

    words = ["python", "scripta", "wasm", "python", "editor", "scripta", "python"]
    top_words = dict(Counter(words).most_common(3))
    print("Top words:", top_words)

    # Tip: Scripta supports interactive input() and stderr (uncomment to try):
    # name = input("Enter your name: ")
    # print(f"Hello, {name}!")
    # print("Demo stderr warning", file=sys.stderr)

# ---
# Libraries available by default (Pyodide 0.27.2 Python Standard Library):
# - Data & Structures: collections, dataclasses, enum, heapq, bisect, copy, pprint
# - Math & Stats:      math, cmath, decimal, fractions, random, statistics
# - Text & Parsing:    re, string, textwrap, difflib, json, csv, xml, html, configparser
# - Functional & Iter: itertools, functools, operator, typing
# - Time & System:     datetime, time, calendar, sys, os, io, pathlib
# - Encoding & Crypto: base64, hashlib, hmac, codecs, struct, urllib
#
# Note: Third-party packages (e.g., numpy, pandas, requests) are not preloaded.
`,
  },

  // @TODO: May support in the future (syntax highlighting & live preview)
  sql: {
    filename: "sample.sql",
    content: `-- Scripta SQL Sample
SELECT
  id,
  name,
  department,
  score
FROM employees
WHERE active = TRUE
  AND score >= 90
ORDER BY score DESC;
`,
  },
} satisfies Partial<Record<SampleLanguage, SampleDocument>>;
