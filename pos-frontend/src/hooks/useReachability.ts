import { useEffect, useState } from "react";
import { apiConfigured, fetchProducts, subscribeReachability } from "../api";

// True while the Django server is reachable. Goes false the moment a request fails at the
// network level (FR-03), then probes every 8 seconds until the server answers again.
export function useReachability(): boolean {
  const [reachable, setReachable] = useState(true);

  useEffect(() => subscribeReachability(setReachable), []);

  useEffect(() => {
    if (reachable || !apiConfigured) return;
    const id = setInterval(() => {
      fetchProducts().catch(() => {}); // the request itself updates `reachable`
    }, 8000);
    return () => clearInterval(id);
  }, [reachable]);

  return reachable;
}
