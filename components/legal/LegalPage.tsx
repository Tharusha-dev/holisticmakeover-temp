import Link from "next/link";

const DOCS: [href: string, label: string][] = [
  ["/terms", "Terms and Conditions"],
  ["/privacy-policy", "Privacy Policy"],
  ["/refund-policy", "Refund Policy"],
];

/** Shell for a legal document. The text is English only, so it is excluded from translation. */
export default function LegalPage({
  path,
  eyebrow,
  title,
  sub,
  children,
}: {
  path: string;
  eyebrow: string;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <section className="hero band legal-hero">
        <div className="wrap">
          <div className="legal-eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          {sub && <p className="hero-sub">{sub}</p>}
        </div>
      </section>
      <section className="legal">
        <div className="wrap">
          <nav className="legal-nav" aria-label="Legal documents">
            {DOCS.map(([href, label]) => (
              <Link key={href} href={href} aria-current={href === path ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <article className="legal-doc" data-notranslate lang="en">
            {children}
          </article>
        </div>
      </section>
    </>
  );
}
