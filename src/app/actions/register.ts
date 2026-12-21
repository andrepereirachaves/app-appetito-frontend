'use server';

import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, SessionData } from '@/lib/session';
import { getBackendUrl } from '@/lib/backend-url';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/legal';

export interface RegisterData {
  email: string;
  password: string;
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
  // OC-19: aceite obrigatorio dos termos e da privacidade, com as
  // versoes exibidas na tela de cadastro.
  termsAccepted: boolean;
  termsVersion: string;
  privacyVersion: string;
}

// Arquitetura fechada em 15/12/2026: cadastro passa pelo nucleo, que
// cria a conta no Supabase Auth com confirmacao de e-mail de verdade.
// Nada de service_role neste frontend, nada de conta ja confirmada.
// O restaurante e criado depois, no onboarding pelo nucleo, com os
// dados guardados na sessao httpOnly.
export async function registerAction(data: RegisterData) {
  const { email, password, name } = data;

  if (!email || !password || !name) {
    return { error: 'Preencha todos os campos obrigatórios' };
  }
  if (password.length < 8) {
    return { error: 'A senha deve ter no mínimo 8 caracteres' };
  }
  // OC-19: sem aceite das versoes vigentes, o cadastro nao conclui.
  // A validacao e repetida aqui no servidor; nao confiamos so na tela.
  if (
    !data.termsAccepted ||
    data.termsVersion !== TERMS_VERSION ||
    data.privacyVersion !== PRIVACY_VERSION
  ) {
    return {
      error:
        'Para concluir o cadastro, leia e aceite os Termos de Uso e a Política de Privacidade.',
    };
  }

  const backendUrl = getBackendUrl();
  if (!backendUrl) {
    return { error: 'Erro ao conectar com o servidor de autenticação' };
  }

  try {
    const response = await fetch(`${backendUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });

    if (!response.ok) {
      return { error: 'Não foi possível concluir o cadastro. Confira os dados e tente de novo.' };
    }
  } catch {
    return { error: 'Erro ao conectar com o servidor de autenticação' };
  }

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  session.pendingRestaurant = {
    name: data.name,
    document: data.document,
    phone: data.phone,
    cep: data.cep,
    street: data.street,
    number: data.number,
    complement: data.complement,
    neighborhood: data.neighborhood,
    city: data.city,
    state: data.state,
    consent: {
      termsVersion: data.termsVersion,
      privacyVersion: data.privacyVersion,
      acceptedAt: new Date().toISOString(),
    },
  };
  await session.save();

  // OC-19, buraco conhecido: ainda NAO existe endpoint de consentimento
  // no nucleo (app-appetito-backend), e o POST /auth/register atual so
  // recebe { email, password }. Por isso o aceite (versoes + data) fica
  // guardado na sessao httpOnly junto dos dados pendentes do restaurante
  // e NAO esta gravado de forma definitiva no banco. Ponto unico para
  // ligar quando o nucleo expuser o registro, por exemplo
  // POST /auth/consent ou campos no onboarding:
  //   await fetch(`${backendUrl}/auth/consent`, { ... consent ... })
  // Nao fingir gravacao definitiva enquanto esse endpoint nao existir.

  return { success: true, confirmationPending: true };
}
