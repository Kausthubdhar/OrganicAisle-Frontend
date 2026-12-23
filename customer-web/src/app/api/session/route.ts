import { callApi, clearSession, reply, sameOrigin, saveSession, sessionToken, unreachable } from '@/lib/server';

/** The signed-in customer, or null for a visitor. */
export async function GET() {
  const token = await sessionToken();
  if (!token) return reply(200, null);
  const upstream = await callApi('auth/customer/me', { token });
  if (!upstream) return unreachable();
  if (upstream.status === 401) { await clearSession(); return reply(200, null); }
  return reply(upstream.status, await upstream.json().catch(() => ({})));
}

/** Exchanges a phone code for a session. The token stays in an http-only cookie. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply(403, { message: 'Invalid request origin.' });
  const upstream = await callApi('auth/customer/otp/verify', { method: 'POST', body: await request.text() });
  if (!upstream) return unreachable();
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return reply(upstream.status, payload);
  const { accessToken, expiresInSeconds, customer } = payload as { accessToken: string; expiresInSeconds: number; customer: unknown };
  await saveSession(accessToken, expiresInSeconds);
  return reply(200, customer);
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return reply(403, { message: 'Invalid request origin.' });
  await clearSession();
  return reply(200, { signedOut: true });
}
