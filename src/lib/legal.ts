/**
 * Business details for the legal pages. Nothing in here is invented:
 * empty values stay empty. Production refuses to render the pages until
 * every value is set. Any other environment shows a visible placeholder.
 *
 * The hosting region is a constant because it describes where this
 * Supabase project stores data. Change it if the project moves.
 */
export const LEGAL_LAST_UPDATED = "2026-12-10";

export const DATA_HOSTING = {
  provider: "Supabase",
  region: "eu-west-1",
  place: "European Union (Ireland)",
} as const;

export const LEGAL_FIELDS = {
  legalEntityName: "LEGAL_ENTITY_NAME",
  contactEmail: "LEGAL_CONTACT_EMAIL",
  physicalAddress: "LEGAL_PHYSICAL_ADDRESS",
  dataProtectionContact: "LEGAL_DATA_PROTECTION_CONTACT",
} as const;

export type LegalField = keyof typeof LEGAL_FIELDS;

export type LegalFieldValue = {
  envName: string;
  value: string;
  missing: boolean;
};

export type LegalIdentity = {
  fields: Record<LegalField, LegalFieldValue>;
  hasMissing: boolean;
};

type EnvSource = Record<string, string | undefined>;

export function legalPlaceholder(envName: string): string {
  return `[${envName} not set]`;
}

export function formatLegalUpdated(isoDate = LEGAL_LAST_UPDATED): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid legal date: ${isoDate}`);
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Read the four business details. `nodeEnv` of `production` throws when any
 * value is missing. Every other environment warns once and fills a placeholder
 * the page can highlight.
 */
export function readLegalIdentity(
  env: EnvSource = process.env,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  warn: (message: string) => void = console.warn,
): LegalIdentity {
  const missingNames: string[] = [];
  const fields = {} as LegalIdentity["fields"];

  for (const field of Object.keys(LEGAL_FIELDS) as LegalField[]) {
    const envName = LEGAL_FIELDS[field];
    const raw = env[envName]?.trim() ?? "";
    const missing = raw === "";
    if (missing) missingNames.push(envName);
    fields[field] = {
      envName,
      value: missing ? legalPlaceholder(envName) : raw,
      missing,
    };
  }

  if (missingNames.length > 0) {
    const listed = missingNames.join(", ");
    if (nodeEnv === "production") {
      throw new Error(
        `Legal pages cannot be served in production. Missing: ${listed}.`,
      );
    }
    warn(
      `Legal pages are missing ${listed}. A placeholder is shown. Set these before production.`,
    );
  }

  return { fields, hasMissing: missingNames.length > 0 };
}

export function isEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
