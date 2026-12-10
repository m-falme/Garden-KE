/** Africa/Nairobi is East Africa Time, UTC+3, with no daylight saving. */
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

/** YYYYMMDDHHmmss in Africa/Nairobi. */
export function nairobiTimestamp(now: Date): string {
  const shifted = new Date(now.getTime() + NAIROBI_OFFSET_MS);
  const year = String(shifted.getUTCFullYear());
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  const hour = String(shifted.getUTCHours()).padStart(2, "0");
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  const second = String(shifted.getUTCSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hour}${minute}${second}`;
}

/** Daraja password: base64(shortcode + passkey + timestamp). */
export function stkPassword(
  shortcode: string,
  passkey: string,
  timestamp: string,
): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`, "utf8").toString(
    "base64",
  );
}
