import type { Academy, AcademyFilters, FilterGroup } from "./types";

export const CATS = [
  "Emcee and compere",
  "Makeup artist",
  "Photographer",
  "Videographer",
  "Musician",
  "Soloist",
  "Band",
  "DJ",
  "Cake artist",
  "Florist",
  "Personal training",
  "Yoga and pilates",
  "Group fitness instruction",
  "Nutrition and wellness coaching",
  "Teaching and lecturing skills",
  "Online teaching and tutoring",
  "Exam and curriculum coaching",
  "Other event vendors",
];

export const FILTER_OPTIONS: Record<FilterGroup, string[]> = {
  cat: CATS,
  ptype: ["Academy", "Association", "Institute", "Organisation"],
  fmt: ["In person", "Online", "Hybrid"],
  level: ["Beginner", "Intermediate", "Advanced"],
  lang: ["English", "Sinhala", "Tamil", "Hindi", "Arabic", "Spanish", "French"],
  more: ["Verified trainers only"],
};

export const FILTER_GROUPS = Object.keys(FILTER_OPTIONS) as FilterGroup[];

/** City to country, for matching a chosen city against listings that only name a country. */
const LCITY: Record<string, string> = {
  Colombo: "Sri Lanka",
  Gampaha: "Sri Lanka",
  Negombo: "Sri Lanka",
  Kandy: "Sri Lanka",
  Bentota: "Sri Lanka",
  Hikkaduwa: "Sri Lanka",
  Beruwala: "Sri Lanka",
  Jaffna: "Sri Lanka",
  Trincomalee: "Sri Lanka",
  Melbourne: "Australia",
  Sydney: "Australia",
  London: "United Kingdom",
};

export const ACADEMIES: Academy[] = [
  { n: "Global Emcee Academy", p: "Academy", c: ["Emcee and compere"], f: "In person", loc: "United Kingdom", lv: ["Beginner", "Intermediate"], co: "Full course", lg: ["English"], v: 1, d: 12, s: "Stagecraft, voice control and wedding hosting" },
  { n: "Bridal Beauty Institute", p: "Institute", c: ["Makeup artist"], f: "In person", loc: "India", lv: ["Beginner", "Intermediate"], co: "Certification", lg: ["English", "Hindi"], v: 1, d: 40, s: "Bridal makeup and skin preparation" },
  { n: "Lens and Light Academy", p: "Academy", c: ["Photographer", "Videographer"], f: "Hybrid", loc: "United States", lv: ["Intermediate", "Advanced"], co: "Short workshop", lg: ["English", "Spanish"], v: 1, d: 9, s: "Wedding photography and cinematic video" },
  { n: "International DJ Educators Association", p: "Association", c: ["DJ"], f: "In person", loc: "United Arab Emirates", lv: ["Beginner"], co: "Short workshop", lg: ["English", "Arabic"], v: 1, d: 25, s: "Mixing basics and event readiness" },
  { n: "Voice and Stage Academy", p: "Academy", c: ["Soloist", "Musician"], f: "Online", loc: "Online, any country", lv: ["Beginner", "Intermediate", "Advanced"], co: "One-to-one mentoring", lg: ["English", "Sinhala"], v: 0, d: 3, s: "Live performance and microphone technique" },
  { n: "Sugar Craft Academy", p: "Academy", c: ["Cake artist"], f: "In person", loc: "Australia", lv: ["Beginner", "Intermediate"], co: "Full course", lg: ["English"], v: 1, d: 55, s: "Tiered wedding cakes and sugar flowers" },
  { n: "Petal and Stem Floral School", p: "Academy", c: ["Florist"], f: "In person", loc: "Canada", lv: ["Beginner"], co: "Certification", lg: ["English", "French"], v: 1, d: 18, s: "Event floral design and stage arrangements" },
  { n: "Live Band Association", p: "Association", c: ["Band", "Musician"], f: "Hybrid", loc: "Singapore", lv: ["Intermediate", "Advanced"], co: "Short workshop", lg: ["English"], v: 0, d: 30, s: "Stage presence and set building for bands" },
  { n: "Event Hosting Training Centre", p: "Academy", c: ["Emcee and compere", "Other event vendors"], f: "In person", loc: "Sri Lanka", lv: ["Beginner", "Intermediate"], co: "Full course", lg: ["Tamil", "Sinhala", "English"], v: 1, d: 21, s: "Hosting and event management in several languages" },
  { n: "Emcee Masterclass Institute", p: "Institute", c: ["Emcee and compere"], f: "Online", loc: "Online, any country", lv: ["Advanced"], co: "One-to-one mentoring", lg: ["English", "Spanish"], v: 1, d: 6, s: "Career growth and premium event hosting" },
  { n: "Free Makeup Basics Day", p: "Association", c: ["Makeup artist"], f: "In person", loc: "Sri Lanka", lv: ["Beginner"], co: "Short workshop", lg: ["Sinhala", "English"], v: 0, d: 45, s: "Introduction to professional makeup kits" },
  { n: "Fitness Instructor Academy", p: "Academy", c: ["Personal training", "Group fitness instruction"], f: "In person", loc: "Australia", lv: ["Beginner", "Intermediate"], co: "Certification", lg: ["English"], v: 1, d: 33, s: "Personal training certification and client programming" },
  { n: "Yoga Teachers Collective", p: "Association", c: ["Yoga and pilates"], f: "Hybrid", loc: "United Kingdom", lv: ["Beginner", "Intermediate", "Advanced"], co: "Full course", lg: ["English"], v: 1, d: 27, s: "Teacher training for yoga and mat pilates" },
  { n: "Nutrition Coaching Association", p: "Association", c: ["Nutrition and wellness coaching"], f: "Online", loc: "Online, any country", lv: ["Beginner"], co: "Certification", lg: ["English"], v: 1, d: 20, s: "Nutrition coaching basics for fitness trainers" },
  { n: "Tutor Skills Institute", p: "Institute", c: ["Teaching and lecturing skills", "Online teaching and tutoring"], f: "Online", loc: "Online, any country", lv: ["Beginner"], co: "Full course", lg: ["English", "Sinhala", "Tamil"], v: 1, d: 8, s: "Lesson planning, classroom management and teaching online" },
  { n: "University Teaching Network", p: "Organisation", c: ["Teaching and lecturing skills"], f: "In person", loc: "Sri Lanka", lv: ["Intermediate"], co: "Short workshop", lg: ["English", "Sinhala", "Tamil"], v: 1, d: 11, s: "Lecture delivery and assessment design for new lecturers" },
  { n: "Exam Coaching Academy", p: "Academy", c: ["Exam and curriculum coaching"], f: "In person", loc: "Sri Lanka", lv: ["Intermediate", "Advanced"], co: "Short workshop", lg: ["Sinhala", "English"], v: 0, d: 16, s: "Coaching students for O/L and A/L exams" },
  { n: "Event Videography Bootcamp", p: "Academy", c: ["Videographer", "Photographer"], f: "Online", loc: "Online, any country", lv: ["Beginner", "Intermediate"], co: "Full course", lg: ["English"], v: 0, d: 14, s: "Shooting, editing and delivering wedding films" },
];

