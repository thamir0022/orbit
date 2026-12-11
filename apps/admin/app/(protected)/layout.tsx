"use client";

import { ReactNode, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { getCurrentUserApi } from "@/lib/http/get-current-user.api";
import { useUser, useUserActions } from "@/app/store/user.store";
import { SidebarInset, SidebarProvider } from "@orbit/ui/components/sidebar";
import { AppSidebar } from "@/components/admin-sidebar";
import { Button } from "@orbit/ui/components/button";
import { ApiError } from "@orbit/http-client";
import Link from "next/link";
import { ScrollArea } from "@orbit/ui/components/scroll-area";

export default function Layout({ children }: { children: ReactNode }) {
  const user = useUser();
  const { setUser, clearUser } = useUserActions();

  const { data, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "current-user"],
    queryFn: ({ signal }) => getCurrentUserApi(signal),
    meta: { handlesError: true },
    retry: false,
  });

  useEffect(() => {
    if (error) clearUser();
    else if (data) setUser(data);
  }, [data, error, setUser, clearUser]);

  useEffect(() => {
    // A browser history snapshot can contain the previous admin's screen and query cache.
    function hideSnapshot(event: PageTransitionEvent) {
      if (event.persisted) document.documentElement.hidden = true;
    }
    function recheckSession(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pagehide", hideSnapshot);
    window.addEventListener("pageshow", recheckSession);
    return () => {
      window.removeEventListener("pagehide", hideSnapshot);
      window.removeEventListener("pageshow", recheckSession);
    };
  }, []);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <p role="alert">{error.message}</p>
        {error instanceof ApiError &&
        (error.statusCode === 401 || error.statusCode === 403) ? (
          <Link href="/sign-in">Return to sign in</Link>
        ) : (
          <Button onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (!data || user !== data) {
    return (
      <div
        role="status"
        className="flex h-screen w-full items-center justify-center bg-background"
      >
        <HugeiconsIcon
          icon={Loading03Icon}
          aria-hidden="true"
          className="h-8 w-8 animate-spin text-primary"
        />
        <span className="sr-only">Loading session</span>
      </div>
    );
  }

  return (
    <SidebarProvider className="h-dvh">
      <AppSidebar />
      <SidebarInset className="my-2 min-w-0 overflow-hidden">
        <ScrollArea
          className="min-h-0 flex-1"
          viewportProps={{
            className:
              "scroll-fade-y scroll-fade-4 [&>div]:w-full [&>div]:table-fixed",
            role: "region",
            "aria-label": "Admin content",
            tabIndex: 0,
          }}
        >
          {children}
        </ScrollArea>
      </SidebarInset>
    </SidebarProvider>
  );
}
