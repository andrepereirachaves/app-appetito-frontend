import { createBrowserClient } from '@supabase/ssr';

/**
 * Cliente Supabase do navegador.
 * Usa somente a chave publishable; nunca service_role no cliente.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
