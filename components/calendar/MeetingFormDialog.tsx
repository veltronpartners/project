"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createMeeting, updateMeeting, cancelMeeting, deleteMeeting, type FormState } from "@/app/(portal)/meetings/actions";
import { AttendeePicker } from "./AttendeePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Meeting } from "@/types";

type StaffOption = { id: string; full_name: string; email: string };
type ContactOption = { id: string; full_name: string; organisation: string | null; contact_type: string | null };

function toLocalInputValue(date: Date) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export function MeetingFormDialog({
  open,
  onOpenChange,
  meeting,
  defaultDate,
  users,
  contacts,
  portfolios,
  canDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting?: Meeting & { contact_attendees?: string[] };
  defaultDate?: Date;
  users: StaffOption[];
  contacts: ContactOption[];
  portfolios: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const isEdit = !!meeting;
  const action = isEdit ? updateMeeting.bind(null, meeting!.id) : createMeeting;
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const lastState = useRef<FormState>(undefined);

  useEffect(() => {
    if (state && state !== lastState.current && state.success) {
      onOpenChange(false);
    }
    lastState.current = state;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (!open) setConfirmingDelete(false);
  }, [open]);

  async function handleDelete() {
    if (!meeting) return;
    const result = await deleteMeeting(meeting.id);
    if (result?.error) {
      alert(result.error);
      return;
    }
    onOpenChange(false);
  }

  async function handleCancel() {
    if (!meeting) return;
    await cancelMeeting(meeting.id);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit meeting" : "New meeting"}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" name="title" defaultValue={meeting?.title} required />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="meeting_type">Type</Label>
              <Select name="meeting_type" defaultValue={meeting?.meeting_type ?? undefined}>
                <SelectTrigger id="meeting_type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="portfolio_checkin">Portfolio check-in</SelectItem>
                  <SelectItem value="internal">Internal</SelectItem>
                  <SelectItem value="external">External</SelectItem>
                  <SelectItem value="board">Board</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date &amp; time *</Label>
              <Input
                id="date"
                name="date"
                type="datetime-local"
                defaultValue={
                  meeting ? toLocalInputValue(new Date(meeting.date)) : defaultDate ? toLocalInputValue(defaultDate) : undefined
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration_minutes">Duration (minutes)</Label>
              <Input id="duration_minutes" name="duration_minutes" type="number" defaultValue={meeting?.duration_minutes ?? undefined} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location / link</Label>
              <Input id="location" name="location" defaultValue={meeting?.location ?? undefined} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="portfolio_id">Linked portfolio</Label>
              <Select name="portfolio_id" defaultValue={meeting?.portfolio_id ?? undefined}>
                <SelectTrigger id="portfolio_id">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  {portfolios.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Attendees</Label>
            <AttendeePicker
              users={users}
              contacts={contacts}
              defaultStaffIds={meeting?.attendees ?? []}
              defaultContactIds={meeting?.contact_attendees ?? []}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="agenda">Agenda</Label>
            <Textarea id="agenda" name="agenda" rows={3} defaultValue={meeting?.agenda ?? undefined} />
          </div>

          {state?.error && <p className="text-sm text-danger">{state.error}</p>}

          <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
            <div className="flex gap-2">
              {isEdit && meeting!.status === "scheduled" && (
                <Button type="button" variant="outline" onClick={handleCancel}>
                  Cancel meeting
                </Button>
              )}
              {isEdit && canDelete && (
                confirmingDelete ? (
                  <Button type="button" variant="destructive" onClick={handleDelete}>
                    Confirm delete
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" className="text-danger" onClick={() => setConfirmingDelete(true)}>
                    Delete
                  </Button>
                )
              )}
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : isEdit ? "Save changes" : "Schedule meeting"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
