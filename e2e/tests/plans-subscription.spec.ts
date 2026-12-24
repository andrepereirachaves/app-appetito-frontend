import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

const sessionPassword = 'test-only-session-secret-with-more-than-32-characters';
const plans = {
  provider: 'mercado_pago',
  recurring_payment_methods: ['card', 'account_money'],
  pix: { available: true, recurring_automatic: false, mode: 'monthly_one_time' },
  plans: [
    { code: 'basic', name: 'Básico', amount_cents: 7700, currency: 'brl' },
    { code: 'pro', name: 'Atendimento IA', amount_cents: 15700, currency: 'brl' },
  ],
};

async function setAdminSession(page: Page) {
  const value = await sealData({
    userId: 'plans-admin',
    role: 'admin',
    restaurantId: 'plans-restaurant',
    accessToken: 'plans-test-token',
  }, { password: sessionPassword });
  await page.context().addCookies([{
    name: 'appetito_session', value, domain: 'localhost', path: '/', httpOnly: true, secure: false, sameSite: 'Lax',
  }]);
}

function status(planCode: string | null, overrides = {}) {
  return {
    provider: 'mercado_pago',
    status: 'active',
    plan_code: planCode,
    past_due_since: null,
    current_period_end: '2027-01-01T00:00:00Z',
    trial_end: null,
    cancel_at_period_end: false,
    cancellation_effective_at: null,
    invoices: [],
    ...overrides,
  };
}

async function mockPlansPage(page: Page, statusHandler: (count: number) => unknown = () => status('basic')) {
  let statusCount = 0;
  await page.route('**/api/proxy/subscriptions/plans', (route) => route.fulfill({ json: plans }));
  await page.route('**/api/proxy/subscriptions/status', (route) => {
    statusCount += 1;
    return route.fulfill({ json: statusHandler(statusCount) });
  });
}

test('exibe preços e status vindos do núcleo e confirma a troca antes de atualizar', async ({ page }) => {
  await setAdminSession(page);
  let changeSubmitted = false;
  let cancellationSubmitted = false;
  await mockPlansPage(page, () => status(changeSubmitted ? 'pro' : 'basic', {
    cancel_at_period_end: cancellationSubmitted,
    cancellation_effective_at: cancellationSubmitted ? '2027-01-01T00:00:00Z' : null,
  }));
  let changeBody: unknown;
  await page.route('**/api/proxy/subscriptions/change-plan', async (route) => {
    changeBody = route.request().postDataJSON();
    changeSubmitted = true;
    await route.fulfill({ json: { status: 'changed', plan_code: 'pro', effective_at: '2026-12-16T00:00:00Z' } });
  });
  await page.route('**/api/proxy/subscriptions/cancel', async (route) => {
    cancellationSubmitted = true;
    await route.fulfill({ json: { status: 'scheduled', effective_at: '2027-01-01T00:00:00Z' } });
  });
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/admin/settings/account/plans');
  await expect(page.getByText('R$ 77,00')).toBeVisible();
  await expect(page.getByText('Assinatura Ativa')).toBeVisible();
  await page.getByRole('button', { name: 'Trocar para este plano' }).click();
  await expect(page.getByRole('button', { name: 'Plano atual', exact: true })).toBeVisible();
  expect(changeBody).toEqual({ plan_code: 'pro' });
  await page.getByRole('button', { name: 'Cancelar assinatura' }).click();
  await expect(page.getByText(/Cancelamento agendado para/)).toBeVisible();
});

