"use client";

import { useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

type StaffOption = { id: string; full_name: string; email: string };
type ContactOption = { id: string; full_name: string; organisation: string | null; contact_type: string | null };

const CONTACT_TYPE_LABELS: Record<string, string> = {
  portfolio_contact: "Portfolio contacts",
  investor: "Investors",
  advisor: "Advisors",
  legal: "Legal",
  partner: "Partners",
  vendor: "Vendors",
  other: "Other contacts",
};

export function AttendeePicker({
  users,
  contacts,
  defaultStaffIds = [],
  defaultContactIds = [],
}: {
  users: StaffOption[];
  contacts: ContactOption[];
  defaultStaffIds?: string[];
  defaultContactIds?: string[];
}) {
  const [staffIds, setStaffIds] = useState<string[]>(defaultStaffIds);
  const [contactIds, setContactIds] = useState<string[]>(defaultContactIds);

  const contactGroups = useMemo(() => {
    const groups = new Map<string, ContactOption[]>();
    for (const contact of contacts) {
      const key = contact.contact_type ?? "other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(contact);
    }
    return [...groups.entries()];
  }, [contacts]);

  const selectedStaff = users.filter((u) => staffIds.includes(u.id));
  const selectedContacts = contacts.filter((c) => contactIds.includes(c.id));

  function toggleStaff(id: string) {
    setStaffIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function toggleContact(id: string) {
    setContactIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="space-y-2">
      {staffIds.map((id) => (
        <input key={id} type="hidden" name="attendees" value={id} />
      ))}
      {contactIds.map((id) => (
        <input key={id} type="hidden" name="contact_attendees" value={id} />
      ))}

      {(selectedStaff.length > 0 || selectedContacts.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {selectedStaff.map((u) => (
            <Badge key={u.id} variant="secondary" className="gap-1">
              {u.full_name}
              <button type="button" onClick={() => toggleStaff(u.id)} aria-label={`Remove ${u.full_name}`}>
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          {selectedContacts.map((c) => (
            <Badge key={c.id} variant="outline" className="gap-1">
              {c.full_name}
              <button type="button" onClick={() => toggleContact(c.id)} aria-label={`Remove ${c.full_name}`}>
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <Command className="rounded-md border border-border">
        <CommandInput placeholder="Search staff or contacts…" />
        <CommandList>
          <CommandEmpty>No match found.</CommandEmpty>
          <CommandGroup heading="Veltron staff">
            {users.map((u) => (
              <CommandItem
                key={u.id}
                value={`${u.full_name} ${u.email}`}
                data-checked={staffIds.includes(u.id)}
                onSelect={() => toggleStaff(u.id)}
              >
                {u.full_name}
                <span className="ml-2 text-xs text-text-muted">{u.email}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          {contactGroups.map(([type, items]) => (
            <CommandGroup key={type} heading={CONTACT_TYPE_LABELS[type] ?? "Other contacts"}>
              {items.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${c.full_name} ${c.organisation ?? ""}`}
                  data-checked={contactIds.includes(c.id)}
                  onSelect={() => toggleContact(c.id)}
                >
                  {c.full_name}
                  {c.organisation && <span className="ml-2 text-xs text-text-muted">{c.organisation}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </div>
  );
}
