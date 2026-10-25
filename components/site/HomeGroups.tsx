import { TILE_GROUPS, TILE_ICONS, TILES, type TileGroupKey } from "@/lib/site-config";

/** Home icon tiles. A tile opens the search pop-up for its type (SiteProvider); without script it links to the results. */
export default function HomeGroups() {
  const group = (c: TileGroupKey) => {
    const g = TILE_GROUPS[c];
    return (
      <section className={"group " + g.cls} data-cat={c} aria-label={g.name}>
        <a className="ghead" href={`/search/${g.category}`}>
          <span className="gname">{g.name}</span>
          <span className="gsub">{g.find}</span>
        </a>
        <div className="tiles">
          {TILES.filter((t) => t.group === c).map((t) => (
            <a key={t.k} className="tile" data-k={t.k} href={`/search/${g.category}?type=${t.typeKey}`}>
              <span className="ic">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: TILE_ICONS[t.k] }}
                />
              </span>
              <span>{t.label}</span>
            </a>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="groups" id="hm-groups">
      {group("events")}
      <div className="g-row2">
        {group("lifestyle")}
        {group("education")}
      </div>
    </div>
  );
}
