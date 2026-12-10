import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src");

const SECRET_IMPORTS = [
  "@/lib/env",
  "@/lib/daraja/config",
  "@/lib/daraja/client",
  "@/lib/daraja/password",
  "@/lib/supabase/admin",
  "@/lib/production-env",
  "SUPABASE_SECRET_KEY",
  "DARAJA_CONSUMER_SECRET",
  "DARAJA_CONSUMER_KEY",
  "DARAJA_PASSKEY",
  "DARAJA_CALLBACK_SECRET",
  "CRON_SECRET",
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

function isClientModule(source: string): boolean {
  return source.split("\n").slice(0, 8).some((line) => line.includes('"use client"'));
}

describe("client bundles", () => {
  it("does not import server secrets into client modules", () => {
    const offenders: string[] = [];

    for (const path of sourceFiles(ROOT)) {
      const source = readFileSync(path, "utf8");
      if (!isClientModule(source)) continue;
      for (const line of source.split("\n")) {
        const importing = line.includes("from ") || line.includes("import(");
        if (!importing) continue;
        for (const token of SECRET_IMPORTS) {
          if (line.includes(token)) offenders.push(`${path} imports ${token}`);
        }
      }
      if (/process\.env\.(?!NEXT_PUBLIC_|NODE_ENV)/.test(source)) {
        offenders.push(`${path} reads a non-public env var`);
      }
    }

    expect(offenders).toEqual([]);
  });
});
