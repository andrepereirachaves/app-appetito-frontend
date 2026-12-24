import { expect, test } from '@playwright/test';

// Precos decididos por Andre em 24/12/2026: Essencial R$ 77 (250 pedidos/mes),
// Atendimento IA R$ 157 e Completo R$ 257. A landing nao pode anunciar
// os valores antigos (R$ 59 / R$ 119 / R$ 179).
test('pagina inicial anuncia os precos atuais dos planos', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Essencial', exact: true })).toBeVisible();
  await expect(page.getByText('R$ 77', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atendimento IA' })).toBeVisible();
  await expect(page.getByText('R$ 157', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Completo' })).toBeVisible();
  await expect(page.getByText('R$ 257', { exact: true })).toBeVisible();
  await expect(page.getByText('250 pedidos/mês')).toBeVisible();
  await expect(page.getByText('100 pedidos/mês')).toHaveCount(0);

  await expect(page.getByText('R$ 59', { exact: true })).toHaveCount(0);
  await expect(page.getByText('R$ 119', { exact: true })).toHaveCount(0);
  await expect(page.getByText('R$ 179', { exact: true })).toHaveCount(0);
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
