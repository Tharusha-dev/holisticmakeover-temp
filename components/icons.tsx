import type { IconName } from "@/lib/focus";

const PATHS: Record<IconName, React.ReactNode> = {
  body: <path d="M4 13v6M8 10v12M24 10v12M28 13v6M8 16h16" />,
  mind: (
    <>
      <circle cx="16" cy="7" r="3" />
      <path d="M5 26c4-2 7-6 11-6s7 4 11 6M10 20l6-6 6 6" />
    </>
  ),
  skin: (
    <>
      <path d="M16 4c5 6 8 10 8 14a8 8 0 0 1-16 0c0-4 3-8 8-14z" />
      <path d="M12.5 19a3.5 3.5 0 0 0 3.5 3.5" />
    </>
  ),
  hair: (
    <>
      <path d="M9 27V15a7 7 0 0 1 14 0v12" />
      <path d="M13 27v-9M19 27v-9M9 15c3 1 5-1 7-4 2 3 4 5 7 4" />
    </>
  ),
  smile: (
    <>
      <circle cx="16" cy="16" r="12" />
      <path d="M10.5 18.5c3 3.5 8 3.5 11 0M12 12.5v.5M20 12.5v.5" />
    </>
  ),
  learn: (
    <>
      <path d="M3 12l13-6 13 6-13 6z" />
      <path d="M8 15v6c0 2 4 4 8 4s8-2 8-4v-6M29 12v7" />
    </>
  ),
  coach: (
    <>
      <path d="M5 6h22v15H13l-6 5v-5H5z" />
      <path d="M11 12h10M11 16h6" />
    </>
  ),
  spark: <path d="M16 4v8M16 20v8M4 16h8M20 16h8M8 8l4 4M20 20l4 4M24 8l-4 4M12 20l-4 4" />,
};

export function FocusIcon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[name]}
      </g>
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
