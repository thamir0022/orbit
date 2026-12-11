"use client";

import {
  AnalyticsUpIcon,
  Building02Icon,
  ChartBarIncreasingIcon,
  CreditCardIcon,
  CustomerSupportIcon,
  DashboardSpeed01Icon,
  DashboardSquare01Icon,
  FolderKanbanIcon,
  Notification02Icon,
  Search01Icon,
  Settings02Icon,
  Shield01Icon,
  UserGroupIcon,
  WorkflowSquare01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "../../../packages/ui/src/components/sidebar";
import { AdminAccountMenu } from "./admin-account-menu";
import OrbitLogo from "./orbit-logo";

const mainNav = [
  { title: "Dashboard", href: "/dashboard", icon: DashboardSquare01Icon },
  { title: "Analytics", href: "/admin/analytics", icon: AnalyticsUpIcon },
  { title: "Workspaces", href: "/workspaces", icon: Building02Icon },
  { title: "Projects", href: "/admin/projects", icon: FolderKanbanIcon },
  { title: "Users", href: "/users", icon: UserGroupIcon },
  { title: "Roles & Access", href: "/admin/access", icon: Shield01Icon },
];

const managementNav = [
  { title: "Billing", href: "/admin/billing", icon: CreditCardIcon },
  {
    title: "Automation",
    href: "/admin/automation",
    icon: WorkflowSquare01Icon,
  },
  {
    title: "Notifications",
    href: "/admin/notifications",
    icon: Notification02Icon,
    badge: "12",
  },
  { title: "Settings", href: "/admin/settings", icon: Settings02Icon },
];

const reportsNav = [
  { title: "Overview", href: "/admin/reports", icon: ChartBarIncreasingIcon },
  {
    title: "Performance",
    href: "/admin/reports/performance",
    icon: DashboardSpeed01Icon,
  },
];

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="border-b border-sidebar-border/60">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <OrbitLogo />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Core</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <a href={item.href}>
                      <HugeiconsIcon
                        icon={item.icon}
                        aria-hidden="true"
                        className="size-4"
                      />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managementNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <a href={item.href}>
                      <HugeiconsIcon
                        icon={item.icon}
                        aria-hidden="true"
                        className="size-4"
                      />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>

                  {item.badge ? (
                    <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Reports</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {reportsNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <a href={item.href}>
                      <HugeiconsIcon
                        icon={item.icon}
                        aria-hidden="true"
                        className="size-4"
                      />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-2">
          <SidebarGroupLabel>Quick actions</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <HugeiconsIcon
                    icon={Search01Icon}
                    aria-hidden="true"
                    className="size-4"
                  />
                  <span>Global search</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton>
                  <HugeiconsIcon
                    icon={CustomerSupportIcon}
                    aria-hidden="true"
                    className="size-4"
                  />
                  <span>Support</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60">
        <AdminAccountMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
