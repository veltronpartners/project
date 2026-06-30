import { getCurrentStaffUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { CalendarView } from "@/components/calendar/CalendarView";
import type { Meeting } from "@/types";

export default async function CalendarPage() {
  const user = await getCurrentStaffUser();
  const supabase = await createClient();
  const now = new Date();
  const windowStart = new Date(now.getFullYear() - 1, now.getMonth(), 1).toISOString();
  const windowEnd = new Date(now.getFullYear() + 1, now.getMonth(), 1).toISOString();

  const [{ data: meetings }, { data: users }, { data: contacts }, { data: portfolios }, { data: contactAttendeeRows }] =
    await Promise.all([
      supabase
        .from("meetings")
        .select("*")
        .neq("status", "cancelled")
        .gte("date", windowStart)
        .lt("date", windowEnd)
        .order("date"),
      supabase
        .from("users")
        .select("id, full_name, email")
        .eq("is_active", true)
        .neq("email", "system@veltronpartners.com")
        .order("full_name"),
      supabase
        .from("contacts")
        .select("id, full_name, organisation, contact_type")
        .eq("status", "active")
        .order("full_name"),
      supabase.from("portfolio_companies").select("id, name").order("name"),
      supabase.from("meeting_contact_attendees").select("meeting_id, contact_id"),
    ]);

  const contactsByMeeting = new Map<string, string[]>();
  for (const row of contactAttendeeRows ?? []) {
    const list = contactsByMeeting.get(row.meeting_id) ?? [];
    list.push(row.contact_id);
    contactsByMeeting.set(row.meeting_id, list);
  }

  const meetingsWithContacts = (meetings ?? []).map((m) => ({
    ...(m as Meeting),
    contact_attendees: contactsByMeeting.get(m.id) ?? [],
  }));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-semibold">Calendar</h1>
      <CalendarView
        meetings={meetingsWithContacts}
        users={users ?? []}
        contacts={contacts ?? []}
        portfolios={portfolios ?? []}
        currentUser={{ id: user.id, role: user.role }}
      />
    </div>
  );
}
