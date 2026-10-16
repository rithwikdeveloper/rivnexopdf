import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getPublicSite } from "./site.functions";

export const siteQuery = queryOptions({
  queryKey: ["site"],
  queryFn: () => getPublicSite(),
  staleTime: 30_000,
});

export const useSite = () => useSuspenseQuery(siteQuery).data;
