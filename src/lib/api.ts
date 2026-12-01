// Calls to the store's own API (netlify/functions/api, served at /api on the same
// site). Sign-in lives in HttpOnly cookies, so nothing secret is kept in the page.

export class ApiFailure extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** GET when there's no body, POST with JSON when there is. Throws ApiFailure with a readable message. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiFailure(0, 'You seem to be offline. Check your connection and try again.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new ApiFailure(res.status, data?.error ?? 'Something went wrong on our side. Try again in a moment.');
  return data;
}

export const problem = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again in a moment.');
