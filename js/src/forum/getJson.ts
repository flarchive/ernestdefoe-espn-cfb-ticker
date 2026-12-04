/**
 * JSON from a URL, given up after 8 seconds so the bar is never stuck
 * "loading" (fetch has no timeout of its own). The body is read on an error
 * status too: the forum's 502 still lists the leagues to fetch elsewhere.
 *
 * A plain fetch, not app.request: that sends the forum's CSRF token with
 * every call, ESPN included, and alerts the visitor when a call fails, while
 * the bar fails quietly into its own message.
 */
export default async function getJson(url: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return { ok: res.ok, status: res.status, data: await res.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}
