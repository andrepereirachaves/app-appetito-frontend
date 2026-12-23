// Núcleo (app-appetito-backend) mockado para o ciclo completo OC-17.
// Sem rede externa e sem credencial real: implementa só o contrato que
// painel e cardápio consomem, com estado em memória.
// Uso: node e2e/fixtures/mock-core.mjs [porta]  (padrão 8003)
// Depois rode o painel com BACKEND_URL=http://127.0.0.1:8003.
import { createServer } from 'node:http';

const port = Number(process.argv[2] || 8003);
const state = {
  confirmed: false,
  onboarded: false,
  orderStatus: 'new',
  pixStatus: 'pending',
  subscriptionStatus: 'active',
  calls: [],
};

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}

const catalog = {
  restaurant: { id: 'rest-1', name: 'Teste Burger', slug: 'teste-burger', delivery_info: { delivery_fee: 5, min_order: 20 } },
  categories: [{ id: 'cat-1', name: 'Lanches' }],
  products: [{ id: 'prod-1', category_id: 'cat-1', name: 'X-Burger', price: 25, promotional_price: 19.9, sizes: [], option_groups: [] }],
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname.replace(/\/$/, '') || '/';
  state.calls.push(`${req.method} ${path}`);
  const data = req.method === 'GET' ? {} : await body(req);

  if (path === '/__state') return json(res, 200, state);
  if (path === '/__reset') { state.confirmed = false; state.onboarded = false; state.orderStatus = 'new'; state.pixStatus = 'pending'; state.calls = []; return json(res, 200, { ok: true }); }
  if (path === '/__confirm-email') { state.confirmed = true; return json(res, 200, { ok: true }); }
  if (path === '/auth/register') return json(res, 201, { confirmation_pending: true });
  if (path === '/auth/login') {
    if (!state.confirmed) return json(res, 403, { detail: 'email_not_confirmed' });
    return json(res, 200, {
      access_token: 'mock-access-token', refresh_token: 'mock-refresh-token',
      user: { id: 'user-1', role: state.onboarded ? 'admin' : null, restaurant_id: state.onboarded ? 'rest-1' : null },
    });
  }
  if (path === '/auth/onboarding') { state.onboarded = true; return json(res, 201, { restaurant_id: 'rest-1', role: 'admin', slug: 'teste-burger' }); }
  if (path === '/auth/me') return json(res, 200, { id: 'user-1', role: 'admin', restaurant_id: 'rest-1' });
  if (path === '/auth/consents') { state.consents = state.consents || []; state.consents.push(data); return json(res, 201, { status: 'recorded', document_type: data.document_type, document_version: data.document_version }); }
  if (path === '/catalog/teste-burger') return json(res, 200, catalog);
  if (path === '/orders/create') {
    // Valor recalculado no servidor: ignora unit_price/total do cliente.
    const items = (data.items || []).map((i) => ({ ...i, unit_price: 19.9, total_price: 19.9 * (i.quantity || 1) }));
    const total = items.reduce((s, i) => s + i.total_price, 0);
    return json(res, 201, { order: { id: 'order-1', status: 'new', total }, tracking_token: 'mock-tracking-token' });
  }
  if (path === '/orders/order-1') {
    if (req.headers['x-order-tracking-token'] !== 'mock-tracking-token') return json(res, 401, { detail: 'tracking token required' });
    return json(res, 200, { id: 'order-1', status: state.orderStatus, type: 'pickup', total: 19.9, subtotal: 19.9, delivery_fee: 0, discount_amount: 0, payment_method: 'pix', payment_status: state.pixStatus === 'paid' ? 'paid' : 'pending', created_at: new Date().toISOString(), items: [] });
  }
  if (path === '/payments/pix' && req.method === 'POST') {
    if (req.headers['x-order-tracking-token'] !== 'mock-tracking-token') return json(res, 401, { detail: 'tracking token required' });
    return json(res, 201, { charge_id: 'charge-1', order_id: data.order_id, status: state.pixStatus, amount_cents: 1990, currency: 'BRL', copy_paste_code: '000201MOCKPIX', qr_code_base64: 'iVBORw0KGgo=', ticket_url: null, expires_at: new Date(Date.now() + 600000).toISOString(), paid_at: null, refunded_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  }
  if (path === '/payments/pix/order-1') return json(res, 200, { charge_id: 'charge-1', order_id: 'order-1', status: state.pixStatus, amount_cents: 1990, currency: 'BRL', copy_paste_code: '000201MOCKPIX', qr_code_base64: 'iVBORw0KGgo=', ticket_url: null, expires_at: new Date(Date.now() + 600000).toISOString(), paid_at: state.pixStatus === 'paid' ? new Date().toISOString() : null, refunded_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  if (path === '/__pay-pix') { state.pixStatus = 'paid'; return json(res, 200, { ok: true }); }

  // Rotas do painel via proxy (sem prefixo, como no núcleo real).
  if (path === '/orders') {
    if (req.headers.authorization !== 'Bearer mock-access-token') return json(res, 401, { detail: 'jwt required' });
    return json(res, 200, [{ id: 'order-1', order_source: 'website', status: state.orderStatus, type: 'pickup', created_at: new Date().toISOString(), total: 19.9, payment_method: 'pix', order_items: [{ quantity: 1, product_name: 'X-Burger' }] }]); }
  if (path === '/orders/order-1/status') {
    if (req.headers.authorization !== 'Bearer mock-access-token') return json(res, 401, { detail: 'jwt required' });
    state.orderStatus = data.status; return json(res, 200, { id: 'order-1', status: state.orderStatus }); }
  if (path === '/delivery/couriers') return json(res, 200, []);
  if (path === '/internal/ifood/status') return json(res, 200, { connection: 'sem erros recentes', polling_enabled: true, order_mode: 'centralized', last_event: null, last_error: null, unlinked_configuration_errors: 0 });
  if (path === '/catalog/categories') return json(res, 200, catalog.categories);
  if (path === '/catalog/products') return json(res, 200, catalog.products);
  if (path === '/subscriptions/plans') return json(res, 200, { provider: 'mercado_pago', recurring_payment_methods: ['card', 'account_money'], pix: { available: true, recurring_automatic: false, mode: 'monthly_one_time' }, plans: [{ code: 'basic', name: 'Básico', amount_cents: 5900, currency: 'brl' }] });
  if (path === '/subscriptions/status') return json(res, 200, { provider: 'mercado_pago', status: state.subscriptionStatus, plan_code: 'basic', past_due_since: null, current_period_end: '2027-01-01T00:00:00Z', trial_end: null, cancel_at_period_end: false, cancellation_effective_at: null, invoices: [] });
  if (path === '/finance/summary') return json(res, 200, {});
  if (path === '/customers') return json(res, 200, []);

  return json(res, 404, { detail: `mock-core: rota não implementada ${req.method} ${path}` });
});

server.listen(port, '127.0.0.1', () => console.log(`mock-core ouvindo em http://127.0.0.1:${port}`));
