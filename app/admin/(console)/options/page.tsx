import OptionsEditor from "@/components/admin/OptionsEditor";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";

/** Edit the option lists from section 2: add, rename, hide; never delete one in use. */
export default async function OptionsPage() {
  await requireAdminPage("/admin/options");
  const catalog = await getCatalog();
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Option lists</h1>
        <p>
          These lists drive both the vendor profile forms and the customer filters. Renaming changes the label everywhere. Hidden options stay on vendors who
          already chose them but are not offered to anyone new. Options in use cannot be deleted; hide them instead.
        </p>
      </div>
      <OptionsEditor catalog={catalog} />
    </div>
  );
}
