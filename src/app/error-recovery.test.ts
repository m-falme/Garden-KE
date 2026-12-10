import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..");

const BROKEN_MARKUP: readonly { label: string; pattern: RegExp }[] = [
  { label: "text-2x1", pattern: /text-2x1/ },
  { label: "text=primary", pattern: /text=primary/ },
  { label: "w-flex-col", pattern: /w-flex-col/ },
  { label: "max-w 5x1", pattern: /max-w 5x1/ },
  { label: "empty href", pattern: /href=""/ },
  { label: "reset not called", pattern: /onClick=\{\(\) => reset\}/ },
];

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...sourceFiles(path));
      continue;
    }
    if (/\.(tsx|ts|css)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) {
      found.push(path);
    }
  }
  return found;
}

describe("broken screens", () => {
  it("calls reset when Try again is clicked", () => {
    const source = readFileSync(join(SRC, "app/error.tsx"), "utf8");
    expect(source).toContain("onClick={() => reset()}");
  });

  it("has no known invalid classes or dead links", () => {
    const failures: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const source = readFileSync(file, "utf8");
      for (const check of BROKEN_MARKUP) {
        if (check.pattern.test(source)) {
          failures.push(`${file} still has ${check.label}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
