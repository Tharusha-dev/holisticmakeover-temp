"use client";

import { CATS } from "@/lib/academies";
import { DENTAL_GOALS, FIT_GOALS, LAUNCH_DATE, LEC_LOCATION_GROUPS, LOCATION_GROUPS, type LocationGroup, type Option } from "@/lib/site-config";
import { useSite } from "./SiteProvider";

const BOOKING_OPENS = "Tentative booking opens on " + LAUNCH_DATE + ".";

function Cell({ id, label, className, children }: { id: string; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={"fp-cell" + (className ? " " + className : "")}>
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function Input({ id, type = "text", ...rest }: { id: string; type?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "value" | "onChange">) {
  const { field, setField, dateMin } = useSite();
  return (
    <input
      type={type}
      id={id}
      value={field(id)}
      onChange={(e) => setField(id, e.target.value)}
      min={type === "date" ? dateMin : undefined}
      {...rest}
    />
  );
}

function Budget({ id }: { id: string }) {
  return <Input id={id} inputMode="numeric" placeholder="For example 150000" autoComplete="off" />;
}

/** Options may be plain labels (value = label) or [value, label] pairs. */
function Select({ id, options, groups }: { id: string; options: (string | Option)[]; groups?: LocationGroup[] }) {
  const { field, setField } = useSite();
  return (
    <select id={id} value={field(id)} onChange={(e) => setField(id, e.target.value)}>
      {options.map((o) => {
        const [v, l] = typeof o === "string" ? [o, o] : o;
        return (
          <option key={v} value={v}>
            {l}
          </option>
        );
      })}
      {groups?.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function Note({ id, className }: { id: string; className?: string }) {
  const { notes } = useSite();
  return (
    <div className={"fnote" + (className ? " " + className : "")} role="status">
      {notes[id] || ""}
    </div>
  );
}

/** Date, time and budget fields plus the tentative booking button, shown when a home tile opens the form. */
function BookingCells({ formId, prefix, locId }: { formId: string; prefix: string; locId: string }) {
  const { field, setNote } = useSite();
  return (
    <>
      <Cell id={prefix + "-date"} label="Preferred date" className="x-book">
        <Input id={prefix + "-date"} type="date" />
      </Cell>
      <Cell id={prefix + "-start"} label="Start time" className="x-book">
        <Input id={prefix + "-start"} type="time" />
      </Cell>
      <Cell id={prefix + "-end"} label="End time" className="x-book">
        <Input id={prefix + "-end"} type="time" />
      </Cell>
      <Cell id={prefix + "-budget"} label="Your budget (LKR)" className="x-book">
        <Budget id={prefix + "-budget"} />
      </Cell>
      <button
        type="button"
        className="fp-book x-book"
        onClick={() =>
          setNote(
            formId,
            !field(prefix + "-date") ? "Please choose your preferred date." : !field(locId) ? "Please choose your location." : BOOKING_OPENS,
          )
        }
      >
        Tentatively book
      </button>
      <Note id={formId} className="x-book" />
    </>
  );
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

export function AcademyForm() {
  const { field, setAcademy } = useSite();
  const one = (id: string) => (field(id) ? [field(id)] : []);
  return (
    <form
      className="filter-panel"
      id="heroForm"
      role="search"
      aria-label="Search training"
      onSubmit={(e) => {
        e.preventDefault();
        setAcademy({
          cat: one("hCat"),
          fmt: one("hFmt"),
          loc: field("hLoc"),
          q: field("hName").trim(),
          ptype: one("hPt"),
          lang: one("hLang"),
          level: one("hLv"),
          more: [],
        });
        scrollToId("directory");
      }}
    >
      <Cell id="hName" label="Search by name or topic" className="x-name">
        <Input id="hName" type="search" placeholder="For example, bridal makeup" />
      </Cell>
      <Cell id="hPt" label="Who teaches it">
        <Select id="hPt" options={[["", "Any provider"], "Academy", "Association", "Institute", "Organisation"]} />
      </Cell>
      <Cell id="hCat" label="What do you want to learn?">
        <Select id="hCat" options={[["", "Any skill"], ...CATS]} />
      </Cell>
      <Cell id="hFmt" label="Format">
        <Select id="hFmt" options={[["", "Any format"], "In person", "Online", "Hybrid"]} />
      </Cell>
      <Cell id="hLoc" label="Your location">
        <Select id="hLoc" options={[["", "Choose your location"]]} groups={LOCATION_GROUPS} />
      </Cell>
      <Cell id="hLang" label="Language" className="x-lang">
        <Select id="hLang" options={[["", "Any language"], "English", "Sinhala", "Tamil"]} />
      </Cell>
      <Cell id="hLv" label="Your level">
        <Select id="hLv" options={[["", "Any level"], "Beginner", "Intermediate", "Advanced"]} />
      </Cell>
      <BookingCells formId="heroForm" prefix="ac-b" locId="hLoc" />
      <button className="fp-go" type="submit">
        Search
      </button>
    </form>
  );
}

export function FitForm() {
  const { field } = useSite();
  return (
    <form
      className="filter-panel"
      id="fit-form"
      role="search"
      aria-label="Find a fitness trainer"
      onSubmit={(e) => {
        e.preventDefault();
        scrollToId("fit-directory");
      }}
    >
      <Cell id="fit-f-name" label="Search by name or keyword" className="x-name">
        <Input id="fit-f-name" type="search" placeholder="Trainer name or keyword" />
      </Cell>
      <Cell id="fit-f-spec" label="Specialty" className="x-spec">
        <Select
          id="fit-f-spec"
          options={[
            ["", "All specialties"],
            ["physical", "Physical fitness"],
            ["mental", "Mental fitness"],
            ["pt", "Personal training"],
            ["yoga", "Yoga"],
            ["pilates", "Pilates"],
            ["strength", "Strength and conditioning"],
            ["weightloss", "Weight loss coaching"],
            ["zumba", "Zumba and dance fitness"],
            ["boxing", "Boxing and martial arts"],
            ["swim", "Swimming"],
            ["nutrition", "Nutrition coaching"],
            ["sports", "Sports performance"],
            ["rehab", "Rehab and mobility"],
            ["natal", "Prenatal and postnatal"],
            ["seniors", "Seniors fitness"],
            ["meditation", "Meditation and mindfulness"],
            ["gym", "Gym and fitness centre"],
            ["skincare", "Skin care and beauty"],
            ["dental", "Dental care and whitening"],
          ]}
        />
      </Cell>
      <Cell id="fit-f-goal" label="Goal">
        <Select id="fit-f-goal" options={field("fit-f-spec") === "dental" ? DENTAL_GOALS : FIT_GOALS} />
      </Cell>
      <Cell id="fit-f-format" label="Session format" className="x-format">
        <Select
          id="fit-f-format"
          options={[
            ["", "Any format"],
            ["studio", "In person at a gym or studio"],
            ["home", "Home visit"],
            ["online", "Online live"],
            ["group", "Group class"],
          ]}
        />
      </Cell>
      <Cell id="fit-f-loc" label="Your location">
        <Select id="fit-f-loc" options={[["", "Choose your location"], ["online-any", "Online, any country"]]} groups={LOCATION_GROUPS} />
      </Cell>
      <Cell id="fit-f-lang" label="Preferred language" className="x-lang">
        <Select id="fit-f-lang" options={[["", "Any language"], "English", "Sinhala", "Tamil"]} />
      </Cell>
      <Cell id="fit-f-gender" label="Trainer preference" className="x-gender">
        <Select id="fit-f-gender" options={[["", "Any trainer"], ["f", "Female trainer"], ["m", "Male trainer"]]} />
      </Cell>
      <BookingCells formId="fit-form" prefix="fit-b" locId="fit-f-loc" />
      <button className="fp-go" type="submit">
        Search
      </button>
    </form>
  );
}

export function LecForm() {
  return (
    <form
      className="filter-panel"
      id="lec-form"
      role="search"
      aria-label="Find a coach"
      onSubmit={(e) => {
        e.preventDefault();
        scrollToId("lec-directory");
      }}
    >
      <Cell id="lec-f-name" label="Search by name or keyword" className="x-name">
        <Input id="lec-f-name" type="search" placeholder="Coach name or keyword" />
      </Cell>
      <Cell id="lec-f-subj" label="Subject">
        <Select
          id="lec-f-subj"
          options={[
            ["", "All subjects"],
            ["sing", "Singing and vocal training"],
            ["piano", "Piano and keyboard"],
            ["guitar", "Guitar"],
            ["violin", "Violin and string instruments"],
            ["drums", "Drums and percussion"],
            ["other", "Other instruments"],
            ["eloc", "Elocution and speech"],
            ["drama", "Drama and acting"],
            ["emcee", "Emceeing and compering"],
            ["speak", "Public speaking"],
          ]}
        />
      </Cell>
      <Cell id="lec-f-level" label="Level">
        <Select
          id="lec-f-level"
          options={[
            ["", "All levels"],
            ["beg", "Beginner"],
            ["int", "Intermediate"],
            ["adv", "Advanced"],
            ["exam", "Graded exam preparation"],
          ]}
        />
      </Cell>
      <Cell id="lec-f-class" label="Class type">
        <Select id="lec-f-class" options={[["", "Any class type"], ["individual", "Individual"], ["group", "Group"]]} />
      </Cell>
      <Cell id="lec-f-mode" label="Mode">
        <Select
          id="lec-f-mode"
          options={[
            ["", "Any mode"],
            ["person", "In person"],
            ["online", "Online live"],
            ["hybrid", "Hybrid (online and in person)"],
          ]}
        />
      </Cell>
      <Cell id="lec-f-loc" label="Your location">
        <Select id="lec-f-loc" options={[["", "Choose your location"], ["online-any", "Online, any country"]]} groups={LEC_LOCATION_GROUPS} />
      </Cell>
      <Cell id="lec-f-lang" label="Preferred language" className="x-lang">
        <Select id="lec-f-lang" options={[["", "Any language"], "English", "Sinhala", "Tamil"]} />
      </Cell>
      <Cell id="lec-f-gender" label="Coach preference" className="x-gender">
        <Select id="lec-f-gender" options={[["", "Any coach"], ["f", "Female coach"], ["m", "Male coach"]]} />
      </Cell>
      <BookingCells formId="lec-form" prefix="lec-b" locId="lec-f-loc" />
      <button className="fp-go" type="submit">
        Search
      </button>
    </form>
  );
}

/** The "Tentatively book" button on the vendor and venue searches. */
function EvpBook({ formId, prefix }: { formId: string; prefix: string }) {
  const { field, setNote } = useSite();
  return (
    <>
      <button
        type="button"
        className="fp-go"
        onClick={() =>
          setNote(
            formId,
            !field(prefix + "-date") ? "Please choose your event date." : !field(prefix + "-location") ? "Please choose your location." : BOOKING_OPENS,
          )
        }
      >
        Tentatively book
      </button>
      <Note id={formId} />
    </>
  );
}

export function EvpVendorForm() {
  const { evpTab } = useSite();
  return (
    <form
      className="filter-panel"
      id="evp-find"
      aria-labelledby="evp-tab-vendors"
      aria-label="Check availability of an event vendor"
      hidden={evpTab !== "vendors"}
      noValidate
      onSubmit={(e) => e.preventDefault()}
    >
      <Cell id="evp-vendor-name" label="Search by name" className="fp-wide x-name">
        <Input id="evp-vendor-name" type="search" placeholder="Vendor name" />
      </Cell>
      <Cell id="evp-vendor-type" label="Vendor type" className="x-type">
        <Select
          id="evp-vendor-type"
          options={[
            "All vendor types",
            "Band",
            "Soloist",
            "Disc Jockey",
            "Compere",
            "Dancer",
            "Photographer",
            "Videographer",
            "Makeup Artist",
            "Cake Artist",
            "Florist",
            "Caterer",
            "Sound and Lighting",
            "Bridal and Groom Wear",
            "Transport",
          ]}
        />
      </Cell>
      <Cell id="evp-event-date" label="Event date">
        <Input id="evp-event-date" type="date" />
      </Cell>
      <Cell id="evp-event-start" label="Start time">
        <Input id="evp-event-start" type="time" />
      </Cell>
      <Cell id="evp-event-end" label="End time">
        <Input id="evp-event-end" type="time" />
      </Cell>
      <Cell id="evp-event-location" label="Your location">
        <Select id="evp-event-location" options={[["", "Choose your location"]]} groups={LOCATION_GROUPS} />
      </Cell>
      <Cell id="evp-event-budget" label="Your budget (LKR)">
        <Budget id="evp-event-budget" />
      </Cell>
      <Cell id="evp-vendor-lang" label="Preferred language" className="x-lang">
        <Select id="evp-vendor-lang" options={["Any language", "English", "Sinhala", "Tamil"]} />
      </Cell>
      <EvpBook formId="evp-find" prefix="evp-event" />
    </form>
  );
}

export function EvpVenueForm() {
  const { evpTab } = useSite();
  return (
    <form
      className="filter-panel venue-panel"
      id="evp-find-venues"
      aria-labelledby="evp-tab-venues"
      aria-label="Check availability of an event venue"
      hidden={evpTab !== "venues"}
      noValidate
      onSubmit={(e) => e.preventDefault()}
    >
      <Cell id="evp-venue-name" label="Search by name" className="fp-wide x-name">
        <Input id="evp-venue-name" type="search" placeholder="Venue name" />
      </Cell>
      <Cell id="evp-venue-type" label="Venue type">
        <Select
          id="evp-venue-type"
          options={["All venue types", "Hotel", "Banquet hall", "Garden or lawn", "Beach venue", "Resort or villa", "Restaurant", "Community or church hall", "Other venues"]}
        />
      </Cell>
      <Cell id="evp-venue-capacity" label="Guest capacity">
        <Select
          id="evp-venue-capacity"
          options={["Any capacity", "Up to 50 guests", "51 to 100 guests", "101 to 200 guests", "201 to 400 guests", "401 to 800 guests", "Over 800 guests"]}
        />
      </Cell>
      <Cell id="evp-venue-setting" label="Setting">
        <Select id="evp-venue-setting" options={["Any setting", "Indoor", "Outdoor", "Indoor and outdoor"]} />
      </Cell>
      <Cell id="evp-venue-date" label="Event date">
        <Input id="evp-venue-date" type="date" />
      </Cell>
      <Cell id="evp-venue-start" label="Start time">
        <Input id="evp-venue-start" type="time" />
      </Cell>
      <Cell id="evp-venue-end" label="End time">
        <Input id="evp-venue-end" type="time" />
      </Cell>
      <Cell id="evp-venue-location" label="Your location">
        <Select id="evp-venue-location" options={[["", "Choose your location"]]} groups={LOCATION_GROUPS} />
      </Cell>
      <Cell id="evp-venue-budget" label="Your budget (LKR)">
        <Budget id="evp-venue-budget" />
      </Cell>
      <Cell id="evp-venue-catering" label="Catering">
        <Select id="evp-venue-catering" options={["Any catering option", "In-house catering", "Outside caterers allowed"]} />
      </Cell>
      <EvpBook formId="evp-find-venues" prefix="evp-venue" />
    </form>
  );
}

export const FORMS: Record<string, () => React.ReactElement> = {
  heroForm: AcademyForm,
  "fit-form": FitForm,
  "lec-form": LecForm,
  "evp-find": EvpVendorForm,
  "evp-find-venues": EvpVenueForm,
};

/** Renders a form in its space, unless the home pop-up is currently showing it. */
export function FormSlot({ id }: { id: keyof typeof FORMS }) {
  const { hub } = useSite();
  if (hub?.forms.includes(id)) return null;
  const F = FORMS[id];
  return <F />;
}
