'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Loader2, RefreshCw, Save, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader, SectionCard, Toast, useToast } from '@/app/admin/settings/_shared';

type IfoodEventSummary = {
  tipo_evento?: string | null;
  status?: string | null;
  mensagem_erro?: string | null;
  recebido_em?: string | null;
};

type IfoodHealth = {
  connection: string;
  polling_enabled: boolean;
  order_mode: 'centralized' | 'local' | null;
  last_event: IfoodEventSummary | null;
  last_error: IfoodEventSummary | null;
  unlinked_configuration_errors: number;
};

function readableConnection(value?: string) {
  if (value === 'não configurada') return 'Não configurada';
  if (value === 'com erro recente') return 'Com erro recente';
  if (value === 'aguardando primeiro evento') return 'Aguardando o primeiro evento';
  if (value === 'sem erros recentes') return 'Sem erros recentes';
  return 'Status indisponível';
}

function readableEventStatus(value?: string | null) {
  const labels: Record<string, string> = {
    recebido: 'Recebido',
    processado: 'Processado',
    erro: 'Com erro',
    ignorado: 'Ignorado',
  };
  return value ? labels[value] || value : '—';
}

function readableError(value?: string | null) {
  if (!value) return 'Sem erro registrado.';
  const messages: Record<string, string> = {
    merchant_configuration_missing: 'O evento chegou para uma loja sem vínculo configurado.',
    merchant_mismatch: 'O evento não corresponde à loja vinculada.',
    order_insert_failed: 'O núcleo não conseguiu salvar o pedido recebido.',
    KeyError: 'O evento recebido não trouxe todos os dados esperados pelo núcleo.',
  };
  return messages[value] || 'O núcleo registrou uma falha ao processar o evento.';
}

function formatDate(value?: string | null) {
  if (!value) return 'Nenhum evento registrado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data indisponível' : date.toLocaleString('pt-BR');
}

export default function IfoodSettingsPage() {
  const [health, setHealth] = useState<IfoodHealth | null>(null);
  const [merchantId, setMerchantId] = useState('');
  const [orderMode, setOrderMode] = useState<'centralized' | 'local'>('centralized');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const loadHealth = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await fetch('/api/proxy/internal/ifood/status', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as IfoodHealth;
      setHealth(data);
      if (data.order_mode) setOrderMode(data.order_mode);
    } catch {
      show('error', 'Não foi possível consultar a integração iFood no núcleo. Tente novamente.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [show]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  async function saveBinding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch('/api/proxy/internal/ifood/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merchant_id: merchantId.trim(), order_mode: orderMode }),
      });
      if (!response.ok) {
        if (response.status === 409) throw new Error('Não foi possível salvar o vínculo da loja. Confira o modo e tente novamente.');
        if (response.status === 422) throw new Error('Informe um identificador de loja iFood válido.');
        throw new Error('Não foi possível salvar o vínculo no núcleo. Tente novamente.');
      }
      show('success', 'Vínculo iFood salvo no núcleo.');
      await loadHealth(true);
    } catch (cause) {
      show('error', cause instanceof Error ? cause.message : 'Não foi possível salvar o vínculo iFood.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-action-primary" /></div>;
  }

  const lastEvent = health?.last_event;
  const lastError = health?.last_error;

  return (
    <div className="flex max-w-4xl flex-col gap-6 pb-12">
      {toast && <Toast type={toast.type} message={toast.message} />}
      <PageHeader title="Vínculo iFood" description="Configure a loja e acompanhe a integração pelo núcleo Appetito.">
        <Button type="button" variant="secondary" onClick={() => void loadHealth(true)} disabled={refreshing} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Atualizar status
        </Button>
      </PageHeader>

      <SectionCard title="Loja iFood" description="O vínculo e o modo de operação são salvos pelo núcleo. Nenhuma credencial é solicitada ou armazenada neste painel." icon={Store}>
        <form onSubmit={saveBinding} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="ifood-merchant-id" className="text-sm font-semibold text-text-primary">Identificador da loja (merchant ID)</label>
            <Input id="ifood-merchant-id" value={merchantId} onChange={(event) => setMerchantId(event.target.value)} maxLength={120} required placeholder="ID da loja no iFood" className="h-12" />
            <p className="text-xs text-text-muted">O status do núcleo não devolve o identificador já vinculado. Informe novamente o ID do iFood ao alterar o modo ou atualizar o vínculo.</p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-text-primary">Modo dos pedidos</legend>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-default p-4">
              <input type="radio" name="ifood-order-mode" value="centralized" checked={orderMode === 'centralized'} onChange={() => setOrderMode('centralized')} className="mt-1 accent-red-600" />
              <span><strong className="block text-sm">Centralizado</strong><span className="text-xs text-text-secondary">O painel envia comandos ao iFood pelo núcleo.</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-default p-4">
              <input type="radio" name="ifood-order-mode" value="local" checked={orderMode === 'local'} onChange={() => setOrderMode('local')} className="mt-1 accent-red-600" />
              <span><strong className="block text-sm">Local</strong><span className="text-xs text-text-secondary">A operação local gerencia as ações no iFood.</span></span>
            </label>
          </fieldset>

          <Button type="submit" disabled={saving || !merchantId.trim()} className="h-12 gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar vínculo
          </Button>
        </form>
      </SectionCard>

      <SectionCard title="Saúde da integração" description="Resumo seguro recebido do núcleo; o conteúdo bruto dos eventos não é exibido." icon={Activity}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-subtle p-4">
            <dt className="text-xs text-text-muted">Conexão</dt>
            <dd className="mt-1 font-semibold text-text-primary">{readableConnection(health?.connection)}</dd>
          </div>
          <div className="rounded-xl bg-surface-subtle p-4">
            <dt className="text-xs text-text-muted">Modo</dt>
            <dd className="mt-1 font-semibold text-text-primary">{health?.order_mode === 'local' ? 'Local' : health?.order_mode === 'centralized' ? 'Centralizado' : 'Não configurado'}</dd>
          </div>
          <div className="rounded-xl bg-surface-subtle p-4">
            <dt className="text-xs text-text-muted">Recebimento automático de pedidos</dt>
            <dd className="mt-1 font-semibold text-text-primary">{health?.polling_enabled ? 'Ativado' : 'Desativado no núcleo'}</dd>
          </div>
          <div className="rounded-xl bg-surface-subtle p-4">
            <dt className="text-xs text-text-muted">Último evento</dt>
            <dd className="mt-1 font-semibold text-text-primary">{lastEvent?.tipo_evento || 'Nenhum evento'}</dd>
            <dd className="text-xs text-text-secondary">{readableEventStatus(lastEvent?.status)} · {formatDate(lastEvent?.recebido_em)}</dd>
          </div>
          <div className="rounded-xl border border-status-error/20 bg-status-error/5 p-4 sm:col-span-2">
            <dt className="text-xs text-text-muted">Último erro</dt>
            <dd className="mt-1 font-semibold text-text-primary">{readableError(lastError?.mensagem_erro)}</dd>
            <dd className="text-xs text-text-secondary">{lastError ? `${lastError.tipo_evento || 'Evento iFood'} · ${formatDate(lastError.recebido_em)}` : 'Nenhum erro registrado'}</dd>
          </div>
        </dl>
      </SectionCard>
    </div>
  );
}
