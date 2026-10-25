"use client";

import Link from "next/link";
import { useState } from "react";
import { adminCheckNewVendor, adminRegisterVendor } from "@/app/actions/admin";
import { completeSignup, payDummy, resendSignupConfirmation, resetSignup, startSignup } from "@/app/actions/signup";
import { Alert, Field, useAction } from "@/components/ui/form";
import { type Catalog, type CategoryKey, categoryByKey, formatLkr, planDue, typeByKey, typesIn, videoAddon } from "@/lib/catalog-types";
import { CATEGORY_SLUG_HELP } from "@/lib/content";
import { addMonths, formatDate } from "@/lib/time";
import { suggestUsername } from "@/lib/username";
import UsernameField from "@/components/ui/UsernameField";

type Step = "category" | "type" | "details" | "plan" | "payment" | "password" | "invite" | "done";
const STEPS: [Step, string][] = [
  ["category", "Category"],
  ["type", "Type"],
  ["details", "Details"],
  ["plan", "Plan"],
  ["payment", "Payment"],
  ["password", "Password"],
];
/** The admin registers a vendor through the same funnel, without payment, ending with an invite link. */
const ADMIN_STEPS: [Step, string][] = [
  ["category", "Category"],
  ["type", "Type"],
  ["details", "Details"],
  ["plan", "Plan"],
  ["invite", "Send invite"],
];

type Draft = { typeKey: string; name: string; username: string; email: string; phone: string; paid: boolean };

