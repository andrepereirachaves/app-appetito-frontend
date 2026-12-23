/**
 * Resolve a URL do núcleo (app-appetito-backend) exclusivamente a partir
 * de variáveis de ambiente. Não existe URL fixa no código: sem variável
 * configurada retorna null e o chamador falha fechado com erro claro.
 *
 * Ordem: BACKEND_URL (servidor) e depois NEXT_PUBLIC_API_URL.
 *
 * BDD 22/12/2026: o Worker publicado tinha a variável do núcleo
 * apontando para host inexistente e o login disfarçava isso de
 * "Credenciais inválidas". URL inválida ou placeholder (.invalid,
 * exemplo) agora é tratada como não configurada, para o erro ser
 * honesto ("servidor indisponível"), nunca credencial.
 * Valor correto no Worker de teste (wrangler.jsonc, vars):
 *   BACKEND_URL=https://appetito-nucleo-teste.appetito-app.workers.dev
 */
export function getBackendUrl(): string | null {
  const raw = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (
      url.hostname.endsWith('.invalid') ||
      url.hostname.includes('exemplo') ||
      url.hostname.includes('example')
    ) {
      return null;
    }
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/**
 * Chama o núcleo. No Cloudflare Workers (plano gratuito, workers.dev),
 * um Worker NÃO alcança outro Worker da mesma conta via fetch público
 * workers.dev -> workers.dev: a subrequisição volta 404 HTML da
 * Cloudflare (reteste 22/12/2026 à noite, com BACKEND_URL já correta).
 * O caminho gratuito e suportado é o service binding `NUCLEO`
 * (wrangler.jsonc: services -> appetito-nucleo-teste). Fora do
 * Cloudflare (Docker/local), cai no fetch normal para BACKEND_URL.
 */
export async function backendFetch(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const ctx = (globalThis as Record<symbol, unknown>)[
    Symbol.for('__cloudflare-context__')
  ] as { env?: Record<string, unknown> } | undefined;
  const binding = ctx?.env?.NUCLEO as
    | { fetch: (input: string, init?: RequestInit) => Promise<Response> }
    | undefined;
  if (binding && typeof binding.fetch === 'function') {
    // Workers não aceita `cache: 'no-store'` do Next no binding.
    const { cache: _cache, ...rest } = init as RequestInit & {
      cache?: string;
    };
    return binding.fetch(url, rest);
  }
  return fetch(url, init);
}
