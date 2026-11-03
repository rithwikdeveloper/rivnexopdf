import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminListAudit } from "@/lib/admin.functions";
import { AdminPageHeader, EmptyState, ErrorState, Panel, StatusBadge } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

function auditQuery(page: number) {
  return queryOptions({
    queryKey: ["admin-audit", page],
    queryFn: () => adminListAudit({ data: { page } }),
    retry: false,
  });
}

export const Route = createFileRoute("/admin/activity")({
  head: () => ({
    meta: [
      { title: "Activity log — RIVNEXO PDF admin" },
      { name: "description", content: "Recorded administrator actions and outcomes." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Activity log — RIVNEXO PDF admin" },
      { property: "og:description", content: "Recorded administrator actions and outcomes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ActivityPage,
});

function ActivityPage() {
  const [page, setPage] = useState(0);
  const { data, isPending, isError, refetch } = useQuery(auditQuery(page));

  return (
    <>
      <AdminPageHeader
        title="Activity"
        description="Who did what, when, and whether it succeeded. Passwords, tokens and document contents are never recorded."
      />

      {isPending && <p className="text-sm text-muted-foreground">Loading activity…</p>}
      {isError && <ErrorState message="The activity log could not be loaded." onRetry={() => void refetch()} />}

      {data && (
        <>
          {data.rows.length === 0 ? (
            <EmptyState title="Nothing recorded yet" description="Sign-ins, content edits and account changes are written here." />
          ) : (
            <Panel className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-4 font-medium">When</th>
                    <th className="pb-2 pr-4 font-medium">Actor</th>
                    <th className="pb-2 pr-4 font-medium">Action</th>
                    <th className="pb-2 pr-4 font-medium">Target</th>
                    <th className="pb-2 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-muted-foreground">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">{row.actor_label ?? row.actor_id ?? "system"}</td>
                      <td className="py-2.5 pr-4 font-medium">{row.action}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">{row.target ?? "—"}</td>
                      <td className="py-2.5">
                        <StatusBadge status={row.result === "success" ? "active" : row.result} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}

          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <Button size="sm" variant="outline" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-muted-foreground">Page {page + 1}</span>
            <Button size="sm" variant="outline" disabled={!data.hasMore} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </>
      )}
    </>
  );
}
