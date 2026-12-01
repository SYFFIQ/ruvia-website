// The Ruvia API: one Netlify Function that answers every /api/* request.
// Shop: catalogue, vouchers, accounts, checkout, orders, payments.
// Admin: sign-in, the data snapshot and batched saves (see admin.ts).
import type { Config } from '@netlify/functions';
import { adminLogin, adminLogout, adminMe, batch, sampleData, setStaffPassword, snapshot } from './admin';
import { ApiError, json, readJson, sameOrigin } from './http';
import { sandboxPay, stripeReturn, stripeWebhook } from './payments';
import { ensureReady } from './seed';
import { accountOrders, catalogue, checkVoucher, checkout, login, logout, me, orderView, register } from './shop';

type Handler = (req: Request, url: URL, params: string[]) => Promise<Response | unknown>;

const routes: [method: string, pattern: RegExp, handler: Handler][] = [
  ['GET', /^\/catalogue$/, () => catalogue()],
  ['POST', /^\/vouchers\/check$/, async (req) => checkVoucher(await readJson(req))],
  ['GET', /^\/auth\/me$/, (req) => me(req)],
  ['POST', /^\/auth\/register$/, async (req, url) => register(await readJson(req), url)],
  ['POST', /^\/auth\/login$/, async (req, url) => login(await readJson(req), url)],
  ['POST', /^\/auth\/logout$/, async (_req, url) => logout(url)],
  ['GET', /^\/account\/orders$/, (req) => accountOrders(req)],
  ['POST', /^\/checkout$/, async (req, url) => checkout(req, await readJson(req), url)],
  ['GET', /^\/orders\/(RV-\d{6})$/, (req, url, [id]) => orderView(req, id, url)],
  ['POST', /^\/payments\/sandbox\/(RV-\d{6})$/, async (req, _url, [id]) => {
    const b = await readJson(req);
    return sandboxPay(id, b.t, b.outcome, b.bank);
  }],
  ['GET', /^\/payments\/stripe\/return$/, (_req, url) => stripeReturn(url)],
  ['POST', /^\/payments\/stripe\/webhook$/, (req) => stripeWebhook(req)],
  ['POST', /^\/admin\/login$/, async (req, url) => adminLogin(await readJson(req), url)],
  ['POST', /^\/admin\/logout$/, (req, url) => adminLogout(req, url)],
  ['GET', /^\/admin\/me$/, (req) => adminMe(req)],
  ['GET', /^\/admin\/db$/, (req) => snapshot(req)],
  ['POST', /^\/admin\/batch$/, async (req) => batch(req, await readJson(req))],
  ['POST', /^\/admin\/users\/([\w-]+)\/password$/, async (req, url, [id]) => setStaffPassword(req, id, await readJson(req), url)],
  ['POST', /^\/admin\/sample$/, async (req) => sampleData(req, await readJson(req))],
];

export default async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  try {
    const hit = routes.find(([m, p]) => m === req.method && p.test(path));
    if (!hit) {
      const known = routes.some(([, p]) => p.test(path));
      throw new ApiError(known ? 405 : 404, known ? 'Method not allowed.' : 'Not found.');
    }
    // Changes must come from this site; Stripe's webhook is checked by its signature instead.
    if (req.method !== 'GET' && !path.startsWith('/payments/stripe/') && !sameOrigin(req, url)) throw new ApiError(403, 'Requests must come from this site.');
    await ensureReady();
    const [, pattern, handler] = hit;
    const out = await handler(req, url, (pattern.exec(path) ?? []).slice(1));
    return out instanceof Response ? out : json(out);
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong on our side. Try again in a moment.' }, 500);
  }
};

export const config: Config = { path: '/api/*' };
