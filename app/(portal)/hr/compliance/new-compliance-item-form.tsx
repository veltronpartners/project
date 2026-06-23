"use client";

import { useActionState, useState } from "react";
import { addComplianceItem, type FormState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function NewComplianceItemForm({ staff }: { staff: { id: string; full_name: string }[] }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(addComplianceItem, undefined);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        Add Item
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-border p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="user_id">Employee *</Label>
          <Select name="user_id" required>
            <SelectTrigger id="user_id">
              <SelectValue placeholder="Select employee" />
            </SelectTrigger>
            <SelectContent>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="item_type">Type *</Label>
          <Select name="item_type" required>
            <SelectTrigger id="item_type">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="id_document">ID Document</SelectItem>
              <SelectItem value="work_permit">Work Permit</SelectItem>
              <SelectItem value="contract">Contract</SelectItem>
              <SelectItem value="nda">NDA</SelectItem>
              <SelectItem value="certification">Certification</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="title">Title *</Label>
          <Input id="title" name="title" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="issue_date">Issue date</Label>
          <Input id="issue_date" name="issue_date" type="date" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="expiry_date">Expiry date</Label>
          <Input id="expiry_date" name="expiry_date" type="date" />
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Adding…" : "Add item"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
