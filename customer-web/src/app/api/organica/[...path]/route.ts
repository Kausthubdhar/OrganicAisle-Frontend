import type { NextRequest } from 'next/server';
import { callApi, clearSession, reply, sameOrigin, sessionToken, unreachable } from '@/lib/server';

// Only the customer-facing endpoints are reachable from this website.
const allowed: Array<[string, RegExp]> = [
  ['GET', /^catalog\/products$/],
  ['GET', /^serviceability\/check$/],
  ['POST', /^auth\/customer\/otp\/request$/],
  ['PATCH', /^auth\/customer\/privacy$/],
  ['GET', /^customer\/addresses$/],
  ['POST', /^customer\/addresses$/],
  ['GET', /^customer\/orders$/],
  ['POST', /^customer\/orders$/],
  ['POST', /^customer\/orders\/quote$/],
  ['POST', /^customer\/orders\/[\w-]+\/cancel$/],
  ['POST', /^customer\/analytics\/events$/],
];

async function relay(request: NextRequest, context: RouteContext<'/api/organica/[...path]'>) {
  const path = (await context.params).path.join('/');
  if (!allowed.some(([method, pattern]) => method === request.method && pattern.test(path))) return reply(404, { message: 'Not found.' });
  const reading = request.method === 'GET';
  if (!reading && !sameOrigin(request)) return reply(403, { message: 'Invalid request origin.' });

  const token = await sessionToken();
  const upstream = await callApi(`${path}${request.nextUrl.search}`, { method: request.method, token, body: reading ? undefined : await request.text() });
  if (!upstream) return unreachable();
  if (upstream.status === 401 && token) await clearSession();
  return reply(upstream.status, await upstream.json().catch(() => ({})));
}

export { relay as GET, relay as POST, relay as PATCH };
