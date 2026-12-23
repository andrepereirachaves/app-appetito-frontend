import { expect, test } from '@playwright/test';

// OC-19: paginas legais publicas e aceite obrigatorio no cadastro.
test('termos e privacidade abrem sem login, com versao e data', async ({ page }) => {
  await page.goto('/termos');
  await expect(page.getByRole('heading', { name: 'Termos de Uso' })).toBeVisible();
  await expect(page.getByText(/Versão 1\.0/)).toBeVisible();
  // Fiscal adiado: o texto nao pode prometer emissao de nota.
  await expect(page.getByText(/não emite nota fiscal/)).toBeVisible();

  await page.goto('/privacidade');
  await expect(page.getByRole('heading', { name: 'Política de Privacidade' })).toBeVisible();
  await expect(page.getByText(/Versão 1\.0/)).toBeVisible();
});

test('rodape da pagina inicial linka termos e privacidade', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Termos de Uso' })).toHaveAttribute(
    'href',
    '/termos',
  );
  await expect(page.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute(
    'href',
    '/privacidade',
  );
});

test('cadastro exige aceite dos termos para concluir', async ({ page }) => {
  await page.goto('/admin/register');

  await page.getByLabel('Email').fill('loja@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByLabel('Confirme sua senha').fill('senha-segura-123');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.getByLabel('Logradouro').fill('Rua Exemplo');
  await page.getByLabel('Número').fill('100');
  await page.getByLabel('Bairro').fill('Centro');
  await page.getByLabel('Cidade').fill('São Luís');
  await page.getByLabel('Estado').fill('MA');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.getByLabel('Nome da Loja').fill('Loja Exemplo');
  // Documento e WhatsApp válidos: sem eles a validação para antes do aceite.
  await page.getByLabel('CNPJ').fill('11.222.333/0001-81');
  await page.getByLabel('WhatsApp').fill('(98) 99999-9999');
  const aceite = page.getByLabel(/Li e aceito os/);
  await expect(aceite).not.toBeChecked();
  // Links abrem em nova aba, sem perder o formulario.
  await expect(page.getByRole('link', { name: 'Termos de Uso' })).toHaveAttribute(
    'target',
    '_blank',
  );

  await page.getByRole('button', { name: 'Criar Conta Grátis' }).click();
  await expect(
    page.getByText('Para concluir, aceite os Termos de Uso e a Política de Privacidade'),
  ).toBeVisible();
});
