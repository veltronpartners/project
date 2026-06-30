"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MeetingFormDialog } from "@/components/calendar/MeetingFormDialog";
import type { Meeting } from "@/types";

type StaffOption = { id: string; full_name: string; email: string };
type ContactOption = { id: string; full_name: string; organisation: string | null; contact_type: string | null };

export function EditMeetingButton({
  meeting,
  users,
  contacts,
  portfolios,
  canDelete,
}: {
  meeting: Meeting & { contact_attendees?: string[] };
  users: StaffOption[];
  contacts: ContactOption[];
  portfolios: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <MeetingFormDialog
        open={open}
        onOpenChange={setOpen}
        meeting={meeting}
        users={users}
        contacts={contacts}
        portfolios={portfolios}
        canDelete={canDelete}
      />
    </>
  );
}
