import { FormSlot } from "@/components/site/forms";
import HowItWorks from "@/components/site/HowItWorks";
import ProfileDirectory from "@/components/site/ProfileDirectory";
import { Benefits, DirectoryBanner, HeroButtons, Notice, paidStandard, Pricing } from "@/components/site/sections";
import { Space } from "@/components/site/Visibility";

export default function FitSpace() {
  return (
    <Space k="fit" className="sp-fit">
      <section className="hero band" id="fit-find">
        <div className="wrap">
          <h1>
            Find event prep, <span className="mark">or list yours.</span>
          </h1>
          <p className="hero-sub">Physical fitness, mental fitness, skin care and dental care for event customers, planners and vendors getting ready for the big day.</p>
          <HeroButtons find={["#fit-directory", "I want to find event prep"]} list={["#fit-pricing", "I want to list my service"]} />
          <FormSlot id="fit-form" />
        </div>
      </section>

      <section className="section" id="fit-directory">
        <div className="wrap">
          <h2 className="sr-only">Trainers you will meet here</h2>
          <DirectoryBanner>These sample profiles show how listings will look. Real, verified trainers replace them after launch.</DirectoryBanner>
          <ProfileDirectory k="fit" />
        </div>
      </section>

      <HowItWorks
        id="fit-how"
        title="How Fitness Trainer Portal works for members and trainers"
        lead="Three steps to find and book a trainer, or three steps to list your own trainer profile."
        sides={[
          {
            id: "fit-s-learn",
            label: "For members",
            steps: [
              ["Tell us your goal and your area", "Choose a specialty, session format, location and language to see trainers who fit your goal and your week."],
              ["Compare real trainers", "Read verified profiles, certificates and languages before you decide."],
              ["Book your trainer directly", "Contact the trainer, agree a first session and pay the trainer directly, with no markup added to your price."],
            ],
          },
          {
            id: "fit-s-train",
            label: "For trainers",
            steps: [
              ["Showcase your profile", "List your specialties, certificates and languages, with a free bio link to share on your own social media."],
              ["Share your timetable", "Show your open slots and class times so members can see at a glance when you are free."],
              ["Get booked and grow your clients", "Members contact you directly, with no commission on what you earn, and you manage every enquiry in one place."],
            ],
          },
        ]}
      />

      <Benefits
        id="fit-trainers"
        eyebrow="For trainers"
        title="Everything a trainer needs to grow"
        lead="One profile that works for in person, home, group and online training."
        items={[
          ["Your own profile page", "Show your story, specialties and certificates in one place."],
          ["Timetable and open slots", "Post class times and free slots so members book what suits them."],
          ["Session packs", "Offer a single session or a pack, such as ten sessions."],
          ["Online sessions", "Reach members in any country, in English, Sinhala or Tamil."],
          ["Free link for your bio", "Share one link on Instagram, Facebook, TikTok and WhatsApp."],
          ["Enquiries in one place", "Manage every enquiry and booking without losing a message."],
        ]}
      />

      <Pricing
        id="fit-pricing"
        eyebrow="For trainers"
        title="Simple pricing to list your trainer profile"
        lead="Start small, or choose the plan with a video. No commission is taken from your sessions."
        founding="Special founding rate for the first 25 trainers."
        standard={paidStandard(["Your own dedicated trainer profile page", "No commission on what you earn", "Free link for your social media bio", "Booking management in one place"])}
        button={["#fit-pricing", "Become a Trainer"]}
        note={["Free for members.", "Fitness Trainer Portal does not charge anyone to search, compare or contact trainers."]}
      />

      <Notice
        id="fit-notice"
        title="Please read before you train"
        lead="Fitness Trainer Portal and eventvendors.lk only connect members with trainers."
        items={[
          ["We only connect you with a trainer", "Fitness Trainer Portal and eventvendors.lk do not employ, supervise or direct any trainer. We do not give training, medical or nutrition advice."],
          ["Get advice from your doctor first", "Speak to your doctor before you start any exercise programme, and follow the instructions your doctor gives you. Tell your trainer about any injury, illness or health condition."],
          ["Training is at your own risk", "Fitness Trainer Portal and eventvendors.lk accept no responsibility for any injury, loss or damage that happens before, during or after training."],
          ["Pay your trainer directly", "Agree the fee with your trainer and pay your trainer directly. Fitness Trainer Portal and eventvendors.lk do not take, hold or guarantee any payment."],
          ["The trainer is responsible", "Each trainer is responsible for their own training, advice, safety, insurance, fees and conduct, and for any claim that arises from their sessions."],
        ]}
      />
    </Space>
  );
}
