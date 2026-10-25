import Footer from "@/components/site/Footer";
import SiteHeader from "@/components/site/SiteHeader";

/** Header and footer for search, profiles, sign-up and sign-in; links lead back into the home page. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <Footer base="/" />
    </>
  );
}
