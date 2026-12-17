import { test, expect } from '@playwright/test';
import { buildCatalogMock, mockCatalogRoutes } from '../fixtures/catalog-mock';

test.describe('Seção de Destaques (03-destaques.feature)', () => {
  test.beforeEach(async ({ page }) => {
    await mockCatalogRoutes(page);
    await page.goto('/e2e-test');
    await page.waitForSelector('h1');
  });

  test('seção "Os mais pedidos" exibe produtos em destaque', async ({ page }) => {
    const secao = page.getByText('Mais pedidos', { exact: true });
    await expect(secao).toBeVisible();
  });

  test('seção "Promoções" exibe produtos com preço promocional', async ({ page }) => {
    const secao = page.getByText('Promocoes', { exact: true });
    await expect(secao).toBeVisible();
  });

  test('seções de destaque somem ao digitar na busca', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Buscar"]');
    await searchInput.fill('X-Bacon');
    await page.waitForTimeout(300);

    const destaques = page.getByText('Mais pedidos', { exact: true });
    await expect(destaques).not.toBeVisible();
  });

  test('seções de destaque não aparecem com menos de 3 produtos populares', async ({ page }) => {
    const mock = buildCatalogMock();
    mock.products = mock.products.map((p, index) => ({ ...p, is_out_of_stock: index > 1 }));

    await mockCatalogRoutes(page, mock);
    await page.goto('/e2e-test');
    await page.waitForSelector('h1');

    const secao = page.getByText('Mais pedidos', { exact: true });
    await expect(secao).not.toBeVisible();
  });
});
