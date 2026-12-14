import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@orbit/ui/components/button";
import { Card, CardContent, CardFooter } from "@orbit/ui/components/card";
import { Label } from "@orbit/ui/components/label";
import { Input } from "@orbit/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@orbit/ui/components/select";
import { useUser } from "@/app/store/user.store";
import {
  updateUserProfile,
  type AdminUserDetails,
  type ProfileChanges,
} from "../api/users.api";
import { CopyValue, timestamp } from "@/components/directory-details";

const names = [
  ["firstName", "First name"],
  ["lastName", "Last name"],
  ["displayName", "Display name"],
] as const;

/** Edits the selected account while retaining its saved values until the patch succeeds. */
export function ProfilePanel({ user }: { user: AdminUserDetails }) {
  const isSelf = useUser()?.id === user.id;
  const [draft, setDraft] = useState<ProfileChanges>({});
  const save = useMutation(updateUserProfile(user.id, isSelf));
  const original = {
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    displayName: user.name ?? "",
    status: user.status,
  };
  const changes: ProfileChanges = {};
  for (const [key] of names) {
    if (draft[key] !== undefined && draft[key].trim() !== original[key])
      changes[key] = draft[key].trim();
  }
  if (draft.status && draft.status !== original.status)
    changes.status = draft.status;
  const dirty = Object.keys(changes).length > 0;
  const invalid = names.some(
    ([key]) => changes[key] !== undefined && changes[key].length < 2,
  );

  return (
    <form
      aria-label="User profile"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !invalid && !save.isPending)
          save.mutate(changes, { onSuccess: () => setDraft({}) });
      }}
    >
      <Card>
        <CardContent className="space-y-6">
          <fieldset
            disabled={save.isPending}
            className="grid gap-4 sm:grid-cols-2"
          >
            <legend className="sr-only">Editable profile details</legend>
            {names.map(([key, label]) => (
              <div className="space-y-2" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  value={draft[key] ?? original[key]}
                  maxLength={50}
                  aria-invalid={
                    changes[key] !== undefined && changes[key].length < 2
                  }
                  onChange={(event) => {
                    setDraft({ ...draft, [key]: event.target.value });
                    save.reset();
                  }}
                />
              </div>
            ))}
            <div className="space-y-2">
              <Label htmlFor="account-status">Status</Label>
              <Select
                value={draft.status ?? original.status}
                disabled={isSelf || save.isPending}
                onValueChange={(status) => {
                  if (status === "active" || status === "suspended") {
                    setDraft({ ...draft, status });
                    save.reset();
                  }
                }}
              >
                <SelectTrigger id="account-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </fieldset>
          <dl className="grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
            {[
              [
                "Email",
                <CopyValue key="email" label="email" value={user.email} />,
              ],
              [
                "User ID",
                <CopyValue key="id" label="user ID" value={user.id} />,
              ],
              [
                "Authentication provider",
                { email: "Email", google: "Google", github: "GitHub" }[
                  user.authProvider
                ] ?? user.authProvider,
              ],
              [
                "Email verification",
                user.emailVerified ? "Verified" : "Unverified",
              ],
              ["Joined", timestamp(user.createdAt)],
              ["Last updated", timestamp(user.updatedAt)],
            ].map(([label, value]) => (
              <div key={String(label)} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1">{value}</dd>
              </div>
            ))}
          </dl>
          {invalid && (
            <p role="alert" className="text-sm text-destructive">
              Edited names need at least two characters.
            </p>
          )}
          {save.error && (
            <p role="alert" className="text-sm text-destructive">
              {save.error.message}
            </p>
          )}
          {save.isSuccess && !dirty && (
            <p role="status" className="text-sm text-muted-foreground">
              Changes saved.
            </p>
          )}
        </CardContent>
        {dirty && (
          <CardFooter className="flex-wrap justify-end gap-2">
            {changes.status === "suspended" && (
              <p className="mr-auto text-sm text-muted-foreground">
                Suspending this account signs the user out of all devices.
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => {
                setDraft({});
                save.reset();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || invalid}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </CardFooter>
        )}
      </Card>
    </form>
  );
}
