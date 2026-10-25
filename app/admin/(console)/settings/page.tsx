import { AdminEmails, PlatformSettings } from "@/components/admin/SettingsForms";
import { requireAdminPage } from "@/lib/auth";
import { ADMIN_EMAIL } from "@/lib/server-env";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  await requireAdminPage("/admin/settings");
  const sb = await createClient();
  const [{ data: emails }, { data: settings }] = await Promise.all([
    sb.from("admin_notification_emails").select("id, email, active").order("created_at"),
    sb.from("settings").select("key, value"),
  ]);
  const values = Object.fromEntries((settings ?? []).map((s) => [s.key, String(s.value ?? "")]));
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Settings</h1>
        <p>Who receives booking request emails, and platform limits.</p>
      </div>
      <AdminEmails rows={emails ?? []} fallback={ADMIN_EMAIL} />
      <PlatformSettings values={values} />
    </div>
  );
}
