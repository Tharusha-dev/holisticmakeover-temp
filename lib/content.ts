// A copy of eventvendors.lk's lib/content.ts with the site name changed. Only the Event Prep notice, the occasions, event types and link fields are used here.
import type { CategoryKey } from "./catalog-types";

export type NoticeContent = { title: string; lead: string; items: [title: string, text: string][] };

/** "Please read before you book" notices from the original front end, by category (academies have their own). */
const EVENT_NOTICE: NoticeContent = {
  title: "Please read before you book",
  lead: "holistic makeover.lk only connects event planners with vendors.",
  items: [
    ["We only connect you with a vendor", "holistic makeover.lk does not employ, supervise or direct any vendor. We do not provide any event service ourselves."],
    ["Check your vendor before you book", "Look at the vendor's past work, ask for references and confirm every detail in writing, including the date, price, services and cancellation terms."],
    ["No guarantee of service", "holistic makeover.lk does not guarantee that any vendor will be available, or that any service will meet your expectations, and accepts no responsibility for any loss or damage that arises from an event."],
    ["Pay your vendor directly", "Agree the price with your vendor and pay your vendor directly, including any deposit. holistic makeover.lk does not take, hold or guarantee any booking payment."],
    ["The vendor is responsible", "Each vendor is responsible for their own services, contracts, cancellations, refunds, insurance and conduct, and for any claim that arises from their work."],
  ],
};

const PREP_NOTICE: NoticeContent = {
  title: "Please read before you train",
  lead: "holistic makeover.lk only connects members with trainers and providers.",
  items: [
    ["We only connect you with a provider", "holistic makeover.lk does not employ, supervise or direct any trainer or provider. We do not give training, medical or nutrition advice."],
    ["Get advice from your doctor first", "Speak to your doctor before you start any exercise programme, and follow the instructions your doctor gives you. Tell your trainer about any injury, illness or health condition."],
    ["Training is at your own risk", "holistic makeover.lk accepts no responsibility for any injury, loss or damage that happens before, during or after training."],
    ["Pay your provider directly", "Agree the fee with your provider and pay them directly. holistic makeover.lk does not take, hold or guarantee any payment."],
    ["The provider is responsible", "Each trainer or provider is responsible for their own training, advice, safety, insurance, fees and conduct, and for any claim that arises from their sessions."],
  ],
};

const COACH_NOTICE: NoticeContent = {
  title: "Please read before you book",
  lead: "holistic makeover.lk only connects learners with coaches.",
  items: [
    ["We only connect you with a coach", "holistic makeover.lk does not employ, supervise or direct any coach. We do not teach, and we do not set or check the content of any lesson."],
    ["Check your coach before you begin", "Meet or speak with your coach first, and ask to see their qualifications and experience. Learners under 18 should be accompanied or supervised by a parent or guardian."],
    ["No guarantee of results", "holistic makeover.lk does not guarantee any grade, exam result or outcome, and accepts no responsibility for any loss or damage that arises from a lesson."],
    ["Pay your coach directly", "Agree the fee with your coach and pay your coach directly. holistic makeover.lk does not take, hold or guarantee any payment."],
    ["The coach is responsible", "Each coach is responsible for their own teaching, qualifications, safety, fees and conduct, and for any claim that arises from their lessons."],
  ],
};

const ACADEMY_NOTICE: NoticeContent = {
  title: "Please read before you enrol",
  lead: "holistic makeover.lk only connects learners with academies, associations, institutes and organisations.",
  items: [
    ["We only connect you with an academy", "holistic makeover.lk does not employ, supervise or direct any academy, association, institute or organisation, and does not teach any course itself."],
    ["Check before you enrol", "Ask about the syllabus, fees, certificates and start dates, and confirm them in writing before you pay. Check that a certificate is recognised where you plan to use it."],
    ["No guarantee of results", "holistic makeover.lk does not guarantee any skill, certificate, job, booking or income from any training, and accepts no responsibility for any loss or damage that arises from a course."],
    ["Pay the academy directly", "Agree the fee with the academy and pay it directly. holistic makeover.lk does not take, hold or guarantee any training fee."],
    ["The academy is responsible", "Each academy, association, institute or organisation is responsible for its own courses, certificates, fees, refunds and conduct, and for any claim that arises from its training."],
  ],
};

export function noticeFor(category: CategoryKey, typeKey: string): NoticeContent {
  if (category === "event_prep") return PREP_NOTICE;
  if (category === "vendor_support") return typeKey === "academy" ? ACADEMY_NOTICE : COACH_NOTICE;
  return EVENT_NOTICE;
}

/** Booking form occasions (proposed list, section 7). */
export const OCCASIONS = [
  "Wedding",
  "Engagement",
  "Homecoming",
  "Birthday",
  "Anniversary",
  "Corporate event",
  "Concert or show",
  "Religious or cultural",
  "Other",
];

/** Suggested "type of event" values; the customer may also type their own. */
export function eventTypesFor(category: CategoryKey) {
  return category === "event_services"
    ? ["Reception", "Church ceremony", "Poruwa ceremony", "Homecoming", "Private party", "Corporate function", "Other"]
    : ["Session", "Class", "Course enquiry", "Other"];
}

/** Social and website links a vendor can add. */
export const LINK_FIELDS: [key: string, label: string, placeholder: string][] = [
  ["website", "Website", "https://"],
  ["facebook", "Facebook", "https://facebook.com/…"],
  ["instagram", "Instagram", "https://instagram.com/…"],
  ["youtube", "YouTube", "https://youtube.com/…"],
  ["tiktok", "TikTok", "https://tiktok.com/@…"],
];

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Payment pending",
  pending_email: "Email not confirmed",
  incomplete: "Profile incomplete",
  live: "Live",
  expired: "Listing expired",
  suspended: "Suspended",
};

export const STATUS_HELP: Record<string, string> = {
  pending_payment: "Your listing fee has not been paid yet.",
  pending_email: "Confirm your email address to go live.",
  incomplete: "Complete the items below and your profile goes live.",
  live: "Customers can find you and send booking requests.",
  expired: "Your listing period has ended. Renew it to be found again.",
  suspended: "The admin has hidden your profile. Contact support for help.",
};

export const CATEGORY_SLUG_HELP: Record<CategoryKey, string> = {
  event_services: "Bands, DJs, photographers, venues and every other event vendor.",
  event_prep: "Physical and mental fitness, skin care and dental care before the big day.",
  vendor_support: "Academies and coaches for event vendors and those who want to become one.",
};

/** vendor_types.key of Event Coordinator, the only type with a Company name. */
export const COORDINATOR = "event_coordinator";

/** Booking request lifecycle (phase 2). */
export const BOOKING_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  verified: "Verified",
  declined: "Declined",
  cancelled: "Cancelled",
  disputed: "Under review",
  unverified: "Not verified",
};

export const REVIEW_REASONS: Record<string, string> = {
  customer_no: "Customer tapped No",
  no_reply: "No reply in 14 days",
  shared_contact: "Same email or mobile as the vendor",
};
