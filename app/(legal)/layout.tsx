import Footer from "@/components/site/Footer";
import SiteHeader from "@/components/site/SiteHeader";
import "./legal.css";

/** Header and footer for standalone pages; links lead back into the home page. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <Footer base="/" />
    </>
  );
}
