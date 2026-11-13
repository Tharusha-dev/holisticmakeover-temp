import { CheckIcon } from "@/components/icons";
import { profileUrl } from "@/lib/env";
import { imageUrl } from "@/lib/image-url";
import type { Database } from "@/lib/supabase/database.types";

export type ProviderRow = Database["public"]["Functions"]["search_vendors"]["Returns"][number];

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}

/**
 * One search result. The card links to NEXT_PUBLIC_PROFILE_URL (the provider's eventvendors.lk page by
 * default), carrying the date and location the customer chose.
 */
export default function ProviderCard({ row, query = "" }: { row: ProviderRow; query?: string }) {
  const img = imageUrl(row.profile_image_id, "thumbnail");
  const flash = row.flash_pct != null ? Number(row.flash_pct) : null;
  return (
    <a className="card" href={profileUrl(row.username, query)}>
      <div className="top">
        <div className="avatar">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" width={56} height={56} loading="lazy" />
          ) : (
            initials(row.display_name)
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h3>{row.display_name}</h3>
          <span className="tag">{row.type_name}</span>
        </div>
      </div>
      {row.highlights.length > 0 && (
        <div className="chips">
          {row.highlights.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
      )}
      {(row.locations.length > 0 || row.languages.length > 0) && (
        <div className="meta">
          {row.locations.length > 0 && (
            <span>
              <b>Serves:</b> {row.locations.join(", ")}
            </span>
          )}
          {row.languages.length > 0 && (
            <span>
              <b>Languages:</b> {row.languages.join(", ")}
            </span>
          )}
        </div>
      )}
      <div className="foot">
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {row.verified ? (
            <span className="pill ok">
              <CheckIcon />
              Verified
            </span>
          ) : (
            <span className="pill plain">Unverified</span>
          )}
          {flash != null && <span className="pill flash">Flash offer: {Math.round(flash * 10) / 10}% off</span>}
        </span>
        <span className="go">View on eventvendors.lk ↗</span>
      </div>
    </a>
  );
}
