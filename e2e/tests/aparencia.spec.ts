import { expect, test, type Page } from '@playwright/test';
import { sealData } from 'iron-session';

// Tela de Aparência (layouts + temas por canal), núcleo mockado via
// page.route no caminho do proxy (/api/proxy/appearance...).
// O proxy de verdade (sem /api/v1 + JWT da sessão) é exercitado pelo
// build/uso real contra o núcleo; aqui validamos a tela e o contrato
// que ela envia: GET /appearance e PUT /appearance/{canal}. Aplicar a
// todos grava os três canais com PUT (BDD 22/12/2026: o apply-all do
// subconjunto gravava layout de vitrine na aplicação; preset vai com
// custom {}, nunca null).

const sessionPassword = 'test-only-session-secret-with-more-than-32-characters';

async function setAdminSession(page: Page) {
  const value = await sealData(
    { userId: 'aparencia-admin', role: 'admin', restaurantId: 'rest-1', accessToken: 'aparencia-token' },
    { password: sessionPassword },
  );
  await page.context().addCookies([{
    name: 'appetito_session', value, domain: 'localhost', path: '/',
    httpOnly: true, secure: false, sameSite: 'Lax',
  }]);
}

type ChannelState = { layout: string; theme: string; custom: { primary_color: string } | null };

function defaultChannels(): Record<string, ChannelState> {
  return {
    cardapio: { layout: 'layout-01', theme: 'claro', custom: null },
    aplicacao: { layout: 'painel-lateral', theme: 'claro', custom: null },
    totem: { layout: 'layout-01', theme: 'claro', custom: null },
  };
}

async function mockCore(page: Page, opts: { failSaveWith503?: boolean } = {}) {
  const channels = defaultChannels();
  const calls: { method: string; path: string; body: unknown }[] = [];

  // Catch-all primeiro (rotas registradas depois têm prioridade):
  // widgets do painel (caixa etc.) recebem resposta vazia e não quebram.
  await page.route('**/api/proxy/**', (route) => route.fulfill({ json: {} }));

  await page.route('**/api/proxy/settings/restaurant', (route) =>
    route.fulfill({ json: { name: 'Restaurante Teste', slug: 'restaurante-teste' } }),
  );

  await page.route('**/api/proxy/appearance**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace('/api/proxy', '');
    const body = req.method() === 'GET' ? null : req.postDataJSON();
    calls.push({ method: req.method(), path, body });

    if (req.method() === 'GET' && path === '/appearance') {
      return route.fulfill({ json: { version: 1, persisted: true, channels } });
    }
    if (opts.failSaveWith503 && req.method() !== 'GET') {
      return route.fulfill({ status: 503, json: { detail: 'migration pendente' } });
    }
    if (req.method() === 'PUT' && path.startsWith('/appearance/')) {
      const channel = path.split('/')[2];
      channels[channel] = { layout: body.layout, theme: body.theme, custom: body.custom ?? null };
      return route.fulfill({ json: { version: 1, persisted: true, channels } });
    }
    if (req.method() === 'POST' && path === '/appearance/apply-all') {
      channels.cardapio = { ...channels.cardapio, layout: body.layout, theme: body.theme };
      channels.totem = { ...channels.totem, layout: body.layout, theme: body.theme };
      channels.aplicacao = { ...channels.aplicacao, theme: body.theme };
      return route.fulfill({ json: { version: 1, persisted: true, channels } });
    }
    return route.fulfill({ status: 404, json: { detail: 'rota não mockada' } });
  });

  return { channels, calls };
}

