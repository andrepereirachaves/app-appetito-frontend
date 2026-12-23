'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toast, PageHeader, useToast } from '@/app/admin/settings/_shared';
import { AccountSidebar } from '../shared';

interface Invoice {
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
}

interface BillingStatus {
  provider?: string | null;
  status: string;
  invoices: Invoice[];
}

function formatMoney(amount: number, currency: string) {
  return (amount / 100).toLocaleString('pt-BR', { style: 'currency', currency: currency.toUpperCase() });
}

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

const invoiceStatus: Record<string, string> = {
  draft: 'Rascunho',
  open: 'Em aberto',
  paid: 'Paga',
  uncollectible: 'Não cobrada',
  void: 'Cancelada',
  past_due: 'Em atraso',
};

export default function AccountBillingPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<BillingStatus | null>(null);
  const [error, setError] = useState('');
  const { toast, show } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/proxy/subscriptions/status', { cache: 'no-store' });
      if (response.status === 401) throw new Error('Sua sessão expirou. Entre novamente para consultar as cobranças.');
      if (response.status === 403) throw new Error('Somente o administrador do restaurante pode consultar as cobranças.');
      if (!response.ok) throw new Error('Não foi possível carregar as cobranças do núcleo. Tente novamente.');
      setData(await response.json());
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Erro de conexão ao consultar cobranças.';
      setError(message);
      show('error', message);
    } finally {
      setLoading(false);
    }
  }, [show]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Cobranças da assinatura" description="Consulte as cobranças da assinatura registradas pelo núcleo. A assinatura é cobrada pelo Mercado Pago: cartão recorrente automático ou Pix mensal avulso, sem débito automático no Pix. Para pagar ou renovar, use Planos.">
        <Button type="button" variant="secondary" onClick={() => void load()} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </Button>
      </PageHeader>
      {toast && <Toast type={toast.type} message={toast.message} />}
      <div className="flex gap-8">
        <AccountSidebar active="billing" />
        <section className="min-w-0 flex-1 space-y-4" aria-label="Faturas">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-text-muted" aria-label="Carregando cobranças" /></div>
          ) : error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</p>
          ) : !data?.invoices.length ? (
            <div className="rounded-xl border border-border-default bg-surface-card p-8 text-center text-sm text-text-secondary">O núcleo ainda não registrou faturas para esta assinatura.</div>
          ) : (
            data.invoices.map((invoice) => (
              <article key={invoice.invoice_id ?? invoice.provider_invoice_id ?? invoice.stripe_invoice_id ?? `${invoice.status}-${invoice.amount_due}`} className="flex flex-col gap-4 rounded-xl border border-border-default bg-surface-card p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-bold text-text-primary">{invoiceStatus[invoice.status] ?? 'Status da fatura indisponível'}</h2>
                  <p className="mt-1 text-sm text-text-secondary">Valor: {formatMoney(invoice.amount_due, invoice.currency)}</p>
                  <p className="text-xs text-text-muted">Período: {formatDate(invoice.period_start)} a {formatDate(invoice.period_end)} · Vencimento: {formatDate(invoice.due_at)}</p>
                  {invoice.paid_at && <p className="text-xs text-text-muted">Pago em {formatDate(invoice.paid_at)}</p>}
                </div>
                {invoice.hosted_invoice_url && (
                  <a href={invoice.hosted_invoice_url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-radius-md bg-action-primary px-4 text-sm font-bold text-text-on-brand">
                    Abrir cobrança no Mercado Pago <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
