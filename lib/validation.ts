import { z } from "zod";
import { OCCASIONS } from "./content";

/** Zod schemas shared by the forms and the server actions. */

const trimmed = (min: number, max: number, what: string) =>
  z.string().trim().min(min, `${what} is too short.`).max(max, `${what} is too long.`);

export const phoneSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^(\+?\d{9,15}|0\d{9})$/, "Enter a Sri Lankan or international phone number."));

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/\d/, "Include at least one number.");

export const signupDetailsSchema = z.object({
  name: trimmed(2, 120, "Name"),
  email: emailSchema,
  phone: phoneSchema,
});

/** PayHere asks for a billing address and city. No emoji or markup: its page rejects them. */
const billingText = (min: number, max: number, empty: string, what: string) =>
  z
    .string()
    .trim()
    .min(1, empty)
    .min(min, `${what} is too short.`)
    .max(max, `${what} is too long.`)
    .regex(/^[\p{L}\p{N}\s.,'/#&()-]+$/u, `${what}: use letters, numbers and simple punctuation only.`);

export const billingSchema = z.object({
  address: billingText(3, 200, "Enter your billing address.", "Address"),
  city: billingText(2, 80, "Enter your city.", "City"),
});

/** The billing details, or the first problem with each field (keyed billing_address / billing_city for the form). */
export function parseBilling(input: { address: string; city: string }) {
  const parsed = billingSchema.safeParse(input);
  if (parsed.success) return { billing: parsed.data };
  const fields: Record<string, string> = {};
  for (const i of parsed.error.issues) fields["billing_" + String(i.path[0])] ??= i.message;
  return { fields };
}
export type Billing = z.infer<typeof billingSchema>;

export const urlSchema = z
  .string()
  .trim()
  .max(300)
  .refine((s) => s === "" || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(s), "Enter a full link starting with https://");

export const profileSchema = z.object({
  display_name: trimmed(2, 120, "Display name").optional(),
  company_name: z.string().trim().max(160, "Keep the company name under 160 characters.").optional(),
  phone: phoneSchema.optional(),
  bio: z.string().trim().max(5000, "Keep the summary under 5,000 characters.").optional(),
  gender: z.enum(["", "female", "male"]).optional(),
  links: z.record(z.string(), urlSchema).optional(),
  /** a YouTube link as typed ('' removes the video); the action turns it into youtube_video_id */
  youtube: z.string().trim().max(300).optional(),
  /** venues: the details as typed (only the keys sent are saved); the action checks and converts them */
  venue: z
    .object({
      maxGuests: z.string().max(12),
      largestSqft: z.string().max(12),
      totalSqft: z.string().max(12),
      address: z.string().trim().max(300, "Keep the address under 300 characters."),
      builtYear: z.string().max(6),
      renovatedYear: z.string().max(6),
      parking: z.enum(["", "free", "paid", "street", "none"]),
      parkingSpaces: z.string().max(8),
      airportKm: z.string().max(6),
      gettingThere: z.string().trim().max(1000, "Keep “Getting there” under 1,000 characters."),
      policies: z.partialRecord(z.enum(["deposit", "cancellation", "music_cutoff", "outside_vendors", "alcohol"]), z.string().trim().max(500, "Keep each policy under 500 characters.")),
      faqs: z
        .array(z.object({ q: z.string().trim().max(200, "Keep each question under 200 characters."), a: z.string().trim().max(1000, "Keep each answer under 1,000 characters.") }))
        .max(15, "Add up to 15 questions."),
      seasons: z.array(z.enum(["", "peak", "shoulder", "off"])).length(12).nullable(),
    })
    .partial()
    .optional(),
  location_ids: z.array(z.number().int().positive()).max(40).optional(),
  language_ids: z.array(z.number().int().positive()).max(10).optional(),
  attrs: z.record(z.string(), z.array(z.string().regex(/^[a-z0-9_]+$/)).max(40)).optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

const hhmm = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, "Choose a time on the half hour.");
const hhmmEnd = z.string().regex(/^(([01]\d|2[0-3]):(00|30)|24:00)$/, "Choose a time on the half hour.");
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");

export const slotSchema = z.tuple([hhmm, hhmmEnd]).refine(([s, e]) => e === "24:00" || e > s, "The end must be after the start.");

export const bookingSchema = z
  .object({
    vendor_id: z.uuid(),
    customer_name: trimmed(2, 120, "Your name"),
    customer_email: emailSchema,
    customer_phone: phoneSchema,
    occasion: z.enum(OCCASIONS as [string, ...string[]], "Choose the occasion."),
    event_type: trimmed(2, 120, "Type of event"),
    location_id: z.coerce.number().int().positive("Choose the event location."),
    location_detail: z.string().trim().max(300, "Keep the venue or address under 300 characters.").default(""),
    date: dateSchema,
    /** venues: the last day of a multi-day event ("" = the same day) */
    end_date: z.union([dateSchema, z.literal("")]).default(""),
    start: hhmm,
    end: hhmmEnd,
    /** venues: the number of guests (required), as typed, and the event space wanted (optional) */
    guests: z.string().trim().max(7).default(""),
    space_id: z.union([z.uuid(), z.literal("")]).default(""),
    special_requirements: z.string().trim().max(2000, "Keep special requirements under 2,000 characters.").default(""),
    captcha: z.string().max(4096).default(""),
    source_search: z.record(z.string(), z.string()).optional(),
  })
  .refine((b) => (!!b.end_date && b.end_date > b.date) || b.end === "24:00" || b.end > b.start, { message: "The end time must be after the start time.", path: ["end"] })
  .refine((b) => !b.end_date || b.end_date >= b.date, { message: "The last day must be on or after the first day.", path: ["end_date"] });
export type BookingInput = z.input<typeof bookingSchema>;

/** First readable message from a failed parse. */
export function firstIssue(e: z.ZodError) {
  return e.issues[0]?.message ?? "Please check the form.";
}

/** Field → message map for inline errors. */
export function fieldIssues(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "_");
    out[k] ??= i.message;
  }
  return out;
}

/** Same as private.normalize_mobile() in the database: 077 123 4567 becomes +94771234567. */
export function normalizeMobile(p: string) {
  const d = p.replace(/[\s().-]/g, "");
  if (/^00\d{9,15}$/.test(d)) return "+" + d.slice(2);
  if (/^0\d{9}$/.test(d)) return "+94" + d.slice(1);
  if (/^94\d{9}$/.test(d)) return "+" + d;
  if (/^7\d{8}$/.test(d)) return "+94" + d;
  if (/^\+\d{9,15}$/.test(d)) return d;
  if (/^\d{9,15}$/.test(d)) return "+" + d;
  return d;
}

const optWhole = (max: number) => z.string().trim().max(12).refine((s) => s === "" || (/^\d+$/.test(s) && +s >= 1 && +s <= max), "Enter a whole number from 1, or leave it empty.");
const optDecimal = z.string().trim().max(10).refine((s) => s === "" || (/^\d+(\.\d)?$/.test(s) && +s > 0 && +s <= 10000), "Enter a number in feet, e.g. 12.5");

/** A venue's event space as typed in the dashboard. */
export const spaceSchema = z.object({
  name: trimmed(1, 120, "Name"),
  setting: z.enum(["indoor", "outdoor", "covered"]),
  areaSqft: optWhole(10000000),
  lengthFt: optDecimal,
  widthFt: optDecimal,
  ceilingFt: optDecimal,
  floorLevel: z.string().trim().max(60, "Keep the floor under 60 characters."),
  caps: z.partialRecord(z.enum(["theatre", "classroom", "banquet", "reception", "ushape", "boardroom", "cabaret"]), optWhole(100000)),
  tourUrl: z
    .string()
    .trim()
    .max(300)
    .refine((s) => s === "" || /^https:\/\/[^\s]+\.[^\s]+$/i.test(s), "Enter a full link starting with https://"),
});
export type SpaceInput = z.input<typeof spaceSchema>;
