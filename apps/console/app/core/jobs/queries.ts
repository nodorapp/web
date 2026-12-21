import { queryOptions } from "@tanstack/react-query";
import { getJob } from "./jobs-api";

const POLL_INTERVAL_MS = 2000;

export const jobQuery = (jobId: string) =>
  queryOptions({
    queryKey: ["jobs", jobId] as const,
    queryFn: () => getJob(jobId),
    // Polls while the job is still running, stops once it reaches a
    // terminal status — there's no push/webhook to the client (ADR-0044
    // defers that), so polling is the only way to know when it's done.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "completed" || status === "failed" ? false : POLL_INTERVAL_MS;
    },
  });
