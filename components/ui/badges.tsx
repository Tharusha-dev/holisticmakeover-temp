import { BOOKING_STATUS_LABELS, STATUS_LABELS } from "@/lib/content";
import { BadgeCheckIcon } from "@/components/site/icons";

/** Verified or Unverified, shown on search cards, profiles, the dashboard and the admin console. */
export function VerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="badge v">
      <BadgeCheckIcon />
      Verified
    </span>
  ) : (
    <span className="badge u">Unverified</span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={"badge s-" + status}>{STATUS_LABELS[status] ?? status}</span>;
}

export function BookingStatusBadge({ status }: { status: string }) {
  return <span className={"badge b-" + status}>{BOOKING_STATUS_LABELS[status] ?? status}</span>;
}

/** Initials for a vendor without a profile picture. */
export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}
