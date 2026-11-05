import type { NoticeContent } from "@/lib/content";

/**
 * Email templates (English, v1). Each takes typed data and returns subject, HTML and plain text.
 * Values are escaped by the html`` helper; raw() marks markup that is already safe.
 */

type Safe = { __html: string };
const raw = (s: string): Safe => ({ __html: s });

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function html(strings: TemplateStringsArray, ...values: unknown[]): Safe {
  let out = strings[0];
  values.forEach((v, i) => {
    const part = Array.isArray(v) ? v.map((x) => (isSafe(x) ? x.__html : esc(x))).join("") : isSafe(v) ? v.__html : esc(v);
    out += part + strings[i + 1];
  });
  return raw(out);
}

function isSafe(v: unknown): v is Safe {
  return !!v && typeof v === "object" && "__html" in v;
}

const INK = "#1E1B3A";
const SOFT = "#5E5A74";
const CORAL = "#E34A38";

function layout(title: string, body: Safe, footer = "eventvendors.lk, Find and Grow Talent in the Sri Lankan Event Industry. Powered by Mentspire.") {
  return html`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#FFF6F1;font-family:Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF6F1;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #eadfdc;border-radius:16px">
<tr><td style="padding:22px 28px;border-bottom:4px solid #4F46E5;font-size:20px;font-weight:800;color:#C93B2A">eventvendors.lk</td></tr>
<tr><td style="padding:24px 28px;font-size:15px;line-height:1.6">${body}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #eee;font-size:12px;color:${SOFT}">${footer}</td></tr>
</table></td></tr></table></body></html>`.__html;
}

const h1 = (t: string) => html`<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${INK}">${t}</h1>`;
const p = (t: unknown) => html`<p style="margin:0 0 12px">${t}</p>`;
const button = (href: string, label: string) =>
  html`<p style="margin:20px 0"><a href="${href}" style="display:inline-block;background:${CORAL};color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${label}</a></p>`;
const small = (t: unknown) => html`<p style="margin:12px 0 0;font-size:13px;color:${SOFT}">${t}</p>`;

function facts(rows: [string, unknown][]) {
  return html`<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin:8px 0 16px">${rows
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(
      ([k, v]) =>
        html`<tr><td style="padding:7px 10px 7px 0;border-bottom:1px solid #f0e8e6;color:${SOFT};font-size:13px;width:38%;vertical-align:top">${k}</td><td style="padding:7px 0;border-bottom:1px solid #f0e8e6;white-space:pre-wrap">${v}</td></tr>`,
    )}</table>`;
}

const text = (lines: (string | false | null | undefined)[]) => lines.filter((l) => l !== false && l != null).join("\n");

// ---------------------------------------------------------------------------

export type BookingEmail = {
  ref_no: string;
  vendor_name: string;
  vendor_type: string;
  category: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  occasion: string;
  event_type: string;
  location: string;
  location_detail: string;
  when: string;
  special_requirements: string;
  /** Silver or Gold */
  tier: string;
  /** "Returning client · 3rd booking with you", "Flash offer" */
  flags: string;
  /** for the vendor: "Discount due: 12% of your standard fee" */
  discount_due: string;
  /** for the customer: "12% (Gold)" */
  discount: string;
  received: string;
};

function bookingRows(b: BookingEmail, forCustomer = false): [string, unknown][] {
  return [
    ["Booking ID", b.ref_no],
    ["Customer", b.customer_name],
    ["Email", b.customer_email],
    ["Phone", b.customer_phone],
    ["Occasion", b.occasion],
    ["Type of event", b.event_type],
    ["Date and time", b.when],
    ["Location", b.location + (b.location_detail ? ", " + b.location_detail : "")],
    ["Special requirements", b.special_requirements || "None"],
    ...(forCustomer
      ? ([["Your discount", b.discount + (b.discount.startsWith("No") || b.discount.startsWith("Blackout") ? "" : " off the vendor's standard fee")]] as [string, unknown][])
      : ([
          ["Customer tier", b.tier],
          ["Flags", b.flags || "None"],
          ["Discount", b.discount_due],
        ] as [string, unknown][])),
    ["Received", b.received],
  ];
}

const bookingText = (b: BookingEmail, forCustomer = false) => bookingRows(b, forCustomer).map(([k, v]) => `${k}: ${v}`);

