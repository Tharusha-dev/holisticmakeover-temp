import "server-only";

/**
 * Shared with eventvendors.lk (PARTNER_API_SECRET there too). This site's server sends it to
 * eventvendors.lk's /api/partner/* (booking requests, free times, member discount checks, analytics),
 * and eventvendors.lk sends it to /api/revalidate here when a provider changes.
 */
export const PARTNER_API_SECRET = process.env.PARTNER_API_SECRET ?? "";
