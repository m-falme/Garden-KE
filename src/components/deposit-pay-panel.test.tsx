import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DepositPayPanel } from "@/components/deposit-pay-panel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) =>
    createElement("a", { href }, children),
}));

vi.mock("@/app/actions/guest-deposit", () => ({
  payDepositAction: async () => ({ ok: false as const, error: "unavailable" }),
  pollDepositAction: async () => ({ ok: false as const, error: "unavailable" }),
}));

function panelText(failureReason: string | null): string {
  return renderToStaticMarkup(
    createElement(DepositPayPanel, {
      bookingId: "11111111-1111-4111-8111-111111111111",
      phase: "failed",
      depositKes: 12600,
      balanceKes: 29400,
      holdExpiresAt: "2099-01-01T00:00:00.000Z",
      phone: "0712345678",
      failureReason,
      refundReason: null,
    }),
  );
}

describe("deposit failure copy", () => {
  it("uses one neutral line and does not repeat the hold sentence", () => {
    const html = panelText("Your M-Pesa payment didn't go through.");
    expect(html).toContain("Your M-Pesa payment didn&#x27;t go through.");
    expect(html).toContain("You can try again while the hold lasts.");
    expect(html.match(/hold lasts/g)).toHaveLength(1);
    expect(html).not.toMatch(/balance was too low|insufficient|rejected the PIN|wrong PIN/i);
  });

  it("keeps cancel and timeout as short neutral lines", () => {
    expect(panelText("The M-Pesa request was cancelled.")).toContain(
      "The M-Pesa request was cancelled.",
    );
    expect(panelText("The M-Pesa prompt timed out.")).toContain(
      "The M-Pesa prompt timed out.",
    );
    expect(panelText("The M-Pesa prompt timed out.")).not.toMatch(/PIN was entered/);
  });
});
