/**
 * Sandbox OAuth check. Not part of CI.
 *
 * Loads .env.local via `npm run daraja:check`. Prints OK or FAIL and the
 * HTTP status. Never prints keys, secrets, tokens, or the response body.
 */
import { pathToFileURL } from "node:url";
import { readDarajaCredentials } from "../src/lib/daraja/config";

export function darajaCheckLine(ok: boolean, status: number | null): string {
  if (status === null) return ok ? "OK" : "FAIL (no HTTP response)";
  return `${ok ? "OK" : "FAIL"} (HTTP ${status})`;
}

async function main(): Promise<void> {
  const environment = process.env.DARAJA_ENV?.trim() || "sandbox";
  if (environment !== "sandbox") {
    console.error(darajaCheckLine(false, null));
    console.error("daraja:check only calls the sandbox.");
    process.exit(1);
  }

  let origin: string;
  let consumerKey: string;
  let consumerSecret: string;
  try {
    const credentials = readDarajaCredentials(process.env);
    origin = credentials.origin;
    consumerKey = credentials.consumerKey;
    consumerSecret = credentials.consumerSecret;
  } catch (error) {
    console.error(darajaCheckLine(false, null));
    console.error(error instanceof Error ? error.message : "Daraja is not configured.");
    process.exit(1);
  }

  const basic = Buffer.from(`${consumerKey}:${consumerSecret}`, "utf8").toString("base64");
  let response: Response;
  try {
    response = await fetch(`${origin}/oauth/v1/generate?grant_type=client_credentials`, {
      method: "GET",
      headers: {
        Authorization: `Basic ${basic}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    console.error(darajaCheckLine(false, null));
    console.error("M-Pesa could not be reached.");
    process.exit(1);
  }

  await response.body?.cancel();
  const line = darajaCheckLine(response.ok, response.status);
  if (!response.ok) {
    console.error(line);
    process.exit(1);
  }
  console.log(line);
}

const isDirectRun = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;
if (isDirectRun) {
  main().catch(() => {
    console.error(darajaCheckLine(false, null));
    console.error("Daraja check failed.");
    process.exit(1);
  });
}
