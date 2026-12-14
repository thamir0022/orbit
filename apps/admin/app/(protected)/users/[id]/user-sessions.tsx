import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@orbit/ui/components/alert-dialog";
import { Badge } from "@orbit/ui/components/badge";
import { Button } from "@orbit/ui/components/button";
import { Card, CardContent } from "@orbit/ui/components/card";
import { Skeleton } from "@orbit/ui/components/skeleton";
import { useUser } from "@/app/store/user.store";
import { timestamp } from "@/components/directory-details";
import {
  revokeUserSessions,
  userSessionsQuery,
  type UserSession,
} from "../api/users.api";

/** Names a device even when the browser omits identifying information. */
function deviceLabel(session: UserSession) {
  const browser = [session.device.browser, session.device.browserVersion]
    .filter(Boolean)
    .join(" ");
  return `${browser || "Unknown browser"} · ${session.device.operatingSystem || "Unknown operating system"}`;
}

/** Shows each signed-in device and its activity, expiry, and network address. */
export function UserSessions({ id, email }: { id: string; email: string }) {
  const { data, error, refetch, isFetching } = useQuery(userSessionsQuery(id));
  const revoke = useMutation(revokeUserSessions(id));
  const isSelf = useUser()?.id === id;
  const [selected, setSelected] = useState<UserSession | "all" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  /** Remembers the initiating control so cancellation restores keyboard focus. */
  function confirm(selection: UserSession | "all", button: HTMLButtonElement) {
    trigger.current = button;
    revoke.reset();
    setSelected(selection);
  }

  if (!data && error)
    return (
      <div role="alert" className="space-y-2">
        <p>{error.message}</p>
        <Button
          variant="outline"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          Try again
        </Button>
      </div>
    );
  if (!data)
    return (
      <div role="status">
        <span className="sr-only">Loading signed-in sessions</span>
        <Skeleton className="h-28 w-full" />
      </div>
    );
  return (
    <Card>
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="font-medium">
            Signed-in sessions ({data.length})
          </h2>
          {data.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              aria-haspopup="dialog"
              onClick={(event) => confirm("all", event.currentTarget)}
            >
              Revoke all sessions
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Could not refresh sessions.{" "}
            <Button
              type="button"
              variant="link"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </p>
        )}
        <p role="status" className="mt-1 text-sm text-muted-foreground">
          {revoke.isSuccess &&
            (revoke.variables === "all"
              ? "All sessions revoked."
              : "Session revoked.")}
        </p>
        {data.length ? (
          <ul className="divide-y">
            {data.map((session) => (
              <li key={session.id} className="space-y-2 py-4 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{deviceLabel(session)}</h3>
                  {session.isCurrent && (
                    <Badge variant="secondary">This session</Badge>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="sm:ml-auto"
                    aria-haspopup="dialog"
                    aria-label={`Revoke session for ${deviceLabel(session)}`}
                    onClick={(event) => confirm(session, event.currentTarget)}
                  >
                    Revoke session
                  </Button>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["Device", session.device.type],
                    ["IP address", session.ipAddress || "Unavailable"],
                    ["Signed in", timestamp(session.createdAt)],
                    ["Last active", timestamp(session.lastActiveAt)],
                    ["Expires", timestamp(session.expiresAt)],
                  ].map(([label, value]) => (
                    <div key={String(label)}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="wrap-anywhere">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No active sessions.
          </p>
        )}
      </CardContent>
      <AlertDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !revoke.isPending) setSelected(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (trigger.current?.isConnected) trigger.current.focus();
            else heading.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selected === "all"
                ? "Revoke all sessions?"
                : "Revoke this session?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selected === "all"
                ? `Every device signed in as ${email} will need to sign in again.`
                : selected &&
                  `${deviceLabel(selected)} (${email}) will need to sign in again.`}
              {(selected === "all" ? isSelf : selected?.isCurrent) &&
                " This will sign you out of the admin console."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {revoke.error && (
            <p role="alert" className="text-sm text-destructive">
              {revoke.error.message}
            </p>
          )}
          <span role="status" className="sr-only">
            {revoke.isPending && "Revoking sessions…"}
          </span>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoke.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={revoke.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (!selected) return;
                revoke.mutate(
                  selected === "all" ? "all" : { publicId: selected.id },
                  {
                    onSuccess: () => setSelected(null),
                  },
                );
              }}
            >
              {revoke.isPending
                ? "Revoking…"
                : selected === "all"
                  ? "Revoke all sessions"
                  : "Revoke session"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
