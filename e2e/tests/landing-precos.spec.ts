import { expect, test } from '@playwright/test';

// Precos decididos e criados no Mercado Pago: Essencial R$ 59,
// Atendimento IA R$ 119 e Completo R$ 179. A landing nao pode anunciar
// os valores antigos (R$ 49 / R$ 79 / R$ 129).
test('pagina inicial anuncia os precos atuais dos planos', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Essencial', exact: true })).toBeVisible();
  await expect(page.getByText('R$ 59', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atendimento IA' })).toBeVisible();
  await expect(page.getByText('R$ 119', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Completo' })).toBeVisible();
  await expect(page.getByText('R$ 179', { exact: true })).toBeVisible();

  await expect(page.getByText('R$ 49', { exact: true })).toHaveCount(0);
  await expect(page.getByText('R$ 79', { exact: true })).toHaveCount(0);
  await expect(page.getByText('R$ 129', { exact: true })).toHaveCount(0);
});

// Copy honesta: a landing nao pode prometer o que ainda nao foi provado
// (fiscal adiado, iFood sem homologacao, Pix de pedido sem prova real).
test('pagina inicial nao promete recursos nao provados', async ({ page }) => {
  await page.goto('/');

  for (const termo of ['Nota fiscal', 'SLA', 'iFood', 'Pix', 'PDV', 'KDS']) {
    await expect(page.getByText(termo, { exact: false })).toHaveCount(0);
  }
  await expect(page.getByText('Fila de pedidos da cozinha').first()).toBeVisible();
});
