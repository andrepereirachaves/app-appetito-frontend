import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, getBackendUrl } from '@/lib/backend-url';

/**
 * Rota pública para o cardápio digital do cliente.
 * Não exige sessão — qualquer visitante pode acessar.
 * O BACKEND_URL é uma variável servidor (sem NEXT_PUBLIC_) para não expor o backend ao browser.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const backendUrl = getBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
  }

  try {
    const res = await backendFetch(
      `${backendUrl}/catalog/${encodeURIComponent(slug)}`,
      { next: { revalidate: 30 } }, // cache 30s no edge
    );

    const data = await res.arrayBuffer();
    const headers = new Headers(res.headers);
    headers.delete('content-encoding');

    return new NextResponse(data, {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
  } catch {
    return NextResponse.json({ error: 'Backend unavailable' }, { status: 503 });
  }
}
