import { secretEquals, type DarajaEvent, parseDarajaCallback } from "@/lib/daraja/payload";

export const DARAJA_ACK = { ResultCode: 0, ResultDesc: "Accepted" } as const;

export async function handleDarajaCallback(input: {
  providedSecret: string;
  expectedSecret: string | null;
  payload: unknown;
  rateLimited: boolean;
  apply: (event: DarajaEvent) => Promise<void>;
}): Promise<{
  status: number;
  body: { ResultCode: number; ResultDesc: string } | null;
}> {
  if (
    !input.expectedSecret ||
    !secretEquals(input.providedSecret, input.expectedSecret)
  ) {
    return { status: 404, body: null };
  }
  if (input.rateLimited) return { status: 200, body: DARAJA_ACK };

  const event = parseDarajaCallback(input.payload);
  if (!event) return { status: 200, body: DARAJA_ACK };

  try {
    await input.apply(event);
  } catch {
    return { status: 500, body: { ResultCode: 1, ResultDesc: "Rejected" } };
  }
  return { status: 200, body: DARAJA_ACK };
}
