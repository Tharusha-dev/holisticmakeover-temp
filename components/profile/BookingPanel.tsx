"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { checkMembership, getFreeWindows, logBookClick, submitBookingRequest, type Membership } from "@/app/actions/public";
import { CloseIcon } from "@/components/icons";
import { Field } from "@/components/ui/form";
import LocationPicker from "@/components/ui/LocationPicker";
import Turnstile from "@/components/ui/Turnstile";
import type { Location } from "@/lib/catalog-types";
import { OCCASIONS } from "@/lib/content";
import { pct } from "@/lib/discount-labels";
import { TURNSTILE_SITE_KEY } from "@/lib/env";
import { addDays, addMonths, colomboTime, colomboToday, formatDate, isDate, minutes } from "@/lib/time";
import { endOptions, endsFromMidnight, isFullDay, lastDayOptions, MAX_EVENT_DAYS, startOptions, startsToMidnight, type Windows } from "@/lib/windows";
import DatePicker, { type DayState } from "./DatePicker";
import DayTimePicker from "./DayTimePicker";

type Props = {
  vendorId: string;
  vendorName: string;
  categoryId: number;
  disabled?: boolean;
  eventTypes: string[];
  locations: Location[];
  prefill: { date: string; start: string; end: string; loc: string; to: string; guests: string; space: string };
  /** venues: a multi-day event, the guests, and the event space wanted (optional) */
  venue: { maxGuests: number | null; spaces: { id: string; name: string; max: number }[] } | null;
  /** the vendor's blackout dates (no discount on these days) */
  blackouts: { start_date: string; end_date: string; reason: string | null }[];
};

/** Every day covered by the blackout ranges. */
function blackoutDays(list: Props["blackouts"]) {
  const out = new Set<string>();
  for (const b of list) for (let d = b.start_date; d <= b.end_date; d = addDays(d, 1)) out.add(d);
  return out;
}

