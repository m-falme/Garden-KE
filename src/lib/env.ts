function readText(
  name: string,
  value: string | undefined,
  problems: string[],
): string {
  const text = value?.trim() ?? "";
  if (text === "") {
    problems.push(`${name} is missing or empty`);
  }
  return text;
}

function isBareProjectUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hash === ""
    );
  } catch {
    return false;
  }
}

function failIfProblems(problems: readonly string[]): void {
  if (problems.length > 0) {
    throw new Error(
      `Invalid environment variables:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
  }
}

function readPublicEnv() {
  const problems: string[] = [];

  const supabaseUrl = readText(
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    problems,
  );
  const supabasePublishableKey = readText(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    problems,
  );

  if (supabaseUrl !== "" && !isBareProjectUrl(supabaseUrl)) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_URL must be just the project address, like https://abcd.supabase.co (no extra path)",
    );
  }
  if (supabasePublishableKey.startsWith("sb_secret_")) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contains a SECRET key. Use the publishable key here; the secret key must never be public",
    );
  }

  failIfProblems(problems);

  return { supabaseUrl, supabasePublishableKey } as const;
}

export const publicEnv = readPublicEnv();

/**
 * True when the public Supabase settings point at a project we can query.
 * A missing URL or key is not live. Hosts under the reserved `.invalid` TLD
 * are the CI placeholder: `next build` can run without a database.
 * A local Supabase URL (localhost, 127.0.0.1) is live.
 */
export function hasLivePublicSupabase(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
  if (url === "" || key === "") return false;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    return host !== "invalid" && !host.endsWith(".invalid");
  } catch {
    return false;
  }
}

export function getSecretKey(): string {
  const problems: string[] = [];

  const key = readText(
    "SUPABASE_SECRET_KEY",
    process.env.SUPABASE_SECRET_KEY,
    problems,
  );
  if (key.startsWith("sb_publishable_")) {
    problems.push(
      "SUPABASE_SECRET_KEY contains the publishable key. Use the secret key here",
    );
  }

  failIfProblems(problems);
  return key;
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";

  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== "");
}