import Link from "next/link";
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
import {
  CopyValue,
  DetailFields,
  timestamp,
} from "@/components/directory-details";
import {
  updateWorkspace,
  type WorkspaceChanges,
  type WorkspaceDetails,
} from "../api/workspaces.api";

/** Edits the workspace name and status while keeping its routing and ownership identifiers visible. */
export function WorkspaceProfile({
  workspace,
}: {
  workspace: WorkspaceDetails;
}) {
  const [draft, setDraft] = useState<WorkspaceChanges>({});
  const save = useMutation(updateWorkspace(workspace.id));
  const name = draft.name ?? workspace.name;
  const status = draft.status ?? workspace.status;
  const changes: WorkspaceChanges = {};
  if (name.trim() !== workspace.name && draft.name !== undefined)
    changes.name = name.trim();
  if (status !== workspace.status) changes.status = status;
  const dirty = Object.keys(changes).length > 0;
  const invalidName =
    changes.name !== undefined &&
    (changes.name.length < 2 || changes.name.length > 20);

  return (
    <form
      aria-label="Workspace profile"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !invalidName && !save.isPending)
          save.mutate(changes, { onSuccess: () => setDraft({}) });
      }}
    >
      <Card>
        <CardContent className="space-y-6">
          <fieldset
            disabled={save.isPending}
            className="grid gap-4 sm:grid-cols-2"
          >
            <legend className="sr-only">Editable workspace details</legend>
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Workspace name</Label>
              <Input
                id="workspace-name"
                value={name}
                maxLength={20}
                aria-invalid={invalidName}
                aria-describedby={
                  invalidName ? "workspace-name-error" : undefined
                }
                onChange={(event) => {
                  setDraft({ ...draft, name: event.target.value });
                  save.reset();
                }}
              />
              {invalidName && (
                <p
                  id="workspace-name-error"
                  className="text-sm text-destructive"
                >
                  Use 2 to 20 characters.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="workspace-status">Status</Label>
              <Select
                value={status}
                disabled={save.isPending}
                onValueChange={(value) => {
                  if (value === "active" || value === "suspended") {
                    setDraft({ ...draft, status: value });
                    save.reset();
                  }
                }}
              >
                <SelectTrigger id="workspace-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </fieldset>
          <div className="border-t pt-4">
            <DetailFields
              fields={[
                [
                  "Workspace ID",
                  <CopyValue
                    label="workspace ID"
                    value={workspace.id}
                    key="id"
                  />,
                ],
                [
                  "Slug",
                  <CopyValue
                    label="workspace slug"
                    value={workspace.slug}
                    key="slug"
                  />,
                ],
                [
                  "Owner",
                  workspace.ownerName === "Unavailable" ? (
                    workspace.ownerName
                  ) : (
                    <Link
                      key="owner"
                      className="underline underline-offset-4"
                      href={`/users/${encodeURIComponent(workspace.ownerId)}`}
                    >
                      {workspace.ownerName}
                    </Link>
                  ),
                ],
                ["Plan ID", workspace.planId],
                ["Subscription ID", workspace.subscriptionId],
                ["Trial ends", timestamp(workspace.trialEndsAt)],
                ["Created", timestamp(workspace.createdAt)],
                ["Last updated", timestamp(workspace.updatedAt)],
              ]}
            />
          </div>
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
          <CardFooter className="justify-end gap-2">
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
            <Button type="submit" disabled={invalidName || save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </CardFooter>
        )}
      </Card>
    </form>
  );
}
