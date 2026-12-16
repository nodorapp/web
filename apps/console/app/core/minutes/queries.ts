import { queryOptions } from "@tanstack/react-query";
import { getMinute, listMinutes } from "./minutes-api";

export const minutesQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "minutes"] as const,
    queryFn: () => listMinutes(projectId),
  });

export const minuteQuery = (minuteId: string) =>
  queryOptions({
    queryKey: ["minutes", minuteId] as const,
    queryFn: () => getMinute(minuteId),
  });
