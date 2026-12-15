'use server';

import { createClient } from '@supabase/supabase-js';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, SessionData } from '@/lib/session';
import { redirect } from 'next/navigation';

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email e senha são obrigatórios' };
  }

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

  try {
    // CALLING THE BACKEND INSTEAD OF SUPABASE DIRECTLY
    const response = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { error: errorData.detail || 'Credenciais inválidas' };
    }

    const { token, user } = await response.json();

    if (!user || !user.id) {
      return { error: 'Erro ao processar login no servidor' };
    }

    // Now we save the session in cookies using iron-session
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    
    session.userId = user.id;
    session.role = user.role;
    // We store the token if the session data supports it, or we use it for subsequent calls
    // Since SessionData might not have 'token', we ensure it's handled or added.
    
    await session.save();

    // Check subscription status via backend
    try {
      const subRes = await fetch(`${backendUrl}/api/v1/plans/subscriptions/status`, {
        headers: { 'X-User-Id': user.id },
      });
      if (subRes.ok) {
        const subData = await subRes.json();
        if (subData.is_expired) {
          redirect('/admin/settings/account/plans?trial_expired=1');
        }
      }
    } catch (e) {
      console.error("Subscription check failed", e);
    }

    redirect('/admin/dashboard');

  } catch (error) {
    console.error('Backend Login Error:', error);
    return { error: 'Erro ao conectar com o servidor de autenticação' };
  }
}

export async function forgotPasswordAction(formData: FormData) {
  const email = formData.get('email') as string;
  if (!email) return { error: 'Informe seu email' };

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) return { error: 'Erro ao enviar email de recuperação' };
    return { success: true };
  } catch {
    return { error: 'Erro ao conectar com o servidor' };
  }
}

export async function resetPasswordAction(formData: FormData) {
  const password = formData.get('password') as string;
  if (!password || password.length < 6) return { error: 'A senha deve ter no mínimo 6 caracteres' };

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) return { error: 'Erro ao redefinir senha' };
    return { success: true };
  } catch {
    return { error: 'Erro ao conectar com o servidor' };
  }
}
