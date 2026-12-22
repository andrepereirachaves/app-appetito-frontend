import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';

export interface SessionData {
  userId?: string;
  role?: string;
  restaurantId?: string;
  // Tokens da sessao Supabase Auth emitidos pelo nucleo no login.
  // Ficam so neste cookie httpOnly criptografado, nunca no navegador.
  accessToken?: string;
  refreshToken?: string;
  // Dados do restaurante coletados no cadastro, aguardando confirmacao
  // de e-mail e onboarding pelo nucleo.
  pendingRestaurant?: {
    name: string;
    document: string;
    phone: string;
    cep: string;
    street: string;
    number: string;
    complement: string;
    neighborhood: string;
    city: string;
    state: string;
    // OC-19: aceite dos termos/privacidade coletado no cadastro.
    // Registrado no núcleo (POST /auth/consents) no primeiro login,
    // quando já existe JWT; até lá fica só nesta sessão.
    consent?: {
      termsVersion: string;
      privacyVersion: string;
      acceptedAt: string;
    };
  };
  // Aceite ainda não gravado no núcleo (ex.: onboarding concluiu mas o
  // registro falhou). Tentado de novo a cada login até gravar.
  pendingConsent?: {
    termsVersion: string;
    privacyVersion: string;
    acceptedAt: string;
  };
}

export const defaultSession: SessionData = {};

export const sessionOptions = {
  password: process.env.SESSION_SECRET as string,
  cookieName: 'appetito_session',
  cookieOptions: {
    // A segurança do cookie dependerá do ambiente
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax' as const,
  },
};

export async function getSession() {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);

  if (!session.userId) {
    session.userId = undefined;
    session.role = undefined;
    session.restaurantId = undefined;
  }

  return session;
}
