"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addWeeklyRule, applyAvailability, getCalendar, removeBlock, removeWeeklyRule, setRuleException, type CalendarData } from "@/app/actions/vendor";
import { SkCalendar } from "@/components/ui/Skeleton";
import { addDays, addMonths, colomboToday, daysInMonth, formatDate, fromMinutes, HALF_HOURS, minutes, weekday } from "@/lib/time";

type View = "month" | "week" | "day";
type Slot = [string, string];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ROW = 22; // px per half hour in week and day views

const mondayOf = (d: string) => addDays(d, -((weekday(d) + 6) % 7));

function rangeFor(view: View, cursor: string): [string, string] {
  if (view === "day") return [cursor, cursor];
  if (view === "week") return [mondayOf(cursor), addDays(mondayOf(cursor), 6)];
  const first = cursor.slice(0, 8) + "01";
  const start = mondayOf(first);
  return [start, addDays(start, 41)];
}

function datesBetween(a: string, b: string) {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Google Calendar-style availability (section 5). Vendors are free unless they block time. Booking
 * requests appear as markers and never block time. All times are Sri Lanka time.
 */
export default function AvailabilityCalendar({ vendorId, requestHref }: { vendorId?: string; requestHref: string }) {
  const today = useMemo(() => colomboToday(), []);
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(today);
  const [data, setData] = useState<CalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const anchor = useRef<string | null>(null);
  const [rangeMode, setRangeMode] = useState(false);
  const [from, to] = rangeFor(view, cursor);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getCalendar(from, to, vendorId);
    if (r.ok && r.data) setData(r.data);
    else if (!r.ok) setMsg({ ok: false, text: r.error });
    setLoading(false);
  }, [from, to, vendorId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const horizon = data?.horizon ?? addMonths(today, 24);
  const editable = (d: string) => d >= today && d <= horizon;

  const mutate = async (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, okText: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: r.message ?? okText } : { ok: false, text: r.error ?? "Something went wrong." });
    if (r.ok) await load();
    return r.ok;
  };

  // ----- per-day data -----
  const blocksOn = (d: string) => data?.blocks.filter((b) => b.date === d) ?? [];
  const allDay = (d: string) => blocksOn(d).some((b) => b.allDay);
  const rulesOn = (d: string) =>
    (data?.rules ?? []).filter((r) => r.weekday === weekday(d) && d >= r.validFrom && (!r.validTo || d <= r.validTo));
  const activeRulesOn = (d: string) => rulesOn(d).filter((r) => !r.exceptions.includes(d));
  const requestsOn = (d: string) => data?.requests.filter((r) => r.date === d) ?? [];

  // ----- selection: click, shift-click range, ctrl/cmd-click toggle, drag, long-press -----
  const choose = (d: string, mods: { shift?: boolean; toggle?: boolean }) => {
    if (mods.shift && anchor.current) {
      setSel(datesBetween(anchor.current, d).filter(editable));
      return;
    }
    if (mods.toggle) {
      setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : editable(d) ? [...s, d] : s));
      anchor.current = d;
      return;
    }
    anchor.current = d;
    setSel([d]);
  };

  const dragFrom = useRef<string | null>(null);
  const dragMoved = useRef(false);
  const longPress = useRef<number | null>(null);

  useEffect(() => {
    const up = () => {
      dragFrom.current = null;
    };
    document.addEventListener("pointerup", up);
    return () => document.removeEventListener("pointerup", up);
  }, []);

  const dayPointerDown = (d: string, e: React.PointerEvent) => {
    if (e.pointerType === "touch") {
      longPress.current = window.setTimeout(() => {
        anchor.current = d;
        setSel(editable(d) ? [d] : []);
        setRangeMode(true);
        longPress.current = null;
        navigator.vibrate?.(20);
      }, 500);
      return;
    }
    if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) return;
    dragFrom.current = d;
    dragMoved.current = false;
  };
  const dayPointerEnter = (d: string) => {
    if (!dragFrom.current || d === dragFrom.current) return;
    dragMoved.current = true;
    anchor.current = dragFrom.current;
    setSel(datesBetween(dragFrom.current, d).filter(editable));
  };
  const dayClick = (d: string, e: React.MouseEvent) => {
    if (longPress.current) {
      clearTimeout(longPress.current);
      longPress.current = null;
    }
    if (dragMoved.current) {
      dragMoved.current = false;
      return;
    }
    if (rangeMode && anchor.current && anchor.current !== d) {
      setSel(datesBetween(anchor.current, d).filter(editable));
      setRangeMode(false);
      return;
    }
    choose(d, { shift: e.shiftKey, toggle: e.ctrlKey || e.metaKey });
  };

  const navigate = (delta: number) => {
    setCursor((c) => (view === "month" ? addMonths(c.slice(0, 8) + "01", delta) : addDays(c, delta * (view === "week" ? 7 : 1))));
  };

  const title =
    view === "month"
      ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(cursor.slice(0, 8) + "01T00:00:00Z"))
      : view === "week"
        ? `${formatDate(from)} – ${formatDate(to)}`
        : formatDate(cursor, true);

  if (!data && loading) return <SkCalendar />;

  return (
    <div className="cal">
      <div style={{ minWidth: 0 }}>
        <div className="cal-bar">
          <div className="inline">
            <button type="button" className="icon-btn" aria-label="Previous" onClick={() => navigate(-1)}>
              ‹
            </button>
            <button type="button" className="icon-btn" aria-label="Next" onClick={() => navigate(1)}>
              ›
            </button>
            <button type="button" className="btn-s btn-sm" onClick={() => setCursor(today)}>
              Today
            </button>
            <h2 aria-live="polite">
              {title}
              {loading ? " …" : ""}
            </h2>
          </div>
          <div className="seg2" role="group" aria-label="View">
            {(["month", "week", "day"] as View[]).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {view === "month" ? (
          <MonthGrid
            cursor={cursor}
            today={today}
            sel={sel}
            focus={sel.length === 1 ? sel[0] : null}
            editable={editable}
            allDay={allDay}
            blocksOn={blocksOn}
            rulesOn={activeRulesOn}
            requestsOn={requestsOn}
            blackoutOn={(d) => !!data?.blackouts?.includes(d)}
            onPointerDown={dayPointerDown}
            onPointerEnter={dayPointerEnter}
            onClick={dayClick}
            onKey={(d, e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                choose(d, { shift: e.shiftKey, toggle: e.ctrlKey || e.metaKey });
              }
            }}
          />
        ) : (
          <TimeGrid
            days={view === "week" ? datesBetween(from, to) : [cursor]}
            today={today}
            editable={editable}
            blocksOn={blocksOn}
            rulesOn={activeRulesOn}
            requestsOn={requestsOn}
            onPickDay={(d) => choose(d, {})}
            onDraw={(d, slot) => {
              setSel([d]);
              anchor.current = d;
              mutate(() => applyAvailability({ days: [d], action: "add_slots", slots: [slot] }, vendorId), `Blocked ${slot[0]} to ${slot[1]} on ${formatDate(d)}.`);
            }}
          />
        )}

        <div className="legend" aria-hidden="true">
          <span>
            <i style={{ background: "var(--blocked)" }} />
            Not available
          </span>
          <span>
            <i style={{ background: "var(--warn-bg)", border: "1px dashed var(--warn)" }} />
            Weekly repeat
          </span>
          <span>
            <i style={{ background: "var(--indigo-tint)" }} />
            Booking request (does not block time)
          </span>
          <span>
            <i style={{ boxShadow: "inset 0 0 0 2px var(--sel)" }} />
            Selected
          </span>
        </div>
        <p className="small muted">
          Click a day to edit it. Shift-click or drag to select a range, Ctrl or Cmd-click to add single days. On a phone, long-press a day and then tap
          another to select a range. In week and day views, drag down a day to block that time.
        </p>
        {rangeMode && (
          <div className="alert info" role="status">
            Range mode: tap the last day of the range.{" "}
            <button type="button" className="btn-g" onClick={() => setRangeMode(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>

      <aside className="cal-side stack">
        {msg && (
          <div className={"alert " + (msg.ok ? "ok" : "err")} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </div>
        )}
        {sel.length === 1 ? (
          <DayPanel
            key={sel[0]}
            day={sel[0]}
            editable={editable(sel[0])}
            busy={busy}
            allDay={allDay(sel[0])}
            blocks={blocksOn(sel[0]).filter((b) => !b.allDay)}
            rules={rulesOn(sel[0])}
            requests={requestsOn(sel[0])}
            requestHref={requestHref}
            onAllDay={(on) =>
              mutate(
                () => applyAvailability({ days: [sel[0]], action: on ? "block_day" : "clear" }, vendorId),
                on ? "Marked not available all day." : "Now available all day.",
              )
            }
            onAddSlot={(slot) => mutate(() => applyAvailability({ days: [sel[0]], action: "add_slots", slots: [slot] }, vendorId), "Slot added.")}
            onRemoveSlot={(id) => mutate(() => removeBlock(id, vendorId), "Slot removed; that time is available again.")}
            onRuleSkip={(ruleId, skip) =>
              mutate(() => setRuleException({ ruleId, day: sel[0], skip }, vendorId), skip ? "The weekly repeat is skipped on this day." : "The weekly repeat applies again.")
            }
          />
        ) : sel.length > 1 ? (
          <BulkPanel
            count={sel.length}
            busy={busy}
            onApply={(action, slots) =>
              mutate(
                () => applyAvailability({ days: sel, action, slots }, vendorId),
                action === "block_day" ? `${sel.length} days marked not available.` : action === "clear" ? `${sel.length} days made fully available.` : `Slots added to ${sel.length} days.`,
              )
            }
            onClear={() => setSel([])}
          />
        ) : (
          <section className="panel">
            <h2>Edit your availability</h2>
            <p className="lead2 mt0">You are available all day, every day, unless you block time. Select a day to block it, or block time slots.</p>
          </section>
        )}

        <RulesPanel
          rules={data?.rules ?? []}
          today={today}
          busy={busy}
          onAdd={(input) => mutate(() => addWeeklyRule(input, vendorId), "Weekly repeat added.")}
          onRemove={(id) => mutate(() => removeWeeklyRule(id, vendorId), "Weekly repeat stopped from today.")}
        />
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------

function MonthGrid(p: {
  cursor: string;
  today: string;
  sel: string[];
  focus: string | null;
  editable: (d: string) => boolean;
  allDay: (d: string) => boolean;
  blocksOn: (d: string) => CalendarData["blocks"];
  rulesOn: (d: string) => CalendarData["rules"];
  requestsOn: (d: string) => CalendarData["requests"];
  blackoutOn: (d: string) => boolean;
  onPointerDown: (d: string, e: React.PointerEvent) => void;
  onPointerEnter: (d: string) => void;
  onClick: (d: string, e: React.MouseEvent) => void;
  onKey: (d: string, e: React.KeyboardEvent) => void;
}) {
  const [start] = rangeFor("month", p.cursor);
  const month = p.cursor.slice(0, 7);
  const grid = useRef<HTMLDivElement>(null);
  const weeks = Math.ceil(((weekday(month + "-01") + 6) % 7 + daysInMonth(month + "-01")) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  return (
    <div className="mgrid" ref={grid} role="grid" aria-label="Month">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
        <div key={d} className="dow" role="columnheader">
          {d}
        </div>
      ))}
      {days.map((d) => {
        const blocks = p.blocksOn(d);
        const all = p.allDay(d);
        const rules = p.rulesOn(d);
        const reqs = p.requestsOn(d);
        const items = [
          ...(p.blackoutOn(d) ? [{ k: "bo", cls: "cal-ev bo", t: "No discount" }] : []),
          ...(all ? [{ k: "all", cls: "cal-ev all", t: "Not available all day" }] : blocks.map((b) => ({ k: "b" + b.id, cls: "ev blk", t: `${b.start}–${b.end}` }))),
          ...(all ? [] : rules.map((r) => ({ k: "r" + r.id, cls: "cal-ev rule", t: `↻ ${r.start}–${r.end}` }))),
          ...reqs.map((r) => ({ k: "q" + r.id, cls: "cal-ev req", t: `${r.start} ${r.name}` })),
        ];
        const cls = [
          "mday",
          d.slice(0, 7) !== month && "out",
          d < p.today && "past",
          d === p.today && "today",
          all && d >= p.today && "blocked",
          p.sel.includes(d) && "sel",
          p.focus === d && "focus",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <button
            key={d}
            type="button"
            role="gridcell"
            className={cls}
            data-d={d}
            aria-selected={p.sel.includes(d)}
            aria-label={formatDate(d, true) + (all ? ", not available all day" : blocks.length ? `, ${blocks.length} blocked slots` : ", available") + (reqs.length ? `, ${reqs.length} booking requests` : "")}
            onPointerDown={(e) => p.onPointerDown(d, e)}
            onPointerEnter={() => p.onPointerEnter(d)}
            onClick={(e) => p.onClick(d, e)}
            onKeyDown={(e) => {
              const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
              if (k) {
                e.preventDefault();
                grid.current?.querySelector<HTMLButtonElement>(`[data-d="${addDays(d, k)}"]`)?.focus();
                return;
              }
              p.onKey(d, e);
            }}
          >
            <span className="dn">{Number(d.slice(8))}</span>
            {items.slice(0, 3).map((it) => (
              <span key={it.k} className={it.cls}>
                {it.t}
              </span>
            ))}
            {items.length > 3 && <span className="more">+{items.length - 3} more</span>}
          </button>
        );
      })}
    </div>
  );
}

function TimeGrid(p: {
  days: string[];
  today: string;
  editable: (d: string) => boolean;
  blocksOn: (d: string) => CalendarData["blocks"];
  rulesOn: (d: string) => CalendarData["rules"];
  requestsOn: (d: string) => CalendarData["requests"];
  onPickDay: (d: string) => void;
  onDraw: (d: string, slot: Slot) => void;
}) {
  const [draft, setDraft] = useState<{ day: string; a: number; b: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // open the view around 08:00
    if (scroller.current) scroller.current.scrollTop = 16 * ROW;
  }, []);

  const idxAt = (e: React.PointerEvent, el: HTMLElement) => Math.max(0, Math.min(47, Math.floor((e.clientY - el.getBoundingClientRect().top) / ROW)));
  const top = (t: string) => (minutes(t) / 30) * ROW;
  const height = (a: string, b: string) => Math.max(ROW / 2, ((minutes(b) - minutes(a)) / 30) * ROW);

  return (
    <div className="tgrid" ref={scroller} style={{ gridTemplateColumns: `52px repeat(${p.days.length}, minmax(${p.days.length > 1 ? 90 : 200}px, 1fr))` }}>
      <div className="th" />
      {p.days.map((d) => (
        <div key={d} className={"th" + (d === p.today ? " today" : "")}>
          <button type="button" onClick={() => p.onPickDay(d)}>
            {formatDate(d).replace(/ \d{4}$/, "")}
          </button>
        </div>
      ))}
      <div style={{ position: "relative", height: 48 * ROW }}>
        {HALF_HOURS.slice(1, -1).map((t, i) =>
          i % 2 === 1 ? (
            <div key={t} className="tl" style={{ position: "absolute", top: (i + 1) * ROW, right: 0 }}>
              {t}
            </div>
          ) : null,
        )}
      </div>
      {p.days.map((d) => {
        const canEdit = p.editable(d);
        const blocks = p.blocksOn(d);
        return (
          <div
            key={d}
            className={"tcol" + (d < p.today ? " past" : "")}
            style={{ height: 48 * ROW }}
            onPointerDown={(e) => {
              if (!canEdit || (e.target as HTMLElement).closest(".tb")) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const i = idxAt(e, e.currentTarget);
              setDraft({ day: d, a: i, b: i });
            }}
            onPointerMove={(e) => {
              if (draft?.day !== d) return;
              setDraft({ ...draft, b: idxAt(e, e.currentTarget) });
            }}
            onPointerUp={() => {
              if (draft?.day !== d) return;
              const a = Math.min(draft.a, draft.b);
              const b = Math.max(draft.a, draft.b) + 1;
              setDraft(null);
              p.onDraw(d, [fromMinutes(a * 30), fromMinutes(b * 30)]);
            }}
            onPointerCancel={() => setDraft(null)}
          >
            {Array.from({ length: 48 }, (_, i) => (
              <div key={i} className={"hl" + (i % 2 ? " half" : "")} style={{ top: i * ROW }} />
            ))}
            {blocks.map((b) => (
              <div key={b.id} className="tb blk" style={{ top: top(b.start), height: height(b.start, b.end) }} onClick={() => p.onPickDay(d)}>
                {b.allDay ? "Not available all day" : `${b.start}–${b.end}`}
              </div>
            ))}
            {!blocks.some((b) => b.allDay) &&
              p.rulesOn(d).map((r) => (
                <div key={r.id} className="tb rule" style={{ top: top(r.start), height: height(r.start, r.end) }} onClick={() => p.onPickDay(d)}>
                  ↻ {r.start}–{r.end}
                </div>
              ))}
            {p.requestsOn(d).map((r) => (
              <div key={r.id} className="tb req" style={{ top: top(r.start), height: height(r.start, r.end) }} title={`${r.ref} ${r.name}`} onClick={() => p.onPickDay(d)}>
                {r.name}
              </div>
            ))}
            {draft?.day === d && (
              <div className="tb draft" style={{ top: Math.min(draft.a, draft.b) * ROW, height: (Math.abs(draft.b - draft.a) + 1) * ROW }}>
                {fromMinutes(Math.min(draft.a, draft.b) * 30)}–{fromMinutes((Math.max(draft.a, draft.b) + 1) * 30)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SlotPicker({ onAdd, label, disabled }: { onAdd: (s: Slot) => void; label: string; disabled?: boolean }) {
  const [s, setS] = useState("09:00");
  const [e, setE] = useState("10:00");
  const valid = e === "24:00" || e > s;
  return (
    <div className="slot-add">
      <div className="fl">
        <label htmlFor={"sp-s-" + label}>From</label>
        <select id={"sp-s-" + label} value={s} onChange={(x) => setS(x.target.value)}>
          {HALF_HOURS.slice(0, -1).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="fl">
        <label htmlFor={"sp-e-" + label}>To</label>
        <select id={"sp-e-" + label} value={e} onChange={(x) => setE(x.target.value)}>
          {HALF_HOURS.slice(1).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <button type="button" className="btn-s btn-sm" disabled={!valid || disabled} onClick={() => onAdd([s, e])}>
        {label}
      </button>
    </div>
  );
}

function DayPanel(p: {
  day: string;
  editable: boolean;
  busy: boolean;
  allDay: boolean;
  blocks: CalendarData["blocks"];
  rules: CalendarData["rules"];
  requests: CalendarData["requests"];
  requestHref: string;
  onAllDay: (on: boolean) => void;
  onAddSlot: (s: Slot) => void;
  onRemoveSlot: (id: number) => void;
  onRuleSkip: (ruleId: number, skip: boolean) => void;
}) {
  return (
    <section className="panel stack" aria-label={formatDate(p.day, true)}>
      <div>
        <h2>{formatDate(p.day, true)}</h2>
        {!p.editable && <p className="muted small mt0">Past dates are read-only.</p>}
      </div>
      <label className="switch">
        <input type="checkbox" checked={p.allDay} disabled={!p.editable || p.busy} onChange={(e) => p.onAllDay(e.target.checked)} />
        Not available all day
      </label>
      {!p.allDay && (
        <>
          <div>
            <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>
              Unavailable time slots
            </div>
            {p.blocks.length ? (
              <ul className="slot-list">
                {p.blocks.map((b) => (
                  <li key={b.id}>
                    {b.start} – {b.end}
                    {p.editable && (
                      <button type="button" className="btn-g btn-sm" disabled={p.busy} onClick={() => p.onRemoveSlot(b.id)} aria-label={`Remove ${b.start} to ${b.end}`}>
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted mt0">No slots blocked. Available all day{p.rules.length ? " apart from weekly repeats" : ""}.</p>
            )}
          </div>
          {p.editable && <SlotPicker label="Add slot" onAdd={p.onAddSlot} disabled={p.busy} />}
        </>
      )}
      {p.rules.length > 0 && (
        <div>
          <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>
            Weekly repeats on this day
          </div>
          <ul className="slot-list">
            {p.rules.map((r) => {
              const skipped = r.exceptions.includes(p.day);
              return (
                <li key={r.id}>
                  <span style={skipped ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>
                    ↻ {r.start} – {r.end}
                  </span>
                  {p.editable && (
                    <button type="button" className="btn-g btn-sm" disabled={p.busy} onClick={() => p.onRuleSkip(r.id, !skipped)}>
                      {skipped ? "Apply" : "Skip this day"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {p.requests.length > 0 && (
        <div>
          <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>
            Booking requests (do not block time)
          </div>
          <ul className="slot-list">
            {p.requests.map((r) => (
              <li key={r.id}>
                <span>
                  {r.start}–{r.end} · {r.name}
                </span>
                <Link className="btn-g btn-sm" href={`${p.requestHref}/${r.id}`}>
                  {r.ref}
                </Link>
              </li>
            ))}
          </ul>
          {p.editable && <p className="small muted">If you accept a request, block that time so other customers see you are busy.</p>}
        </div>
      )}
    </section>
  );
}

function BulkPanel({
  count,
  busy,
  onApply,
  onClear,
}: {
  count: number;
  busy: boolean;
  onApply: (action: "block_day" | "add_slots" | "clear", slots?: Slot[]) => void;
  onClear: () => void;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  return (
    <section className="panel stack">
      <div className="row-between">
        <h2>{count} days selected</h2>
        <button type="button" className="btn-g btn-sm" onClick={onClear}>
          Clear selection
        </button>
      </div>
      <button type="button" className="btn-p" disabled={busy} onClick={() => onApply("block_day")}>
        Not available all day
      </button>
      <div>
        <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>
          Add these unavailable slots to every selected day
        </div>
        {slots.length > 0 && (
          <ul className="slot-list" style={{ marginBottom: 8 }}>
            {slots.map((s, i) => (
              <li key={i}>
                {s[0]} – {s[1]}
                <button type="button" className="btn-g btn-sm" onClick={() => setSlots(slots.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <SlotPicker label="Add to list" onAdd={(s) => setSlots([...slots, s])} />
        <button type="button" className="btn-s btn-block" style={{ marginTop: 8 }} disabled={busy || !slots.length} onClick={() => onApply("add_slots", slots)}>
          Add {slots.length || ""} slot{slots.length === 1 ? "" : "s"} to {count} days
        </button>
      </div>
      <button type="button" className="btn-d" disabled={busy} onClick={() => onApply("clear")}>
        Make fully available
      </button>
      <p className="small muted mt0">“Make fully available” removes every block on the selected days. Weekly repeats stay; skip them per day.</p>
    </section>
  );
}

function RulesPanel({
  rules,
  today,
  busy,
  onAdd,
  onRemove,
}: {
  rules: CalendarData["rules"];
  today: string;
  busy: boolean;
  onAdd: (r: { weekdays: number[]; start: string; end: string; validFrom?: string; validTo?: string | null }) => Promise<boolean>;
  onRemove: (id: number) => void;
}) {
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState("15:00");
  const [fromDate, setFromDate] = useState(today);
  const [until, setUntil] = useState("");
  const active = rules.filter((r) => !r.validTo || r.validTo >= today);

  return (
    <section className="panel stack">
      <div>
        <h2>Repeat weekly</h2>
        <p className="lead2 mt0">For example, every Monday 14:00 to 15:00. Skip a single day from that day&#39;s panel.</p>
      </div>
      {active.length > 0 && (
        <ul className="slot-list">
          {active.map((r) => (
            <li key={r.id}>
              <span>
                Every {WEEKDAYS[r.weekday]} {r.start}–{r.end}
                <span className="small muted" style={{ display: "block", fontWeight: 500 }}>
                  From {formatDate(r.validFrom)}
                  {r.validTo ? ` until ${formatDate(r.validTo)}` : ""}
                </span>
              </span>
              <button type="button" className="btn-g btn-sm" disabled={busy} onClick={() => onRemove(r.id)}>
                Stop
              </button>
            </li>
          ))}
        </ul>
      )}
      <fieldset className="fl">
        <legend>Days</legend>
        <div className="chips-in">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <label key={d} className="chk">
              <input type="checkbox" checked={days.includes(d)} onChange={(e) => setDays(e.target.checked ? [...days, d] : days.filter((x) => x !== d))} />
              <span>{WEEKDAYS[d].slice(0, 3)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="fm-row">
        <div className="fl">
          <label htmlFor="rr-s">From</label>
          <select id="rr-s" value={start} onChange={(e) => setStart(e.target.value)}>
            {HALF_HOURS.slice(0, -1).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="fl">
          <label htmlFor="rr-e">To</label>
          <select id="rr-e" value={end} onChange={(e) => setEnd(e.target.value)}>
            {HALF_HOURS.slice(1).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="fm-row">
        <div className="fl">
          <label htmlFor="rr-f">Starting</label>
          <input id="rr-f" type="date" min={today} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </div>
        <div className="fl">
          <label htmlFor="rr-u">Until (optional)</label>
          <input id="rr-u" type="date" min={fromDate || today} value={until} onChange={(e) => setUntil(e.target.value)} />
        </div>
      </div>
      <button
        type="button"
        className="btn-s"
        disabled={busy || !days.length || !(end === "24:00" || end > start)}
        onClick={async () => {
          if (await onAdd({ weekdays: days, start, end, validFrom: fromDate, validTo: until || null })) setDays([]);
        }}
      >
        Add weekly repeat
      </button>
    </section>
  );
}