export type Templates = {
  booking_vendor: BookingEmail & { dashboard_url: string };
  booking_admin: BookingEmail & { admin_url: string };
  booking_customer: BookingEmail & { notice: NoticeContent; support_email: string };
  confirm_email: { name: string; url: string };
  password_reset: { url: string; by_admin: boolean };
  email_change: { url: string; new_email: string; current: boolean };
  payment_receipt: { name: string; amount: string; plan: string; period: string; reference: string; paid_on: string; method: string; video?: string; total?: string };
  expiry_reminder: { name: string; days: number; until: string; renew_url: string };
  admin_test: { sent_at: string };
  payment_alert: { order_id: string; what: string; admin_url: string };
  booking_confirm: BookingStep & { url: string; reminder: boolean; expires: string };
  booking_declined: BookingStep & { support_email: string };
  booking_verified: BookingStep & { to_vendor: boolean; dashboard_url: string };
  flash_invite: { name: string; offer: string; window: string; max_pct: string; join_by: string; url: string };
  admin_invite: { name: string; url: string; type: string };
};

/** The short summary used by the emails that follow a request (confirm, decline, verified). */
export type BookingStep = { ref_no: string; customer_name: string; vendor_name: string; when: string; location: string };

const stepRows = (b: BookingStep): [string, unknown][] => [
  ["Booking ID", b.ref_no],
  ["Vendor", b.vendor_name],
  ["Date and time", b.when],
  ["Location", b.location],
];

export type TemplateName = keyof Templates;

/** Emails that carry a sign-in link: sent once, never stored or retried. */
export const LINK_TEMPLATES: TemplateName[] = ["confirm_email", "password_reset", "email_change", "admin_invite"];

type Rendered = { subject: string; html: string; text: string };

