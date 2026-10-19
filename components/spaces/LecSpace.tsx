import { FormSlot } from "@/components/site/forms";
import HowItWorks from "@/components/site/HowItWorks";
import ProfileDirectory from "@/components/site/ProfileDirectory";
import { Benefits, DirectoryBanner, HeroButtons, Notice, paidStandard, Pricing } from "@/components/site/sections";
import { Space } from "@/components/site/Visibility";

export default function LecSpace() {
  return (
    <Space k="lec" className="sp-lec">
      <section className="hero band" id="lec-find">
        <div className="wrap">
          <h1>
            Find a coach, <span className="mark">become a coach.</span>
          </h1>
          <p className="hero-sub">Individuals offering classes, workshops and mentoring for event vendors and for those who wish to enter the event industry.</p>
          <HeroButtons find={["#lec-directory", "I want to find a coach"]} list={["#lec-pricing", "I want to be a coach"]} />
          <FormSlot id="lec-form" />
        </div>
      </section>

      <section className="section" id="lec-directory">
        <div className="wrap">
          <h2 className="sr-only">Coaches you will meet here</h2>
          <DirectoryBanner>These sample profiles show how listings will look. Real coaches replace them after launch.</DirectoryBanner>
          <ProfileDirectory k="lec" />
        </div>
      </section>

      <HowItWorks
        id="lec-how"
        title="How eventvendors.lk works for learners and coaches"
        lead="Three steps to find a coach, or three steps to list your own coach profile."
        sides={[
          {
            id: "lec-s-learn",
            label: "For learners",
            steps: [
              ["Tell us your subject and level", "Choose a subject, level, class type, mode and location to see coaches who fit your lessons."],
              ["Compare coaches", "Read profiles, qualifications, subjects and languages before you decide."],
              ["Contact your coach directly", "Agree a first lesson and pay the coach directly, with no markup added to your price."],
            ],
          },
          {
            id: "lec-s-train",
            label: "For coaches",
            steps: [
              ["Showcase your profile", "List your subjects, levels, qualifications and languages, with a free bio link to share on your own social media."],
              ["Share your timetable", "Show your open slots and group class times so learners can see at a glance when you are free."],
              ["Get enquiries and grow", "Learners contact you directly, with no commission on what you earn, and you manage every enquiry in one place."],
            ],
          },
        ]}
      />

      <Benefits
        id="lec-trainers"
        eyebrow="For coaches"
        title="Everything a coach needs to grow"
        lead="One profile that works for individual, group, online and hybrid classes."
        items={[
          ["Your own profile page", "Show your story, subjects, levels and qualifications in one place."],
          ["Timetable and open slots", "Post class times and free slots so learners book what suits them."],
          ["Individual and group classes", "Offer one to one lessons, group classes or a monthly course."],
          ["Online and hybrid lessons", "Teach learners in any country, online or in a mix of online and in person lessons."],
          ["Free link for your bio", "Share one link on Instagram, Facebook, TikTok and WhatsApp."],
          ["Enquiries in one place", "Manage every enquiry and booking without losing a message."],
        ]}
      />

      <Pricing
        id="lec-pricing"
        eyebrow="For coaches"
        title="Simple pricing to list your coach profile"
        lead="Start small, or choose the plan with a video. No commission is taken from your lessons."
        founding="Special founding rate for the first 25 coaches."
        standard={paidStandard(["Your own dedicated coach profile page", "No commission on what you earn", "Free link for your social media bio", "Class and enquiry management in one place"])}
        button={["#lec-pricing", "Become a Coach"]}
        note={["Free for learners.", "eventvendors.lk does not charge anyone to search, compare or contact coaches."]}
      />

      <Notice
        id="lec-notice"
        title="Please read before you book"
        lead="eventvendors.lk only connects learners with coaches."
        items={[
          ["We only connect you with a coach", "eventvendors.lk does not employ, supervise or direct any coach. We do not teach, and we do not set or check the content of any lesson."],
          ["Check your coach before you begin", "Meet or speak with your coach first, and ask to see their qualifications and experience. Learners under 18 should be accompanied or supervised by a parent or guardian."],
          ["No guarantee of results", "eventvendors.lk does not guarantee any grade, exam result or outcome, and accepts no responsibility for any loss or damage that arises from a lesson."],
          ["Pay your coach directly", "Agree the fee with your coach and pay your coach directly. eventvendors.lk does not take, hold or guarantee any payment."],
          ["The coach is responsible", "Each coach is responsible for their own teaching, qualifications, safety, fees and conduct, and for any claim that arises from their lessons."],
        ]}
      />
    </Space>
  );
}
