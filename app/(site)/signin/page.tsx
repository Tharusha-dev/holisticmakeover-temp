import type { Metadata } from "next";
import { Suspense } from "react";
import SignInForm from "@/components/site/SignInForm";

export const metadata: Metadata = { title: "Sign in | eventvendors.lk" };

const NOTICES: Record<string, [kind: string, text: string]> = {
  "link-expired": ["err", "That link has expired or was already used. Sign in, or ask for a new link."],
  "email-pending": ["info", "Thank you. Now open the link we sent to your other email address to finish the change."],
  signed_out: ["info", "You have been signed out."],
};

async function Notice({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const sp = await searchParams;
  const n = NOTICES[String(sp.notice ?? "")];
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <>
      {n && (
        <div className={"alert " + n[0]} style={{ marginBottom: 16 }}>
          {n[1]}
        </div>
      )}
      <SignInForm next={next} />
    </>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <div className="wrap page">
      <div className="auth-wrap">
        <div className="pg-head">
          <h1>Sign in</h1>
          <p>For vendors, event prep providers, academies and coaches. Customers do not need an account.</p>
        </div>
        <div className="panel">
          <Suspense fallback={<SignInForm />}>
            <Notice searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
