type SecurityHeader = {
  key: string;
  value: string;
};

// Static CSP (no nonce). Nonces would force every page to render dynamically,
// which fights cacheComponents. Next and Tailwind need inline scripts and
// styles. unsafe-eval is only for React's dev overlay.
// upgrade-insecure-requests is omitted so `next dev` / `next start` on http
// still loads its own scripts.
export function contentSecurityPolicy(development: boolean): string {
  const scriptSrc = development
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://*.supabase.co",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(options?: { development?: boolean }): {
  source: string;
  headers: SecurityHeader[];
}[] {
  const development =
    options?.development ?? process.env.NODE_ENV === "development";

  return [
    {
      source: "/(.*)",
      headers: [
        {
          key: "Content-Security-Policy",
          value: contentSecurityPolicy(development),
        },
        {
          key: "Referrer-Policy",
          value: "strict-origin-when-cross-origin",
        },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        {
          key: "Permissions-Policy",
          value:
            "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
        },
        // Browsers ignore HSTS on plain http, so local `next dev` omits it.
        // `next build` runs with NODE_ENV=production and bakes this in.
        ...(development
          ? []
          : [
              {
                key: "Strict-Transport-Security",
                value: "max-age=63072000; includeSubDomains",
              },
            ]),
      ],
    },
  ];
}
