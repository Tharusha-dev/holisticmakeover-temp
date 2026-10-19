import type { SpaceKey } from "./types";

export const SPACES: SpaceKey[] = ["home", "courses", "fit", "lec", "evp"];

/** Space to the hash shown in the address bar. */
export const SPACE_HASH: Record<SpaceKey, string> = {
  home: "home",
  courses: "courses",
  fit: "fitness",
  lec: "lecturers",
  evp: "eventvendors",
};

/** Hash to space. */
export const HASH_SPACE: Record<string, SpaceKey> = {
  home: "home",
  courses: "courses",
  fitness: "fit",
  lecturers: "lec",
  eventvendors: "evp",
};

/** Header call to action for each space: [label, href]. */
export const HEADER_CTA: Record<SpaceKey, [string, string]> = {
  home: ["List your service", "#home-list"],
  courses: ["List Your Academy", "#trainers"],
  fit: ["Become a Provider", "#pricing"],
  lec: ["Become a Coach", "#pricing"],
  evp: ["Become a Vendor", "#pricing"],
};

export const LAUNCH_DATE = "28 October 2026";

export type LocationGroup = { label: string; options: string[] };

export const LOCATION_GROUPS: LocationGroup[] = [
  { label: "Sri Lanka", options: ["Colombo", "Gampaha", "Negombo", "Kandy", "Bentota", "Hikkaduwa", "Beruwala", "Jaffna", "Trincomalee"] },
  { label: "Australia", options: ["Melbourne", "Sydney"] },
  { label: "United Kingdom", options: ["London"] },
];

/** The coach search lists every Sri Lankan district. */
export const LEC_LOCATION_GROUPS: LocationGroup[] = [
  {
    label: "Sri Lanka",
    options: ["Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Bentota", "Beruwala", "Colombo", "Galle", "Gampaha", "Hambantota", "Hikkaduwa", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Negombo", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya"],
  },
  { label: "Australia", options: ["Melbourne", "Sydney"] },
  { label: "United Kingdom", options: ["London"] },
];

export type Option = [value: string, label: string];

export const FIT_GOALS: Option[] = [
  ["", "Any goal"],
  ["lose", "Lose weight"],
  ["strength", "Build strength"],
  ["flex", "Get flexible"],
  ["wedding", "Wedding fitness"],
  ["stress", "Reduce stress"],
  ["recover", "Recover from injury"],
  ["active50", "Stay active after 50"],
  ["sport", "Train for a sport"],
];

/** Goal list used when the specialty is Dental care. */
export const DENTAL_GOALS: Option[] = [
  ["", "Any goal"],
  ["whiten", "Teeth whitening"],
  ["gaps", "Close gaps between teeth"],
  ["fill", "Tooth fillings"],
  ["rootcanal", "Root canal (nerve filling)"],
  ["clean", "Scaling and polishing"],
  ["painfree", "Fix tooth pain before the big day"],
  ["veneers", "Veneers and smile makeover"],
  ["braces", "Braces and aligners"],
  ["crowns", "Crowns and bridges"],
  ["checkup", "Dental check-up"],
];

/** Inner SVG markup for each home tile icon (24x24, stroked). */
export const TILE_ICONS: Record<string, string> = {
  bands: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  soloists: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  djs: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  emcees: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
  dancers: '<circle cx="12" cy="5" r="2"/><path d="M12 7.5V13l-4 7M12 13l4 7M6.5 10.5L12 9l5.5 1.5"/>',
  photo: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  makeup: '<rect x="7" y="14" width="10" height="7" rx="1.5"/><path d="M9 14V9l6-4v9"/>',
  cakes: '<path d="M4 20h16v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0"/><path d="M12 12V8"/><path d="M12 5c.9.9.9 1.9 0 2.8-.9-.9-.9-1.9 0-2.8z"/>',
  florists: '<circle cx="12" cy="9" r="2.4"/><path d="M12 6.6C12 3 9 3 9 5.4M12 6.6c0-3.6 3-3.6 3-1.2M14.4 9c3.6 0 3.6 3 1.2 3M9.6 9c-3.6 0-3.6 3-1.2 3M12 11.4V21M12 16.5c-3 0-4-2-4-3.5"/>',
  caterers: '<path d="M3 17h18M5 17a7 7 0 0 1 14 0"/><path d="M12 10V7M10 7h4M3 20h18"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  wear: '<path d="M12 7a2 2 0 1 0-2-2M12 7v2L3 16a1.5 1.5 0 0 0 1 2.6h16a1.5 1.5 0 0 0 1-2.6L12 9"/>',
  transport: '<path d="M5 16v-5l2-5h10l2 5v5M3 16h18M7 19v-3M17 19v-3"/>',
  venues: '<path d="M3 21h18M5 21V10l7-6 7 6v11"/><path d="M9 21v-6h6v6"/>',
  physical: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  mental: '<circle cx="12" cy="5" r="2"/><path d="M12 7.5v5M12 9.5l-5 4M12 9.5l5 4"/><path d="M4 18c3-3.5 13-3.5 16 0-3 2.5-13 2.5-16 0z"/>',
  skin: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  dental: '<path d="M7 4c-2.5 0-4 2-4 4.5 0 2 1 3.5 1.5 5.5.6 2.5 1 6 2.5 6 1.3 0 1.2-3 2-4.5.5-1 1.5-1 2 0 .8 1.5.7 4.5 2 4.5 1.5 0 1.9-3.5 2.5-6 .5-2 1.5-3.5 1.5-5.5C20 6 18.5 4 16 4c-1.7 0-2.5.8-4 .8S8.7 4 7 4z"/>',
  academies: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
  coaches: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
};

