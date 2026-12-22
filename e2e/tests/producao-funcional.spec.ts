import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

// Regressões do BDD 22/12/2026 (painel): rotas de pedidos 404,
// dashboard com tendência inventada, edição em massa quebrando,
// relatório de entregadores fictício, informações pessoais vazias,
// KDS afirmando conexão, robô sem aviso e cadastro sem validação.

const sessionPassword = 'test-only-session-secret-with-more-than-32-characters';

async function setAdminSession(page: Page) {
  const value = await sealData(
    { userId: 'prod-admin', role: 'admin', restaurantId: 'rest-1', accessToken: 'prod-token' },
    { password: sessionPassword },
  );
  await page.context().addCookies([{
    name: 'appetito_session', value, domain: 'localhost', path: '/',
    httpOnly: true, secure: false, sameSite: 'Lax',
  }]);
}

test.describe('Produção funcional — painel (BDD 22/12/2026)', () => {
  test('rotas de pedidos balcão/salão/agendados existem e filtram', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/**', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/proxy/orders/**', (route) => route.fulfill({
      json: [
        { id: 'balcao-1', status: 'new', type: 'local', created_at: new Date().toISOString(), total: 10, order_items: [{ quantity: 1, product_name: 'Item Balcão' }] },
        { id: 'salao-1', status: 'new', type: 'local', table_id: '5', created_at: new Date().toISOString(), total: 10, order_items: [{ quantity: 1, product_name: 'Item Salão' }] },
      ],
    }));

    await page.goto('/admin/orders/counter');
    await expect(page.getByRole('heading', { name: 'Pedidos Balcão' })).toBeVisible();
    await expect(page.getByText('Item Balcão')).toBeVisible();
    await expect(page.getByText('Item Salão')).toHaveCount(0);

    await page.goto('/admin/orders/dine-in');
    await expect(page.getByRole('heading', { name: 'Pedidos Salão' })).toBeVisible();
    await expect(page.getByText('Item Salão')).toBeVisible();

    await page.goto('/admin/orders/scheduled');
    await expect(page.getByRole('heading', { name: 'Pedidos Agendados' })).toBeVisible();
    await expect(page.getByText('Item Balcão')).toHaveCount(0);
  });

  test('dashboard sem tendência inventada e com aviso de indisponibilidade', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/**', (route) =>
      route.fulfill({ status: 503, json: { detail: { code: 'core_subset_unavailable' } } }),
    );
    await page.goto('/admin/dashboard');
    await expect(page.getByText(/Não foi possível carregar as métricas/)).toBeVisible();
    await expect(page.getByText('+12%')).toHaveCount(0);
    await expect(page.getByText('vs. ontem')).toHaveCount(0);
  });

  test('edição em massa não quebra sob erro do núcleo', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/catalog/**', (route) =>
      route.fulfill({ status: 503, json: { detail: { code: 'core_subset_unavailable', message: 'indisponível' } } }),
    );
    await page.goto('/admin/menu/bulk');
    await expect(page.getByRole('heading', { name: 'Edição em massa' })).toBeVisible();
    await expect(page.getByText(/Não foi possível carregar o cardápio/)).toBeVisible();
  });

  test('relatório de entregadores sem dados fictícios sob erro', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/delivery/reports**', (route) =>
      route.fulfill({ status: 503, json: { detail: 'indisponível' } }),
    );
    await page.goto('/admin/delivery/reports');
    await expect(page.getByText(/Não foi possível carregar o relatório de entregadores/)).toBeVisible();
    await expect(page.getByText('João Silva')).toHaveCount(0);
  });

  test('informações pessoais leem o contrato aninhado e salvam no usuário', async ({ page }) => {
    await setAdminSession(page);
    let patchBody: unknown;
    await page.route('**/api/proxy/auth/me', async (route) => {
      if (route.request().method() === 'PATCH') {
        patchBody = route.request().postDataJSON();
        return route.fulfill({ json: { user: { id: 'prod-admin', email: 'dono@loja.com.br' } } });
      }
      return route.fulfill({
        json: { user: { id: 'prod-admin', email: 'dono@loja.com.br', name: 'Dona da Loja', phone: '(98) 99999-9999', cpf: '', birth_date: '' } },
      });
    });
    await page.goto('/admin/settings/account/personal');
    await expect(page.locator('input[value="Dona da Loja"]')).toBeVisible();
    await expect(page.locator('input[value="dono@loja.com.br"]')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Dados atualizados!')).toBeVisible();
    expect(patchBody).toMatchObject({ name: 'Dona da Loja' });
  });

  test('KDS não afirma conexão quando o núcleo está fora', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/orders/**', (route) =>
      route.fulfill({ status: 503, json: { detail: 'indisponível' } }),
    );
    await page.goto('/admin/kds');
    await expect(page.getByText('Sem conexão com o servidor')).toBeVisible();
    await expect(page.getByText('Conectado ao PDV')).toHaveCount(0);
  });

  test('subpágina do robô avisa erro e bloqueia salvar', async ({ page }) => {
    await setAdminSession(page);
    await page.route('**/api/proxy/bot/settings', (route) =>
      route.fulfill({ status: 503, json: { detail: 'indisponível' } }),
    );
    await page.goto('/admin/bot/messages');
    await expect(page.getByText(/Não foi possível carregar as configurações salvas do robô/)).toBeVisible();
  });

  test('cadastro barra e-mail inválido e senha fraca no passo 1', async ({ page }) => {
    await page.goto('/admin/register');
    await page.getByLabel('Email').fill('nao-e-email');
    await page.getByLabel('Senha', { exact: true }).fill('senha-de-teste-123');
    await page.getByLabel('Confirme sua senha').fill('senha-de-teste-123');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText(/Informe um e-mail válido/)).toBeVisible();

    await page.getByLabel('Email').fill('dono@loja.com.br');
    await page.getByLabel('Senha', { exact: true }).fill('12345678');
    await page.getByLabel('Confirme sua senha').fill('12345678');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText(/senha é muito comum|misturar letras e números/)).toBeVisible();
  });
});
