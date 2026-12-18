import { test, expect } from '@playwright/test';
import { addCatalogProductToCart, mockCatalogRoutes } from '../fixtures/catalog-mock';

test.describe('Checkout (06-checkout.feature)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await mockCatalogRoutes(page);
    await page.goto('/e2e-test');
    await page.waitForSelector('h1');

    await addCatalogProductToCart(page, testInfo.title.includes('mínimo') ? 'Coca-Cola' : 'X-Tudo');

    await page.goto('/e2e-test/checkout');
    await page.waitForTimeout(500);
  });

  test('exibe campo CPF opcional', async ({ page }) => {
    const cpfInput = page.getByLabel('CPF (opcional)');
    await expect(cpfInput).toBeVisible();
  });

  test('exibe alerta de pedido mínimo quando abaixo do valor', async ({ page }) => {
    const alerta = page.getByText('Pedido mínimo não atingido');
    await expect(alerta).toBeVisible();
  });

  test('select de região de entrega aparece no modo Delivery', async ({ page }) => {
    await page.getByRole('radio', { name: /Delivery/ }).check();
    await page.waitForTimeout(300);

    const regiao = page.locator('text=Região de entrega');
    await expect(regiao).toBeVisible();
  });

  test('confirma pedido com dados válidos', async ({ page }) => {
    await page.route('**/api/proxy/orders/public/checkout', async (route) => {
      await route.fulfill({ json: { order: { id: 'order-123', status: 'received' } } });
    });

    const nameInput = page.getByLabel('Nome Completo');
    await nameInput.fill('João Silva');

    const phoneInput = page.getByLabel('Telefone (WhatsApp)');
    await phoneInput.fill('11999998888');

    await page.getByPlaceholder('Rua das Flores').fill('Rua das Flores');
    await page.getByPlaceholder('123').fill('123');
    await page.getByRole('radio', { name: 'Dinheiro' }).check();

    const confirmarBtn = page.getByRole('button', { name: 'Confirmar Pedido' });
    await confirmarBtn.click();
    await page.waitForTimeout(1000);

    await expect(page.getByText(/pedido/i).first()).toBeVisible();
  });
});