/** The profile's booking card. "Send a free booking request" opens the section 7 form in a pop-up. */
export default function BookingPanel(props: Props) {
  const { vendorId, vendorName, categoryId, disabled } = props;
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <>
      <div className="panel" id="book">
        {done ? (
          <>
            <h2>Request sent</h2>
            <p className="muted">
              {vendorName} will contact you directly. Your Booking ID is <strong>{done}</strong>; we emailed you a copy.
            </p>
          </>
        ) : (
          <>
            <h2>Check availability</h2>
            <p className="muted">Pick a date and time {vendorName} is free and send a tentative booking request. It is free and does not commit you to anything.</p>
          </>
        )}
        <button
          ref={opener}
          type="button"
          className={done ? "btn-s btn-block" : "btn-p btn-block"}
          disabled={disabled}
          aria-haspopup="dialog"
          onClick={() => {
            setDone(null);
            setOpen(true);
            logBookClick(vendorId, categoryId).catch(() => {});
          }}
        >
          {done ? "Send another request" : "Send a free booking request"}
        </button>
        {!done && !disabled && <p className="small muted book-note">No account needed. The vendor confirms the fee with you.</p>}
        {disabled && <p className="small muted">Booking requests open when the profile is live.</p>}
      </div>

      {/* portalled to <body>: the sticky sidebar is its own stacking context, which kept the pop-up under the site header */}
      {open &&
        createPortal(
          <div className="hmo" onClick={(e) => e.target === e.currentTarget && close()}>
            <div className="hsheet book-sheet" role="dialog" aria-modal="true" aria-labelledby="bk-t">
              <div className="hhead">
                <h2 id="bk-t">{done ? "Request sent" : `Request a tentative booking with ${vendorName}`}</h2>
                <button type="button" className="hx" aria-label="Close" onClick={close}>
                  <CloseIcon />
                </button>
              </div>
              {done ? (
                <Confirmation vendorName={vendorName} refNo={done} onClose={close} />
              ) : (
                <BookingForm {...props} onDone={setDone} />
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function Confirmation({ vendorName, refNo, onClose }: { vendorName: string; refNo: string; onClose: () => void }) {
  return (
    <div className="stack" role="status" style={{ marginTop: 12 }}>
      <p className="mt0">
        Your tentative booking request has been sent to {vendorName}, and we emailed you a copy. The vendor will contact you directly to agree the details.
      </p>
      <div>
        <div className="small muted" style={{ marginBottom: 6 }}>
          Your Booking ID
        </div>
        <div className="ref-box">{refNo}</div>
        <p className="small mt0" style={{ marginTop: 8 }}>
          Keep this Booking ID. When {vendorName} confirms the booking, we email you to confirm it too.
        </p>
      </div>
      <p className="small muted mt0">Nothing is confirmed or paid through holistic makeover.lk. Please read the notice on the profile page before you book.</p>
      <div>
        <button type="button" className="btn-p" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function BookingForm({ vendorId, vendorName, eventTypes, locations, prefill, blackouts, venue, onDone }: Props & { onDone: (ref: string) => void }) {
  const today = useMemo(() => colomboToday(), []);
  const blackout = useMemo(() => blackoutDays(blackouts), [blackouts]);
  const [month, setMonth] = useState((isDate(prefill.date) && prefill.date >= today ? prefill.date : today).slice(0, 7));
  const [windows, setWindows] = useState<Record<string, Windows>>({});
  const [loading, setLoading] = useState(true);
  const [horizon, setHorizon] = useState(addMonths(today, 24));
  const [f, setF] = useState({
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    occasion: "",
    event_type_choice: "",
    event_type_other: "",
    location_id: locations.some((l) => String(l.id) === prefill.loc) ? prefill.loc : "",
    location_detail: "",
    date: "",
    /** venues: the last day ("" = the same day) */
    end_date: "",
    start: "",
    end: "",
    guests: venue && /^\d+$/.test(prefill.guests) ? prefill.guests : "",
    space_id: venue?.spaces.some((x) => x.id === prefill.space) ? prefill.space : "",
    special_requirements: "",
  });
  const [captcha, setCaptcha] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const prefilled = useRef(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const loadMonth = useCallback(
    async (m: string) => {
      setLoading(true);
      const r = await getFreeWindows(vendorId, m);
      if (r.ok && r.data) {
        setHorizon(r.data.horizon);
        setWindows((w) => ({ ...w, ...Object.fromEntries(r.data!.days.map((d) => [d.day, d.free])) }));
      }
      setLoading(false);
    },
    [vendorId],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMonth(month);
  }, [month, loadMonth]);

  const nowMinutes = minutes(colomboTime(new Date().toISOString()));
  const earliestOn = (d: string) => (d === today ? nowMinutes + 1 : 0);

  // venues: the days a multi-day event can run to (needs the following month's windows near a month end)
  const lastDays = venue && f.date ? lastDayOptions(f.date, windows, earliestOn(f.date), (d) => addDays(d, 1), horizon) : [];
  const multiDay = !!venue && !!f.end_date && f.end_date > f.date;
  useEffect(() => {
    if (!venue || !f.date) return;
    const next = addDays(f.date, MAX_EVENT_DAYS - 1).slice(0, 7);
    // loading the windows is a fetch, like the first month's above
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (next !== f.date.slice(0, 7) && next <= horizon.slice(0, 7) && !windows[next + "-01"]) loadMonth(next);
  }, [venue, f.date, windows, horizon, loadMonth]);

  // carry the date and time from the search once the month's windows are known
  useEffect(() => {
    if (prefilled.current || loading || !isDate(prefill.date) || !windows[prefill.date]) return;
    prefilled.current = true;
    const w = windows[prefill.date];
    if (!startOptions(w, earliestOn(prefill.date)).length) return;
    const okStart = startOptions(w, earliestOn(prefill.date)).includes(prefill.start);
    const okEnd = okStart && endOptions(w, prefill.start).includes(prefill.end);
    // a venue search over several days carries its last day; the times then come from the pickers
    const severalDays = !!venue && isDate(prefill.to) && prefill.to > prefill.date;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setF((x) => (severalDays ? { ...x, date: prefill.date, end_date: prefill.to } : { ...x, date: prefill.date, start: okStart ? prefill.start : "", end: okEnd ? prefill.end : "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, windows, prefill, today]);

  const dayStates: Record<string, DayState> = {};
  for (const [d, w] of Object.entries(windows)) {
    if (d < today || d > horizon) continue;
    dayStates[d] = !startOptions(w, earliestOn(d)).length ? "blocked" : isFullDay(w) ? "free" : "partial";
  }

  const eventType = f.event_type_choice === "Other" ? f.event_type_other : f.event_type_choice;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const errs: Record<string, string> = {};
    if (!f.date) errs.date = venue ? "Choose the first day." : "Choose a date.";
    else if (!f.start) errs.start = "Choose a start time.";
    else if (!f.end) errs.end = "Choose an end time.";
    if (!f.customer_name.trim()) errs.customer_name = "Enter your name.";
    if (!f.customer_email.trim()) errs.customer_email = "Enter your email.";
    if (!f.customer_phone.trim()) errs.customer_phone = "Enter your phone number.";
    if (!f.occasion) errs.occasion = "Choose the occasion.";
    if (!eventType.trim()) errs.event_type = "Choose or type the type of event.";
    if (!f.location_id) errs.location_id = "Choose the event location.";
    if (venue && !(/^\d+$/.test(f.guests) && +f.guests > 0)) errs.guests = "Enter the number of guests.";
    else if (venue?.maxGuests && +f.guests > venue.maxGuests) errs.guests = `${vendorName} holds up to ${venue.maxGuests.toLocaleString("en-GB")} guests.`;
    const space = venue?.spaces.find((x) => x.id === f.space_id);
    if (space?.max && !errs.guests && +f.guests > space.max) errs.space_id = `${space.name} holds up to ${space.max.toLocaleString("en-GB")} guests. Choose a larger space or leave it open.`;
    if (TURNSTILE_SITE_KEY && !captcha) errs._ = "Please complete the security check.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError(errs._ ?? "Please check the highlighted fields.");
      const first = Object.keys(errs).find((k) => k !== "_");
      if (first) document.getElementById("f-" + (first === "event_type" ? "b-type" : first))?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSending(true);
    const r = await submitBookingRequest({
      vendor_id: vendorId,
      customer_name: f.customer_name,
      customer_email: f.customer_email,
      customer_phone: f.customer_phone,
      occasion: f.occasion,
      event_type: eventType,
      location_id: Number(f.location_id),
      location_detail: f.location_detail,
      date: f.date,
      end_date: multiDay ? f.end_date : "",
      start: f.start,
      end: f.end,
      guests: venue ? f.guests : "",
      space_id: venue ? f.space_id : "",
      special_requirements: f.special_requirements,
      captcha,
      source_search: Object.fromEntries(Object.entries(prefill).filter(([, v]) => v)),
    }).catch(() => ({ ok: false as const, error: "We could not send your request. Please try again.", fields: undefined }));
    setSending(false);
    if (r.ok) return onDone(r.ref);
    setErrors(r.fields ?? {});
    setFormError(r.error);
    setCaptcha("");
    setCaptchaReset((n) => n + 1);
    // the vendor's calendar may have changed: reload the month and clear the stale time
    if (r.fields?.start || r.fields?.date || r.fields?.end_date) {
      set({ start: "", end: "" });
      loadMonth(f.date.slice(0, 7) || month);
    }
  };


  return (
    <form className="fm" noValidate onSubmit={submit} style={{ marginTop: 12 }}>
      <section>
        <h3 style={{ fontSize: "1.02rem", margin: "0 0 4px" }}>1. When</h3>
        <p className="small muted mt0">
          Dates with no free time are crossed out. A yellow line means part of the day is taken. All times are Sri Lanka time.
          {venue && " For an event over several days, pick the first day, then the last day."}
        </p>
        <div className="book-grid">
          <div className={"fl" + (errors.date ? " has-err" : "")} id="f-date">
            <span className="lbl">
              Date<span className="req">*</span>
            </span>
            <DatePicker
              month={month}
              value={f.date}
              days={dayStates}
              blackout={blackout}
              loading={loading}
              canPrev={month > today.slice(0, 7)}
              canNext={month < horizon.slice(0, 7)}
              onMonth={(d) => setMonth(addMonths(month + "-01", d).slice(0, 7))}
              onPick={(d) => {
                set({ date: d, end_date: "", start: "", end: "" });
                setErrors((x) => ({ ...x, date: "", start: "", end: "" }));
              }}
            />
            {errors.date && <p className="err">{errors.date}</p>}
          </div>
          <div>
            {f.date ? (
              <>
                <p className="mt0" style={{ fontWeight: 700 }}>
                  {formatDate(f.date, true)}
                </p>
                {blackout.has(f.date) && (
                  <div className="alert err" role="status" style={{ marginBottom: 12 }}>
                    <strong>This is a blackout date for this vendor,</strong> so discounts do not apply. You can still request the booking.
                  </div>
                )}
                {venue && (
                  <Field id="end_date" label="Last day" hint={lastDays.length ? `Up to ${MAX_EVENT_DAYS} days in a row while the venue is free.` : "The venue is not free for the days after this one."} error={errors.end_date}>
                    <select
                      id="end_date"
                      value={multiDay ? f.end_date : ""}
                      onChange={(e) => {
                        set({ end_date: e.target.value, start: "", end: "" });
                        setErrors((x) => ({ ...x, end_date: "", start: "", end: "" }));
                      }}
                    >
                      <option value="">Same day (one day)</option>
                      {lastDays.map((d) => (
                        <option key={d} value={d}>
                          {formatDate(d, true)}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {multiDay ? (
                  <div className="fm-row">
                    <Field id="start" label={`Start time on ${formatDate(f.date)}`} required error={errors.start}>
                      <select id="start" value={f.start} onChange={(e) => set({ start: e.target.value })}>
                        <option value="">Choose</option>
                        {startsToMidnight(windows[f.date] ?? [], earliestOn(f.date)).map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                    <Field id="end" label={`End time on ${formatDate(f.end_date)}`} required error={errors.end}>
                      <select id="end" value={f.end} onChange={(e) => set({ end: e.target.value })}>
                        <option value="">Choose</option>
                        {endsFromMidnight(windows[f.end_date] ?? []).map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                ) : (
                  <DayTimePicker
                    windows={windows[f.date] ?? []}
                    earliest={earliestOn(f.date)}
                    start={f.start}
                    end={f.end}
                    errors={{ start: errors.start, end: errors.end }}
                    onStart={(t) => {
                      set({ start: t, end: "" });
                      setErrors((x) => ({ ...x, start: "" }));
                    }}
                    onEnd={(t) => {
                      set({ end: t });
                      setErrors((x) => ({ ...x, end: "" }));
                    }}
                  />
                )}
              </>
            ) : (
              <div className="dtp-empty">Choose a date to see the times {vendorName} is free.</div>
            )}
          </div>
        </div>
      </section>

      <section className="book-sec fm">
        <h3>2. Your details</h3>
        <p className="small muted mt0">
          Booked through holistic makeover.lk or eventvendors.lk before? Use the same email and mobile as then and your earlier bookings are found automatically.
        </p>
        <div className="fm-row">
          <Field id="customer_name" label="Your name" required error={errors.customer_name}>
            <input id="customer_name" type="text" autoComplete="name" value={f.customer_name} onChange={(e) => set({ customer_name: e.target.value })} />
          </Field>
          <Field id="customer_phone" label="Phone" required error={errors.customer_phone}>
            <input id="customer_phone" type="tel" autoComplete="tel" placeholder="07X XXX XXXX" value={f.customer_phone} onChange={(e) => set({ customer_phone: e.target.value })} />
          </Field>
        </div>
        <Field id="customer_email" label="Email" required hint="We send you a copy of your request." error={errors.customer_email}>
          <input id="customer_email" type="email" autoComplete="email" value={f.customer_email} onChange={(e) => set({ customer_email: e.target.value })} />
        </Field>
        <MembershipNotice vendorId={vendorId} email={f.customer_email} phone={f.customer_phone} isBlackout={!!f.date && blackout.has(f.date)} />
      </section>

      <section className="book-sec fm">
        <h3>3. Your event</h3>
        <div className="fm-row">
          <Field id="occasion" label="Occasion" required error={errors.occasion}>
            <select id="occasion" value={f.occasion} onChange={(e) => set({ occasion: e.target.value })}>
              <option value="">Choose</option>
              {OCCASIONS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
          <Field id="b-type" label="Type of event" required error={errors.event_type}>
            <select id="b-type" value={f.event_type_choice} onChange={(e) => set({ event_type_choice: e.target.value })}>
              <option value="">Choose</option>
              {eventTypes.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            {f.event_type_choice === "Other" && (
              <input
                type="text"
                aria-label="Type of event"
                placeholder="For example, a private party"
                value={f.event_type_other}
                maxLength={120}
                onChange={(e) => set({ event_type_other: e.target.value })}
              />
            )}
          </Field>
        </div>
        <fieldset className={"fl" + (errors.location_id ? " has-err" : "")} id="f-location_id">
          <legend>
            Event location
            <span className="req" aria-hidden="true">
              *
            </span>
          </legend>
          <p className="hint">Choose the province, district or town, whichever you know.</p>
          <div className="fm-row loc-row">
            <LocationPicker
              catalog={{ locations }}
              idPrefix="location_id"
              value={f.location_id}
              onChange={(location_id) => set({ location_id })}
              anyLabel="Choose"
              error={!!errors.location_id}
            />
          </div>
          {errors.location_id && <p className="err">{errors.location_id}</p>}
        </fieldset>
        <div className="fm-row">
          <Field id="location_detail" label="Venue or address" hint="Optional" error={errors.location_detail}>
            <input id="location_detail" type="text" value={f.location_detail} maxLength={300} onChange={(e) => set({ location_detail: e.target.value })} />
          </Field>
        </div>
        {venue && (
          <div className="fm-row">
            <Field id="guests" label="Guests" required hint={venue.maxGuests ? `This venue holds up to ${venue.maxGuests.toLocaleString("en-GB")}.` : undefined} error={errors.guests}>
              <input id="guests" type="number" inputMode="numeric" min={1} value={f.guests} onChange={(e) => set({ guests: e.target.value })} />
            </Field>
            {venue.spaces.length > 0 && (
              <Field id="space_id" label="Event space" hint="Optional. The vendor confirms which space is free." error={errors.space_id}>
                <select id="space_id" value={f.space_id} onChange={(e) => set({ space_id: e.target.value })}>
                  <option value="">Any space</option>
                  {venue.spaces.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.max ? ` (up to ${x.max.toLocaleString("en-GB")})` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        )}
        <Field id="special_requirements" label="Special requirements" hint={`Optional. ${f.special_requirements.length} / 2,000`} error={errors.special_requirements}>
          <textarea id="special_requirements" maxLength={2000} rows={4} value={f.special_requirements} onChange={(e) => set({ special_requirements: e.target.value })} />
        </Field>
      </section>

      <div className="book-foot">
        <div className="alert warn small">
          This sends a <strong>tentative booking request</strong>. No payment is taken. Member discounts come off the vendor&apos;s standard fee and do not apply on the
          vendor&apos;s blackout dates. No account or password needed.
        </div>
        <Turnstile onToken={setCaptcha} resetKey={captchaReset} />
        {formError && (
          <div className="alert err" role="alert">
            {formError}
          </div>
        )}
        <button type="submit" className="btn-p btn-block" disabled={sending}>
          {sending
            ? "Sending…"
            : f.date && f.start && f.end
              ? multiDay
                ? `Request ${formatDate(f.date)}, ${f.start} to ${formatDate(f.end_date)}, ${f.end}`
                : `Request ${formatDate(f.date)}, ${f.start} to ${f.end}`
              : "Request tentative booking"}
        </button>
        <p className="small muted mt0">Not a confirmed booking, and no payment is taken. Your details go only to {vendorName} and the holistic makeover.lk admin.</p>
      </div>
    </form>
  );
}

const looksComplete = (email: string, phone: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && phone.replace(/\D/g, "").length >= 9;

/**
 * The tier message above the submit button. The customer checks it with a button once email and
 * mobile are filled in (no lookup on every keystroke); the server decides Silver or Gold from them
 * and applies the same rule on send, so skipping the check never loses a discount.
 */
function MembershipNotice({ vendorId, email, phone, isBlackout }: { vendorId: string; email: string; phone: string; isBlackout: boolean }) {
  const [m, setM] = useState<{ key: string; data: Membership | null; error?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const key = email.trim().toLowerCase() + " " + phone.replace(/\D/g, "");
  const ready = looksComplete(email, phone);

  const check = () => {
    setChecking(true);
    checkMembership({ vendorId, email, phone })
      .then((r) => setM({ key, data: r.ok ? (r.data ?? null) : null, error: r.ok ? undefined : r.error }))
      .catch(() => setM({ key, data: null, error: "We could not check right now. Your discount is still applied when you send the request." }))
      .finally(() => setChecking(false));
  };

  if (isBlackout) return null; // the blackout notice under the date says it all
  // a result only counts for the email and mobile it was checked with
  if (!m || m.key !== key || checking) {
    return (
      <div className="inline" aria-live="polite">
        <button type="button" className="btn-s btn-sm" disabled={!ready || checking} onClick={check}>
          {checking ? "Checking…" : "Check for discounts"}
        </button>
        {!ready && <span className="small muted">Enter your email and phone to check your member discount.</span>}
      </div>
    );
  }
  if (m.error) return <p className="small muted">{m.error}</p>;
  const d = m.data;
  // the customer asked, so say something; a block is never revealed
  if (!d || d.reason === "hidden" || d.reason === "no_group") return <p className="small muted">No member discount shows for this booking. Any discount you qualify for is still worked out when you send the request.</p>;

  if (d.source === "flash") {
    return (
      <div className="tier-msg flash" aria-live="polite">
        <strong>Flash offer: you get {pct(d.pct)} off this vendor&apos;s standard fee.</strong>
        <div>This replaces your Silver or Gold discount because it is higher. It does not apply on the vendor&apos;s blackout dates.</div>
      </div>
    );
  }

  const r = d.rates[d.tier];
  const p = d.progress;
  return (
    <div className={"tier-msg " + d.tier} aria-live="polite">
      <strong>Congratulations, you are a {d.tier === "gold" ? "Gold" : "Silver"} member.</strong>
      <div>
        You are eligible for {pct(r.event_services)} off event service vendors and {pct(r.event_prep)} off event prep vendors.
      </div>
      {!d.loyaltyPartner && <div className="small">This vendor does not give member discounts.</div>}
      {d.reason === "before_start" && <div className="small">Member discounts have not started yet.</div>}
      {d.tier === "silver" && (
        <div className="small" style={{ marginTop: 6 }}>
          {p.verified === 0
            ? "No verified bookings found for this email and mobile yet. If you have booked through holistic makeover.lk or eventvendors.lk before, use the same email and mobile as then."
            : `We found ${p.verified} verified booking${p.verified === 1 ? "" : "s"} in the last ${p.windowMonths} months. Gold needs a venue booking ${p.hasVenue ? "✓" : "(not yet)"} plus ${p.needOthers} more (${Math.min(p.others, p.needOthers)} of ${p.needOthers}).`}
        </div>
      )}
    </div>
  );
}
