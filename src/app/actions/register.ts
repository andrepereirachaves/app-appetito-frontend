'use server';

import { createClient } from '@supabase/supabase-js';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, SessionData } from '@/lib/session';
import { redirect } from 'next/navigation';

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
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 60) || 'restaurante';
}

export async function registerAction(data: RegisterData) {
  const { email, password, name, document, phone, cep, street, number, complement, neighborhood, city, state } = data;

  if (!email || !password || password.length < 6 || !name) {
    return { error: 'Preencha todos os campos obrigatórios' };
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Check if user already exists
  const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
  const existing = existingUsers?.users?.find((u: any) => u.email === email);
  if (existing) {
    return { error: 'Este email já está cadastrado. Faça login ou recupere sua senha.' };
  }

  // Create auth user
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role: 'owner' },
  });

  if (authError || !authData?.user?.id) {
    console.error('Auth create error:', authError?.message);
    return { error: authError?.message || 'Erro ao criar conta' };
  }

  const userId = authData.user.id;
  const slug = generateSlug(name);

  // Create restaurant
  const { data: restaurantData, error: restError } = await supabaseAdmin
    .from('restaurants')
    .insert({
      name,
      document: document || null,
      slug,
      active: true,
      phone: phone || null,
      config_json: {
        address: { cep, street, number, complement, neighborhood, city, state },
      },
    })
    .select('id')
    .single();

  if (restError || !restaurantData) {
    console.error('Restaurant insert error:', restError?.message);
    try { await supabaseAdmin.auth.admin.deleteUser(userId); } catch {}
    return { error: 'Erro ao criar restaurante' };
  }

  const restaurantId = restaurantData.id;

  // Create user profile
  const { error: userError } = await supabaseAdmin.from('users').insert({
    id: userId,
    restaurant_id: restaurantId,
    email,
    name,
    role: 'owner',
  });

  if (userError) {
    console.error('User insert error:', userError?.message);
    try { await supabaseAdmin.auth.admin.deleteUser(userId); } catch {}
    try { await supabaseAdmin.from('restaurants').delete().eq('id', restaurantId); } catch {}
    return { error: 'Erro ao criar perfil de usuário' };
  }

  // Create trial subscription via backend
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
  try {
    await fetch(`${backendUrl}/api/v1/plans/subscriptions/trial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurant_id: restaurantId }),
    });
  } catch {
    // Non-critical — trial can be created later
  }

  // Save session
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  session.userId = userId;
  session.restaurantId = restaurantId;
  session.role = 'owner';
  await session.save();

  redirect('/admin/dashboard');
}
