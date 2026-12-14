"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft01Icon, Building02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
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
import { Button } from "@orbit/ui/components/button";
import { SidebarTrigger } from "@orbit/ui/components/sidebar";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@orbit/ui/components/tabs";
import { DetailPanel, timestamp } from "@/components/directory-details";
import { DashboardFeedback } from "../../dashboard/dashboard-feedback";
import { workspaceDetailsQuery } from "../api/workspaces.api";
import { WorkspaceMembers } from "./workspace-members";
import { WorkspaceProfile } from "./workspace-profile";

const companySizes: Record<string, string> = {
  solo: "1 person",
  small_2_10: "2–10 people",
  small_11_50: "11–50 people",
  medium_51_100: "51–100 people",
  medium_101_250: "101–250 people",
  large_251_500: "251–500 people",
  enterprise_500_plus: "500+ people",
};

/** Shows a workspace's editable profile, organization, settings, and memberships. */
export default function WorkspaceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: workspace,
    error,
    refetch,
  } = useQuery(workspaceDetailsQuery(id));
  const missing =
    error instanceof ApiError &&
    (error.statusCode === 400 || error.statusCode === 404);
  return (
    <section
      aria-labelledby="workspace-title"
      className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <nav aria-label="Workspace directory" className="flex items-center gap-2">
        <SidebarTrigger className="md:hidden" />
        <Button asChild variant="outline" size="sm">
          <Link href="/workspaces">
            <HugeiconsIcon icon={ArrowLeft01Icon} aria-hidden="true" />
            Back to all workspaces
          </Link>
        </Button>
      </nav>
      <header className="flex items-center gap-3">
        {workspace && !error && (
          <Avatar size="lg" aria-hidden="true">
            <AvatarImage src={workspace.settings.logoUrl} alt="" />
            <AvatarFallback>
              <HugeiconsIcon icon={Building02Icon} />
            </AvatarFallback>
          </Avatar>
        )}
        <div className="min-w-0">
          <h1
            id="workspace-title"
            className="wrap-anywhere text-xl font-semibold"
          >
            {workspace && !error ? workspace.name : "Workspace details"}
          </h1>
          {workspace && !error && (
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {workspace.slug}
            </p>
          )}
        </div>
        {workspace && !error && (
          <Badge variant="secondary" className="capitalize">
            {workspace.status}
          </Badge>
        )}
      </header>
      {missing ? (
        <Alert>
          <AlertTitle>Workspace not found</AlertTitle>
          <AlertDescription>
            This workspace is unavailable in the directory.
          </AlertDescription>
        </Alert>
      ) : error || !workspace ? (
        <DashboardFeedback
          label="workspace details"
          error={error}
          retry={() => void refetch()}
        />
      ) : (
        <Tabs key={id} defaultValue="profile" className="gap-4">
          <TabsList
            aria-label="Workspace details"
            className="max-w-full *:px-2 sm:*:px-3"
          >
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="organization">Organization</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>
          <TabsContent
            value="profile"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <WorkspaceProfile workspace={workspace} />
          </TabsContent>
          <DetailPanel
            tab="organization"
            fields={[
              ["Company type", workspace.companyType?.replaceAll("_", " ")],
              [
                "Company size",
                workspace.companySize &&
                  (companySizes[workspace.companySize] ??
                    workspace.companySize),
              ],
              ["Verification status", workspace.verification.status],
              ["Verification method", workspace.verification.method],
              ["Verified on", timestamp(workspace.verification.verifiedAt)],
              ["Contact email", workspace.contactInfo.email],
              ["Phone", workspace.contactInfo.phone],
              ["Website", workspace.contactInfo.website],
              ["LinkedIn", workspace.contactInfo.linkedin],
              ["GitHub", workspace.contactInfo.github],
              ["Twitter", workspace.contactInfo.twitter],
              [
                "Street address",
                [
                  workspace.location.addressLine1,
                  workspace.location.addressLine2,
                ]
                  .filter(Boolean)
                  .join(", ") || undefined,
              ],
              ["City", workspace.location.city],
              ["State", workspace.location.state],
              ["Postal code", workspace.location.postalCode],
              ["Country", workspace.location.country],
            ]}
          />
          <DetailPanel
            tab="settings"
            fields={[
              [
                "Points per member per day",
                workspace.settings.defaultPointsPerMemberPerDay,
              ],
              ["Hours per day", workspace.settings.defaultHoursPerDay],
              [
                "Working days per week",
                workspace.settings.defaultWorkingDaysPerWeek,
              ],
              [
                "Working days per sprint",
                workspace.settings.defaultWorkingDaysPerSprint,
              ],
              ["Primary color", workspace.settings.primaryColor],
              ["Logo URL", workspace.settings.logoUrl],
            ]}
          />
          <TabsContent value="members">
            <WorkspaceMembers id={id} />
          </TabsContent>
        </Tabs>
      )}
    </section>
  );
}
