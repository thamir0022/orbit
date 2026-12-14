import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@orbit/ui/components/badge";
import { Card, CardContent } from "@orbit/ui/components/card";
import { DirectoryPagination } from "@/components/directory-controls";
import { timestamp } from "@/components/directory-details";
import { DashboardFeedback } from "../../dashboard/dashboard-feedback";
import { workspaceMembersQuery } from "../api/workspaces.api";

/** Pages through the selected workspace's members and links to their admin profiles. */
export function WorkspaceMembers({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(workspaceMembersQuery(id, page));
  if (error || !data)
    return (
      <DashboardFeedback
        label="workspace members"
        error={error}
        retry={() => void refetch()}
      />
    );
  return (
    <Card>
      <CardContent className="space-y-4">
        <h2 className="font-medium">Members ({data.total})</h2>
        {data.items.length ? (
          <ul className="divide-y">
            {data.items.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  {member.email ? (
                    <Link
                      href={`/users/${encodeURIComponent(member.userId)}`}
                      className="font-medium wrap-anywhere underline-offset-4 hover:underline"
                    >
                      {member.name || member.email}
                    </Link>
                  ) : (
                    <span>{member.name}</span>
                  )}
                  {member.email && (
                    <p className="text-sm text-muted-foreground wrap-anywhere">
                      {member.email}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    Joined · {timestamp(member.joinedAt)}
                  </span>
                  <Badge variant="secondary" className="capitalize">
                    {member.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No members in this workspace.
          </p>
        )}
        <DirectoryPagination
          noun="member"
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={setPage}
        />
      </CardContent>
    </Card>
  );
}
