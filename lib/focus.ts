/**
 * Presentation for the focus areas. The areas themselves are the Event Prep vendor types on
 * eventvendors.lk (keys below); an area added there still shows, with a generic icon and blurb.
 */

export type IconName = "body" | "mind" | "skin" | "hair" | "smile" | "learn" | "coach" | "spark";

export const FOCUS: Record<string, { icon: IconName; blurb: string; word?: string }> = {
  physical_fitness: { icon: "body", word: "Body", blurb: "Gyms, personal trainers, group classes, running clubs and nutritionists" },
  mental_fitness: { icon: "mind", word: "Mind", blurb: "Yoga, meditation, breathwork and wellbeing coaches" },
  skin_care: { icon: "skin", word: "Skin", blurb: "Estheticians, skin care clinics, spa and Ayurveda" },
  hair_care: { icon: "hair", word: "Hair", blurb: "Hair clinics, hair growth and scalp care" },
  dental_care: { icon: "smile", word: "Smile", blurb: "Cosmetic dentists, whitening and orthodontists" },
  academy: { icon: "learn", blurb: "Courses, workshops and certificates from academies, institutes and associations" },
  coach: { icon: "coach", blurb: "Singing, music, speech, drama and public speaking lessons" },
};

export function focusOf(key: string) {
  return FOCUS[key] ?? { icon: "spark" as const, blurb: "Providers who help you prepare for the day" };
}

/** "body, mind, skin, hair and smile": the areas on offer, in one phrase. */
export function focusWords(keys: string[]) {
  const words = keys.map((k) => FOCUS[k]?.word).filter((w): w is string => !!w);
  if (words.length < 2) return words.join("");
  const lower = words.map((w) => w.toLowerCase());
  return lower.slice(0, -1).join(", ") + " and " + lower.at(-1);
}
