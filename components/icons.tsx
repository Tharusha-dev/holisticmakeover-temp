import type { IconName } from "@/lib/focus";

/** The holistic makeover mark (from the brand prototype). */
export function Mark() {
  return (
    <svg viewBox="275.36 65.76 150.24 90.24" width="47" height="28" aria-hidden="true">
      <rect x="275.36" y="84.03" width="27.36" height="71.97" fill="#4F46E5" />
      <rect x="275.36" y="68.83" width="27.36" height="15.2" fill="#FFC861" />
      <polygon points="302.72,84.03 332.19,65.76 332.19,107.46 302.72,116.22" fill="#4F46E5" />
      <polygon points="331.89,65.76 364.16,102.52 364.16,156 336.8,156 336.8,112.76 331.89,107.46" fill="#FF6452" />
      <polygon points="364.16,102.52 393.63,65.76 393.63,107.46 364.16,134.71" fill="#6A3CE0" />
      <polygon points="393.33,65.76 425.6,102.52 425.6,156 398.24,156 398.24,112.76 393.33,107.46" fill="#FF6452" />
    </svg>
  );
}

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
  smile: (
    <>
      <circle cx="16" cy="16" r="12" />
      <path d="M10.5 18.5c3 3.5 8 3.5 11 0M12 12.5v.5M20 12.5v.5" />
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