export const EMPTY_FILTERS: AcademyFilters = { cat: [], ptype: [], fmt: [], level: [], lang: [], more: [], loc: "", q: "" };

/** Whether a listing passes the filters, optionally ignoring one group (used for option counts). */
export function matches(it: Academy, st: AcademyFilters, skip?: FilterGroup | "loc" | "q"): boolean {
  if (skip !== "cat" && st.cat.length && !it.c.some((x) => st.cat.includes(x))) return false;
  if (skip !== "ptype" && st.ptype.length && !st.ptype.includes(it.p)) return false;
  // Hybrid listings match every format filter
  if (skip !== "fmt" && st.fmt.length && !st.fmt.includes(it.f) && it.f !== "Hybrid") return false;
  if (skip !== "level" && st.level.length && !it.lv.some((x) => st.level.includes(x))) return false;
  if (skip !== "lang" && st.lang.length && !it.lg.some((x) => st.lang.includes(x))) return false;
  if (skip !== "more" && st.more.length && !it.v) return false;
  if (skip !== "loc" && st.loc && it.loc !== (LCITY[st.loc] || st.loc) && it.loc !== "Online" && it.loc !== st.loc) return false;
  if (skip !== "q" && st.q) {
    const h = (it.n + " " + it.s + " " + it.c.join(" ") + " " + it.p).toLowerCase();
    if (!h.includes(st.q.toLowerCase())) return false;
  }
  return true;
}

export function matchesOption(it: Academy, g: FilterGroup, o: string): boolean {
  switch (g) {
    case "cat":
      return it.c.includes(o);
    case "ptype":
      return it.p === o;
    case "fmt":
      return it.f === o;
    case "level":
      return it.lv.includes(o);
    case "lang":
      return it.lg.includes(o);
    case "more":
      return !!it.v;
  }
}
