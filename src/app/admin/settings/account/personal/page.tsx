'use client';

import React, { useEffect, useState } from 'react';
import { Save, UserCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Toast, PageHeader, useToast, SectionCard, LoadErrorBanner } from '@/app/admin/settings/_shared';
import { apiErrorFromResponse } from '@/lib/api-error';
import { isValidCpf, phoneError } from '@/lib/validation';
import { AccountSidebar } from '../shared';

export default function AccountPersonalPage() {
  const [data, setData] = useState({ name: '', email: '', phone: '', cpf: '', birth_date: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast, show: showToast } = useToast();

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch('/api/proxy/auth/me');
        if (!res.ok) throw new Error();
        const payload = await res.json();
        // Contrato do núcleo: { user: { id, email, restaurant_id, role,
        // name?, phone?, cpf?, birth_date? } } — aninhado, não plano
        // (BDD 22/12/2026: a tela lia campos planos e vinha vazia).
        const user = payload?.user ?? payload ?? {};
        setData({
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
          cpf: user.cpf || '',
          birth_date: user.birth_date || '',
        });
      } catch {
        setLoadError(
          'Não foi possível carregar suas informações pessoais. Os campos abaixo não são seus dados salvos.',
        );
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [showToast]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (loadError) {
      showToast('error', 'Recarregue a página: sem carregar seus dados, nada é salvo.');
      return;
    }
    if (data.cpf && !isValidCpf(data.cpf)) {
      showToast('error', 'CPF inválido. Confira os números digitados.');
      return;
    }
    if (data.phone && phoneError(data.phone)) {
      showToast('error', phoneError(data.phone) as string);
      return;
    }
    setSaving(true);
    try {
      // Salva NO USUÁRIO (PATCH /auth/me), nunca no restaurante:
      // CPF/telefone/nascimento são da pessoa, não da loja
      // (BDD 22/12/2026). E-mail é identidade e não muda por aqui.
      const patch = await fetch('/api/proxy/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          phone: data.phone,
          cpf: data.cpf,
          birth_date: data.birth_date || null,
        }),
      });
      if (!patch.ok) {
        showToast('error', await apiErrorFromResponse(patch, 'Erro ao salvar. Nada foi salvo.'));
        return;
      }
      showToast('success', 'Dados atualizados!');
    } catch {
      showToast('error', 'Erro ao salvar. Nada foi salvo.');
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return (
      <div className="flex h-full items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Informações Pessoais" description="Seus dados de cadastro." />
      {toast && <Toast type={toast.type} message={toast.message} />}
      {loadError && <LoadErrorBanner message={loadError} />}
      <div className="flex gap-8">
        <AccountSidebar active="personal" />
        <form onSubmit={handleSave} className="flex-1 max-w-2xl space-y-6">
          <SectionCard
            title="Dados Pessoais"
            icon={UserCircle}
            action={
              <Button
                type="submit"
                variant="primary"
                isLoading={saving}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Salvar
              </Button>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-text-xs font-bold text-text-muted uppercase ml-1">
                  Nome completo
                </label>
                <Input
                  value={data.name}
                  onChange={(e) => setData((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-text-xs font-bold text-text-muted uppercase ml-1">
                  E-mail
                </label>
                <Input type="email" value={data.email} readOnly disabled />
                <p className="text-text-xs text-text-muted ml-1">
                  O e-mail é sua identidade de acesso e não muda por esta tela.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-text-xs font-bold text-text-muted uppercase ml-1">
                  Telefone
                </label>
                <Input
                  value={data.phone}
                  onChange={(e) => setData((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="(11) 99999-9999"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-text-xs font-bold text-text-muted uppercase ml-1">CPF</label>
                <Input
                  value={data.cpf}
                  onChange={(e) => setData((p) => ({ ...p, cpf: e.target.value }))}
                  placeholder="000.000.000-00"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-text-xs font-bold text-text-muted uppercase ml-1">
                  Data de Nascimento
                </label>
                <Input
                  type="date"
                  value={data.birth_date}
                  onChange={(e) => setData((p) => ({ ...p, birth_date: e.target.value }))}
                />
              </div>
            </div>
          </SectionCard>
        </form>
      </div>
    </div>
  );
}
