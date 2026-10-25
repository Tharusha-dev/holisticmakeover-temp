import type { Metadata } from "next";
import { Suspense } from "react";
import Footer from "@/components/site/Footer";
import SiteHeader from "@/components/site/SiteHeader";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export const metadata: Metadata = { title: "Admin sign in | eventvendors.lk", robots: { index: false } };

async function Form({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const sp = await searchParams;
  return <AdminLoginForm next={typeof sp.next === "string" ? sp.next : "/admin"} />;
}

/** The single admin login. There is no admin sign-up. */
export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div data-notranslate data-shell>
      <SiteHeader />
      <div className="wrap page">
        <div className="auth-wrap">
          <div className="pg-head">
            <h1>Admin sign in</h1>
          </div>
          <div className="panel">
            <Suspense fallback={<AdminLoginForm next="/admin" />}>
              <Form searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </div>
      <Footer base="/" />
    </div>
  );
}
