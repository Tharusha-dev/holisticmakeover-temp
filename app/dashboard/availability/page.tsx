import AvailabilityCalendar from "@/components/vendor/AvailabilityCalendar";
import { requireVendorPage } from "@/lib/auth";

export default async function AvailabilityPage() {
  await requireVendorPage("/dashboard/availability");
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Availability</h1>
        <p>
          You are available all day, every day, unless you block time here. Customers searching for a date only see you when you are free for the whole time
          they need. Booking requests never block time on their own.
        </p>
      </div>
      <AvailabilityCalendar requestHref="/dashboard/requests" />
    </div>
  );
}
