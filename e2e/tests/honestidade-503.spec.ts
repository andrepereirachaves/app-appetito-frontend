import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

// Regressões de honestidade sob indisponibilidade (BDD 22/12/2026,
// resíduo pós-PR #16): telas que só mostravam toast passageiro ou
// dado inventado passam a avisar de forma persistente, sem número
// fictício e com salvar bloqueado.

const sessionPassword = 'test-only-session-secret-with-more-than-32-characters';

async function setAdminSession(page: Page) {
  const value = await sealData(
    { userId: 'hon-admin', role: 'admin', restaurantId: 'rest-1', accessToken: 'hon-token' },
    { password: sessionPassword },
  );
  await page.context().addCookies([{
    name: 'appetito_session', value, domain: 'localhost', path: '/',
    httpOnly: true, secure: false, sameSite: 'Lax',
  }]);
}

async function core503(page: Page) {
  await page.route('**/api/proxy/**', (route) =>
    route.fulfill({ status: 503, json: { detail: { code: 'core_subset_unavailable' } } }),
  );
}

test.describe('Honestidade sob 503 — painel', () => {
  test('desempenho sem métrica inventada sob erro', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/performance');
    await expect(page.getByText(/Não foi possível carregar os indicadores/)).toBeVisible();
    await expect(page.getByText('+12%')).toHaveCount(0);
    await expect(page.getByText('Pizza Calabresa')).toHaveCount(0);
    await expect(page.getByText('Taxa de Conversão')).toHaveCount(0);
  });

  test('compras sem dado fictício', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/advanced/purchases');
    await expect(page.getByText('Controle de compras em breve')).toBeVisible();
    await expect(page.getByText('HortiFruti LTDA')).toHaveCount(0);
    await expect(page.getByText('R$ 944,00')).toHaveCount(0);
  });

  test('configuração de pedidos avisa e bloqueia salvar sob erro', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/settings/orders');
    await expect(
      page.getByText(/Não foi possível carregar configurações do servidor/),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Salvar/ })).toBeDisabled();
  });

  test('relatórios sem zeros fingindo dado sob erro', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/analytics/reports');
    await expect(page.getByText(/Não foi possível carregar os relatórios/)).toBeVisible();
    await expect(page.getByText('atualizados em tempo real')).toHaveCount(0);
  });

  test('potencializador avisa erro em vez de lista vazia silenciosa', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/menu/booster');
    await expect(page.getByText(/Não foi possível carregar os produtos/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Iniciar Análise/ })).toBeDisabled();
  });

  test('benefícios sem promessa sem lastro', async ({ page }) => {
    await setAdminSession(page);
    await core503(page);
    await page.goto('/admin/advantages/benefits');
    await expect(page.getByText('melhor plataforma')).toHaveCount(0);
    await expect(page.getByText('SaaS 100% na Nuvem')).toHaveCount(0);
    await expect(page.getByText('Suporte Prioritário')).toHaveCount(0);
  });
});
