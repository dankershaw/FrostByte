import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function parseAllowedEmbedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,]+/)
    .map((entry) => entry.trim())
    .filter((entry) => {
      if (!entry) return false;
      // Reject header-injection characters
      if (/[;\r\n]/.test(entry)) return false;
      // Allow explicit http(s) origins (including wildcard subdomains like https://*.example.com)
      return /^https?:\/\/[^\s/]+$/i.test(entry);
    });
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();

  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/settings" ||
    pathname.startsWith("/settings/")
  ) {
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    return response;
  }

  if (pathname === "/embed" || pathname.startsWith("/embed/")) {
    const allowedOrigins = parseAllowedEmbedOrigins(
      process.env.ALLOWED_EMBED_ORIGINS
    );
    const frameAncestors = ["'self'", ...allowedOrigins].join(" ");
    response.headers.set(
      "Content-Security-Policy",
      `frame-ancestors ${frameAncestors}`
    );
    if (allowedOrigins.length === 0) {
      response.headers.set("X-Frame-Options", "SAMEORIGIN");
    }
    return response;
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/settings/:path*", "/embed/:path*"],
};
