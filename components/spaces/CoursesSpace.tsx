import AcademyDirectory from "@/components/site/AcademyDirectory";
import { FormSlot } from "@/components/site/forms";
import HowItWorks from "@/components/site/HowItWorks";
import { Benefits, DirectoryBanner, HeroButtons, Notice, Pricing, Ticks } from "@/components/site/sections";
import { Space } from "@/components/site/Visibility";

export default function CoursesSpace() {
  return (
    <Space k="courses">
      <section className="hero band" id="find">
        <div className="wrap">
          <h1>
            Find an academy, <span className="mark">list your academy.</span>
          </h1>
          <p className="hero-sub">
            Academies, Associations, Institutes and Organisations offering courses, workshops and mentoring for event vendors and for those who wish to enter the event industry.
          </p>
          <HeroButtons find={["#directory", "I want to learn"]} list={["#trainers", "I want to list my academy"]} />
          <FormSlot id="heroForm" />
          <Ticks className="on-band" items={["No commission on bookings", "Free to search, always"]} />
        </div>
      </section>

      <section className="section" id="directory">
        <div className="wrap">
          <h2 className="sr-only">Find courses, workshops and academies for event vendors, fitness trainers, coaches, professionals and corporate employees</h2>
          <DirectoryBanner>
            Sample listings are shown so you can try the filters. Real academies, associations, institutes and organisations from around the world, whose work is solely courses, will appear here after they list their training.
          </DirectoryBanner>
          <AcademyDirectory />
        </div>
      </section>

      <HowItWorks
        id="how"
        title="How eventvendors.lk works for learners and academies"
        lead="Three simple steps, whichever side you are on."
        sides={[
          {
            id: "s-learn",
            label: "For learners",
            steps: [
              ["Choose your skill", "Pick what you want to learn, such as event hosting, makeup, photography, fitness coaching or teaching skills."],
              ["Compare academies", "Filter by who teaches, format, location, language and level, then compare real programmes side by side."],
              ["Enquire and enrol", "Contact the academy directly, ask your questions and book your place."],
            ],
          },
          {
            id: "s-train",
            label: "For academies",
            steps: [
              ["Create your listing", "Describe your training, who it is for and how it is taught."],
              ["Show your credentials", "Add your experience, certificates, sample work and upcoming start dates."],
              ["Get enquiries", "Learners who are ready to learn contact you directly."],
            ],
          },
        ]}
      />

      <section className="quote">
        <div className="quote-in">
          <div className="q">Every great event vendor, fitness trainer and coach was once a beginner who found the right coach.</div>
          <div className="qa">Find and Grow Talent in the Sri Lankan Event Industry</div>
        </div>
      </section>

      <Benefits
        id="trainers"
        eyebrow="For academies"
        title="Do you run courses for event vendors, fitness trainers, coaches, professionals or corporate employees?"
        lead="Academies, associations, institutes and organisations are welcome to list, provided their work is solely courses, workshops and mentoring for event vendors, fitness trainers, coaches, professionals and corporate employees."
        items={[
          ["Be found by serious learners", "Learners search by the exact skill they want to learn, so your listing reaches the right people."],
          ["Show what makes you different", "Share your format, level, language and start dates so learners know what to expect before they enquire."],
          ["Receive direct enquiries", "Learners contact you directly. There is no middleman between you and your next student."],
        ]}
      >
        <div className="center-cta">
          <a href="#pricing" className="btn-solid">
            List Your Academy
          </a>
        </div>
      </Benefits>

      <Pricing
        id="pricing"
        eyebrow="For academies"
        title="Simple pricing to list your training"
        lead="Start free with the Standard plan, or choose Premium with a video. No commission is taken from what you earn."
        founding="Founding rate on the Premium plan for the first 25 academies."
        standard={{
          price: (
            <>
              Free <span>for your first 6 months</span>
            </>
          ),
          per: "Sign up before 28 November 2026 to get your first 6 months free.",
          items: ["Your own dedicated academy profile page", "No commission on what you earn", "Free link for your social media bio", "Enquiries and bookings managed in one place"],
        }}
        button={["#trainers", "List Your Academy"]}
        note={["Free for learners and students.", "eventvendors.lk does not charge learners anything to search, compare or contact academies."]}
      />

      <Notice
        id="notice"
        title="Please read before you enrol"
        lead="eventvendors.lk only connects learners with academies, associations, institutes and organisations."
        items={[
          ["We only connect you with an academy", "eventvendors.lk does not employ, supervise or direct any academy, association, institute or organisation, and does not teach any course itself."],
          ["Check before you enrol", "Ask about the syllabus, fees, certificates and start dates, and confirm them in writing before you pay. Check that a certificate is recognised where you plan to use it."],
          ["No guarantee of results", "eventvendors.lk does not guarantee any skill, certificate, job, booking or income from any training, and accepts no responsibility for any loss or damage that arises from a course."],
          ["Pay the academy directly", "Agree the fee with the academy and pay it directly. eventvendors.lk does not take, hold or guarantee any training fee."],
          ["The academy is responsible", "Each academy, association, institute or organisation is responsible for its own courses, certificates, fees, refunds and conduct, and for any claim that arises from its training."],
        ]}
      />
    </Space>
  );
}
