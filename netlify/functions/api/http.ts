// Small HTTP helpers for the API: errors, JSON, cookies, input checks, settings.

/** An error the shopper or admin can read. Anything else is logged and shown as a 500. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers?: HeadersInit) => {
  const h = new Headers(headers);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers: h });
};

export const redirect = (location: string, headers?: HeadersInit) => {
  const h = new Headers(headers);
  h.set('Location', location);
  h.set('Cache-Control', 'no-store');
  return new Response(null, { status: 303, headers: h });
};

/** An environment variable (set in Netlify: Site configuration → Environment variables). */
export const env = (key: string): string | undefined => {
  const v = typeof Netlify !== 'undefined' ? Netlify.env.get(key) : undefined;
  return v || undefined;
};

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  const type = req.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new ApiError(415, 'Send JSON.');
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') throw new Error();
    return body as T;
  } catch {
    throw new ApiError(400, 'That request couldn’t be read.');
  }
}

/** Changes must come from this site (a basic guard against cross-site requests). */
export function sameOrigin(req: Request, url: URL) {
  const origin = req.headers.get('origin');
  if (origin) return origin === url.origin;
  const site = req.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}

// ── Cookies ─────────────────────────────────────────────────────────────────
export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function cookie(url: URL, name: string, value: string, maxAgeSeconds: number) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

// ── Input checks ────────────────────────────────────────────────────────────
export function text(v: unknown, label: string, { min = 1, max = 200 } = {}): string {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) throw new ApiError(400, `Enter ${label}.`);
  if (s.length > max) throw new ApiError(400, `${label[0].toUpperCase()}${label.slice(1)} is too long (${max} characters at most).`);
  return s;
}

export function email(v: unknown): string {
  const s = text(v, 'an email', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new ApiError(400, 'Enter an email like name@email.com.');
  return s;
}

export function password(v: unknown, { forNew = false } = {}): string {
  if (typeof v !== 'string' || !v) throw new ApiError(400, 'Enter your password.');
  if (v.length > 200) throw new ApiError(400, 'That password is too long.');
  if (forNew && v.length < 8) throw new ApiError(400, 'Use at least 8 characters.');
  return v;
}

export const isoNow = () => new Date().toISOString();
