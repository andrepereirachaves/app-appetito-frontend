import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, SessionData } from '@/lib/session';

function cleanUrl(value: string | undefined): string | null {
  const raw = (value || '').trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}

// Todas as URLs vem de variavel de ambiente (nunca fixas no codigo).
// O nucleo (app-appetito-backend) aceita BACKEND_URL ou NEXT_PUBLIC_API_URL.
const BACKEND_URL = cleanUrl(process.env.BACKEND_URL) || cleanUrl(process.env.NEXT_PUBLIC_API_URL);
const POTENCIALIZADOR_URL = cleanUrl(process.env.POTENCIALIZADOR_API_URL);
const ROBO_URL = cleanUrl(process.env.ROBO_API_URL);
const CARTAODIGITAL_URL = cleanUrl(process.env.CARTAODIGITAL_API_URL);
// Shared secret used to authorize the X-User-Id fallback header on the backend.
const PROXY_SECRET = process.env.INTERNAL_PROXY_SECRET || '';

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  // Initialize empty NextResponse just for getIronSession compatibility
  const res = new NextResponse();
  const session = await getIronSession<SessionData>(request, res, sessionOptions);
  const { path: pathSegments } = await params;
  const pathParams = pathSegments.join('/');

  // --- Smart Routing for AI Microservices ---
  // Frontend calls: /api/proxy/services/potencializador/analyze
  // params.path = ["services", "potencializador", "analyze"]
  let targetUrl: URL | null = null;

  if (pathSegments[0] === 'services' && pathSegments[1] === 'potencializador') {
    // Strip "services/" → forward to potencializador microservice (port 8001)
    // e.g. ["services", "potencializador", "analyze"] → "/potencializador/analyze"
    const microPath = pathSegments.slice(1).join('/');
    if (POTENCIALIZADOR_URL) {
      targetUrl = new URL(`/${microPath}`, POTENCIALIZADOR_URL);
    }
  } else if (pathSegments[0] === 'services' && pathSegments[1] === 'robo') {
    // Strip "services/" → forward to robo_ia microservice (port 8002)
    const microPath = pathSegments.slice(1).join('/');
    if (ROBO_URL) {
      targetUrl = new URL(`/${microPath}`, ROBO_URL);
    }
  } else if (pathSegments[0] === 'services' && pathSegments[1] === 'cardapiodigital') {
    // Strip "services/cardapiodigital/" → forward to cardapiodigital microservice (port 8003)
    // e.g. ["services", "cardapiodigital", "payments", "create"] → "/payments/create"
    const microPath = pathSegments.slice(2).join('/');
    if (CARTAODIGITAL_URL) {
      targetUrl = new URL(`/${microPath}`, CARTAODIGITAL_URL);
    }
  } else if (pathSegments[0] === 'appearance' && BACKEND_URL) {
    // Aparência (layouts/temas): o núcleo expõe /appearance SEM o prefixo
    // /api/v1 (achado da OC-16: o núcleo não tem esse prefixo). Correção
    // restrita a este caminho para a tela de Aparência funcionar de
    // verdade; as demais rotas seguem com /api/v1 até a correção geral
    // do proxy ser feita e testada rota a rota.
    targetUrl = new URL(`/${pathParams}`, BACKEND_URL);
  } else if (BACKEND_URL) {
    // Default: forward to main FastAPI backend (port 8000)
    targetUrl = new URL(`/api/v1/${pathParams}`, BACKEND_URL);
  }

  if (!targetUrl) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  // Forward search params
  targetUrl.search = request.nextUrl.search;

  const headers = new Headers(request.headers);
  // Remove original host to avoid conflicts
  headers.delete('host');

  // Inject the custom Auth header for all routes (microservices also validate this)
  if (session.userId) {
    headers.set('X-User-Id', session.userId);
  }
  // The iFood management endpoints validate the logged-in user's bearer
  // token. Keep it on the server-to-server hop; it never reaches the browser.
  if (pathSegments[0] === 'internal' && pathSegments[1] === 'ifood' && session.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  // Subscription mutations and status are admin-only in the nucleus. The
  // encrypted session token stays on this server-to-server request.
  if (pathSegments[0] === 'subscriptions' && session.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  // Appearance is owner/manager-only in the nucleus and validates the
  // logged-in user's bearer token. Never forward a browser-supplied
  // Authorization header here: only the encrypted session token counts.
  if (pathSegments[0] === 'appearance') {
    headers.delete('authorization');
    if (session.accessToken) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
  }
  // Authorize the X-User-Id fallback so the backend can accept it.
  if (PROXY_SECRET) {
    headers.set('X-Proxy-Secret', PROXY_SECRET);
  }

  try {
    // Read body as ArrayBuffer to avoid "detached ArrayBuffer" issues
    let requestBody: ArrayBuffer | undefined = undefined;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      requestBody = await request.arrayBuffer();
    }

    const backendResponse = await fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body: requestBody,
      redirect: 'follow',
    });

    const responseBody = await backendResponse.arrayBuffer();
    const proxyHeaders = new Headers(backendResponse.headers);

    // Remove content-encoding since fetch already decoded it
    proxyHeaders.delete('content-encoding');

    if (!backendResponse.ok) {
      console.error(`PROXY: Backend Error (${backendResponse.status}) for ${request.method}`);
    }

    return new NextResponse(responseBody, {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
      headers: proxyHeaders,
    });
  } catch (error) {
    console.error('PROXY: Fetch error:', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