export const TEMPLATES: { [K in TemplateName]: (d: Templates[K]) => Rendered } = {
  booking_vendor: (b) => ({
    subject: `New tentative booking request — ${b.ref_no}`,
    html: layout(
      "New tentative booking request",
      html`${h1("New tentative booking request")}${p(`Hello ${b.vendor_name}, ${b.customer_name} would like to book you. This is only a tentative request: nothing is confirmed or paid through eventvendors.lk.`)}${facts(bookingRows(b))}${p("Reply to this email or call the customer to agree the details. When the booking is agreed, set the request to Confirmed in your dashboard and enter your standard fee: we then ask the customer to confirm too. Block the time in your availability calendar so other customers see you are busy.")}${button(b.dashboard_url, "Open the request in your dashboard")}`,
    ),
    text: text([`New tentative booking request — ${b.ref_no}`, "", ...bookingText(b), "", "Open it in your dashboard: " + b.dashboard_url]),
  }),

  booking_admin: (b) => ({
    subject: `New booking request: ${b.vendor_name} — ${b.ref_no}`,
    html: layout(
      "New booking request",
      html`${h1(`New booking request for ${b.vendor_name}`)}${facts([["Vendor", b.vendor_name], ["Vendor type", `${b.vendor_type} (${b.category})`], ...bookingRows(b)])}${button(b.admin_url, "Open the vendor in the admin console")}`,
    ),
    text: text([`New booking request: ${b.vendor_name} — ${b.ref_no}`, `Vendor type: ${b.vendor_type} (${b.category})`, "", ...bookingText(b), "", "Vendor: " + b.admin_url]),
  }),

  booking_customer: (b) => ({
    subject: `Your tentative booking request to ${b.vendor_name} — ${b.ref_no}`,
    html: layout(
      "Your tentative booking request",
      html`${h1("We sent your request")}${p(`Thank you, ${b.customer_name}. Your tentative booking request has been sent to ${b.vendor_name}. The vendor will contact you directly to agree the details.`)}${p(html`Your Booking ID is <strong>${b.ref_no}</strong>. Keep this Booking ID: you will need it if you contact us about this booking.`)}${facts(bookingRows(b, true))}
<h2 style="font-size:17px;margin:20px 0 8px">${b.notice.title}</h2>${p(b.notice.lead)}${b.notice.items.map(([t, d]) => html`<p style="margin:0 0 10px"><strong>${t}.</strong> ${d}</p>`)}
${small(`Questions? Write to ${b.support_email}.`)}`,
    ),
    text: text([
      `Your tentative booking request to ${b.vendor_name} — ${b.ref_no}`,
      "",
      `The vendor will contact you directly to agree the details.`,
      `Your Booking ID is ${b.ref_no}. Keep this Booking ID.`,
      "",
      ...bookingText(b, true),
      "",
      b.notice.title,
      ...b.notice.items.map(([t, d]) => `- ${t}. ${d}`),
    ]),
  }),

  confirm_email: (d) => ({
    subject: "Confirm your email for eventvendors.lk",
    html: layout(
      "Confirm your email",
      html`${h1("Confirm your email")}${p(`Hello ${d.name}, thank you for listing on eventvendors.lk. Confirm your email address to open your dashboard and complete your profile.`)}${button(d.url, "Confirm my email")}${small("If you did not sign up, you can ignore this email.")}`,
    ),
    text: text(["Confirm your email for eventvendors.lk", "", d.url]),
  }),

  password_reset: (d) => ({
    subject: "Reset your eventvendors.lk password",
    html: layout(
      "Reset your password",
      html`${h1("Reset your password")}${p(d.by_admin ? "The eventvendors.lk admin sent you a link to set a new password." : "We received a request to reset your password.")}${button(d.url, "Choose a new password")}${small("The link works once and expires soon. If you did not ask for it, you can ignore this email.")}`,
    ),
    text: text(["Reset your eventvendors.lk password", "", d.url]),
  }),

  email_change: (d) => ({
    subject: "Confirm your new email for eventvendors.lk",
    html: layout(
      "Confirm your email change",
      html`${h1("Confirm your email change")}${p(d.current ? `Someone asked to change the email on your eventvendors.lk account to ${d.new_email}. Confirm it was you.` : `Confirm ${d.new_email} as the new email for your eventvendors.lk account.`)}${button(d.url, "Confirm the change")}${small("If you did not ask for this, ignore this email and your email stays the same.")}`,
    ),
    text: text(["Confirm your email change", "", d.url]),
  }),

  payment_receipt: (d) => ({
    subject: `Payment receipt — ${d.reference}`,
    html: layout(
      "Payment receipt",
      html`${h1("Payment receipt")}${p(`Hello ${d.name}, thank you. This is your receipt for eventvendors.lk.`)}${facts([
        ["Reference", d.reference],
        ...(d.plan ? ([["Plan", d.plan], ["Amount", d.amount], ["Listing period", d.period]] as [string, unknown][]) : []),
        ...(d.video ? ([["Profile video (one-time)", d.video]] as [string, unknown][]) : []),
        ...(d.total ? ([["Total", d.total]] as [string, unknown][]) : []),
        ["Paid on", d.paid_on],
        ["Method", d.method],
      ])}${d.video ? p("Our team will contact you to arrange your profile video. Transport to the filming location is charged separately.") : ""}${small("eventvendors.lk takes no commission from your bookings.")}`,
    ),
    text: text([
      "Payment receipt — " + d.reference,
      d.plan && `Plan: ${d.plan}`,
      d.plan && `Amount: ${d.amount}`,
      d.plan && `Period: ${d.period}`,
      d.video && `Profile video (one-time): ${d.video}`,
      d.total && `Total: ${d.total}`,
      `Paid on: ${d.paid_on}`,
    ]),
  }),

  expiry_reminder: (d) => ({
    subject: d.days <= 1 ? "Your eventvendors.lk listing ends tomorrow" : `Your eventvendors.lk listing ends in ${d.days} days`,
    html: layout(
      "Your listing is ending",
      html`${h1(d.days <= 1 ? "Your listing ends tomorrow" : `Your listing ends in ${d.days} days`)}${p(`Hello ${d.name}, your listing on eventvendors.lk is paid until ${d.until}. Renew it to keep appearing in search and receiving booking requests.`)}${button(d.renew_url, "Renew my listing")}`,
    ),
    text: text([`Your listing is paid until ${d.until}.`, "Renew: " + d.renew_url]),
  }),

  booking_confirm: (b) => ({
    subject: b.reminder ? `Reminder: please confirm your booking with ${b.vendor_name} — ${b.ref_no}` : `${b.vendor_name} confirmed your booking — ${b.ref_no}`,
    html: layout(
      "Confirm your booking",
      html`${h1(b.reminder ? "Please confirm your booking" : `${b.vendor_name} confirmed your booking`)}${p(`Hi ${b.customer_name},`)}${p(`${b.vendor_name} has confirmed your booking for ${b.when} in ${b.location}.`)}${p(html`Please confirm you booked. Your Booking ID is <strong>${b.ref_no}</strong>.`)}${facts(stepRows(b))}${button(b.url, "Confirm my booking")}${small(`No login needed. The link works once and expires on ${b.expires}.${b.reminder ? "" : " We send one reminder if you have not answered after a few days."}`)}`,
    ),
    text: text([
      b.reminder ? "Please confirm your booking" : `${b.vendor_name} confirmed your booking`,
      "",
      `${b.vendor_name} has confirmed your booking for ${b.when} in ${b.location}. Your Booking ID is ${b.ref_no}.`,
      "",
      "Confirm (or tell us you did not book): " + b.url,
      `The link works once and expires on ${b.expires}.`,
    ]),
  }),

  booking_declined: (b) => ({
    subject: `${b.vendor_name} cannot take your booking — ${b.ref_no}`,
    html: layout(
      "Booking request declined",
      html`${h1(`${b.vendor_name} cannot take your booking`)}${p(`Hi ${b.customer_name}, ${b.vendor_name} is not able to take your tentative booking request.`)}${facts(stepRows(b))}${p("You can search eventvendors.lk again for another vendor who is free at that time.")}${small(`Questions? Write to ${b.support_email}.`)}`,
    ),
    text: text([`${b.vendor_name} cannot take your booking (${b.ref_no}, ${b.when}).`, "Search eventvendors.lk again for another vendor who is free at that time."]),
  }),

  booking_verified: (b) => ({
    subject: `Booking verified — ${b.ref_no}`,
    html: layout(
      "Booking verified",
      html`${h1("Booking verified")}${p(
        b.to_vendor
          ? `Hello ${b.vendor_name}, ${b.customer_name} confirmed the booking, so it is now verified.`
          : `Hi ${b.customer_name}, thank you. Your booking with ${b.vendor_name} is now verified.`,
      )}${facts(b.to_vendor ? [["Customer", b.customer_name], ...stepRows(b)] : stepRows(b))}${b.to_vendor ? button(b.dashboard_url, "Open the booking") : p("Verified bookings count toward your eventvendors.lk member discount.")}`,
    ),
    text: text([`Booking verified — ${b.ref_no}`, `${b.vendor_name}, ${b.when}`, b.to_vendor ? b.dashboard_url : null]),
  }),

  flash_invite: (d) => ({
    subject: `You are invited: ${d.offer} (up to ${d.max_pct} off)`,
    html: layout(
      "Flash offer invitation",
      html`${h1(`You are invited: ${d.offer}`)}${p(`Hello ${d.name}, eventvendors.lk is running a flash offer for booking requests sent ${d.window}.`)}${p(`Join and choose your own discount, up to ${d.max_pct} of your standard fee, for every customer who sends a request during the offer. Joining is optional. Join by ${d.join_by}.`)}${button(d.url, "Join or skip")}${small("Your blackout dates still apply. Customers get your flash discount or their member discount, whichever is higher; the two never add together.")}`,
    ),
    text: text([`You are invited: ${d.offer}`, `Requests sent ${d.window}. Choose your discount, up to ${d.max_pct}. Join by ${d.join_by}.`, d.url]),
  }),

  admin_invite: (d) => ({
    subject: "Your eventvendors.lk listing is ready: set your password",
    html: layout(
      "Set your password",
      html`${h1("Your listing is ready")}${p(`Hello ${d.name}, the eventvendors.lk team has added you as a ${d.type}. Set your password to open your dashboard and complete your profile.`)}${button(d.url, "Set my password")}${small("The link works once and expires soon. If it has expired, ask the eventvendors.lk team for a new one.")}`,
    ),
    text: text(["Your eventvendors.lk listing is ready. Set your password:", d.url]),
  }),

  admin_test: (d) => ({
    subject: "Test email from eventvendors.lk",
    html: layout("Test email", html`${h1("Test email")}${p("This address receives booking request notifications from eventvendors.lk.")}${small("Sent " + d.sent_at)}`),
    text: "This address receives booking request notifications from eventvendors.lk. Sent " + d.sent_at,
  }),

  payment_alert: (d) => ({
    subject: `Payment needs a look — ${d.order_id}`,
    html: layout("Payment needs a look", html`${h1("Payment needs a look")}${facts([["Order", d.order_id]])}${p(d.what)}${button(d.admin_url, "Open payments")}`),
    text: text([`Payment needs a look — ${d.order_id}`, d.what, d.admin_url]),
  }),
};

export function renderEmail<K extends TemplateName>(name: K, data: Templates[K]): Rendered {
  return TEMPLATES[name](data);
}