test.describe('Aparência — layouts e temas por canal', () => {
  test('troca layout e tema do cardápio, mostra prévia e salva no núcleo', async ({ page }) => {
    await setAdminSession(page);
    const { calls } = await mockCore(page);

    await page.goto('/admin/settings/appearance');
    await expect(page.getByRole('heading', { name: 'Aparência' })).toBeVisible();
    await expect(page.getByTestId('preview-cardapio')).toContainText('Restaurante Teste');

    await page.getByRole('radio', { name: /^Foto grande/ }).click();
    await page.getByRole('radio', { name: /^Preto e laranja/ }).click();
    await expect(page.getByText(/Alterações não salvas em: Cardápio digital/)).toBeVisible();

    await page.getByRole('button', { name: 'Salvar Cardápio digital' }).click();
    await expect(page.getByText('Aparência de Cardápio digital salva no núcleo.')).toBeVisible();
    await expect(page.getByText(/Alterações não salvas/)).toHaveCount(0);

    const put = calls.find((c) => c.method === 'PUT');
    expect(put?.path).toBe('/appearance/cardapio');
    expect(put?.body).toMatchObject({ layout: 'layout-02', theme: 'preto-laranja' });
  });

  test('aplicar a todos mostra prévia dos três canais e só grava ao confirmar', async ({ page }) => {
    await setAdminSession(page);
    const { calls } = await mockCore(page);

    await page.goto('/admin/settings/appearance');
    await page.getByRole('radio', { name: /Promoções/ }).first().click(); // layout-09
    await page.getByRole('button', { name: 'Aplicar a todos' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('preview-cardapio')).toBeVisible();
    await expect(dialog.getByTestId('preview-totem')).toBeVisible();
    await expect(dialog.getByTestId('preview-aplicacao')).toBeVisible();
    // Nada gravado antes de confirmar.
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);

    await dialog.getByRole('button', { name: 'Confirmar e aplicar aos três' }).click();
    await expect(page.getByText('Layout e tema aplicados aos três canais.')).toBeVisible();

    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts.map((c) => c.path)).toEqual([
      '/appearance/cardapio',
      '/appearance/totem',
      '/appearance/aplicacao',
    ]);
    expect(puts[0]?.body).toMatchObject({ layout: 'layout-09', theme: 'claro', custom: {} });
    expect(puts[1]?.body).toMatchObject({ layout: 'layout-09', theme: 'claro', custom: {} });
    // Aplicação mantém o layout de painel dela, nunca o de vitrine.
    expect(puts[2]?.body).toMatchObject({ layout: 'painel-lateral', theme: 'claro', custom: {} });
  });

  test('erro 503 do núcleo é mostrado sem fingir que salvou', async ({ page }) => {
    await setAdminSession(page);
    await mockCore(page, { failSaveWith503: true });

    await page.goto('/admin/settings/appearance');
    await page.getByRole('radio', { name: /Brasa/ }).first().click();
    await page.getByRole('button', { name: 'Salvar Cardápio digital' }).click();

    const alert = page.getByRole('alert').filter({ hasText: 'Não foi possível salvar' });
    await expect(alert).toContainText('503');
    await expect(alert).toContainText('Nada foi salvo');
    // Continua marcado como não salvo.
    await expect(page.getByText(/Alterações não salvas em: Cardápio digital/)).toBeVisible();
  });

  test('abas totem/aplicação, cor personalizada e descartar', async ({ page }) => {
    await setAdminSession(page);
    const { calls } = await mockCore(page);

    await page.goto('/admin/settings/appearance');

    await page.getByRole('tab', { name: /Totem/ }).click();
    await expect(page.getByTestId('preview-totem')).toBeVisible();
    await page.getByRole('radio', { name: /Lista prática/ }).first().click();

    await page.getByRole('tab', { name: /Aplicação/ }).click();
    await expect(page.getByTestId('preview-aplicacao')).toBeVisible();
    await page.getByRole('radio', { name: /Menu no topo/ }).click();
    // Seletores por componente já vêm com as cores do tema; troca duas
    // pelas cores da marca do restaurante.
    await expect(page.getByLabel('Cor de Fundo em hexadecimal')).toHaveValue('#f6f4ef');
    await page.getByLabel('Cor de Primária / botões em hexadecimal').fill('#123ABC');
    await page.getByLabel('Cor de Preço / destaque em hexadecimal').fill('#AA5500');
    await page.getByLabel('Cor de Cabeçalho em hexadecimal').fill('#101820');
    await page.getByRole('button', { name: 'Salvar Aplicação' }).click();
    await expect(page.getByText('Aparência de Aplicação salva no núcleo.')).toBeVisible();

    const put = calls.find((c) => c.method === 'PUT' && c.path === '/appearance/aplicacao');
    expect(put?.body).toMatchObject({
      layout: 'painel-topo',
      custom: {
        primary_color: '#123ABC',
        accent_color: '#AA5500',
        header_color: '#101820',
      },
    });

    // A alteração do totem continua pendente até descartar.
    await expect(page.getByText(/Alterações não salvas em: Totem/)).toBeVisible();
    await page.getByRole('button', { name: 'Descartar alterações' }).click();
    await expect(page.getByText(/Alterações não salvas/)).toHaveCount(0);
  });
});
