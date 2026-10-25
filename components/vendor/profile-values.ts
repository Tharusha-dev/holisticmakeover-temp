import type { VendorRecord } from "@/lib/vendors";
import type { ProfileValues } from "./ProfileForm";

/** The serialisable subset of a vendor record that the profile form edits. */
export function toProfileValues(r: VendorRecord): ProfileValues {
  return {
    vendorTypeId: r.vendorTypeId,
    displayName: r.displayName,
    companyName: r.companyName,
    phone: r.phone,
    bio: r.bio,
    gender: r.gender,
    links: r.links,
    attrs: r.attrs,
    locationIds: r.locationIds,
    languageIds: r.languageIds,
  };
}
