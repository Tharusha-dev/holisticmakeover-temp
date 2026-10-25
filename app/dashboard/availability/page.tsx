import AvailabilityTabs from "@/components/vendor/AvailabilityTabs";
import { requireVendorPage } from "@/lib/auth";

export default async function AvailabilityPage({ searchParams }: PageProps<"/dashboard/availability">) {
  await requireVendorPage("/dashboard/availability");
  const sp = await searchParams;
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Availability</h1>
        <p>
          You are available all day, every day, unless you block time here. Customers searching for a date only see you when you are free for the whole time
          they need. Booking requests never block time on their own. Blackout dates are days on which you do not give member discounts.
        </p>
      </div>
      <AvailabilityTabs requestHref="/dashboard/requests" initial={sp.tab === "blackouts" ? "blackouts" : "calendar"} />
    </div>
  );
}
