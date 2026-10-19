"use client";

import { TILE_GROUPS, TILE_ICONS, TILES, type Tile, type TileGroupKey } from "@/lib/site-config";
import { useSite } from "./SiteProvider";

const FIND_HREF: Record<Tile["space"], string> = { evp: "#eventvendors", fit: "#fitness", courses: "#courses", lec: "#lecturers" };

/** Home icon tiles. In find mode a tile opens the search pop-up; in list mode it links to pricing. */
export default function HomeGroups() {
  const { homeMode } = useSite();
  const list = homeMode === "list";

  const group = (c: TileGroupKey) => {
    const g = TILE_GROUPS[c];
    return (
      <section className={"group " + g.cls} data-cat={c} aria-label={g.name}>
        <a className="ghead" href={list ? g.listHref : g.findHref}>
          <span className="gname">{g.name}</span>
          <span className="gsub">{list ? g.list : g.find}</span>
        </a>
        <div className="tiles">
          {TILES.filter((t) => t.group === c).map((t) => (
            <a key={t.k} className="tile" data-k={t.k} href={list ? t.listHref : FIND_HREF[t.space]}>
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
