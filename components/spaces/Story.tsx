import { ClosingSection } from "@/components/site/Visibility";

/** Sections shown under every space: the closing call to action (Academy and Event Prep only) and our story. */
export default function Story() {
  return (
    <>
      <ClosingSection>
        <div className="wrap">
          <div className="close-box">
            <h2>Looking for an event vendor, or ready to become one?</h2>
            <div className="btns">
              <a href="#eventvendors">Visit Event Vendors</a>
            </div>
          </div>
        </div>
      </ClosingSection>

      <section className="section soft" id="story">
        <div className="wrap story">
          <div className="eyebrow">Our story</div>
          <h2 className="title">Find and Grow Talent in the Sri Lankan Event Industry</h2>
          <p className="lead story-lead">
            Every great event begins with someone who once believed they could do it. The emcee who held a room of five hundred guests, the band that made the whole hall sing, the DJ who kept the dance floor alive until midnight, the makeup artist behind a bride&#39;s calm smile, the photographer and videographer who kept every memory, and the beautiful venue that held it all. Each of them began as a beginner who found a teacher.
          </p>
          <p className="story-conn">Mentspire exists to connect those people.</p>
          <div className="story-grid">
            <div className="story-card">
              <div className="story-n">1</div>
              <h3>Learn</h3>
              <p>Academies and coaches are where new vendors begin. They teach the craft, share their experience and send the next generation into the industry.</p>
            </div>
            <div className="story-card">
              <div className="story-n">2</div>
              <h3>Be found</h3>
              <p>The Event Vendor Portal is where bands, DJs, makeup artists, photographers, videographers and venues meet couples and planners, who book them directly.</p>
            </div>
            <div className="story-card">
              <div className="story-n">3</div>
              <h3>Stay at your best</h3>
              <p>Fitness trainers look after both sides. They help vendors stay fit to perform, and they help couples feel their best for the big day.</p>
            </div>
          </div>
          <p className="story-end">
            So the story is a circle. Someone learns, becomes a vendor, delights a couple and then inspires the next learner. Every part of eventvendors.lk exists to keep that circle turning.
          </p>
        </div>
      </section>
    </>
  );
}
