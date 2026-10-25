import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import NewPasswordForm from "@/components/site/NewPasswordForm";
import { getSessionUser } from "@/lib/auth";
import { SkForm } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Choose a new password | eventvendors.lk" };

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

export default function ResetPasswordPage() {
  return (
    <div className="wrap page">
      <div className="auth-wrap">
        <div className="pg-head">
          <h1>Choose a new password</h1>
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
