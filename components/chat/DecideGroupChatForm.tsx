"use client";

import { useActionState, useState } from "react";
import { decideGroupChat, type FormState } from "@/app/(portal)/chat/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function DecideGroupChatForm({ channelId }: { channelId: string }) {
  const [showReject, setShowReject] = useState(false);
  const approveAction = decideGroupChat.bind(null, channelId, "active");
  const rejectAction = decideGroupChat.bind(null, channelId, "rejected");
  const [approveState, approveFormAction, approvePending] = useActionState<FormState, FormData>(
    approveAction,
    undefined,
  );
  const [rejectState, rejectFormAction, rejectPending] = useActionState<FormState, FormData>(
    rejectAction,
    undefined,
  );

  if (showReject) {
    return (
      <form action={rejectFormAction} className="space-y-2">
        <Textarea name="reason" rows={2} placeholder="Reason for not approving (optional)" />
        {rejectState?.error && <p className="text-sm text-danger">{rejectState.error}</p>}
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" size="sm" disabled={rejectPending}>
            {rejectPending ? "Submitting…" : "Confirm: don't approve"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowReject(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-2">
      <form action={approveFormAction}>
        {approveState?.error && <p className="text-sm text-danger">{approveState.error}</p>}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={approvePending}>
            {approvePending ? "Approving…" : "Approve"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowReject(true)}>
            Don't approve
          </Button>
        </div>
      </form>
    </div>
  );
}
