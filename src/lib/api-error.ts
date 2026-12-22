/**
 * Extrai uma mensagem legível de um corpo de erro do núcleo.
 *
 * BDD 22/12/2026: salvar cupom/categoria/produto/pizza/colaborador/
 * garçom sob indisponibilidade mostrava literalmente "[object Object]",
 * porque `detail` do núcleo pode ser objeto ({code, message}), lista de
 * validação do FastAPI ou string. Nunca devolve "[object Object]".
 */
export function extractApiError(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  const record = data as Record<string, unknown>;
  const raw = record.detail ?? record.message ?? record.error;

  if (typeof raw === 'string' && raw.trim()) return raw;
  if (Array.isArray(raw)) {
    const messages = raw
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const msg = (item as Record<string, unknown>).msg;
          if (typeof msg === 'string' && msg.trim()) return msg;
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length > 0) return messages.join(' ');
    return fallback;
  }
  if (raw && typeof raw === 'object') {
    const inner = raw as Record<string, unknown>;
    if (typeof inner.message === 'string' && inner.message.trim()) return inner.message;
    if (typeof inner.code === 'string' && inner.code.trim()) {
      return `${fallback} (${inner.code})`;
    }
  }
  return fallback;
}

/** Lê o corpo de uma resposta de erro e devolve mensagem legível. */
export async function apiErrorFromResponse(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  if (res.status >= 500) {
    return 'O servidor está indisponível no momento. Nada foi salvo; tente novamente em instantes.';
  }
  return extractApiError(data, fallback);
}
