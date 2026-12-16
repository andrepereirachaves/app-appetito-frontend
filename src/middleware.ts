import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, SessionData } from './lib/session';
import { updateSession } from './lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  // Renova a sessao Supabase Auth (decisao de 15/12/2026: Supabase manda).
  // O iron-session abaixo fica so ate o login migrar; nao adicionar regra
  // nova nele.
  const { response } = await updateSession(request);

  const session = await getIronSession<SessionData>(request, response, sessionOptions);

  // Rotas públicas do admin (sem necessidade de sessão)
  const publicAdminRoutes = [
    '/admin/login',
    '/admin/forgot-password',
    '/admin/reset-password',
    '/admin/register',
  ];

  const isPublicRoute = publicAdminRoutes.some(
    (route) => request.nextUrl.pathname === route,
  );

  const isProtectedPath =
    !isPublicRoute &&
    (request.nextUrl.pathname.startsWith('/admin') ||
      request.nextUrl.pathname.startsWith('/dashboard'));

  if (isProtectedPath && !session.userId) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  // Permitir API requests
  return response;
}

export const config = {
  // Ignorar rotas de next.js staticas e images
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
