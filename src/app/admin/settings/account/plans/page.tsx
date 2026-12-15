'use client';

import * as React from 'react';
import { Check, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toast, PageHeader, useToast } from '@/app/admin/settings/_shared';
import { AccountSidebar } from '../shared';
import { cn } from '@/lib/utils';

interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  features: string[];
  popular: boolean;
}

interface SubscriptionStatus {
  id: string;
  status: string;
  plan: Plan | null;
  plan_id: string | null;
  trial_start: string | null;
  trial_end: string | null;
  is_expired: boolean;
  days_remaining: number | null;
  current_period_start: string | null;
  current_period_end: string | null;
}

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR');
}

export default function AccountPlansPage() {
  const { toast, show: showToast } = useToast();
  const [plans, setPlans] = React.useState<Plan[]>([]);
  const [subscription, setSubscription] = React.useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [upgrading, setUpgrading] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch('/api/proxy/plans').then((r) => r.json()),
      fetch('/api/proxy/plans/subscriptions/status').then((r) => r.json()),
    ])
      .then(([plansData, subData]) => {
        setPlans(plansData);
        setSubscription(subData);
      })
      .catch(() => showToast('error', 'Erro ao carregar planos'))
      .finally(() => setLoading(false));
  }, []);

  const currentPlanSlug = subscription?.plan?.slug ?? subscription?.status;

  async function handleUpgrade(planId: string) {
    setUpgrading(planId);
    try {
      const res = await fetch('/api/proxy/plans/subscriptions/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: planId }),
      });
      if (!res.ok) throw new Error();
      showToast('success', 'Plano alterado com sucesso!');
      // Refresh
      const subData = await fetch('/api/proxy/plans/subscriptions/status').then((r) => r.json());
      setSubscription(subData);
    } catch {
      showToast('error', 'Erro ao alterar plano');
    } finally {
      setUpgrading(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-text-muted" />
      </div>
    );
  }

  const isTrialing = subscription?.status === 'trial';
  const trialExpired = subscription?.is_expired;
  const planLabel = subscription?.plan?.name ?? (isTrialing ? 'Trial' : subscription?.status ?? 'Nenhum');

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Planos" description="Escolha o plano ideal para seu restaurante." />
      {toast && <Toast type={toast.type} message={toast.message} />}

      {/* Subscription status bar */}
      {subscription && (
        <div className={cn(
          'rounded-xl border p-4 flex items-center justify-between',
          trialExpired ? 'border-red-300 bg-red-50' : isTrialing ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50',
        )}>
          <div className="flex items-center gap-3">
            {trialExpired ? (
              <AlertTriangle className="h-5 w-5 text-red-500" />
            ) : (
              <Check className="h-5 w-5 text-green-500" />
            )}
            <div>
              <p className="text-sm font-semibold text-text-primary">
                {trialExpired
                  ? 'Seu período de teste expirou'
                  : isTrialing
                    ? `Plano atual: Trial · ${subscription.days_remaining} dia(s) restante(s)`
                    : `Plano atual: ${planLabel}`
                }
              </p>
              {trialExpired && (
                <p className="text-xs text-red-600 mt-0.5">
                  Escolha um plano abaixo para continuar usando o sistema.
                </p>
              )}
              {isTrialing && !trialExpired && subscription.trial_end && (
                <p className="text-xs text-blue-600 mt-0.5">
                  Teste grátis até {formatDate(subscription.trial_end)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-8">
        <AccountSidebar active="plans" />
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isActive = currentPlanSlug === plan.slug;
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative bg-surface-card border rounded-radius-xl p-6 shadow-sm flex flex-col',
                  isActive
                    ? 'border-action-primary ring-2 ring-action-primary/20'
                    : plan.popular
                      ? 'border-action-primary/50'
                      : 'border-border-default',
                )}
              >
                {isActive && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-action-primary text-text-on-brand text-[10px] font-black uppercase tracking-wider px-4 py-1 rounded-radius-full">
                    Plano Atual
                  </span>
                )}
                {!isActive && plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-[10px] font-black uppercase tracking-wider px-4 py-1 rounded-radius-full">
                    Popular
                  </span>
                )}
                <div className="mb-6">
                  <h3 className="text-lg font-black text-text-primary">{plan.name}</h3>
                  <p className="text-xs text-text-muted mt-1">{plan.description}</p>
                  <div className="mt-3">
                    <span className="text-3xl font-black text-text-primary">{formatPrice(plan.price_cents)}</span>
                    <span className="text-sm text-text-muted">/mês</span>
                  </div>
                </div>
                <ul className="flex-1 space-y-3 mb-8">
                  {(plan.features as string[]).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-text-secondary">
                      <Check className="h-4 w-4 text-status-success shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  variant={isActive ? 'strong' : 'primary'}
                  className="w-full"
                  disabled={isActive || upgrading === plan.id}
                  onClick={() => handleUpgrade(plan.id)}
                >
                  {upgrading === plan.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isActive ? (
                    'Plano Atual'
                  ) : (
                    'Selecionar Plano'
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
