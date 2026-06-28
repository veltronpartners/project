"use client";

import { useState } from "react";
import {
  changeUserRole,
  setUserActive,
  resetUser2fa,
  resendOnboardingLink,
  resetUserPassword,
  deleteStaffAccount,
} from "./actions";
import { ROLE_LABELS, type Role, type User } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export function UserRow({
  user,
  isSelf,
  onboardingComplete,
  canDelete,
}: {
  user: User;
  isSelf: boolean;
  onboardingComplete: boolean;
  canDelete: boolean;
}) {
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetPasswordSent, setResetPasswordSent] = useState(false);

  async function handleResend() {
    setResending(true);
    setResendError(null);
    const result = await resendOnboardingLink(user.id);
    setResending(false);
    if (result?.error) setResendError(result.error);
  }

  async function handleResetPassword() {
    setResettingPassword(true);
    setResetPasswordError(null);
    const result = await resetUserPassword(user.id);
    setResettingPassword(false);
    if (result?.error) setResetPasswordError(result.error);
    else setResetPasswordSent(true);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    const result = await deleteStaffAccount(user.id);
    setDeleting(false);
    if (result?.error) setDeleteError(result.error);
    else setDeleteOpen(false);
  }

  return (
    <tr className="border-t border-border">
      <td className="px-4 py-2">
        <div className="font-medium">{user.full_name}</div>
        <div className="text-xs text-text-muted">{user.email}</div>
      </td>
      <td className="px-4 py-2">
        <Select
          defaultValue={user.role}
          disabled={isSelf}
          onValueChange={(role) => changeUserRole(user.id, role as Role)}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {ROLE_LABELS[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="px-4 py-2">
        <Badge variant={user.is_active ? "default" : "outline"}>
          {user.is_active ? "Active" : "Deactivated"}
        </Badge>
      </td>
      <td className="px-4 py-2">
        {onboardingComplete ? (
          <Badge>Onboarded</Badge>
        ) : (
          <div className="space-y-1">
            <Badge variant="outline">Pending</Badge>
            <Button type="button" variant="outline" size="sm" disabled={resending} onClick={handleResend}>
              {resending ? "Sending…" : "Resend link"}
            </Button>
            {resendError && <p className="text-xs text-danger">{resendError}</p>}
          </div>
        )}
      </td>
      <td className="px-4 py-2">
        <Badge variant="outline">{user.two_factor_enabled ? "Enabled" : "Not set up"}</Badge>
      </td>
      <td className="px-4 py-2">
        <div className="flex gap-2">
          {!isSelf && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setUserActive(user.id, !user.is_active)}
            >
              {user.is_active ? "Deactivate" : "Reactivate"}
            </Button>
          )}
          {user.two_factor_enabled && (
            <Button type="button" variant="outline" size="sm" onClick={() => resetUser2fa(user.id)}>
              Reset 2FA
            </Button>
          )}
          {!isSelf && (
            <div className="space-y-1">
              <Button type="button" variant="outline" size="sm" disabled={resettingPassword} onClick={handleResetPassword}>
                {resettingPassword ? "Sending…" : resetPasswordSent ? "Link sent" : "Reset password"}
              </Button>
              {resetPasswordError && <p className="text-xs text-danger">{resetPasswordError}</p>}
            </div>
          )}
          {canDelete && !isSelf && (
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="destructive" size="sm">
                  Delete
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete {user.full_name}'s account?</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-text-muted">
                  This permanently removes their portal login and, if they have one, their real
                  @veltronpartners.com mailbox. This can't be undone.
                </p>
                {deleteError && <p className="text-sm text-danger">{deleteError}</p>}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="destructive" disabled={deleting} onClick={handleDelete}>
                    {deleting ? "Deleting…" : "Delete permanently"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </td>
    </tr>
  );
}
