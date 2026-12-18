export const RESTAURANT_ID = 'e2e-mock-restaurant-id';
export const CATEGORY_ID = 'e2e-mock-cat-01';
export const CATEGORY_ID_2 = 'e2e-mock-cat-02';

export function buildCatalogMock(overrides?: Record<string, unknown>) {
  return {
    restaurant: {
      id: RESTAURANT_ID,
      slug: 'e2e-test',
      name: 'E2E Test Restaurant',
      logo_url: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E',
      cover_url: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E',
      config_json: {
        accent_color: '#FF6B35',
        logo_url: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E',
        cover_url: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E',
        business_hours: {
          mon: { open: '00:00', close: '23:59' },
          tue: { open: '00:00', close: '23:59' },
          wed: { open: '00:00', close: '23:59' },
          thu: { open: '00:00', close: '23:59' },
          fri: { open: '00:00', close: '23:59' },
          sat: { open: '00:00', close: '23:59' },
          sun: { open: '00:00', close: '23:59' },
        },
        footer_text: 'Feito com amor — E2E Test',
        promo_banner: {
          active: true,
          text: 'Compre 1 leve 2 em hambúrgueres!',
        },
        delivery_regions: [
          { name: 'Centro', fee_cents: 500 },
          { name: 'Zona Sul', fee_cents: 800 },
          { name: 'Zona Norte', fee_cents: 1000 },
        ],
        min_order_cents: 2000,
      },
      ...overrides,
    },
    categories: [
      { id: CATEGORY_ID, restaurant_id: RESTAURANT_ID, name: 'Hambúrgueres', order: 0, deleted_at: null },
      { id: CATEGORY_ID_2, restaurant_id: RESTAURANT_ID, name: 'Bebidas', order: 1, deleted_at: null },
    ],
    products: [
      {
        id: 'prod-01',
        restaurant_id: RESTAURANT_ID,
        category_id: CATEGORY_ID,
        name: 'X-Tudo',
        description: 'Hambúrguer completo',
        price: 25.0,
        promotional_price_cents: 1500,
        is_out_of_stock: false,
        orders_count: 10,
        image_url: null,
        sizes: [],
        option_groups: [],
        availability: [],
        is_active: true,
      },
      {
        id: 'prod-02',
        restaurant_id: RESTAURANT_ID,
        category_id: CATEGORY_ID,
        name: 'X-Bacon',
        description: 'Hambúrguer com bacon',
        price: 22.0,
        promotional_price_cents: null,
        is_out_of_stock: false,
        orders_count: 3,
        image_url: null,
        sizes: [],
        option_groups: [],
        availability: [],
        is_active: true,
      },
      {
        id: 'prod-03',
        restaurant_id: RESTAURANT_ID,
        category_id: CATEGORY_ID,
        name: 'X-Salada Esgotado',
        description: 'Hambúrguer sem carne',
        price: 18.0,
        promotional_price_cents: null,
        is_out_of_stock: true,
        orders_count: 2,
        image_url: null,
        sizes: [],
        option_groups: [],
        availability: [],
        is_active: true,
      },
      {
        id: 'prod-04',
        restaurant_id: RESTAURANT_ID,
        category_id: CATEGORY_ID_2,
        name: 'Coca-Cola',
        description: 'Refrigerante 350ml',
        price: 5.0,
        promotional_price_cents: null,
        is_out_of_stock: false,
        orders_count: 15,
        image_url: null,
        sizes: [],
        option_groups: [],
        availability: [],
        is_active: true,
      },
      {
        id: 'prod-05',
        restaurant_id: RESTAURANT_ID,
        category_id: CATEGORY_ID_2,
        name: 'Suco de Laranja',
        description: 'Suco natural 500ml',
        price: 8.0,
        promotional_price_cents: 600,
        is_out_of_stock: false,
        orders_count: 7,
        image_url: null,
        sizes: [],
        option_groups: [],
        availability: [],
        is_active: true,
      },
    ],
  };
}
import type { Page } from '@playwright/test';


export async function mockCatalogRoutes(page: Page, mock = buildCatalogMock()) {
  await page.route('**/*', (route) => {
    if (route.request().resourceType() === 'image' && new URL(route.request().url()).origin !== 'http://localhost:3000') {
      return route.fulfill({ status: 204, body: '' });
    }
    return route.continue();
  });
  await page.route('**/api/catalog/e2e-test', (route) => route.fulfill({ json: mock }));
  await page.route('**/api/proxy/catalog/products/**/complex-data', (route) => route.fulfill({
    json: { sizes: [], option_groups: [] },
  }));
}

export async function addCatalogProductToCart(page: Page, productName = 'X-Tudo') {
  await page.getByRole('button', { name: `Adicionar ${productName}`, exact: true }).click();
  await page.getByRole('button', { name: 'Abrir carrinho' }).waitFor({ state: 'visible' });
}
