/**
 * Resolve a URL do núcleo (app-appetito-backend) exclusivamente a partir
 * de variáveis de ambiente. Não existe URL fixa no código: sem variável
 * configurada retorna null e o chamador falha fechado com erro claro.
 *
 * Ordem: BACKEND_URL (servidor) e depois NEXT_PUBLIC_API_URL.
 */
export function getBackendUrl(): string | null {
  const raw = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || '').trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}
