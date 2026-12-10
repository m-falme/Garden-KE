import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DepositConsentLine, RequestConsentLine } from "@/components/legal-consent";
import { SiteFooter } from "@/components/site-footer";
import { LEGAL_NAV } from "@/lib/legal-nav";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => createElement("a", { href, className }, children),
}));

function markup(node: ReactNode): string {
  return renderToStaticMarkup(node);
}

describe("footer legal links", () => {
  it("links the three legal pages", () => {
    const html = markup(createElement(SiteFooter));

    expect(LEGAL_NAV.map((item) => item.href)).toEqual([
      "/terms",
      "/privacy",
      "/refunds",
    ]);
    for (const item of LEGAL_NAV) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.label);
    }
    expect(html).toContain("<footer");
    expect(html).toContain('aria-label="Legal"');
  });
});

describe("booking consent lines", () => {
  it("asks for agreement at the request, with no checkbox", () => {
    const html = markup(createElement(RequestConsentLine));

    expect(html).toContain("By sending a request you agree to the");
    expect(html).toContain('href="/terms"');
    expect(html).toContain("Terms");
    expect(html).toContain('href="/refunds"');
    expect(html).toContain("Refund Policy");
    expect(html).not.toContain("<input");
  });

  it("asks for agreement next to a deposit payment, with no checkbox", () => {
    const html = markup(createElement(DepositConsentLine));

    expect(html).toContain("By paying the deposit you agree to the");
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/refunds"');
    expect(html).not.toContain("<input");
  });
});
