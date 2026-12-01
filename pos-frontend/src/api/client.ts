// Low-level HTTP client for the Django REST API (SRS section 5).
// Configure in .env.local: VITE_API_URL=http://127.0.0.1:8000  VITE_API_TOKEN=<drf token>
// With no VITE_API_URL the app runs on mock data (see App.tsx).

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/$/, "");
const TOKEN = (import.meta.env.VITE_API_TOKEN as string | undefined) ?? "";

export const apiConfigured = BASE !== "";

// Thrown when the server could not be reached (offline, DNS, timeout, CORS block).
export class NetworkError extends Error {
  constructor() {
    super("Network unreachable");
  }
}

// Thrown when the server answered with a non-2xx status.
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Every request reports whether the server was reachable. This is how the app
// notices it is really offline even when navigator.onLine says otherwise (FR-03).
type Listener = (reachable: boolean) => void;
const listeners = new Set<Listener>();
export function subscribeReachability(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const emit = (reachable: boolean) => listeners.forEach((l) => l(reachable));

export async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(TOKEN ? { Authorization: `Token ${TOKEN}` } : {}), // NFR-05
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    emit(false);
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }

  emit(true); // the server answered, even if with an error status
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
