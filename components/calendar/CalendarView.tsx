"use client";

import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { MeetingFormDialog } from "./MeetingFormDialog";
import type { Meeting } from "@/types";

const TYPE_COLOR: Record<string, string> = {
  portfolio_checkin: "bg-veltron-gold",
  internal: "bg-success",
  external: "bg-warning",
  board: "bg-danger",
};

const DELETE_ROLES = ["director", "secretary"];

type StaffOption = { id: string; full_name: string; email: string };
type ContactOption = { id: string; full_name: string; organisation: string | null; contact_type: string | null };

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

export function CalendarView({
  meetings,
  users,
  contacts,
  portfolios,
  currentUser,
}: {
  meetings: (Meeting & { contact_attendees?: string[] })[];
  users: StaffOption[];
  contacts: ContactOption[];
  portfolios: { id: string; name: string }[];
  currentUser: { id: string; role: string };
}) {
  const [selected, setSelected] = useState<Date>(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<(Meeting & { contact_attendees?: string[] }) | undefined>(undefined);

  const meetingDates = meetings.map((m) => new Date(m.date));
  const dayMeetings = meetings.filter((m) => sameDay(new Date(m.date), selected));

  function openCreate() {
    setEditingMeeting(undefined);
    setDialogOpen(true);
  }
  function openEdit(meeting: Meeting & { contact_attendees?: string[] }) {
    setEditingMeeting(meeting);
    setDialogOpen(true);
  }

  function canDeleteMeeting(meeting: Meeting) {
    return DELETE_ROLES.includes(currentUser.role) || meeting.organiser_id === currentUser.id;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-6 md:grid-cols-[auto_1fr]">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => date && setSelected(date)}
          modifiers={{ hasMeeting: meetingDates }}
          modifiersClassNames={{ hasMeeting: "font-bold underline" }}
          className="rounded-md border border-border"
        />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-semibold">
              {selected.toLocaleDateString(undefined, { dateStyle: "full" })}
            </h3>
            <Button size="sm" onClick={openCreate}>
              New meeting
            </Button>
          </div>
          {dayMeetings.length === 0 ? (
            <EmptyState message="No meetings on this day." />
          ) : (
            <div className="space-y-2">
              {dayMeetings.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openEdit(m)}
                  className="flex w-full items-center gap-2 rounded-md border border-border px-3 py-2 text-left hover:bg-muted/30"
                >
                  <span className={`h-2 w-2 rounded-full ${TYPE_COLOR[m.meeting_type ?? "internal"]}`} />
                  <div>
                    <p className="text-sm font-medium">
                      {m.title}
                      {m.status === "cancelled" && <span className="ml-2 text-xs text-danger">Cancelled</span>}
                    </p>
                    <p className="text-xs text-text-muted">
                      {new Date(m.date).toLocaleTimeString(undefined, { timeStyle: "short" })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <MeetingFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        meeting={editingMeeting}
        defaultDate={selected}
        users={users}
        contacts={contacts}
        portfolios={portfolios}
        canDelete={editingMeeting ? canDeleteMeeting(editingMeeting) : false}
      />
    </div>
  );
}
