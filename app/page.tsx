import Footer from "@/components/site/Footer";
import Header from "@/components/site/Header";
import { HubModal, SignInModal } from "@/components/site/Modals";
import SiteProvider from "@/components/site/SiteProvider";
import SpaceBar from "@/components/site/SpaceBar";
import CoursesSpace from "@/components/spaces/CoursesSpace";
import EvpSpace from "@/components/spaces/EvpSpace";
import FitSpace from "@/components/spaces/FitSpace";
import HomeSpace from "@/components/spaces/HomeSpace";
import LecSpace from "@/components/spaces/LecSpace";
import Story from "@/components/spaces/Story";

export default function Home() {
  return (
    <SiteProvider>
      <Header />
      <main>
        <SpaceBar />
        <HomeSpace />
        <CoursesSpace />
        <FitSpace />
        <LecSpace />
        <EvpSpace />
        <Story />
      </main>
      <Footer />
      <HubModal />
      <SignInModal />
    </SiteProvider>
  );
}