test('inicia checkout hospedado do Mercado Pago com cartão recorrente e não presume sucesso ao voltar', async ({ page }) => {
  await setAdminSession(page);
  await mockPlansPage(page, () => status('canceled', { status: 'canceled' }));
  let checkoutBody: unknown;
  await page.route('**/api/proxy/subscriptions/checkout', async (route) => {
    checkoutBody = route.request().postDataJSON();
    await route.fulfill({
      json: { provider: 'mercado_pago', payment_method: 'card', recurring: true, checkout_url: 'https://checkout.example.test/session/123', session_id: 'session-123' },
    });
  });
  await page.route('https://checkout.example.test/session/123', (route) => route.fulfill({ body: 'Hosted checkout' }));
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/admin/settings/account/plans');
  await expect(page.getByText(/Cartão recorrente — Mercado Pago/)).toBeVisible();
  await expect(page.getByText(/Pix mensal avulso — Mercado Pago/)).toBeVisible();
  await expect(page.getByText(/Stripe/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Assinar com cartão' }).first().click();
  expect(checkoutBody).toEqual({ plan_code: 'basic', payment_method: 'card' });
  await expect(page).toHaveURL('https://checkout.example.test/session/123');

  await page.goto('/admin/assinatura?checkout=success');
  await expect(page).toHaveURL(/\/admin\/settings\/account\/plans\?checkout=success/);
  await expect(page.getByText(/a URL não confirma pagamento/)).toBeVisible();
});

test('mostra inadimplência e trata conflito de troca com mensagem amigável', async ({ page }) => {
  await setAdminSession(page);
  await mockPlansPage(page, () => status('basic', { status: 'past_due', past_due_since: '2026-12-10T00:00:00Z' }));
  let attempts = 0;
  await page.route('**/api/proxy/subscriptions/change-plan', (route) => {
    attempts += 1;
    return route.fulfill(attempts === 1
      ? { status: 409, json: { detail: 'subscription_state_conflict' } }
      : { status: 422, json: { detail: 'plan_unavailable' } });
  });
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/admin/settings/account/plans');
  await expect(page.getByText('Assinatura Pagamento em atraso')).toBeVisible();
  await expect(page.getByText(/há uma cobrança pendente/i)).toBeVisible();
  await page.getByRole('button', { name: 'Trocar para este plano' }).click();
  await expect(page.getByText(/A assinatura mudou ou não permite essa ação/)).toBeVisible();
  await page.getByRole('button', { name: 'Trocar para este plano' }).click();
  await expect(page.getByText(/Este plano não está disponível/)).toBeVisible();
});

test('oculta ações quando núcleo nega permissão de administrador', async ({ page }) => {
  await setAdminSession(page);
  await page.route('**/api/proxy/subscriptions/plans', (route) => route.fulfill({ json: plans }));
  await page.route('**/api/proxy/subscriptions/status', (route) => route.fulfill({ status: 403, json: { detail: 'Forbidden' } }));

  await page.goto('/admin/settings/account/plans');
  await expect(page.getByText(/Somente o administrador do restaurante/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Assinar com cartão|Pagar 1 mês com Pix|Trocar para este plano/ })).toHaveCount(0);
});


test('oferece Pix mensal avulso sem vender débito automático e mostra QR/copia e cola', async ({ page }) => {
  await setAdminSession(page);
  await mockPlansPage(page, () => status(null, { status: 'pending' }));
  let checkoutBody: unknown;
  await page.route('**/api/proxy/subscriptions/checkout', async (route) => {
    checkoutBody = route.request().postDataJSON();
    await route.fulfill({
      json: {
        provider: 'mercado_pago',
        payment_method: 'pix',
        recurring: false,
        period_days: 30,
        checkout_url: 'https://www.mercadopago.com.br/payments/123/ticket',
        copy_paste_code: '000201MOCKPIXASSINATURA',
        qr_code_base64: 'iVBORw0KGgo=',
        expires_at: '2026-12-24T00:00:00Z',
        session_id: 'pix-123',
      },
    });
  });
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/admin/settings/account/plans');
  await page.getByLabel(/Pix mensal avulso/).check();
  await expect(page.getByText(/Sem débito automático: todo mês você gera e paga/)).toBeVisible();
  await expect(page.getByText(/tolerância de 7 dias/)).toBeVisible();
  await page.getByRole('button', { name: 'Pagar 1 mês com Pix' }).first().click();

  expect(checkoutBody).toEqual({ plan_code: 'basic', payment_method: 'pix' });
  await expect(page).toHaveURL(/\/admin\/settings\/account\/plans$/);
  await expect(page.getByLabel('Código Pix copia e cola')).toHaveValue('000201MOCKPIXASSINATURA');
  await expect(page.getByAltText('QR Code Pix da assinatura')).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir cobrança Pix no Mercado Pago/ })).toHaveAttribute(
    'href',
    'https://www.mercadopago.com.br/payments/123/ticket',
  );
  await expect(page.getByText(/só é ativada ou renovada após o Mercado Pago confirmar/)).toBeVisible();
});

test('assinatura suspensa pode regularizar com Pix mensal avulso', async ({ page }) => {
  await setAdminSession(page);
  await mockPlansPage(page, () => status('basic', { status: 'suspended', past_due_since: '2026-12-01T00:00:00Z' }));
  await page.route('**/api/proxy/subscriptions/checkout', (route) => route.fulfill({
    json: {
      provider: 'mercado_pago', payment_method: 'pix', recurring: false, period_days: 30,
      checkout_url: null, copy_paste_code: '000201MOCKPIXREGULARIZAR', qr_code_base64: null,
      expires_at: '2026-12-24T00:00:00Z', session_id: 'pix-456',
    },
  }));
  page.on('dialog', (dialog) => dialog.accept());

  await page.goto('/admin/settings/account/plans');
  await expect(page.getByText(/suspensa por inadimplência após a tolerância de 7 dias/)).toBeVisible();
  await page.getByLabel(/Pix mensal avulso/).check();
  await page.getByRole('button', { name: 'Regularizar com Pix' }).first().click();
  await expect(page.getByLabel('Código Pix copia e cola')).toHaveValue('000201MOCKPIXREGULARIZAR');
});
