'use server';

import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, SessionData } from '@/lib/session';
import { backendFetch, getBackendUrl } from '@/lib/backend-url';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/legal';
import { documentError, isValidEmail, passwordError, phoneError } from '@/lib/validation';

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
  // BDD 22/12/2026: e-mail inválido, senha fraca e documento/telefone
  // "123" eram aceitos. Validação repetida no servidor, não só na tela.
  if (!isValidEmail(email)) {
    return { error: 'Informe um e-mail válido (ex.: voce@empresa.com.br)' };
  }
  const weak = passwordError(password);
  if (weak) return { error: weak };
  const docError = documentError(data.document || '');
  if (docError) return { error: docError };
  const telError = phoneError(data.phone || '');
  if (telError) return { error: telError };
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
    const response = await backendFetch(`${backendUrl}/auth/register`, {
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

  // OC-19: o cadastro ainda nao tem JWT (confirmacao de e-mail
  // pendente), entao o aceite fica na sessao e e gravado no nucleo
  // (POST /auth/consents) no primeiro login, em actions/auth.ts.

  return { success: true, confirmationPending: true };
}
