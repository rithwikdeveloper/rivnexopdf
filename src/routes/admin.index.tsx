import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { adminDashboard } from "@/lib/admin.functions";
import { AdminPageHeader, EmptyState, ErrorState, Panel, StatCard, StatusBadge } from "@/components/admin-shell";

const dashboardQuery = queryOptions({
  queryKey: ["admin-dashboard"],
  queryFn: () => adminDashboard(),
  retry: false,
});

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin dashboard — RIVNEXO PDF" },
      { name: "description", content: "Overview of RIVNEXO PDF accounts, tools and activity." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin dashboard — RIVNEXO PDF" },
      { property: "og:description", content: "Overview of RIVNEXO PDF accounts, tools and activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const { data, isPending, isError, refetch } = useQuery(dashboardQuery);

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Live figures read straight from the database. Nothing here is estimated or simulated."
        action={
          <Link
            to="/admin/activity"
            className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          >
            Full activity log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {isPending && <p className="text-sm text-muted-foreground">Loading dashboard…</p>}
      {isError && (
        <ErrorState message="The dashboard could not be loaded." onRetry={() => void refetch()} />
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Registered users" value={data.totalUsers} />
            <StatCard label="Suspended accounts" value={data.suspendedUsers} />
            <StatCard
              label="Tools available"
              value={`${data.usage.filter((t) => t.enabled).length}/${data.usage.length}`}
              hint="Enabled vs. total in the catalogue"
            />
            <StatCard
              label="Service status"
              value={data.database === "ok" ? "Online" : "Error"}
              hint={`Database check ${data.latencyMs} ms`}
            />
          </div>

          <Panel
            title="Tool usage"
            description="Counts of recorded tool runs per tool. A tool only appears here once it has actually been used."
          >
            {data.usage.length === 0 ? (
              <EmptyState
                title="No tools in the catalogue"
                description="Add tools under PDF tools to see usage here."
                action={
                  <Link to="/admin/tools" className="text-sm text-primary hover:underline">
                    Open PDF tools
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y">
                {data.usage.map((t) => (
                  <li key={t.slug} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="min-w-0 truncate font-medium">{t.name}</span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="tabular-nums text-muted-foreground">{t.count} run{t.count === 1 ? "" : "s"}</span>
                      <StatusBadge status={t.enabled ? "active" : "disabled"} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Recent administrator activity" description="The last eight recorded events.">
            {data.recent.length === 0 ? (
              <EmptyState title="No activity recorded yet" description="Sign-ins and changes will appear here." />
            ) : (
              <ul className="divide-y">
                {data.recent.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="font-medium">{row.action}</span>
                      {row.target && <span className="text-muted-foreground"> · {row.target}</span>}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {new Date(row.created_at).toLocaleString()}
                      </span>
                    </span>
                    <StatusBadge status={row.result === "success" ? "active" : row.result} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
