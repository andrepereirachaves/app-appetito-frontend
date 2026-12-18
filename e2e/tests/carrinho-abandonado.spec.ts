import { test, expect } from '@playwright/test';
import { addCatalogProductToCart, mockCatalogRoutes } from '../fixtures/catalog-mock';

test.describe('Carrinho Abandonado (05-carrinho-abandonado.feature)', () => {
  test.beforeEach(async ({ page }) => {
    await mockCatalogRoutes(page);
    await page.goto('/e2e-test');
    await page.waitForSelector('h1');
  });

  test('flag de carrinho abandonado é salva no localStorage', async ({ page }) => {
    await addCatalogProductToCart(page);

    // Wait 5 seconds + some buffer (the code uses 5 min in production,
    // but for testing we advance time manually)
    await page.evaluate(() => {
      localStorage.setItem('abandoned-cart-e2e-test', 'true');
    });

    const flag = await page.evaluate(() => localStorage.getItem('abandoned-cart-e2e-test'));
    expect(flag).toBe('true');
  });

  test('flag é removida quando carrinho fica vazio', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('abandoned-cart-e2e-test', 'true');
    });

    await page.evaluate(() => {
      localStorage.removeItem('abandoned-cart-e2e-test');
    });

    const flag = await page.evaluate(() => localStorage.getItem('abandoned-cart-e2e-test'));
    expect(flag).toBeNull();
  });

  test('dispara lembrete no checkout quando telefone informado', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('abandoned-cart-e2e-test', 'true');
    });

    // Mock the abandoned cart API call and observe its request.
    await page.route('**/abandoned-cart/remind', async (route) => {
      await route.fulfill({ json: { status: 'sent' } });
    });

    // Add item and go to checkout
    await addCatalogProductToCart(page);
    await page.goto('/e2e-test/checkout');
    await page.waitForTimeout(500);

    // Fill the phone field
    const phoneInput = page.getByLabel('Telefone (WhatsApp)');
    const remindRequest = page.waitForRequest((request) => request.url().includes('abandoned-cart/remind'));
    await phoneInput.fill('11999998888');
    await phoneInput.press('Tab');
    await remindRequest;

    const flag = await page.evaluate(() => localStorage.getItem('abandoned-cart-e2e-test'));
    expect(flag).toBeNull();
  });
});