export type TileGroupKey = "events" | "lifestyle" | "education";

export type Tile = {
  group: TileGroupKey;
  k: string;
  label: string;
  space: Exclude<SpaceKey, "home">;
  /** vendor type preselected in the vendor search */
  vendorType?: string;
  /** specialty preselected in the event prep search */
  spec?: string;
  /** where the tile links in "list yours" mode */
  listHref: string;
};

const EL = "#evp-pricing";

export const TILES: Tile[] = [
  { group: "events", k: "bands", label: "Bands", space: "evp", vendorType: "Band", listHref: EL },
  { group: "events", k: "soloists", label: "Soloists", space: "evp", vendorType: "Soloist", listHref: EL },
  { group: "events", k: "djs", label: "DJs", space: "evp", vendorType: "Disc Jockey", listHref: EL },
  { group: "events", k: "emcees", label: "Emcees", space: "evp", vendorType: "Compere", listHref: EL },
  { group: "events", k: "dancers", label: "Dancers", space: "evp", vendorType: "Dancer", listHref: EL },
  { group: "events", k: "photo", label: "Photography", space: "evp", vendorType: "Photographer", listHref: EL },
  { group: "events", k: "video", label: "Videography", space: "evp", vendorType: "Videographer", listHref: EL },
  { group: "events", k: "makeup", label: "Makeup artists", space: "evp", vendorType: "Makeup Artist", listHref: EL },
  { group: "events", k: "cakes", label: "Cake artists", space: "evp", vendorType: "Cake Artist", listHref: EL },
  { group: "events", k: "florists", label: "Florists", space: "evp", vendorType: "Florist", listHref: EL },
  { group: "events", k: "caterers", label: "Caterers", space: "evp", vendorType: "Caterer", listHref: EL },
  { group: "events", k: "sound", label: "Sound and lighting", space: "evp", vendorType: "Sound and Lighting", listHref: EL },
  { group: "events", k: "wear", label: "Wedding wear", space: "evp", vendorType: "Bridal and Groom Wear", listHref: EL },
  { group: "events", k: "transport", label: "Transport", space: "evp", vendorType: "Transport", listHref: EL },
  { group: "events", k: "venues", label: "Venues", space: "evp", listHref: EL },
  { group: "lifestyle", k: "physical", label: "Physical fitness", space: "fit", spec: "physical", listHref: "#fit-pricing" },
  { group: "lifestyle", k: "mental", label: "Mental fitness", space: "fit", spec: "mental", listHref: "#fit-pricing" },
  { group: "lifestyle", k: "skin", label: "Skin care", space: "fit", spec: "skincare", listHref: "#fit-pricing" },
  { group: "lifestyle", k: "dental", label: "Dental care", space: "fit", spec: "dental", listHref: "#fit-pricing" },
  { group: "education", k: "academies", label: "Academies", space: "courses", listHref: "#trainers" },
  { group: "education", k: "coaches", label: "Coaches", space: "lec", listHref: "#lec-pricing" },
];

export const TILE_GROUPS: Record<TileGroupKey, { name: string; find: string; list: string; findHref: string; listHref: string; cls: string }> = {
  events: { name: "Event Services", find: "Find", list: "List yours", findHref: "#eventvendors", listHref: EL, cls: "ev" },
  lifestyle: { name: "Event Prep", find: "Find", list: "List yours", findHref: "#fitness", listHref: "#fit-pricing", cls: "ls" },
  education: { name: "Vendor Support", find: "Learn", list: "Teach", findHref: "#courses", listHref: "#trainers", cls: "ed" },
};

/** Forms that a home tile opens in the pop-up, by space. */
export const HUB_FORMS: Record<Exclude<SpaceKey, "home">, string> = {
  evp: "evp-find",
  fit: "fit-form",
  courses: "heroForm",
  lec: "lec-form",
};
