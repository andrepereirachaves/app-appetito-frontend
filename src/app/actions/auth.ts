'use server';

import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, SessionData } from '@/lib/session';
import { backendFetch, getBackendUrl } from '@/lib/backend-url';
import { passwordError } from '@/lib/validation';
import { redirect } from 'next/navigation';

// Arquitetura fechada em 15/12/2026: o frontend nunca fala direto com o
// Supabase. Identidade e validada pelo app-appetito-backend (Supabase
// Auth por baixo) e guardada nesta sessao httpOnly.
export async function loginAction(formData: FormData) {
  const backendUrl = getBackendUrl();
  if (!backendUrl) {
    return { error: 'Erro ao conectar com o servidor de autenticação' };
  }
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email e senha são obrigatórios' };
  }

  let data: {
    access_token?: string;
    refresh_token?: string;
    user?: {
      id?: string;
      role?: string | null;
      restaurant_id?: string | null;
    };
  };

  try {
    const response = await backendFetch(`${backendUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const detail = errorData?.detail;
      const code = typeof detail === 'object' && detail !== null ? detail.code : detail;
      if (response.status === 403 || code === 'email_not_confirmed') {
        return { error: 'Confirme seu e-mail antes de entrar' };
      }
      // Só recusa de credencial vira "Credenciais inválidas". Núcleo
      // fora do ar, rota errada (404) ou 5xx é indisponibilidade —
      // nunca culpar a senha do usuário (BDD 22/12/2026).
      if (response.status === 401 || response.status === 422) {
        return { error: 'Credenciais inválidas' };
      }
      return {
        error:
          'Servidor de autenticação indisponível no momento. Sua senha não foi recusada; tente novamente em instantes.',
      };
    }

    data = await response.json();
  } catch {
    return { error: 'Erro ao conectar com o servidor de autenticação' };
  }

  if (!data.user?.id || !data.access_token) {
    return { error: 'Erro ao processar login no servidor' };
  }

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  session.userId = data.user.id;
  session.role = data.user.role ?? undefined;
  session.restaurantId = data.user.restaurant_id ?? undefined;
  session.accessToken = data.access_token;
  session.refreshToken = data.refresh_token;

  // Primeiro login apos confirmar o e-mail: se ainda nao ha restaurante
  // e o cadastro guardou os dados, o nucleo cria restaurante + admin.
  // Se falhar, o login segue e o proximo tenta de novo.
  if (!session.restaurantId && session.pendingRestaurant) {
    try {
      const onboarding = await backendFetch(`${backendUrl}/auth/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${data.access_token}`,
        },
        body: JSON.stringify(session.pendingRestaurant),
        cache: 'no-store',
      });
      if (onboarding.ok) {
        const created = await onboarding.json();
        session.restaurantId = created.restaurant_id;
        session.role = created.role;
        // Preserva o aceite para gravar no núcleo logo abaixo, mesmo
        // com o onboarding concluído e pendingRestaurant limpo.
        if (session.pendingRestaurant.consent && !session.pendingConsent) {
          session.pendingConsent = session.pendingRestaurant.consent;
        }
        session.pendingRestaurant = undefined;
      }
    } catch {
      // Mantem pendingRestaurant para tentar no proximo login.
    }
  }

  // Registro definitivo do aceite de termos/privacidade no núcleo
  // (POST /auth/consents, migration legal_consents aplicada). O cadastro
  // não tem JWT (confirmação de e-mail pendente), então a gravação é no
  // primeiro login. Idempotente no núcleo; se falhar, fica pendente na
  // sessão e tenta de novo no próximo login, sem travar a entrada.
  const consent = session.pendingConsent || session.pendingRestaurant?.consent;
  if (consent) {
    try {
      const documents = [
        { document_type: 'terms', document_version: consent.termsVersion },
        { document_type: 'privacy', document_version: consent.privacyVersion },
      ];
      let recorded = true;
      for (const doc of documents) {
        const res = await backendFetch(`${backendUrl}/auth/consents`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.access_token}`,
          },
          body: JSON.stringify({ ...doc, source: 'register' }),
          cache: 'no-store',
        });
        if (!res.ok) recorded = false;
      }
      if (recorded) {
        session.pendingConsent = undefined;
        if (session.pendingRestaurant) session.pendingRestaurant.consent = undefined;
      } else if (!session.pendingConsent) {
        session.pendingConsent = consent;
      }
    } catch {
      if (!session.pendingConsent) session.pendingConsent = consent;
    }
  }

  await session.save();

  redirect('/admin/dashboard');
}

export async function logoutAction() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  const backendUrl = getBackendUrl();
  if (session.accessToken && backendUrl) {
    try {
      await backendFetch(`${backendUrl}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: 'no-store',
      });
    } catch {
      // Sessao local e destruida de qualquer forma.
    }
  }

  session.destroy();
  redirect('/admin/login');
}

export async function forgotPasswordAction(formData: FormData) {
  const email = formData.get('email') as string;
  if (!email) return { error: 'Informe seu email' };

  const backendUrl = getBackendUrl();
  if (!backendUrl) return { error: 'Erro ao conectar com o servidor' };

  try {
    const response = await backendFetch(`${backendUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
      cache: 'no-store',
    });
    if (!response.ok) {
      return {
        error:
          response.status >= 500 || response.status === 404
            ? 'Recuperação de senha indisponível no momento. Tente novamente em instantes ou fale com o suporte.'
            : 'Erro ao enviar email de recuperação',
      };
    }
    return { success: true };
  } catch {
    return { error: 'Erro ao conectar com o servidor' };
  }
}

export async function resetPasswordAction(recoveryToken: string | null, formData: FormData) {
  const password = formData.get('password') as string;
  const weak = passwordError(password || '');
  if (weak) return { error: weak };
  if (!recoveryToken) {
    return { error: 'Link inválido ou expirado. Solicite um novo link de recuperação.' };
  }

  const backendUrl = getBackendUrl();
  if (!backendUrl) return { error: 'Erro ao conectar com o servidor' };

  try {
    const response = await backendFetch(`${backendUrl}/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recoveryToken}`,
      },
      body: JSON.stringify({ password }),
      cache: 'no-store',
    });
    if (!response.ok) return { error: 'Erro ao redefinir senha' };
    return { success: true };
  } catch {
    return { error: 'Erro ao conectar com o servidor' };
  }
}
