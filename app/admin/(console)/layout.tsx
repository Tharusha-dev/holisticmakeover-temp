import type { Metadata } from "next";
import { Suspense } from "react";
import Footer from "@/components/site/Footer";
import SiteHeader from "@/components/site/SiteHeader";
import ShellNav from "@/components/dash/ShellNav";
import { requireAdminPage } from "@/lib/auth";
import { SkDashPage, SkNav } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Admin | eventvendors.lk", robots: { index: false } };

async function Nav() {
  const admin = await requireAdminPage();
  return (
    <ShellNav
      who={admin.email}
      items={[
        { href: "/admin", label: "Dashboard", exact: true },
        { href: "/admin/vendors", label: "Vendors" },
        { href: "/admin/customers", label: "Customers" },
        { href: "/admin/requests", label: "Booking requests" },
        { href: "/admin/reviews", label: "Bookings to review" },
        { href: "/admin/flash", label: "Flash offers" },
        { href: "/admin/plans", label: "Plans and payments" },
        { href: "/admin/videos", label: "Profile videos" },
        { href: "/admin/drafts", label: "Sign-up drafts" },
        { href: "/admin/emails", label: "Email log" },
        { href: "/admin/discounts", label: "Settings: member discounts" },
        { href: "/admin/settings", label: "Settings: emails" },
        { href: "/admin/options", label: "Settings: option lists" },
        { href: "/admin/audit", label: "Audit log" },
        { href: "/admin/account", label: "Account" },
      ]}
    />
  );
}

/** Admin only: the proxy redirects others, and every page and action checks the role again. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div data-notranslate data-shell>
      <SiteHeader role="admin" />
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
