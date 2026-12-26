import type { Mutation, QueryClient } from "@tanstack/react-query";

import { fenceChartDataWriters } from "../storage/clearChartDerivedData";

/**
 * Empty what the closed screens left in memory: every cached answer, and every finished request
 * (it keeps the words the user typed). Called from the neutral page, so no private screen is
 * still mounted to fetch its data again.
 *
 * Nothing saved is touched: no storage, cookie or server call (AC-CN06, AC-CN12, AC-CN13). A save
 * that is still on its way, or waiting for the network, keeps going (the user asked for it) and is
 * forgotten as soon as it ends.
 */
export function forgetHiddenData(client: QueryClient): void {
  fenceChartDataWriters(client);
  void client.cancelQueries();
  client.getQueryCache().clear();
  const mutations = client.getMutationCache();
  const left = new Set<Mutation>(mutations.getAll());
  const dropFinished = () => {
    for (const mutation of left) {
      if (mutation.state.status === "pending") continue;
      left.delete(mutation);
      mutations.remove(mutation);
    }
  };
  dropFinished();
  if (left.size === 0) return;
  const stop = mutations.subscribe(() => {
    dropFinished();
    if (left.size === 0) stop();
  });
}
