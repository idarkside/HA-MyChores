// Always use these instead of fetch so the base path is added.

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** "/api/x" -> "<basePath>/api/x" */
export const withBase = (path: string) => `${BASE_PATH}${path}`;

export function api(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  return fetch(withBase(path), { credentials: "same-origin", ...init, headers });
}

/** POST a JSON body. */
export const post = (path: string, body: unknown, method = "POST") => api(path, { method, body: JSON.stringify(body) });

/** GET JSON, or `fallback` when the request fails. */
export async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const r = await api(path);
    return r.ok ? ((await r.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}
