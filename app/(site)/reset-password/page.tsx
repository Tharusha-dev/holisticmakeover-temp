import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import NewPasswordForm from "@/components/site/NewPasswordForm";
import { getSessionUser } from "@/lib/auth";
import { SkForm } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Choose a new password | eventvendors.lk" };

/** Vendors the admin registered arrive here from their invite link. */
async function Title({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const sp = await searchParams;
  return sp.invite ? (
    <>
      <h1>Set your password</h1>
      <p>Welcome to eventvendors.lk. Choose a password, then complete your profile from your dashboard.</p>
    </>
  ) : (
    <h1>Choose a new password</h1>
  );
}

async function Body() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="alert err">
        This reset link has expired or was already used. <Link href="/signin">Ask for a new link</Link>.
      </div>
    );
  }
  return <NewPasswordForm email={user.email} home={user.isAdmin ? "/admin" : "/dashboard"} />;
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <div className="wrap page">
      <div className="auth-wrap">
        <div className="pg-head">
          <Suspense fallback={<h1>Choose a password</h1>}>
            <Title searchParams={searchParams} />
          </Suspense>
        </div>
        <div className="panel">
          <Suspense fallback={<SkForm fields={2} />}>
            <Body />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
