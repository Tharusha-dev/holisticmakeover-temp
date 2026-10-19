export type SpaceKey = "home" | "courses" | "fit" | "lec" | "evp";

export type Lang = "en" | "si" | "ta";

/** An academy, association, institute or organisation listing on the Academy directory. */
export type Academy = {
  /** name */
  n: string;
  /** provider type */
  p: string;
  /** categories */
  c: string[];
  /** format */
  f: string;
  loc: string;
  /** levels */
  lv: string[];
  /** course type */
  co: string;
  /** languages */
  lg: string[];
  /** verified */
  v: 0 | 1;
  d: number;
  /** summary */
  s: string;
};

/** A sample trainer (Event Prep) or coach profile. */
export type Profile = {
  t: string;
  loc: string;
  /** space-separated filter attributes, keyed by filter */
  at: Record<string, string>;
  meta: [string, string][];
  vb: string;
};

export type FilterGroup = "cat" | "ptype" | "fmt" | "level" | "lang" | "more";

export type AcademyFilters = Record<FilterGroup, string[]> & { loc: string; q: string };
