import { useSyncExternalStore } from "react";
import { type ActiveOrgState, getActiveOrgSnapshot, subscribeToActiveOrg } from "./active-org";

export function useActiveOrg(): ActiveOrgState {
  return useSyncExternalStore(subscribeToActiveOrg, getActiveOrgSnapshot);
}
