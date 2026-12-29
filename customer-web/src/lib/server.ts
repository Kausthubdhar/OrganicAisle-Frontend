import { cookies } from 'next/headers';

const COOKIE = 'organica_customer_session';
const base = process.env.ORGANICA_API_BASE_URL ?? 'http://127.0.0.1:4000';
const noStore = { 'Cache-Control': 'no-store' };

export function reply(status: number, payload: unknown) {
  return Response.json(payload, { status, headers: noStore });
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get('host') ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

export async function sessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}

export async function saveSession(token: string, maxAge: number) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

/** Calls the Organica API. Returns null when it cannot be reached in time. */
export async function callApi(path: string, init: { method?: string; body?: string; token?: string } = {}) {
  try {
    return await fetch(`${base}/api/v1/${path}`, {
      method: init.method ?? 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body,
    });
  } catch {
    return null;
  }
}

export const unreachable = () => reply(503, { message: 'Organica AIsle can’t be reached right now. Please try again in a moment.' });
