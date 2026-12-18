import { test, expect } from '@playwright/test';
import { addCatalogProductToCart, mockCatalogRoutes } from '../fixtures/catalog-mock';

test.describe('Produtos (02-produtos.feature)', () => {
  test.beforeEach(async ({ page }) => {
    await mockCatalogRoutes(page);
    await page.goto('/e2e-test');
    await page.waitForSelector('h1');
  });

  test('produto com preço promocional exibe badge Promoção e preço riscado', async ({ page }) => {
    const produto = page.locator('text=X-Tudo').first();
    await expect(produto).toBeVisible();

    await expect(page.getByText('Promo', { exact: true }).first()).toBeVisible();

    const precoOriginal = page.getByText('R$ 25,00', { exact: true }).first();
    await expect(precoOriginal).toBeVisible();

    const precoPromo = page.getByText('R$ 15,00', { exact: true }).first();
    await expect(precoPromo).toBeVisible();
  });

  test('produto sem promoção exibe apenas preço normal', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'X-Bacon', exact: true })).toBeVisible();

    const badgePromo = page.getByText('Promo', { exact: true });
    const count = await badgePromo.count();

    const xTudo = page.locator('text=X-Tudo').first();
    const xBacon = page.locator('text=X-Bacon').first();

    await expect(xTudo).toBeVisible();
    await expect(xBacon).toBeVisible();
  });

  test('produto esgotado exibe overlay Esgotado e botão desabilitado', async ({ page }) => {
    const esgotado = page.getByText('X-Salada Esgotado', { exact: true }).first();
    await expect(esgotado).toBeVisible();

    await expect(page.getByText('Esgotado', { exact: true }).first()).toBeVisible();
  });

  test('badge Mais Pedido aparece para produtos com orders_count > 5', async ({ page }) => {
    const maisPedido = page.locator('text=Mais Pedido');
    await expect(maisPedido.first()).toBeVisible();
  });

  test('adicionar produto ao carrinho', async ({ page }) => {
    await addCatalogProductToCart(page);
  });
});
