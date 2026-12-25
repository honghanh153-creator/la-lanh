import { useCallback, useState } from "react";

import { isAcknowledgedRefusal } from "../../shared/api/client";

/**
 * What is known about accepting one Radar request, kept per request id.
 *
 * An attempt whose answer never arrived as a server refusal (lost connection, timeout, server error,
 * session changed in this browser after the answer was read) may have been recorded. A refusal of a
 * later retry says nothing about that earlier attempt, so `unknown` stays true for this request until
 * the page leaves it: the result opens, the link is checked again and found used, or another request loads.
 */
export function useRadarAcceptOutcome(requestId: string | undefined) {
  const [unknownFor, setUnknownFor] = useState<string | null>(null);
  const send = useCallback(async <T,>(attempt: () => Promise<T>): Promise<T> => {
    try {
      return await attempt();
    } catch (error) {
      if (requestId && !isAcknowledgedRefusal(error)) setUnknownFor(requestId);
      throw error;
    }
  }, [requestId]);
  return { send, unknown: Boolean(requestId) && unknownFor === requestId };
}
