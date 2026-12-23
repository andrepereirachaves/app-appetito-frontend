import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, SessionData } from '@/lib/session';
import { backendFetch, getBackendUrl } from '@/lib/backend-url';

function cleanUrl(value: string | undefined): string | null {
  const raw = (value || '').trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}

// Todas as URLs vem de variavel de ambiente (nunca fixas no codigo).
// O nucleo (app-appetito-backend) aceita BACKEND_URL ou NEXT_PUBLIC_API_URL.
// Validada (placeholder/.invalid vira null -> 503 honesto, BDD 22/12/2026).
const BACKEND_URL = getBackendUrl();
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
  } else if (BACKEND_URL) {
    // Núcleo (app-appetito-backend) NÃO tem prefixo /api/v1 (achado da
    // OC-16): as rotas são /auth/*, /subscriptions/*, /internal/ifood/*,
    // /appearance, /orders/create, /catalog/{slug} etc. Encaminha o
    // caminho como veio, com os poucos renomes legados do painel:
    //   coupons/public/validate -> coupons/validate
    //   orders/(public/)checkout -> orders/create
    //   orders/{id}/tracking    -> orders/{id}
    // Telas cujos endpoints ainda não existem no núcleo (catálogo CRUD,
    // mesas, caixa...) seguem recebendo o 404 honesto do
    // núcleo, sem prefixo inventado.
    let corePath = pathParams;
    if (corePath === 'coupons/public/validate') corePath = 'coupons/validate';
    else if (corePath === 'orders/public/checkout' || corePath === 'orders/checkout') {
      corePath = 'orders/create';
    } else if (
      pathSegments[0] === 'orders' &&
      pathSegments.length === 3 &&
      pathSegments[2] === 'tracking'
    ) {
      corePath = `orders/${pathSegments[1]}`;
    }
    targetUrl = new URL(`/${corePath}`, BACKEND_URL);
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
  // JWT da sessão só para rotas autenticadas do núcleo. Nunca encaminhar
  // Authorization vindo do navegador nem o cookie da sessão: só o token
  // da sessão criptografada conta, e só nestes caminhos. Rotas públicas
  // (catálogo, cupom, checkout, tracking) vão sem token.
  headers.delete('authorization');
  headers.delete('cookie');
  const needsSessionJwt =
    (pathSegments[0] === 'internal' && pathSegments[1] === 'ifood') ||
    pathSegments[0] === 'subscriptions' ||
    pathSegments[0] === 'appearance' ||
    // Fila do restaurante (backend PR #20): lista e troca de status são
    // autenticadas e escopadas à loja da membership. Checkout
    // (orders/checkout, orders/public/checkout) e tracking
    // (orders/{id}/tracking) continuam públicos, sem token.
    (pathSegments[0] === 'orders' &&
      (pathSegments.length === 1 ||
        (pathSegments.length === 3 && pathSegments[2] === 'status'))) ||
    (pathSegments[0] === 'auth' &&
      (pathSegments[1] === 'me' || pathSegments[1] === 'consents'));
  if (needsSessionJwt && session.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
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

    const backendResponse = await backendFetch(targetUrl.toString(), {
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
