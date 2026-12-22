'use client';

import * as React from 'react';
import { AlertTriangle, Check, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toast, PageHeader, useToast } from '@/app/admin/settings/_shared';
import { AccountSidebar } from '../shared';
import { cn } from '@/lib/utils';

interface Plan {
  code: string;
  name: string;
  amount_cents: number;
  currency: string;
}

interface SubscriptionStatus {
  status: string;
  plan_code: string | null;
  past_due_since: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
  cancellation_effective_at: string | null;
  invoices: Array<{
    stripe_invoice_id: string;
    amount_due: number;
    amount_paid: number;
    currency: string;
    status: string;
    due_at: string | null;
    paid_at: string | null;
    hosted_invoice_url: string | null;
    period_start: string | null;
    period_end: string | null;
  }>;
}

function formatPrice(cents: number, currency: string) {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: currency.toUpperCase(),
  });
}

function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('pt-BR');
}

const STATUS_COPY: Record<string, { label: string; description: string; tone: string }> = {
  trialing: { label: 'Em período de teste', description: 'Seu período de avaliação está ativo.', tone: 'border-blue-200 bg-blue-50 text-blue-900' },
  active: { label: 'Ativa', description: 'Sua assinatura está ativa.', tone: 'border-green-200 bg-green-50 text-green-900' },
  past_due: { label: 'Pagamento em atraso', description: 'Há uma cobrança pendente. Regularize o pagamento para evitar a suspensão do serviço.', tone: 'border-amber-300 bg-amber-50 text-amber-950' },
  suspended: { label: 'Suspensa', description: 'A assinatura foi suspensa por inadimplência. Regularize a cobrança ou fale com o suporte.', tone: 'border-red-300 bg-red-50 text-red-900' },
  canceled: { label: 'Cancelada', description: 'A assinatura está cancelada. Você pode assinar novamente escolhendo um plano.', tone: 'border-slate-300 bg-slate-50 text-slate-900' },
  pending: { label: 'Pendente', description: 'Ainda não há uma assinatura ativa para este restaurante.', tone: 'border-slate-300 bg-slate-50 text-slate-900' },
  incomplete: { label: 'Aguardando confirmação', description: 'O núcleo ainda aguarda a confirmação do pagamento.', tone: 'border-amber-200 bg-amber-50 text-amber-900' },
};

function friendlyError(status: number, detail: string) {
  if (status === 401) return 'Sua sessão expirou. Entre novamente para gerenciar a assinatura.';
  if (status === 403) return 'Somente o administrador do restaurante pode gerenciar planos e cobranças.';
  if (status === 409 || detail === 'subscription_already_exists' || detail === 'subscription_state_conflict') {
    return 'A assinatura mudou ou não permite essa ação agora. Atualize o status e tente novamente.';
  }
  if (status === 422 || detail === 'plan_unavailable') return 'Este plano não está disponível. Atualize a lista e escolha outro.';
  if (detail === 'stripe_not_configured') return 'A cobrança ainda não está disponível. Tente novamente mais tarde ou fale com o suporte.';
  if (detail === 'subscription_not_found') return 'Não encontramos uma assinatura para essa ação. Atualize o status da página.';
  return 'Não foi possível concluir a solicitação. Verifique sua conexão e tente novamente.';
}

