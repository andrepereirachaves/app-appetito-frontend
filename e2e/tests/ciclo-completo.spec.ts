import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

// OC-17 — ciclo completo (trechos do painel), núcleo mockado via page.route.
// Cadastro/login/onboarding passam por server actions (servidor -> núcleo),
// então não dá para mockar com page.route: esses dois testes exigem o
// mock-core de pé e o painel com BACKEND_URL apontando para ele:
//   node e2e/fixtures/mock-core.mjs 8003
//   CICLO_COM_MOCK_CORE=1 npx playwright test --config=playwright.local.config.ts e2e/tests/ciclo-completo.spec.ts
// Sem a variável, eles são pulados (skip), nunca fingem passar.

const sessionPassword = 'test-only-session-secret-with-more-than-32-characters';
const comMockCore = process.env.CICLO_COM_MOCK_CORE === '1';

async function setAdminSession(page: Page) {
  const value = await sealData(
    { userId: 'ciclo-admin', role: 'admin', restaurantId: 'rest-1', accessToken: 'ciclo-token' },
    { password: sessionPassword },
  );
  await page.context().addCookies([{
    name: 'appetito_session', value, domain: 'localhost', path: '/',
    httpOnly: true, secure: false, sameSite: 'Lax',
  }]);
}

test.describe('OC-17 ciclo completo — painel', () => {
  test('cadastro, confirmação, onboarding e consentimento no núcleo', async ({ page }) => {
    test.skip(!comMockCore, 'exige mock-core + BACKEND_URL (ver cabeçalho do arquivo)');
    await page.goto('/admin/register');
    await page.getByLabel('Email').fill('dono@teste-burger.example');
    await page.getByLabel('Senha', { exact: true }).fill('senha-de-teste-123');
    await page.getByLabel('Confirme sua senha').fill('senha-de-teste-123');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByLabel('CEP').fill('65000000');
    // ViaCEP pode não responder no ambiente de teste: preenche manual se preciso.
    await page.getByLabel('Logradouro').fill('Rua do Teste').catch(() => {});
    await page.getByLabel('Número').fill('123').catch(() => {});
    await page.getByLabel('Bairro').fill('Centro').catch(() => {});
    await page.getByLabel('Cidade').fill('São Luís').catch(() => {});
    await page.getByLabel('Estado').fill('MA').catch(() => {});
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByLabel('Nome da Loja').fill('Teste Burger');
    await page.getByLabel(/CNPJ|CPF/).fill('11.222.333/0001-81');
    await page.getByLabel('WhatsApp').fill('(98) 99999-9999');
    await page.getByLabel(/Li e aceito os/).check();
    await page.getByRole('button', { name: 'Criar Conta Grátis' }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();

    await page.goto('/admin/login');
    await page.getByLabel(/Email/).fill('dono@teste-burger.example');
    await page.getByLabel(/Senha/).fill('senha-de-teste-123');
    await page.getByRole('button', { name: /Entrar|Login/ }).click();
    await expect(page.getByText('Confirme seu e-mail antes de entrar')).toBeVisible();

    // Mesmo contexto: pendingRestaurant vive na sessão do cadastro.
    await page.request.get('http://127.0.0.1:8003/__confirm-email');
    await page.goto('/admin/login');
    await page.getByLabel(/Email/).fill('dono@teste-burger.example');
    await page.getByLabel(/Senha/).fill('senha-de-teste-123');
    await page.getByRole('button', { name: /Entrar|Login/ }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    const state = await (await page.request.get('http://127.0.0.1:8003/__state')).json();
    expect(state.calls).toContain('POST /auth/onboarding');
    // Aceite gravado no núcleo no primeiro login (terms + privacy).
    expect(state.calls.filter((c: string) => c === 'POST /auth/consents')).toHaveLength(2);
  });

  test('cadastra categoria e produto com preço pelo gerenciador', async ({ page }) => {
    await setAdminSession(page);
    const categories: unknown[] = [];
    const products: unknown[] = [];
    let categoryBody: unknown;
    let productBody: unknown;
    await page.route('**/api/proxy/catalog/categories', async (route) => {
      if (route.request().method() === 'POST') {
        categoryBody = route.request().postDataJSON();
        categories.push({ id: 'cat-1', name: 'Lanches', description: null, order: 0, parent_id: null });
        return route.fulfill({ status: 201, json: categories[0] });
      }
      return route.fulfill({ json: categories });
    });
    await page.route('**/api/proxy/catalog/products', async (route) => {
      if (route.request().method() === 'POST') {
        productBody = route.request().postDataJSON();
        products.push({ id: 'prod-1', category_id: 'cat-1', name: 'X-Burger', price: 25, active: true });
        return route.fulfill({ status: 201, json: products[0] });
      }
      return route.fulfill({ json: products });
    });

    await page.goto('/admin/menu/manager');
    await page.getByRole('button', { name: 'Nova categoria' }).click();
    await page.getByPlaceholder('Ex: Hambúrgueres').fill('Lanches');
    await page.getByRole('button', { name: 'Criar categoria' }).click();
    await expect(page.getByText('Lanches')).toBeVisible();
    expect(categoryBody).toMatchObject({ name: 'Lanches' });

    await page.getByRole('button', { name: 'Adicionar Item' }).first().click();
    await page.getByRole('heading', { name: 'Item Principal' }).click();
    await page.getByPlaceholder('Ex: Big Smash Burger').fill('X-Burger');
    await page.getByPlaceholder('0,00').fill('25,00');
    await page.getByRole('button', { name: /Criar produto|Salvar produto|Salvar/ }).click();
    await expect(page.getByText('X-Burger')).toBeVisible();
    expect(productBody).toMatchObject({ name: 'X-Burger' });
  });

  test('pedido próprio aparece na fila e avança até finalizado', async ({ page }) => {
    await setAdminSession(page);
    let status = 'new';
    const transitions: string[] = [];
    const order = () => ({
      id: 'order-1', order_source: 'website', status, type: 'pickup',
      created_at: new Date().toISOString(), total: 19.9, payment_method: 'pix',
      order_items: [{ quantity: 1, product_name: 'X-Burger' }],
    });
    await page.route('**/api/proxy/orders/**', async (route) => {
      if (route.request().method() === 'PATCH') {
        status = route.request().postDataJSON().status;
        transitions.push(status);
        return route.fulfill({ json: { id: 'order-1', status } });
      }
      return route.fulfill({ json: [order()] });
    });
    await page.route('**/api/proxy/delivery/couriers', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/proxy/internal/ifood/status', (route) => route.fulfill({
      json: { connection: 'sem erros recentes', polling_enabled: true, order_mode: 'centralized', last_event: null, last_error: null, unlinked_configuration_errors: 0 },
    }));

    await page.goto('/admin/orders');
    await expect(page.getByText('X-Burger')).toBeVisible();
    await page.getByRole('button', { name: 'Aceitar pedido →', exact: true }).click();
    await page.getByRole('button', { name: 'Marcar Pronto', exact: true }).click();
    await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
    expect(transitions).toEqual(['preparing', 'ready', 'finished']);
  });


  test('fila via proxy real encaminha o JWT da sessao ao nucleo', async ({ page }) => {
    test.skip(!comMockCore, 'exige mock-core + BACKEND_URL (ver cabecalho do arquivo)');
    // Sessao com o token que o mock-core exige em GET /orders e no PATCH
    // de status: sem o proxy encaminhar o JWT, o nucleo responde 401 e
    // a fila nao aparece (regressao da fila, 23/12/2026).
    const value = await sealData(
      { userId: 'ciclo-admin', role: 'admin', restaurantId: 'rest-1', accessToken: 'mock-access-token' },
      { password: sessionPassword },
    );
    await page.context().addCookies([{
      name: 'appetito_session', value, domain: 'localhost', path: '/',
      httpOnly: true, secure: false, sameSite: 'Lax',
    }]);
    await page.request.get('http://127.0.0.1:8003/__reset');
    await page.goto('/admin/orders');
    await expect(page.getByText('X-Burger')).toBeVisible();
    await page.getByRole('button', { name: 'Aceitar pedido →', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Marcar Pronto', exact: true })).toBeVisible();
  });

  test('iFood fora do ar não trava pedido próprio na fila', async ({ page }) => {
    await setAdminSession(page);
    let status = 'new';
    await page.route('**/api/proxy/orders/**', async (route) => {
      if (route.request().method() === 'PATCH') {
        status = route.request().postDataJSON().status;
        return route.fulfill({ json: { id: 'order-1', status } });
      }
      return route.fulfill({
        json: [{ id: 'order-1', order_source: 'website', status, type: 'pickup', created_at: new Date().toISOString(), total: 19.9, payment_method: 'pix', order_items: [{ quantity: 1, product_name: 'X-Burger' }] }],
      });
    });
    await page.route('**/api/proxy/delivery/couriers', (route) => route.fulfill({ json: [] }));
    // Status do iFood indisponível (provedor fora do ar / núcleo sem resposta).
    await page.route('**/api/proxy/internal/ifood/status', (route) => route.fulfill({ status: 502, json: { detail: 'ifood unavailable' } }));

    await page.goto('/admin/orders');
    await expect(page.getByText('X-Burger')).toBeVisible();
    await page.getByRole('button', { name: 'Aceitar pedido →', exact: true }).click();
    await expect.poll(() => status).toBe('preparing');
  });

  test('dashboard avisa inadimplência e suspensão sem apagar dados', async ({ page }) => {
    await setAdminSession(page);
    let subStatus = 'past_due';
    await page.route('**/api/proxy/finance/summary**', (route) => route.fulfill({ json: {} }));
    await page.route('**/api/proxy/customers', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/proxy/subscriptions/status', (route) => route.fulfill({
      json: { status: subStatus, plan_code: 'basic', past_due_since: '2026-12-10T00:00:00Z', current_period_end: '2027-01-01T00:00:00Z', trial_end: null, cancel_at_period_end: false, cancellation_effective_at: null, invoices: [] },
    }));

    await page.goto('/admin/dashboard');
    await expect(page.getByText('Há uma cobrança da assinatura em atraso')).toBeVisible();

    subStatus = 'suspended';
    await page.reload();
    await expect(page.getByText(/assinatura está suspensa por inadimplência/)).toBeVisible();

    subStatus = 'active';
    await page.reload();
    await expect(page.getByText('Há uma cobrança da assinatura em atraso')).toHaveCount(0);
    await expect(page.getByText(/suspensa por inadimplência/)).toHaveCount(0);
  });

  // Faturas reais: a página settings/account/invoices consome
  // invoices[] de GET /subscriptions/status (sem MOCK_INVOICES).
  test('fatura da assinatura exibida a partir do núcleo', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/subscriptions/plans', (route) => route.fulfill({
      json: { plans: [{ code: 'basic', name: 'Básico', amount_cents: 7700, currency: 'brl' }] },
    }));
    await page.route('**/api/proxy/subscriptions/status', (route) => route.fulfill({
      json: {
        status: 'active', plan_code: 'basic', past_due_since: null,
        current_period_end: '2027-01-01T00:00:00Z', trial_end: null,
        cancel_at_period_end: false, cancellation_effective_at: null,
        invoices: [{ invoice_id: 'pix:in_ciclo_1', provider: 'mercado_pago', provider_invoice_id: 'pix:in_ciclo_1', stripe_invoice_id: null, amount_due: 7700, amount_paid: 7700, currency: 'brl', status: 'paid', due_at: null, paid_at: '2026-12-21T00:00:00Z', hosted_invoice_url: 'https://invoice.example.test/in_ciclo_1', period_start: null, period_end: null }],
      },
    }));
    await page.goto('/admin/settings/account/invoices');
    await expect(page.getByText('Pago')).toBeVisible();
    await expect(page.getByText(/77,00/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Abrir cobrança da assinatura no Mercado Pago/ })).toHaveAttribute('href', 'https://invoice.example.test/in_ciclo_1');
  });
});