/** Section 3: category, type, basic details, plan, payment (stub), password, then email confirmation. */
export default function JoinWizard({
  catalog,
  today,
  preset,
  draft,
  mode = "vendor",
}: {
  catalog: Catalog;
  today: string;
  preset: { category: CategoryKey | null; type: string | null };
  draft: Draft | null;
  mode?: "vendor" | "admin";
}) {
  const admin = mode === "admin";
  const fromDraft = !!draft && (!preset.type || preset.type === draft.typeKey);
  const [category, setCategory] = useState<CategoryKey | null>(
    fromDraft ? typeByKey(catalog, draft!.typeKey)!.categoryKey : preset.category,
  );
  const [typeKey, setTypeKey] = useState<string | null>(fromDraft ? draft!.typeKey : preset.type);
  const [details, setDetails] = useState({ name: draft?.name ?? "", username: draft?.username ?? "", email: draft?.email ?? "", phone: draft?.phone ?? "" });
  // the username follows the name until the vendor edits it
  const [usernameEdited, setUsernameEdited] = useState(!!draft?.username);
  const [usernameError, setUsernameError] = useState("");
  const [paid, setPaid] = useState(fromDraft && draft!.paid);
  const [step, setStep] = useState<Step>(
    fromDraft ? (draft!.paid ? "password" : "plan") : preset.type ? "details" : preset.category ? "type" : "category",
  );
  const [doneEmail, setDoneEmail] = useState("");
  const [emailExists, setEmailExists] = useState(false);
  const [pw, setPw] = useState({ password: "", confirm: "" });
  const [video, setVideo] = useState(false);
  const [invited, setInvited] = useState<{ id: string; email: string } | null>(null);
  const { pending, result, setResult, run } = useAction<{ email: string }>();

  const type = typeByKey(catalog, typeKey);
  const plan = type ? catalog.plans.find((p) => p.id === type.planId) : undefined;
  const due = plan ? planDue(plan, true, today) : null;
  const addon = videoAddon(catalog);
  const addonDue = addon ? planDue(addon, false, today) : null;
  const total = (due?.amount ?? 0) + (video && addonDue ? addonDue.amount : 0);
  const go = (s: Step) => {
    setResult(null);
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const steps = admin ? ADMIN_STEPS : STEPS;
  const stepIndex = steps.findIndex(([s]) => s === step);

  if (step === "done" && admin && invited) {
    return (
      <div className="panel stack">
        <h2>Invite sent</h2>
        <p className="mt0">
          We emailed an invite link to <strong>{invited.email}</strong>. When they open it, they set a password and land in their dashboard to complete the profile.
        </p>
        <div className="inline">
          <Link href={`/admin/vendors/${invited.id}`} className="btn-p">
            Open the vendor
          </Link>
          <button
            type="button"
            className="btn-s"
            onClick={() => {
              setInvited(null);
              setCategory(null);
              setTypeKey(null);
              setDetails({ name: "", username: "", email: "", phone: "" });
              setUsernameEdited(false);
              setVideo(false);
              go("category");
            }}
          >
            Register another vendor
          </button>
        </div>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="panel stack">
        <h2>Check your email</h2>
        <p className="mt0">
          We sent a confirmation link to <strong>{doneEmail}</strong>. Open it to confirm your email and go to your dashboard, where you complete your profile.
        </p>
        <p className="muted small mt0">Your account starts Unverified. Customers can still find you once your profile is complete; the eventvendors.lk team verifies vendors.</p>
        <Alert result={result} />
        <div className="inline">
          <button type="button" className="btn-s" disabled={pending} onClick={() => run(() => resendSignupConfirmation({ email: doneEmail }) as never)}>
            Send the link again
          </button>
          <Link href="/" className="btn-g">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <ol className="steps-ind">
        {steps.map(([s, label], i) => (
          <li key={s} aria-current={s === step ? "step" : undefined} className={i < stepIndex ? "done" : undefined}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {step === "category" && (
        <section className="panel">
          <h2>What do you offer?</h2>
          <p className="lead2">Every account belongs to one category and one type.</p>
          <div className="pick-grid">
            {catalog.categories.map((c) => (
              <button
                key={c.key}
                type="button"
                className="pick"
                aria-pressed={category === c.key}
                onClick={() => {
                  if (category !== c.key) setTypeKey(null);
                  setCategory(c.key);
                  go("type");
                }}
              >
                <strong>{c.name}</strong>
                <span>{CATEGORY_SLUG_HELP[c.key]}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "type" && category && (
        <section className="panel">
          <h2>{categoryByKey(catalog, category)!.name}: choose your type</h2>
          <p className="lead2">Only the admin can change this later, so choose the one that fits best.</p>
          <div className="pick-grid">
            {typesIn(catalog, category).map((t) => (
              <button
                key={t.key}
                type="button"
                className="pick"
                aria-pressed={typeKey === t.key}
                onClick={() => {
                  setTypeKey(t.key);
                  go("details");
                }}
              >
                <strong>{t.name}</strong>
              </button>
            ))}
          </div>
          <div className="wiz-actions">
            <button type="button" className="btn-s" onClick={() => go("category")}>
              Back
            </button>
          </div>
        </section>
      )}

      {step === "details" && type && (
        <form
          className="panel fm"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setEmailExists(false);
            setUsernameError("");
            run(
              () => (admin ? adminCheckNewVendor({ typeKey: type.key, ...details }) : startSignup({ typeKey: type.key, ...details })) as never,
              (r) => {
                if (!r.ok && r.fields?.username) {
                  setUsernameError(r.fields.username);
                  setResult(null);
                } else if (r.ok) {
                  if (paid && draft?.typeKey !== type.key) setPaid(false);
                  go("plan");
                } else if (r.error === "EMAIL_EXISTS") {
                  setEmailExists(true);
                  setResult(null);
                }
              },
            );
          }}
        >
          <div>
            <h2>Your details</h2>
            <p className="lead2 mt0">
              Listing as <strong>{type.name}</strong> in {categoryByKey(catalog, type.categoryKey)!.name}.{" "}
              <button type="button" className="btn-g" onClick={() => go("type")}>
                Change
              </button>
            </p>
          </div>
          <Field id="j-name" label={type.key === "academy" ? "Academy or organisation name" : "Business or personal name"} required>
            <input
              id="j-name"
              type="text"
              autoComplete="organization"
              value={details.name}
              onChange={(e) => setDetails({ ...details, name: e.target.value, ...(usernameEdited ? {} : { username: e.target.value.trim() ? suggestUsername(e.target.value) : "" }) })}
            />
          </Field>
          <UsernameField
            id="j-username"
            value={details.username}
            error={usernameError}
            onChange={(u) => {
              setUsernameEdited(true);
              setUsernameError("");
              setDetails({ ...details, username: u });
            }}
          />
          <Field id="j-email" label="Email" required hint={admin ? "The invite link goes to this email. The vendor signs in with it." : "You sign in with this email, and booking requests are sent to it."}>
            <input id="j-email" type="email" autoComplete="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
          </Field>
          <Field id="j-phone" label="Phone" required hint="Sri Lankan or international format. Never shown publicly.">
            <input id="j-phone" type="tel" autoComplete="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
          </Field>
          {emailExists && (
            <div className="alert warn">
              {admin ? "A vendor already uses this email." : <>An account already uses this email. <Link href="/signin">Sign in instead</Link>.</>}
            </div>
          )}
          <Alert result={result} />
          <div className="wiz-actions">
            <button type="button" className="btn-s" onClick={() => go("type")}>
              Back
            </button>
            <button className="btn-p" disabled={pending}>
              {pending ? "Saving…" : "Continue"}
            </button>
          </div>
        </form>
      )}

      {step === "plan" && type && plan && due && (
        <section className="panel">
          <h2>Your listing plan</h2>
          <p className="lead2">One plan for every {type.name.toLowerCase()} listing. This is the platform&#39;s listing fee; you never set prices on eventvendors.lk and we take no commission.</p>
          <div className="paybox">
            <div className="small muted">{plan.name}</div>
            <div className="amt">
              {admin ? "Free first period" : due.free ? "Free" : formatLkr(due.amount)}
              {!admin && due.promo && <span className="was">{formatLkr(plan.amountLkr)}</span>}
            </div>
            <div className="muted">
              {admin
                ? `Added by the admin: the first ${plan.periodMonths} months are free, then ${formatLkr(plan.amountLkr)} per ${plan.periodMonths} months, paid from the dashboard.`
                : due.free
                  ? `Your first ${plan.periodMonths} months are free because you are signing up before ${formatDate(plan.freeUntil!, true).replace(/^\w+, /, "")}. Then ${formatLkr(plan.amountLkr)} per ${plan.periodMonths} months.`
                  : `For ${plan.periodMonths} months, until about ${formatDate(addMonths(today, plan.periodMonths))}. Renew from your dashboard.`}
            </div>
          </div>
          {!admin && due.promo && (
            <div className="alert warn" style={{ marginTop: 12 }}>
              <strong>Promotional price applied.</strong> Until {formatDate(plan.promoUntil!)}.
            </div>
          )}
          {admin && addon && addonDue && (
            <VideoAddonChoice checked={video} onChange={setVideo} amount={addonDue.amount} note={addon.note} label="Include the profile video (recorded as included, no charge)" />
          )}
          <div className="wiz-actions">
            <button type="button" className="btn-s" onClick={() => go("details")}>
              Back
            </button>
            <button type="button" className="btn-p" onClick={() => go(admin ? "invite" : paid ? "password" : "payment")}>
              {admin ? "Continue" : paid ? "Continue" : due.free ? "Continue" : "Continue to payment"}
            </button>
          </div>
        </section>
      )}

      {step === "invite" && admin && type && (
        <section className="panel stack">
          <h2>Send the invite link</h2>
          <dl className="facts">
            <dt>Type</dt>
            <dd>{type.name}</dd>
            <dt>Name</dt>
            <dd>{details.name}</dd>
            <dt>Username</dt>
            <dd>@{details.username}</dd>
            <dt>Email</dt>
            <dd>{details.email}</dd>
            <dt>Phone</dt>
            <dd>{details.phone}</dd>
            <dt>Profile video</dt>
            <dd>{video ? "Included" : "No"}</dd>
          </dl>
          <p className="muted mt0">The vendor gets an email with a link to set their password. Then they sign in and complete the profile, exactly as after a normal sign-up. They start Unverified.</p>
          <Alert result={result} />
          <div className="wiz-actions">
            <button type="button" className="btn-s" onClick={() => go("plan")}>
              Back
            </button>
            <button
              type="button"
              className="btn-p"
              disabled={pending}
              onClick={() =>
                run(
                  () => adminRegisterVendor({ typeKey: type.key, ...details, video }) as never,
                  (r) => {
                    const res = r as unknown as { ok: boolean; error?: string; fields?: Record<string, string>; data?: { id: string; email: string } };
                    if (res.ok && res.data) {
                      setInvited(res.data);
                      setStep("done");
                    } else if (res.fields?.username) {
                      setUsernameError(res.fields.username);
                      go("details");
                    } else if (res.error === "EMAIL_EXISTS") {
                      setEmailExists(true);
                      go("details");
                    }
                  },
                )
              }
            >
              {pending ? "Sending…" : "Send invite link"}
            </button>
          </div>
        </section>
      )}

      {step === "payment" && plan && due && (
        <section className="panel">
          <h2>{due.free ? "Activate your free listing" : "Payment"}</h2>
          <div className="paybox stack">
            {addon && addonDue && <VideoAddonChoice checked={video} onChange={setVideo} amount={addonDue.amount} was={addonDue.promo ? addon.amountLkr : undefined} note={addon.note} />}
            <div>
              <div className="small muted">Amount due</div>
              <div className="amt">{formatLkr(total)}</div>
              {video && addonDue && (
                <div className="small muted">
                  {plan.name}: {due.free ? "free" : formatLkr(due.amount)} · Profile video: {formatLkr(addonDue.amount)}
                </div>
              )}
            </div>
            {due.promo && (
              <div className="alert warn">
                <strong>Promotional price applied.</strong> Until {formatDate(plan.promoUntil!)}.
              </div>
            )}
            {total > 0 && (
              <div className="alert info">
                Test payment: the payment gateway is not connected yet, so &quot;Pay now&quot; records a successful test payment. No card is charged.
              </div>
            )}
          </div>
          <Alert result={result} />
          <div className="wiz-actions">
            <button type="button" className="btn-s" onClick={() => go("plan")}>
              Back
            </button>
            <button
              type="button"
              className="btn-p"
              disabled={pending}
              onClick={() =>
                run(
                  () => payDummy({ video }) as never,
                  (r) => {
                    if (r.ok) {
                      setPaid(true);
                      go("password");
                    }
                  },
                )
              }
            >
              {pending ? "Processing…" : total === 0 ? "Activate free listing" : "Pay now"}
            </button>
          </div>
        </section>
      )}

      {step === "password" && (
        <form
          className="panel fm"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setEmailExists(false);
            run(
              () => completeSignup(pw),
              (r) => {
                if (r.ok && r.data) {
                  setDoneEmail(r.data.email);
                  setResult(null);
                  setStep("done");
                } else if (!r.ok && r.error === "EMAIL_EXISTS") {
                  setEmailExists(true);
                  setResult(null);
                } else if (!r.ok && r.error === "USERNAME_TAKEN") {
                  setUsernameError("Someone took this username while you were signing up. Please choose another.");
                  go("details");
                }
              },
            );
          }}
        >
          <div>
            <h2>Choose a password</h2>
            <p className="lead2 mt0">{paid ? "Payment received. " : ""}You sign in with {details.email || "your email"} and this password.</p>
          </div>
          <input type="email" autoComplete="username" value={details.email} readOnly hidden />
          <Field id="j-pw" label="Password" required hint="At least 8 characters, with a letter and a number.">
            <input id="j-pw" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
          </Field>
          <Field id="j-pw2" label="Repeat the password" required>
            <input id="j-pw2" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
          {emailExists && (
            <div className="alert warn">
              An account already uses this email. <Link href="/signin">Sign in instead</Link>.
            </div>
          )}
          <Alert result={result} />
          <div className="wiz-actions">
            <button
              type="button"
              className="btn-g"
              onClick={async () => {
                if (!confirm("Start again? Your saved details will be cleared.")) return;
                await resetSignup();
                setCategory(null);
                setTypeKey(null);
                setDetails({ name: "", username: "", email: "", phone: "" });
                setUsernameEdited(false);
                setPaid(false);
                setPw({ password: "", confirm: "" });
                go("category");
              }}
            >
              Start again
            </button>
            <button className="btn-p" disabled={pending}>
              {pending ? "Creating your account…" : "Create my account"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

/** "Add a profile video (optional)": a one-time fee on top of the listing. */
function VideoAddonChoice({ checked, onChange, amount, was, note, label }: { checked: boolean; onChange: (v: boolean) => void; amount: number; was?: number; note: string | null; label?: string }) {
  return (
    <label className={"addon" + (checked ? " on" : "")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <strong>{label ?? "Add a profile video (optional)"}</strong>
        {!label && (
          <span className="addon-amt">
            + {formatLkr(amount)}
            {was !== undefined && <span className="was">{formatLkr(was)}</span>}
          </span>
        )}
        <span className="small muted">{note || "One-time fee. We film a short video for your profile."}</span>
      </span>
    </label>
  );
}
