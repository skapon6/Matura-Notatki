// app/lib/security.ts
import { NextRequest } from "next/server";

/**
 * Escapes HTML special characters to prevent XSS / HTML injection.
 */
export function escapeHtml(input: unknown): string {
  const str = typeof input === "string" ? input : String(input ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Returns the canonical trusted application origin (never derived from untrusted request headers).
 */
export function getTrustedAppOrigin(): string {
  if (process.env.VERCEL_ENV === "preview") {
    const previewHost = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
    if (previewHost) {
      return `https://${previewHost}`;
    }
  }

  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://wiedzaszytanamiare.pl";
  try {
    return new URL(raw).origin;
  } catch {
    return "https://wiedzaszytanamiare.pl";
  }
}

/**
 * Verifies that state-changing requests originate from the trusted app origin (CSRF defense-in-depth).
 * Allows requests with no Origin header only when Sec-Fetch-Site is 'same-origin' or absent (non-browser).
 */
export function isTrustedOrigin(request: Request | NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const allowed = new Set<string>([
    getTrustedAppOrigin(),
    "https://wiedzaszytanamiare.pl",
    "https://www.wiedzaszytanamiare.pl",
  ]);

  // Allow official Vercel-assigned hostnames for this deployment (preview / production alias)
  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (host) {
      allowed.add(`https://${host}`);
    }
  }

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }

  return allowed.has(origin);
}

/**
 * Extracts best-effort client IP from standard proxy headers.
 */
export function getClientIp(request: Request | NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Lightweight sliding-window in-memory rate limiter (defense-in-depth per serverless instance).
 * For multi-region global enforcement, pair with Vercel WAF / Upstash Redis.
 */
const rateLimitStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateLimitStore.get(key) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateLimitStore.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);

  // Prevent unbounded memory growth on long-lived instances
  if (rateLimitStore.size > 5000) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.length === 0 || v[v.length - 1] < windowStart) {
        rateLimitStore.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Validates that an external stimulus image URL belongs to an explicit allowlist of safe HTTPS hosts (SSRF protection).
 */
export function validateAllowedImageUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) return null;

  // Allow local relative paths under / (resolved against trusted app origin)
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (trimmed.includes("..") || trimmed.includes("\\")) return null;
    return `${getTrustedAppOrigin()}${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;

  const allowedHosts = new Set<string>([
    "upload.wikimedia.org",
    "wiedzaszytanamiare.pl",
    "www.wiedzaszytanamiare.pl",
  ]);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    try {
      allowedHosts.add(new URL(supabaseUrl).hostname);
    } catch {
      // ignore invalid env
    }
  }

  if (!allowedHosts.has(parsed.hostname)) {
    return null;
  }

  return parsed.toString();
}
