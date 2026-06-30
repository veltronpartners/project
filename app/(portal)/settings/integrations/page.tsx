import { redirect } from "next/navigation";
import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isDirector } from "@/lib/permissions";
import { getGoogleConnectionStatus } from "@/lib/google-calendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SlackForm } from "./slack-form";
import { NotionForm } from "./notion-form";
import { PathwaveForm } from "./pathwave-form";
import { disconnectSlack, disconnectNotion, disconnectPathwave, disconnectGoogleCalendar } from "./actions";

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ google_connected?: string; google_error?: string }>;
}) {
  const user = await getCurrentStaffUser();
  if (!isDirector(user.role)) redirect("/dashboard");

  const { google_connected, google_error } = await searchParams;
  const supabase = await createClient();
  const { data: settings } = await supabase.from("integration_settings").select("*");
  const slack = settings?.find((s) => s.integration === "slack");
  const notion = settings?.find((s) => s.integration === "notion");
  const pathwave = settings?.find((s) => s.integration === "pathwave");
  const google = await getGoogleConnectionStatus();

  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="font-heading text-2xl font-semibold">Integrations</h1>

      <section className="space-y-4 rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-medium">Slack</h2>
          <div className="flex items-center gap-2">
            <Badge variant={slack?.is_connected ? "default" : "outline"}>
              {slack?.is_connected ? "Connected" : "Disconnected"}
            </Badge>
            {slack?.is_connected && (
              <form action={disconnectSlack}>
                <Button type="submit" variant="outline" size="sm">
                  Disconnect
                </Button>
              </form>
            )}
          </div>
        </div>
        <SlackForm channel={slack?.config?.channel ?? ""} events={slack?.config?.events ?? []} />
      </section>

      <section className="space-y-4 rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-medium">Notion</h2>
          <div className="flex items-center gap-2">
            <Badge variant={notion?.is_connected ? "default" : "outline"}>
              {notion?.is_connected ? "Connected" : "Disconnected"}
            </Badge>
            {notion?.is_connected && (
              <form action={disconnectNotion}>
                <Button type="submit" variant="outline" size="sm">
                  Disconnect
                </Button>
              </form>
            )}
          </div>
        </div>
        <NotionForm />
      </section>

      <section className="space-y-4 rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-medium">PathWave</h2>
          <div className="flex items-center gap-2">
            <Badge variant={pathwave?.is_connected ? "default" : "outline"}>
              {pathwave?.is_connected ? "Connected" : "Disconnected"}
            </Badge>
            {pathwave?.is_connected && (
              <form action={disconnectPathwave}>
                <Button type="submit" variant="outline" size="sm">
                  Disconnect
                </Button>
              </form>
            )}
          </div>
        </div>
        <p className="text-xs text-text-muted">
          Used for bulk SMS/Email/WhatsApp campaigns to Contacts (director and secretary only) and SMS backup
          codes for two-factor authentication.
        </p>
        <PathwaveForm />
      </section>

      <section className="space-y-4 rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-medium">Google Calendar</h2>
          <div className="flex items-center gap-2">
            <Badge variant={google.connected ? "default" : "outline"}>
              {google.connected ? "Connected" : "Disconnected"}
            </Badge>
            {google.connected ? (
              <form action={disconnectGoogleCalendar}>
                <Button type="submit" variant="outline" size="sm">
                  Disconnect
                </Button>
              </form>
            ) : (
              <Button asChild size="sm">
                <a href="/api/integrations/google-calendar/authorize">Connect Google Calendar</a>
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-text-muted">
          One shared company Google account, connected here by a Director. Meetings created on the portal
          calendar push to this account&apos;s primary calendar and stay in sync both ways.
          {google.connected && google.email && <> Connected as <strong>{google.email}</strong>.</>}
        </p>
        {google_connected && <p className="text-sm text-success">Google Calendar connected.</p>}
        {google_error && <p className="text-sm text-danger">{google_error}</p>}
      </section>
    </div>
  );
}
