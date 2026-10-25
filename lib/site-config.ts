export const LAUNCH_DATE = "28 October 2026";

/**
 * Home page background video (10 to 20 s, 1920 px wide, under 5 MB). When the approved clip is
 * ready, put hero.webm, hero.mp4 and a still poster.jpg in public/hero/ and set this to
 * { webm: "/hero/hero.webm", mp4: "/hero/hero.mp4", poster: "/hero/poster.jpg" }.
 * While null, the hero keeps its colour background.
 */
export const HERO_VIDEO: { webm: string; mp4: string; poster: string } | null = null;

/** Inner SVG markup for each home tile icon (24x24, stroked). */
export const TILE_ICONS: Record<string, string> = {
  bands: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  soloists: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  djs: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  emcees: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
  coordinators: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10l1.5 1.5L13 9M9 15.5h6"/>',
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
  /** vendor_types.key in the database */
  typeKey: string;
};

export const TILES: Tile[] = [
  { group: "events", k: "bands", label: "Bands", typeKey: "band" },
  { group: "events", k: "soloists", label: "Soloists", typeKey: "soloist" },
  { group: "events", k: "djs", label: "DJs", typeKey: "dj" },
  { group: "events", k: "emcees", label: "Emcees", typeKey: "compere" },
  { group: "events", k: "coordinators", label: "Event coordinators", typeKey: "event_coordinator" },
  { group: "events", k: "dancers", label: "Dancers", typeKey: "dancer" },
  { group: "events", k: "photo", label: "Photography", typeKey: "photographer" },
  { group: "events", k: "video", label: "Videography", typeKey: "videographer" },
  { group: "events", k: "makeup", label: "Makeup artists", typeKey: "makeup_artist" },
  { group: "events", k: "cakes", label: "Cake artists", typeKey: "cake_artist" },
  { group: "events", k: "florists", label: "Florists", typeKey: "florist" },
  { group: "events", k: "caterers", label: "Caterers", typeKey: "caterer" },
  { group: "events", k: "sound", label: "Sound and lighting", typeKey: "sound_lighting" },
  { group: "events", k: "wear", label: "Wedding wear", typeKey: "bridal_wear" },
  { group: "events", k: "transport", label: "Transport", typeKey: "transport" },
  { group: "events", k: "venues", label: "Venues", typeKey: "venue" },
  { group: "lifestyle", k: "physical", label: "Physical fitness", typeKey: "physical_fitness" },
  { group: "lifestyle", k: "mental", label: "Mental fitness", typeKey: "mental_fitness" },
  { group: "lifestyle", k: "skin", label: "Skin care", typeKey: "skin_care" },
  { group: "lifestyle", k: "dental", label: "Dental care", typeKey: "dental_care" },
  { group: "education", k: "academies", label: "Academies", typeKey: "academy" },
  { group: "education", k: "coaches", label: "Coaches", typeKey: "coach" },
];

export const TILE_GROUPS: Record<TileGroupKey, { name: string; find: string; cls: string; category: string }> = {
  events: { name: "Event Services", find: "Find", cls: "ev", category: "event_services" },
  lifestyle: { name: "Event Prep", find: "Find", cls: "ls", category: "event_prep" },
  education: { name: "Vendor Support", find: "Learn", cls: "ed", category: "vendor_support" },
};
