"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setLoyaltyPartner } from "@/app/actions/vendor";
import { Alert, useAction } from "@/components/ui/form";

/** The Loyalty Partner switch, on the vendor's profile page and on the admin's vendor page. */
export default function LoyaltySwitch({ on, vendorId, eligible = true }: { on: boolean; vendorId?: string; eligible?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(on);
  const { pending, result, run } = useAction();
  return (
    <section className="panel loyalty">
      <div className="row-between" style={{ alignItems: "flex-start", gap: 16 }}>
        <div>
          <h2>Loyalty Partner</h2>
          <p className="muted mt0">
            {eligible
              ? "On by default. Silver and Gold customers get their member discount off your standard fee, except on your blackout dates. Switching off removes the discount badge from your profile and leaves you out of the discount search filter."
              : "Member discounts are not offered for this vendor type."}
          </p>
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            role="switch"
            checked={value}
            disabled={pending || !eligible}
            aria-label="Loyalty Partner"
            onChange={(e) => {
              const next = e.target.checked;
              setValue(next);
              run(() => setLoyaltyPartner(next, vendorId), (r) => (r.ok ? router.refresh() : setValue(!next)));
            }}
          />
          <span aria-hidden="true" />
        </label>
      </div>
      <Alert result={result} />
    </section>
  );
}
