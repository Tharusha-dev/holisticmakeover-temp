import { PasswordForm } from "@/components/vendor/AccountForms";
import { requireAdminPage } from "@/lib/auth";

/** The single admin login can change its password here; forgot-password works from /admin/login. */
export default async function AdminAccountPage() {
  const admin = await requireAdminPage("/admin/account");
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Admin account</h1>
        <p>Signed in as {admin.email}. There is one admin login; it cannot be added to or shared from here.</p>
      </div>
      <section className="panel">
        <h2>Change password</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
