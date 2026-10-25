import Footer from "@/components/site/Footer";
import { HubModal } from "@/components/site/Modals";
import SiteHeader from "@/components/site/SiteHeader";
import SiteProvider from "@/components/site/SiteProvider";
import HomeSpace from "@/components/spaces/HomeSpace";
import ListingPricing from "@/components/spaces/ListingPricing";
import Story from "@/components/spaces/Story";
import { getCatalog } from "@/lib/catalog";

/** Statically rendered: the option lists are cached and refreshed when the admin edits them. */
export default async function Home() {
  const catalog = await getCatalog();
  return (
    <SiteProvider catalog={catalog}>
      <SiteHeader />
      <main>
        <HomeSpace />
        <ListingPricing catalog={catalog} />
        <Story />
      </main>
      <Footer />
      <HubModal />
    </SiteProvider>
  );
}
