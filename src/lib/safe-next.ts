// Where to send someone after they sign in (user, 2026-12-02: a sign-up link emailed to a signed-out parent should
// land on the sign-up, not the home page). Only this site's own pages: a path, never another site. No imports.

export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  // "/x" yes; "//other.site", "/\other.site", "https://..." and anything with spaces or backslashes no
  if (!value.startsWith("/") || value.startsWith("//") || /[\s\\]/.test(value)) return null;
  return value;
}
