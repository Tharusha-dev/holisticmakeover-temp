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
    start: hhmm,
    end: hhmmEnd,
    special_requirements: z.string().trim().max(2000, "Keep special requirements under 2,000 characters.").default(""),
    /** which tab the customer used; the tier is always decided on the server */
    returning: z.boolean().default(false),
    captcha: z.string().max(4096).default(""),
    source_search: z.record(z.string(), z.string()).optional(),
  })
  .refine((b) => b.end === "24:00" || b.end > b.start, { message: "The end time must be after the start time.", path: ["end"] });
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
