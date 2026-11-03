import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminListUsers, adminSetUserStatus } from "@/lib/admin.functions";
import {
  AdminPageHeader,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Panel,
  StatusBadge,
  notifyError,
} from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

function usersQuery(page: number) {
  return queryOptions({
    queryKey: ["admin-users", page],
    queryFn: () => adminListUsers({ data: { page } }),
    retry: false,
  });
}

export const Route = createFileRoute("/admin/users")({
  head: () => ({
    meta: [
      { title: "Users — RIVNEXO PDF admin" },
      { name: "description", content: "RIVNEXO PDF registered accounts and their status." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Users — RIVNEXO PDF admin" },
      { property: "og:description", content: "RIVNEXO PDF registered accounts and their status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UsersPage,
});

function UsersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useQuery(usersQuery(page));

  async function setStatus(userId: string, status: "active" | "suspended") {
    try {
      await adminSetUserStatus({ data: { userId, status } });
      toast.success(status === "suspended" ? "Account suspended." : "Account restored.");
      await qc.invalidateQueries();
    } catch (err) {
      notifyError(err, "Could not update the account.");
      throw err;
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Users"
        description="Every registered account. Passwords, hashes and tokens are never shown here."
      />

      {isPending && <p className="text-sm text-muted-foreground">Loading accounts…</p>}
      {isError && <ErrorState message="The account list could not be loaded." onRetry={() => void refetch()} />}

      {data && (
        <>
          {data.users.length === 0 ? (
            <EmptyState title="No accounts yet" description="Registered users will appear here." />
          ) : (
            <Panel className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="pb-2 pr-4 font-medium">User ID</th>
                    <th className="pb-2 pr-4 font-medium">Display name</th>
                    <th className="pb-2 pr-4 font-medium">Email</th>
                    <th className="pb-2 pr-4 font-medium">Created</th>
                    <th className="pb-2 pr-4 font-medium">Last sign-in</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">{u.id}</td>
                      <td className="py-3 pr-4">
                        {u.displayName ?? <span className="text-muted-foreground">—</span>}
                        {u.isAdmin && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">admin</span>}
                      </td>
                      <td className="py-3 pr-4">{u.email ?? <span className="text-muted-foreground">—</span>}</td>
                      <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-muted-foreground">
                        {u.lastSignIn ? new Date(u.lastSignIn).toLocaleString() : "never"}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="py-3">
                        {u.status === "suspended" ? (
                          <ConfirmButton
                            label="Restore"
                            confirmTitle="Restore this account?"
                            confirmDescription="The account will be able to sign in again."
                            confirmLabel="Restore account"
                            onConfirm={() => setStatus(u.id, "active")}
                          />
                        ) : (
                          <ConfirmButton
                            label="Suspend"
                            variant="destructive"
                            confirmTitle="Suspend this account?"
                            confirmDescription="Sign-in will be blocked until you restore it. Existing sessions stop working when they expire."
                            confirmLabel="Suspend account"
                            onConfirm={() => setStatus(u.id, "suspended")}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}

          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-muted-foreground">Page {page}</span>
            <Button size="sm" variant="outline" disabled={!data.hasMore} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </>
      )}
    </>
  );
}
