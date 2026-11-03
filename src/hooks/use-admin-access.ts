import { queryOptions, useQuery } from "@tanstack/react-query";
import { getMyAccess } from "@/lib/admin.functions";

/** Server-side access check. The result is display-only: every admin mutation re-verifies the role. */
export const adminAccessQuery = queryOptions({
  queryKey: ["admin-access"],
  queryFn: () => getMyAccess(),
  staleTime: 30_000,
  retry: false,
});

export function useAdminAccess(enabled: boolean) {
  return useQuery({ ...adminAccessQuery, enabled });
}
