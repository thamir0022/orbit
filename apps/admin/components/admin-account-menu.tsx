"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@orbit/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@orbit/ui/components/dropdown-menu";
import { SidebarMenuButton } from "@orbit/ui/components/sidebar";
import { ThemeToggle } from "@orbit/ui/components/theme-toggle";
import { useUser } from "@/app/store/user.store";
import { endAdminSession, httpClient } from "@/lib/http/http.client";
import { HugeiconsIcon } from "@hugeicons/react";
import { Logout05Icon } from "@hugeicons/core-free-icons";

/** Shows the signed-in admin and ends the session from the avatar menu. */
export function AdminAccountMenu() {
  const user = useUser();
  const queryClient = useQueryClient();

  const signOut = useMutation({
    mutationFn: () => httpClient.post("/auth/sign-out"),
    networkMode: "always",
    onSuccess: () => {
      queryClient.clear();
      endAdminSession();
    },
  });

  if (!user) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            size="lg"
            aria-label={`Account menu for ${user.email}`}
            aria-busy={signOut.isPending}
            disabled={signOut.isPending}
          >
            <Avatar className="size-8" aria-hidden="true">
              <AvatarImage src={user.avatarUrl} alt="" />
              <AvatarFallback>
                {(user.displayName || user.email).charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col">
              <span className="truncate group-data-[collapsible=icon]:hidden">
                {user.displayName}
              </span>
              <span className="truncate group-data-[collapsible=icon]:hidden">
                {user.email}
              </span>
            </div>
          </SidebarMenuButton>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={6}
          className="z-50 min-w-32 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <DropdownMenuItem>
            <ThemeToggle />
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-red-500 data-highlighted:bg-accent data-highlighted:text-red-500"
            disabled={signOut.isPending}
            onSelect={() => signOut.mutate()}
          >
            <HugeiconsIcon
              icon={Logout05Icon}
              className="size-4"
              aria-hidden="true"
              focusable="false"
            />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {signOut.isPending
          ? "Signing out..."
          : signOut.isError
            ? "Sign out failed. Please try again."
            : ""}
      </span>
    </>
  );
}
