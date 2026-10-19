import Footer from "@/components/site/Footer";
import HashLink from "@/components/site/HashLink";
import Logo from "@/components/site/Logo";
import "./legal.css";

/** Header and footer for standalone pages; links lead back into the home page spaces. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="nav" id="top">
        <div className="pill">
          <Logo href="/" />
          <nav className="links">
            <HashLink base="/" hash="#eventvendors">Event Vendor</HashLink>
          </nav>
          <div className="pill-right">
            <HashLink base="/" hash="#signin" className="login">
              Sign in
            </HashLink>
            <HashLink base="/" hash="#home-list" className="cta">
              List your service
            </HashLink>
          </div>
        </div>
        <div className="tag-strip">Find and Grow Talent in the Sri Lankan Event Industry</div>
      </header>
      <main>{children}</main>
      <Footer base="/" />
    </>
  );
}
