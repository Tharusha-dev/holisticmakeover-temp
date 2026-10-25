/**
 * Vendor usernames: unique handles used in profile links (/v/<username>). The database enforces the
 * same pattern (private.is_valid_username) and uniqueness; these helpers give instant feedback.
 */

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/;

export const USERNAME_HELP = "3 to 30 characters: letters, numbers, dots, underscores and hyphens. Start and end with a letter or number.";

const RESERVED = new Set([
  "admin",
  "administrator",
  "api",
  "dashboard",
  "eventvendors",
  "eventvendorslk",
  "help",
  "mentspire",
  "root",
  "support",
  "system",
]);

/** Lowercase, without a leading "@" or surrounding spaces. */
export function normalizeUsername(s: string) {
  return s.trim().replace(/^@+/, "").toLowerCase();
}

/** A readable reason the username cannot be used, or null when the format is fine. */
export function usernameProblem(u: string): string | null {
  if (u.length < 3) return "Use at least 3 characters.";
  if (u.length > 30) return "Use at most 30 characters.";
  if (/[^a-z0-9._-]/.test(u)) return "Use only letters, numbers, dots (.), underscores (_) and hyphens (-).";
  if (!USERNAME_RE.test(u)) return "Start and end with a letter or number.";
  if (RESERVED.has(u)) return "That username is reserved.";
  return null;
}

/** A valid username made from a name, e.g. "Sunil's Band" -> "sunils.band". */
export function suggestUsername(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 30)
    .replace(/[._-]+$/g, "");
  if (base.length >= 3 && !RESERVED.has(base)) return base;
  return (base ? base + "." : "") + "vendor";
}
