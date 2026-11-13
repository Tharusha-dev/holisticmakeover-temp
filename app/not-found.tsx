import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap nf">
      <p className="eyebrow">Page not found</p>
      <h1>We could not find that page</h1>
      <p className="lead">It may have moved. You can still search every provider.</p>
      <Link className="btn primary" href="/search">
        Find a provider
      </Link>
    </div>
  );
}
