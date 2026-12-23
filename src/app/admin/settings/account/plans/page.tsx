'use client';

import * as React from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toast, PageHeader, useToast } from '@/app/admin/settings/_shared';
import { AccountSidebar } from '../shared';
import { cn } from '@/lib/utils';

// Assinatura SaaS pelo Mercado Pago (decisão de 22/12/2026, backend
// PR #18): cartão/saldo recorrente no checkout hospedado e Pix mensal
// avulso a cada ciclo. Pix Automático NÃO é oferecido em Assinaturas
// do Mercado Pago, então o Pix nunca é vendido aqui como débito
// automático: o restaurante gera e paga a cobrança todo mês nesta
// tela, com tolerância de 7 dias após o vencimento antes da suspensão.
interface Plan {
  code: string;
  name: string;
  amount_cents: number;
  currency: string;
}

interface PlansMeta {
  provider: string;
  recurringPaymentMethods: string[];
  pixAvailable: boolean;
  pixRecurringAutomatic: boolean;
}

interface PixCharge {
  planName: string;
  checkoutUrl: string | null;
  copyPasteCode: string | null;
  qrCodeBase64: string | null;
  expiresAt: string | null;
  periodDays: number | null;
}

interface SubscriptionStatus {
  provider?: string | null;
  status: string;
  plan_code: string | null;
  past_due_since: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
  cancellation_effective_at: string | null;
  invoices: Array<{
    invoice_id?: string | null;
    provider?: string | null;
    provider_invoice_id?: string | null;
    stripe_invoice_id?: string | null;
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

function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('pt-BR');
}

function providerLabel(provider: string | null | undefined) {
  if (provider === 'stripe') return 'Stripe';
  return 'Mercado Pago';
}

const STATUS_COPY: Record<string, { label: string; description: string; tone: string }> = {
  trialing: { label: 'Em período de teste', description: 'Seu período de avaliação está ativo.', tone: 'border-blue-200 bg-blue-50 text-blue-900' },
  active: { label: 'Ativa', description: 'Sua assinatura está ativa.', tone: 'border-green-200 bg-green-50 text-green-900' },
  past_due: { label: 'Pagamento em atraso', description: 'Há uma cobrança pendente. Você tem tolerância de 7 dias a partir do vencimento; depois disso o acesso é suspenso até a regularização. Regularize com Pix mensal avulso ou cartão recorrente abaixo.', tone: 'border-amber-300 bg-amber-50 text-amber-950' },
  suspended: { label: 'Suspensa', description: 'A assinatura foi suspensa por inadimplência após a tolerância de 7 dias. Regularize abaixo com Pix mensal avulso ou cartão recorrente para reativar.', tone: 'border-red-300 bg-red-50 text-red-900' },
  canceled: { label: 'Cancelada', description: 'A assinatura está cancelada. Você pode assinar novamente escolhendo um plano.', tone: 'border-slate-300 bg-slate-50 text-slate-900' },
  pending: { label: 'Pendente', description: 'Ainda não há uma assinatura ativa para este restaurante.', tone: 'border-slate-300 bg-slate-50 text-slate-900' },
  incomplete: { label: 'Aguardando confirmação', description: 'O núcleo ainda aguarda a confirmação do pagamento pelo Mercado Pago.', tone: 'border-amber-200 bg-amber-50 text-amber-900' },
};

function friendlyError(status: number, detail: string) {
  if (status === 401) return 'Sua sessão expirou. Entre novamente para gerenciar a assinatura.';
  if (status === 403) return 'Somente o administrador do restaurante pode gerenciar planos e cobranças.';
  if (status === 409 || detail === 'subscription_already_exists' || detail === 'subscription_state_conflict') {
    return 'A assinatura mudou ou não permite essa ação agora. Atualize o status e tente novamente.';
  }
  if (status === 422 || detail === 'plan_unavailable') return 'Este plano não está disponível. Atualize a lista e escolha outro.';
  if (detail === 'mercadopago_not_configured' || detail === 'stripe_not_configured') return 'A cobrança pelo Mercado Pago ainda não está disponível. Tente novamente mais tarde ou fale com o suporte.';
  if (detail === 'payment_method_unavailable') return 'Esta forma de pagamento não está disponível na assinatura pelo Mercado Pago. Escolha cartão recorrente ou Pix mensal avulso.';
  if (detail === 'payer_email_required') return 'Falta o e-mail do administrador para vincular o pagador no Mercado Pago. Confira o cadastro e tente novamente.';
  if (detail === 'mercadopago_checkout_failed' || detail === 'subscription_checkout_failed') return 'O Mercado Pago não gerou a cobrança agora. Nenhum pagamento foi confirmado; tente novamente em instantes.';
  if (detail === 'subscription_not_found') return 'Não encontramos uma assinatura recorrente para essa ação. Se você paga por Pix mensal avulso, basta não pagar o próximo mês; para renovar, gere uma nova cobrança Pix abaixo.';
  return 'Não foi possível concluir a solicitação. Verifique sua conexão e tente novamente.';
}

export default function AccountPlansPage() {
  const { toast, show: showToast } = useToast();
  const [plans, setPlans] = React.useState<Plan[]>([]);
  const [plansMeta, setPlansMeta] = React.useState<PlansMeta>({
    provider: 'mercado_pago',
    recurringPaymentMethods: ['card', 'account_money'],
    pixAvailable: true,
    pixRecurringAutomatic: false,
  });
  const [subscription, setSubscription] = React.useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [plansError, setPlansError] = React.useState('');
  const [statusError, setStatusError] = React.useState('');
  const [isAdmin, setIsAdmin] = React.useState<boolean | null>(null);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [returnNotice, setReturnNotice] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<'card' | 'pix'>('card');
  const [pixCharge, setPixCharge] = React.useState<PixCharge | null>(null);
  const [pixCodeCopied, setPixCodeCopied] = React.useState(false);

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
        setPlansMeta({
          provider: typeof plansData.provider === 'string' && plansData.provider ? plansData.provider : 'mercado_pago',
          recurringPaymentMethods: Array.isArray(plansData.recurring_payment_methods) ? plansData.recurring_payment_methods : ['card', 'account_money'],
          pixAvailable: plansData.pix?.available !== false,
          pixRecurringAutomatic: plansData.pix?.recurring_automatic === true,
        });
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
      setReturnNotice('Retorno do checkout do Mercado Pago recebido. O status abaixo foi consultado novamente no núcleo; a URL não confirma pagamento.');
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
  const canCheckoutCard = ['pending', 'canceled', 'incomplete', 'suspended'].includes(currentStatus);
  const canCancel = canChangePlan && !subscription?.cancel_at_period_end;
  const pixSelected = paymentMethod === 'pix' && plansMeta.pixAvailable;
  const recurringLabel = plansMeta.recurringPaymentMethods.includes('account_money')
    ? 'cartão de crédito ou saldo da conta Mercado Pago'
    : 'cartão de crédito';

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
    if (pixSelected) {
      const confirmText = plansMeta.pixRecurringAutomatic
        ? `Gerar a cobrança Pix do plano ${plan.name} (${formatPrice(plan.amount_cents, plan.currency)}) pelo Mercado Pago?`
        : `Gerar a cobrança Pix de 1 mês do plano ${plan.name} (${formatPrice(plan.amount_cents, plan.currency)}) pelo Mercado Pago? O Pix da assinatura é mensal avulso, sem débito automático: todo mês você precisa gerar e pagar uma nova cobrança nesta tela. Após o vencimento há tolerância de 7 dias antes da suspensão. Continuar?`;
      if (!window.confirm(confirmText)) return;
      setBusyAction(plan.code);
      setPixCodeCopied(false);
      try {
        const result = await postAction('checkout', { plan_code: plan.code, payment_method: 'pix' });
        const charge: PixCharge = {
          planName: plan.name,
          checkoutUrl: typeof result.checkout_url === 'string' && result.checkout_url ? result.checkout_url : null,
          copyPasteCode: typeof result.copy_paste_code === 'string' && result.copy_paste_code ? result.copy_paste_code : null,
          qrCodeBase64: typeof result.qr_code_base64 === 'string' && result.qr_code_base64 ? result.qr_code_base64 : null,
          expiresAt: typeof result.expires_at === 'string' ? result.expires_at : null,
          periodDays: typeof result.period_days === 'number' ? result.period_days : null,
        };
        if (!charge.checkoutUrl && !charge.copyPasteCode && !charge.qrCodeBase64) {
          throw new Error('O núcleo não retornou uma cobrança Pix válida. Nenhum pagamento foi confirmado.');
        }
        setPixCharge(charge);
        showToast('success', 'Cobrança Pix gerada pelo Mercado Pago. Pague pelo QR Code ou código copia e cola; a ativação só acontece após a confirmação do pagamento.');
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : 'Não foi possível gerar a cobrança Pix.');
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (!window.confirm(`Você será direcionado ao checkout seguro do ${providerLabel(plansMeta.provider)} para assinar o plano ${plan.name} com ${recurringLabel}, em cobrança recorrente mensal automática. Continuar?`)) return;
    setBusyAction(plan.code);
    try {
      const result = await postAction('checkout', { plan_code: plan.code, payment_method: 'card' });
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
    if (!window.confirm(`Confirma a troca para o plano ${plan.name} (${formatPrice(plan.amount_cents, plan.currency)} por mês)? Na assinatura recorrente do Mercado Pago o novo valor vale a partir da próxima cobrança, sem rateio.`)) return;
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
    if (!window.confirm('Confirma o cancelamento da assinatura recorrente ao fim do período atual? Se você paga por Pix mensal avulso, não há débito automático: basta não gerar a cobrança do próximo mês.')) return;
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

  async function copyPixCode() {
    if (!pixCharge?.copyPasteCode) return;
    try {
      await navigator.clipboard.writeText(pixCharge.copyPasteCode);
      setPixCodeCopied(true);
    } catch {
      showToast('error', 'Não foi possível copiar automaticamente. Selecione o código Pix e copie manualmente.');
    }
  }

  if (loading) {
    return <div className="flex min-h-[400px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-text-muted" aria-label="Carregando planos" /></div>;
  }

  const pixQrSrc = pixCharge?.qrCodeBase64
    ? (pixCharge.qrCodeBase64.startsWith('data:') ? pixCharge.qrCodeBase64 : `data:image/png;base64,${pixCharge.qrCodeBase64.replace(/\s/g, '')}`)
    : null;

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Planos e assinatura" description={`Consulte os planos e gerencie a assinatura do seu restaurante. A cobrança é feita pelo ${providerLabel(plansMeta.provider)}: cartão recorrente automático ou Pix mensal avulso, sem débito automático no Pix.`}>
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
              {['active', 'past_due'].includes(currentStatus) && subscription.current_period_end && <p className="mt-1 text-sm">Período atual até {formatDate(subscription.current_period_end) ?? 'data indisponível'}. No Pix mensal avulso, gere a próxima cobrança nesta tela antes do vencimento; há tolerância de 7 dias após o vencimento.</p>}
              {currentStatus === 'past_due' && subscription.past_due_since && <p className="mt-1 text-sm">Atraso desde {formatDate(subscription.past_due_since) ?? 'data indisponível'}.</p>}
              {subscription.cancel_at_period_end && <p className="mt-1 text-sm">Cancelamento agendado para {formatDate(subscription.cancellation_effective_at ?? subscription.current_period_end) ?? 'o fim do período atual'}.</p>}
              {canCancel && <Button type="button" variant="secondary" className="mt-3" disabled={busyAction !== null} onClick={() => void handleCancel()}>{busyAction === 'cancel' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancelar assinatura'}</Button>}
            </div>
          </div>
        </section>
      )}

      {!isAdmin && !statusError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">A permissão de administrador do restaurante não foi confirmada. As ações de assinatura estão ocultas.</p>}

      {pixCharge && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-blue-950" aria-label="Cobrança Pix da assinatura">
          <h2 className="font-bold">Pix de 1 mês — plano {pixCharge.planName}</h2>
          <p className="mt-1 text-sm">
            Pague pelo QR Code ou pelo código copia e cola. Este Pix é mensal avulso, sem débito
            automático: no próximo mês gere uma nova cobrança nesta tela.
            {pixCharge.periodDays ? ` O pagamento confirmado libera ${pixCharge.periodDays} dias.` : ''}
            {pixCharge.expiresAt ? ` Esta cobrança vence em ${formatDateTime(pixCharge.expiresAt) ?? 'data indisponível'}.` : ''}
            {' '}A assinatura só é ativada ou renovada após o Mercado Pago confirmar o pagamento ao núcleo.
          </p>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
            {pixQrSrc && (
              // QR Code retornado pelo núcleo/Mercado Pago em base64.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pixQrSrc} alt="QR Code Pix da assinatura" className="h-44 w-44 rounded-lg bg-white p-2" />
            )}
            <div className="min-w-0 flex-1 space-y-3">
              {pixCharge.copyPasteCode && (
                <>
                  <label className="block text-xs font-bold uppercase tracking-wider" htmlFor="subscription-pix-code">Código Pix copia e cola</label>
                  <textarea id="subscription-pix-code" readOnly value={pixCharge.copyPasteCode} rows={3} className="w-full break-all rounded-lg border border-blue-200 bg-white p-3 text-xs text-slate-900" />
                  <Button type="button" variant="secondary" onClick={() => void copyPixCode()} className="gap-2">
                    <Copy className="h-4 w-4" /> {pixCodeCopied ? 'Código copiado' : 'Copiar código Pix'}
                  </Button>
                </>
              )}
              {pixCharge.checkoutUrl && (
                <a href={pixCharge.checkoutUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-radius-md bg-action-primary px-4 text-sm font-bold text-text-on-brand">
                  Abrir cobrança Pix no Mercado Pago <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <div>
                <Button type="button" variant="secondary" onClick={() => void loadData(true)}>
                  Já paguei — atualizar status
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="flex gap-8">
        <AccountSidebar active="plans" />
        <div className="flex-1 space-y-6">
          {isAdmin && (
            <fieldset className="rounded-xl border border-border-default bg-surface-card p-5">
              <legend className="px-1 text-sm font-bold text-text-primary">Forma de pagamento da assinatura</legend>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className={cn('flex cursor-pointer gap-3 rounded-xl border p-4 text-sm', paymentMethod === 'card' ? 'border-action-primary ring-2 ring-action-primary/20' : 'border-border-default')}>
                  <input type="radio" name="subscription-payment-method" value="card" checked={paymentMethod === 'card'} onChange={() => setPaymentMethod('card')} className="mt-1" />
                  <span>
                    <strong className="block text-text-primary">Cartão recorrente — Mercado Pago</strong>
                    <span className="text-text-secondary">Cobrança automática todo mês no {recurringLabel}, no checkout seguro do Mercado Pago. Sem precisar pagar manualmente.</span>
                  </span>
                </label>
                <label className={cn('flex gap-3 rounded-xl border p-4 text-sm', plansMeta.pixAvailable ? 'cursor-pointer' : 'cursor-not-allowed opacity-60', paymentMethod === 'pix' ? 'border-action-primary ring-2 ring-action-primary/20' : 'border-border-default')}>
                  <input type="radio" name="subscription-payment-method" value="pix" checked={paymentMethod === 'pix'} disabled={!plansMeta.pixAvailable} onChange={() => setPaymentMethod('pix')} className="mt-1" />
                  <span>
                    <strong className="block text-text-primary">Pix mensal avulso — Mercado Pago</strong>
                    <span className="text-text-secondary">
                      {plansMeta.pixAvailable
                        ? 'Sem débito automático: todo mês você gera e paga uma nova cobrança Pix nesta tela. Após o vencimento, tolerância de 7 dias antes da suspensão.'
                        : 'Pix indisponível no núcleo no momento.'}
                    </span>
                  </span>
                </label>
              </div>
              {pixSelected && canChangePlan && (
                <p className="mt-3 text-sm text-text-secondary" role="note">
                  Se a sua assinatura atual já é cobrada automaticamente no cartão, não pague o Pix
                  do mesmo período para não duplicar. O Pix avulso é para quem paga mês a mês ou
                  precisa regularizar/renovar manualmente.
                </p>
              )}
            </fieldset>
          )}

          {plansError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800" role="alert">{plansError}</div>
          ) : plans.length === 0 ? (
            <div className="rounded-xl border border-border-default bg-surface-card p-8 text-center text-sm text-text-secondary">Nenhum plano disponível no núcleo no momento. Tente atualizar mais tarde.</div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan) => {
                const isCurrent = subscription?.plan_code === plan.code;
                const busy = busyAction === plan.code;
                const cardActionDisabled = busy || (isCurrent && canChangePlan) || (!canCheckoutCard && !canChangePlan);
                const cardActionLabel = isCurrent && canChangePlan
                  ? 'Plano atual'
                  : canChangePlan
                    ? 'Trocar para este plano'
                    : canCheckoutCard
                      ? 'Assinar com cartão'
                      : 'Ação indisponível';
                const pixActionLabel = ['past_due', 'suspended'].includes(currentStatus)
                  ? 'Regularizar com Pix'
                  : isCurrent && canChangePlan
                    ? 'Renovar 1 mês com Pix'
                    : 'Pagar 1 mês com Pix';
                return (
                  <article key={plan.code} className={cn('relative flex flex-col rounded-radius-xl border bg-surface-card p-6 shadow-sm', isCurrent ? 'border-action-primary ring-2 ring-action-primary/20' : 'border-border-default')}>
                    {isCurrent && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-radius-full bg-action-primary px-4 py-1 text-[10px] font-black uppercase tracking-wider text-text-on-brand">Plano atual</span>}
                    <div className="mb-6">
                      <h3 className="text-lg font-black text-text-primary">{plan.name}</h3>
                      <p className="mt-3"><span className="text-3xl font-black text-text-primary">{formatPrice(plan.amount_cents, plan.currency)}</span><span className="text-sm text-text-muted"> / mês</span></p>
                      <p className="mt-2 text-xs text-text-secondary">{pixSelected ? 'Pix mensal avulso, sem débito automático.' : 'Cartão recorrente automático pelo Mercado Pago.'}</p>
                    </div>
                    {isAdmin && (
                      pixSelected ? (
                        <Button type="button" className="mt-auto w-full" disabled={busy} onClick={() => void handleCheckout(plan)}>
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : pixActionLabel}
                        </Button>
                      ) : (
                        <Button type="button" className="mt-auto w-full" disabled={cardActionDisabled} onClick={() => canChangePlan && !isCurrent ? void handleChangePlan(plan) : void handleCheckout(plan)}>
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : cardActionLabel}
                        </Button>
                      )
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
