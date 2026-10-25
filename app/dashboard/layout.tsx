import type { Metadata } from "next";
import { Suspense } from "react";
import Footer from "@/components/site/Footer";
import SiteHeader from "@/components/site/SiteHeader";
import ShellNav from "@/components/dash/ShellNav";
import { requireVendorPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SkDashPage, SkNav } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Dashboard | eventvendors.lk", robots: { index: false } };

async function Nav() {
  const user = await requireVendorPage();
  const sb = await createClient();
  const { data } = await sb.from("vendors").select("display_name, username").eq("id", user.id).maybeSingle();
  return (
    <ShellNav
      who={data?.display_name ?? user.email}
      items={[
        { href: "/dashboard", label: "Overview", exact: true },
        { href: "/dashboard/profile", label: "Profile" },
        { href: "/dashboard/photos", label: "Photos" },
        { href: "/dashboard/availability", label: "Availability" },
        { href: "/dashboard/requests", label: "Booking requests" },
        { href: "/dashboard/flash", label: "Flash offers" },
        { href: "/dashboard/account", label: "Account" },
        ...(data ? [{ href: "/v/" + data.username, label: "Preview profile", external: true }] : []),
      ]}
    />
  );
}

/** Signed-in vendors only (the proxy redirects others; each page checks again on the server). */
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div data-notranslate data-shell>
      <SiteHeader role="vendor" />
      <div className="wrap page">
        <div className="shell">
          <Suspense fallback={<SkNav />}>
            <Nav />
          </Suspense>
          <main style={{ minWidth: 0 }}>
            <Suspense fallback={<SkDashPage />}>{children}</Suspense>
          </main>
        </div>
      </div>
      <Footer base="/" />
    </div>
  );
}
