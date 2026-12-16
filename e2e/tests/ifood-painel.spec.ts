import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

const sessionPassword = process.env.SESSION_SECRET || 'ifood-e2e-session-secret-32-chars-minimum';
const externalOrderId = 'ifood-order-77';

async function setAdminSession(page: Page) {
  const value = await sealData({
    userId: 'e2e-admin',
    role: 'admin',
    restaurantId: 'e2e-restaurant',
    accessToken: 'e2e-bearer-token',
  }, { password: sessionPassword });
  await page.context().addCookies([{
    name: 'appetito_session',
    value,
    domain: 'localhost',
    path: '/',
    httpOnly: true,
    secure: false,
    sameSite: 'Lax',
  }]);
}

function ifoodOrder(status = 'new') {
  return {
    id: 'local-order-77',
    external_order_id: externalOrderId,
    order_source: 'ifood',
    status,
    type: 'delivery',
    created_at: new Date().toISOString(),
    total: 64.9,
    payment_method: 'CREDIT',
    ifood_card_brand: 'VISA',
    ifood_change_for: 100,
    ifood_delivery_by: 'MERCHANT',
    order_items: [{ quantity: 2, product_name: 'Pizza' }],
  };
}

async function mockOrders(page: Page, order = ifoodOrder()) {
  await page.route('**/api/proxy/orders/**', (route) => route.fulfill({ json: [order] }));
  await page.route('**/api/proxy/delivery/couriers', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/proxy/internal/ifood/status', (route) => route.fulfill({
    json: {
      connection: 'sem erros recentes',
      polling_enabled: true,
      order_mode: 'centralized',
      last_event: null,
      last_error: null,
      unlinked_configuration_errors: 0,
    },
  }));
}

test('mostra pedidos iFood na fila e comanda cancelamento com motivo oficial', async ({ page }) => {
  await setAdminSession(page);
  await mockOrders(page);
  await page.route(`**/api/proxy/internal/ifood/cancellation-reasons/${externalOrderId}`, (route) => route.fulfill({
    json: { reasons: [{ code: 'OUT_OF_STOCK', label: 'Produto indisponível' }] },
  }));
  let cancelBody: unknown;
  await page.route(`**/api/proxy/internal/ifood/orders/${externalOrderId}/cancel`, async (route) => {
    cancelBody = route.request().postDataJSON();
    await route.fulfill({ json: { status: 'cancellation_requested' } });
  });

  await page.goto('/admin/orders');
  await expect(page.getByText(`Pedido iFood #${externalOrderId}`)).toBeVisible();
  await expect(page.getByText('VISA')).toBeVisible();
  await expect(page.getByText(/Troco para:.*100/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar iFood', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Produto indisponível' })).toHaveCount(1);
  await page.getByLabel('Motivo oficial do cancelamento').selectOption('OUT_OF_STOCK');
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.getByText('Solicitação de cancelamento enviada ao iFood.')).toBeVisible();
  expect(cancelBody).toEqual({ reason_code: 'OUT_OF_STOCK' });
});

test('modo local não exibe comandos e comunica que o pedido é operado localmente', async ({ page }) => {
  await setAdminSession(page);
  await mockOrders(page);
  await page.route('**/api/proxy/internal/ifood/status', (route) => route.fulfill({
    json: { connection: 'sem erros recentes', polling_enabled: true, order_mode: 'local', last_event: null, last_error: null, unlinked_configuration_errors: 0 },
  }));

  await page.goto('/admin/orders');
  await expect(page.getByText(/gerenciado no aplicativo local/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmar iFood', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancelar iFood', exact: true })).toHaveCount(0);
});

test('diferencia conflito de estado 409 de motivo inválido 422 e oferece a correção apropriada', async ({ page }) => {
  await setAdminSession(page);
  await mockOrders(page);
  await page.route(`**/api/proxy/internal/ifood/cancellation-reasons/${externalOrderId}`, (route) => route.fulfill({
    json: { reasons: [{ code: 'OUT_OF_STOCK', label: 'Produto indisponível' }] },
  }));
  await page.route(`**/api/proxy/internal/ifood/orders/${externalOrderId}/confirm`, (route) => route.fulfill({ status: 409, json: { detail: 'Order state does not allow this action' } }));
  await page.route(`**/api/proxy/internal/ifood/orders/${externalOrderId}/cancel`, (route) => route.fulfill({ status: 422, json: { detail: 'Invalid cancellation reason' } }));

  await page.goto('/admin/orders');
  await page.getByRole('button', { name: 'Confirmar iFood', exact: true }).click();
  await expect(page.getByText(/estado do pedido ou o modo da integração mudou/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar fila' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar iFood', exact: true }).click();
  await page.getByLabel('Motivo oficial do cancelamento').selectOption('OUT_OF_STOCK');
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.getByText(/motivo de cancelamento não foi aceito/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Escolher outro motivo' })).toBeVisible();
});

test('configura vínculo e mostra saúde resumida sem expor payload', async ({ page }) => {
  await setAdminSession(page);
  let saveBody: unknown;
  await page.route('**/api/proxy/internal/ifood/status', (route) => route.fulfill({
    json: {
      connection: 'com erro recente',
      polling_enabled: false,
      order_mode: 'centralized',
      last_event: { tipo_evento: 'PLACED', status: 'erro', recebido_em: new Date().toISOString(), payload: { accessToken: 'must-not-render' } },
      last_error: { tipo_evento: 'PLACED', status: 'erro', mensagem_erro: 'merchant_mismatch', recebido_em: new Date().toISOString(), payload: { accessToken: 'must-not-render' } },
      unlinked_configuration_errors: 0,
    },
  }));
  await page.route('**/api/proxy/internal/ifood/settings', async (route) => {
    saveBody = route.request().postDataJSON();
    await route.fulfill({ json: { status: 'saved', order_mode: 'local' } });
  });

  await page.goto('/admin/settings/integrations/ifood');
  await expect(page.getByText('Com erro recente')).toBeVisible();
  await expect(page.getByText('O evento não corresponde à loja vinculada.')).toBeVisible();
  await expect(page.getByText('must-not-render')).toHaveCount(0);
  await page.getByLabel('Identificador da loja (merchant ID)').fill('merchant-e2e');
  await page.getByLabel('Local', { exact: false }).check();
  await page.getByRole('button', { name: 'Salvar vínculo' }).click();
  await expect(page.getByText('Vínculo iFood salvo no núcleo.')).toBeVisible();
  expect(saveBody).toEqual({ merchant_id: 'merchant-e2e', order_mode: 'local' });
});
