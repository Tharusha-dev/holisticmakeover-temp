import Image from "next/image";
import Link from "next/link";

/** Wordmark with light and dark variants; the stylesheet shows the one that suits the colour scheme. */
export default function Logo({ href }: { href: "#top" | "/" }) {
  const A = href === "/" ? Link : "a";
  return (
    <A className="logo" href={href} aria-label="eventvendors.lk home">
      <Image className="lk l" src="/brand/logo-light.svg" alt="eventvendors.lk" width={254} height={30} unoptimized preload />
      <Image className="lk d" src="/brand/logo-dark.svg" alt="eventvendors.lk" width={254} height={30} unoptimized preload />
      <span className="logo-co">by Mentspire</span>
      <span className="logo-tag">Find and Grow Talent in the Sri Lankan Event Industry</span>
    </A>
  );
}
