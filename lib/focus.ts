/**
 * Presentation for the focus areas. The areas themselves are the Event Prep vendor types on
 * eventvendors.lk (keys below); an area added there still shows, with a generic icon and blurb.
 */

export type IconName = "body" | "mind" | "skin" | "smile" | "spark";

export const FOCUS: Record<string, { icon: IconName; blurb: string }> = {
  physical_fitness: { icon: "body", blurb: "Gyms, personal trainers, group classes, running clubs and nutritionists" },
  mental_fitness: { icon: "mind", blurb: "Yoga, meditation, breathwork and wellbeing coaches" },
  skin_care: { icon: "skin", blurb: "Estheticians, skin care clinics, spa and Ayurveda" },
  dental_care: { icon: "smile", blurb: "Cosmetic dentists, whitening and orthodontists" },
};

export function focusOf(key: string) {
  return FOCUS[key] ?? { icon: "spark" as const, blurb: "Providers who help you prepare for the day" };
}
