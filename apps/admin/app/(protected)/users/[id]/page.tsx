"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@orbit/http-client";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@orbit/ui/components/alert";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@orbit/ui/components/avatar";
import { Badge } from "@orbit/ui/components/badge";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@orbit/ui/components/button";
import { SidebarTrigger } from "@orbit/ui/components/sidebar";
import { Skeleton } from "@orbit/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@orbit/ui/components/tabs";
import { userDetailsQuery } from "../api/users.api";
import { DetailPanel, timestamp } from "@/components/directory-details";
import { ProfilePanel } from "./profile-panel";
import { UserSessions } from "./user-sessions";

/** Shows the selected directory user's profile, security settings, and preferences. */
export default function UserDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: user,
    error,
    isFetching,
    refetch,
  } = useQuery(userDetailsQuery(id));
  const missing =
    error instanceof ApiError &&
    (error.statusCode === 404 || error.statusCode === 400);
  return (
    <section
      aria-labelledby="user-heading"
      className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <nav aria-label="User directory" className="flex items-center gap-2">
        <SidebarTrigger className="md:hidden" />
        <Button asChild variant="outline" size="sm">
          <Link href="/users">
            <HugeiconsIcon icon={ArrowLeft01Icon} aria-hidden="true" />
            Back to all users
          </Link>
        </Button>
      </nav>
      <header className="flex items-center gap-3">
        {user && !error && (
          <Avatar aria-hidden="true" size="lg">
            <AvatarImage src={user.avatarUrl} alt="" />
            <AvatarFallback>
              {(user.name || user.email).charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0">
          <h1 id="user-heading" className="wrap-anywhere text-xl font-semibold">
            {user && !error ? user.name || user.email : "User details"}
          </h1>
          {user && !error && (
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {user.email}
            </p>
          )}
        </div>
        {user && !error && (
          <Badge variant="secondary" className="capitalize">
            {user.status}
          </Badge>
        )}
      </header>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>
            {missing ? "User not found" : "Couldn’t load user details"}
          </AlertTitle>
          <AlertDescription>
            {missing ? (
              "This account is unavailable in the user directory."
            ) : (
              <>
                <p>{error.message}</p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  Try again
                </Button>
              </>
            )}
          </AlertDescription>
        </Alert>
      ) : !user ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading user details</span>
          <Skeleton className="h-9 w-60 max-w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : (
        <Tabs defaultValue="profile" key={id} className="gap-4">
          <TabsList
            aria-label="User details"
            className="max-w-full *:px-2 sm:*:px-3"
          >
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
          </TabsList>
          <TabsContent
            value="profile"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <ProfilePanel user={user} />
          </TabsContent>
          <TabsContent value="sessions">
            <UserSessions id={user.id} email={user.email} />
          </TabsContent>
          <DetailPanel
            tab="security"
            fields={[
              [
                "Sign-in method",
                { email: "Email", google: "Google", github: "GitHub" }[
                  user.authProvider
                ] ?? user.authProvider,
              ],
              [
                "Email verification",
                user.emailVerified ? "Verified" : "Unverified",
              ],
              [
                "Multi-factor authentication",
                user.mfaEnabled ? "Enabled" : "Disabled",
              ],
              ["Password", user.hasPassword ? "Set" : "Not set"],
              ["Password last changed", timestamp(user.passwordUpdatedAt)],
              ["Last sign-in", timestamp(user.lastLoginAt)],
              ["Failed sign-in attempts", user.loginAttempts],
              [
                "Account lock expiry",
                user.lockedUntil
                  ? timestamp(user.lockedUntil)
                  : "No lock recorded",
              ],
            ]}
          />
          <DetailPanel
            tab="preferences"
            fields={[
              [
                "Theme",
                <span key="theme" className="capitalize">
                  {user.preferences.theme}
                </span>,
              ],
              ["Time zone", user.timezone],
              ["Locale", user.locale],
              [
                "Email notifications",
                user.preferences.notifications.email ? "On" : "Off",
              ],
              [
                "Push notifications",
                user.preferences.notifications.push ? "On" : "Off",
              ],
              [
                "In-app notifications",
                user.preferences.notifications.inApp ? "On" : "Off",
              ],
            ]}
          />
        </Tabs>
      )}
    </section>
  );
}
