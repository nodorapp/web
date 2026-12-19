import { queryOptions } from "@tanstack/react-query";
import { listSessions } from "./auth-api";

export const sessionsQuery = () =>
  queryOptions({
    queryKey: ["sessions"] as const,
    queryFn: listSessions,
  });
