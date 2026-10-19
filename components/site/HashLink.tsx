import Link from "next/link";

/**
 * A link to a section of the home page. On the home page itself (base "") it is a plain hash link,
 * handled by SiteProvider; elsewhere it navigates to the home page with that hash.
 */
export default function HashLink({ base, hash, ...rest }: { base: "" | "/"; hash: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  if (!base) return <a href={hash} {...rest} />;
  return <Link href={base + hash} {...rest} />;
}