export default function AccountPlansPage() {
  const { toast, show: showToast } = useToast();
  const [plans, setPlans] = React.useState<Plan[]>([]);
  const [subscription, setSubscription] = React.useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [plansError, setPlansError] = React.useState('');
  const [statusError, setStatusError] = React.useState('');
  const [isAdmin, setIsAdmin] = React.useState<boolean | null>(null);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [returnNotice, setReturnNotice] = React.useState('');

  const loadData = React.useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setPlansError('');
    setStatusError('');
    try {
      const [plansResponse, statusResponse] = await Promise.all([
        fetch('/api/proxy/subscriptions/plans', { cache: 'no-store' }),
        fetch('/api/proxy/subscriptions/status', { cache: 'no-store' }),
      ]);

      if (!plansResponse.ok) {
        setPlansError(friendlyError(plansResponse.status, ''));
        setPlans([]);
      } else {
        const plansData = await plansResponse.json();
        setPlans(Array.isArray(plansData.plans) ? plansData.plans : []);
      }

      if (statusResponse.ok) {
        setSubscription(await statusResponse.json());
        setIsAdmin(true);
      } else {
        setSubscription(null);
        setIsAdmin(false);
        setStatusError(friendlyError(statusResponse.status, ''));
      }
    } catch {
      setPlansError('Não foi possível conectar ao núcleo para carregar os planos. Confira sua conexão e tente novamente.');
      setStatusError('Não foi possível consultar a assinatura no núcleo. O status não foi presumido.');
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  React.useEffect(() => {
    const checkout = new URLSearchParams(window.location.search).get('checkout');
    if (checkout === 'success') {
      setReturnNotice('Retorno do checkout recebido. O status abaixo foi consultado novamente no núcleo; a URL não confirma pagamento.');
      void loadData(true);
    } else if (checkout === 'cancelled') {
      setReturnNotice('Checkout cancelado. O status atual da assinatura foi consultado no núcleo.');
      void loadData(true);
    }
  }, [loadData]);

  const currentStatus = subscription?.status ?? 'pending';
  const currentPlan = plans.find((plan) => plan.code === subscription?.plan_code);
  const statusCopy = STATUS_COPY[currentStatus] ?? {
    label: 'Status indisponível',
    description: 'O núcleo retornou um estado ainda não reconhecido pelo painel. Atualize a página ou fale com o suporte.',
    tone: 'border-slate-300 bg-slate-50 text-slate-900',
  };
  const canChangePlan = ['trialing', 'active', 'past_due'].includes(currentStatus);
  const canCheckout = ['pending', 'canceled', 'incomplete'].includes(currentStatus);
  const canCancel = canChangePlan && !subscription?.cancel_at_period_end;

  async function postAction(path: string, body?: Record<string, string>) {
    const response = await fetch(`/api/proxy/subscriptions/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = typeof data.detail === 'string' ? data.detail : '';
      throw new Error(friendlyError(response.status, detail));
    }
    return data;
  }

  async function handleCheckout(plan: Plan) {
    if (!window.confirm(`Você será direcionado ao checkout seguro da Stripe para assinar o plano ${plan.name}, com pagamento por Pix. Continuar?`)) return;
    setBusyAction(plan.code);
    try {
      const result = await postAction('checkout', { plan_code: plan.code });
      if (typeof result.checkout_url !== 'string' || !result.checkout_url) {
        throw new Error('O núcleo não retornou uma URL de checkout válida. Nenhuma cobrança foi confirmada.');
      }
      window.location.assign(result.checkout_url);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Não foi possível iniciar o checkout.');
      setBusyAction(null);
    }
  }

  async function handleChangePlan(plan: Plan) {
    if (!window.confirm(`Confirma a troca para o plano ${plan.name} (${formatPrice(plan.amount_cents, plan.currency)} por mês)?`)) return;
    setBusyAction(plan.code);
    try {
      await postAction('change-plan', { plan_code: plan.code });
      await loadData(true);
      showToast('success', 'Solicitação concluída. O status atualizado foi obtido do núcleo.');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Não foi possível trocar de plano.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancel() {
    if (!window.confirm('Confirma o cancelamento da assinatura ao fim do período atual?')) return;
    setBusyAction('cancel');
    try {
      await postAction('cancel');
      await loadData(true);
      showToast('success', 'Solicitação de cancelamento registrada. O status atualizado foi obtido do núcleo.');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Não foi possível cancelar a assinatura.');
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return <div className="flex min-h-[400px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-text-muted" aria-label="Carregando planos" /></div>;
  }

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Planos e assinatura" description="Consulte os planos e gerencie a assinatura do seu restaurante. A cobrança da assinatura é feita pela Stripe, com pagamento por Pix.">
        <Button type="button" variant="secondary" onClick={() => void loadData()} disabled={loading} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Atualizar
        </Button>
      </PageHeader>
      {toast && <Toast type={toast.type} message={toast.message} />}
      {returnNotice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">{returnNotice}</p>}
      {statusError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{statusError}</p>}

      {subscription && (
        <section className={cn('rounded-xl border p-4', statusCopy.tone)} aria-label="Status da assinatura">
          <div className="flex items-start gap-3">
            {['past_due', 'suspended'].includes(currentStatus) ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> : <Check className="mt-0.5 h-5 w-5 shrink-0" />}
            <div className="flex-1">
              <h2 className="font-bold">Assinatura {statusCopy.label}</h2>
              <p className="mt-1 text-sm">{statusCopy.description}</p>
              {currentPlan && <p className="mt-1 text-sm">Plano atual: <strong>{currentPlan.name}</strong></p>}
              {currentStatus === 'trialing' && subscription.trial_end && <p className="mt-1 text-sm">Período de teste até {formatDate(subscription.trial_end) ?? 'data indisponível'}.</p>}
              {currentStatus === 'past_due' && subscription.past_due_since && <p className="mt-1 text-sm">Atraso desde {formatDate(subscription.past_due_since) ?? 'data indisponível'}.</p>}
              {subscription.cancel_at_period_end && <p className="mt-1 text-sm">Cancelamento agendado para {formatDate(subscription.cancellation_effective_at ?? subscription.current_period_end) ?? 'o fim do período atual'}.</p>}
              {canCancel && <Button type="button" variant="secondary" className="mt-3" disabled={busyAction !== null} onClick={() => void handleCancel()}>{busyAction === 'cancel' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancelar assinatura'}</Button>}
            </div>
          </div>
        </section>
      )}

      {!isAdmin && !statusError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">A permissão de administrador do restaurante não foi confirmada. As ações de assinatura estão ocultas.</p>}

      <div className="flex gap-8">
        <AccountSidebar active="plans" />
        <div className="flex-1">
          {plansError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800" role="alert">{plansError}</div>
          ) : plans.length === 0 ? (
            <div className="rounded-xl border border-border-default bg-surface-card p-8 text-center text-sm text-text-secondary">Nenhum plano disponível no núcleo no momento. Tente atualizar mais tarde.</div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan) => {
                const isCurrent = subscription?.plan_code === plan.code;
                const busy = busyAction === plan.code;
                return (
                  <article key={plan.code} className={cn('relative flex flex-col rounded-radius-xl border bg-surface-card p-6 shadow-sm', isCurrent ? 'border-action-primary ring-2 ring-action-primary/20' : 'border-border-default')}>
                    {isCurrent && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-radius-full bg-action-primary px-4 py-1 text-[10px] font-black uppercase tracking-wider text-text-on-brand">Plano atual</span>}
                    <div className="mb-6">
                      <h3 className="text-lg font-black text-text-primary">{plan.name}</h3>
                      <p className="mt-3"><span className="text-3xl font-black text-text-primary">{formatPrice(plan.amount_cents, plan.currency)}</span><span className="text-sm text-text-muted"> / mês</span></p>
                    </div>
                    {isAdmin && (
                      <Button type="button" className="mt-auto w-full" disabled={busy || isCurrent || (!canCheckout && !canChangePlan)} onClick={() => canChangePlan ? void handleChangePlan(plan) : void handleCheckout(plan)}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isCurrent ? 'Plano atual' : canChangePlan ? 'Trocar para este plano' : canCheckout ? 'Assinar plano' : 'Ação indisponível'}
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
