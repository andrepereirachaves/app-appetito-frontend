'use client';

import React, { useEffect, useState } from 'react';
import { FileText, ExternalLink } from 'lucide-react';
import { Toast, PageHeader, useToast, SectionCard } from '@/app/admin/settings/_shared';
import { AccountSidebar } from '../shared';
import { cn } from '@/lib/utils';

// Faturas reais da assinatura: GET /subscriptions/status devolve
// invoices[] do núcleo (subscription_invoices). Sem mock e sem valor
// inventado: vazio e erro são mostrados como são.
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

const STATUS_LABEL: Record<string, string> = {
  paid: 'Pago',
  open: 'Em aberto',
  past_due: 'Vencida',
  draft: 'Rascunho',
  void: 'Cancelada',
  uncollectible: 'Incobrável',
  unverified: 'Não verificada',
};

function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: (currency || 'brl').toUpperCase(),
    }).format((cents || 0) / 100);
  } catch {
    return `R$ ${((cents || 0) / 100).toFixed(2)}`;
  }
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
}

function invoiceKey(inv: Invoice): string {
  return inv.invoice_id ?? inv.provider_invoice_id ?? inv.stripe_invoice_id ?? `${inv.status}-${inv.amount_due}`;
}

function reference(inv: Invoice): string {
  const base = inv.period_start || inv.paid_at || inv.due_at;
  if (!base) return invoiceKey(inv);
  const date = new Date(base);
  if (Number.isNaN(date.getTime())) return invoiceKey(inv);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export default function AccountInvoicesPage() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/proxy/subscriptions/status', { cache: 'no-store' });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        if (!cancelled) setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
      } catch {
        if (!cancelled) {
          setError('Não foi possível carregar as faturas agora. Tente de novo em instantes.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader title="Fatura" description="Histórico de cobranças da sua assinatura pelo Mercado Pago: cartão recorrente automático ou Pix mensal avulso, sem débito automático no Pix." />
      {toast && <Toast type={toast.type} message={toast.message} />}
      <div className="flex gap-8">
        <AccountSidebar active="invoices" />
        <div className="flex-1 max-w-3xl">
          <SectionCard title="Faturas" icon={FileText}>
            {error ? (
              <p className="py-6 text-sm text-status-error">{error}</p>
            ) : invoices === null ? (
              <p className="py-6 text-sm text-text-secondary">Carregando faturas…</p>
            ) : invoices.length === 0 ? (
              <p className="py-6 text-sm text-text-secondary">
                Nenhuma fatura ainda. Quando a assinatura gerar a primeira cobrança, ela aparece
                aqui.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs font-bold text-text-muted uppercase tracking-wider">
                      <th className="text-left py-3 px-2">Referência</th>
                      <th className="text-left py-3 px-2">Vencimento</th>
                      <th className="text-left py-3 px-2">Pagamento</th>
                      <th className="text-right py-3 px-2">Valor</th>
                      <th className="text-center py-3 px-2">Status</th>
                      <th className="text-right py-3 px-2">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {invoices.map((inv) => (
                      <tr key={invoiceKey(inv)} className="hover:bg-surface-subtle transition-colors">
                        <td className="py-3 px-2 font-medium text-text-primary">{reference(inv)}</td>
                        <td className="py-3 px-2 text-text-secondary">{formatDate(inv.due_at)}</td>
                        <td className="py-3 px-2 text-text-secondary">{formatDate(inv.paid_at)}</td>
                        <td className="py-3 px-2 text-right font-semibold text-text-primary">
                          {formatMoney(inv.amount_paid || inv.amount_due, inv.currency)}
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span
                            className={cn(
                              'text-[10px] font-bold px-2 py-0.5 rounded-radius-full',
                              inv.status === 'paid'
                                ? 'bg-status-success/10 text-status-success'
                                : 'bg-status-error/10 text-status-error',
                            )}
                          >
                            {STATUS_LABEL[inv.status] || inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right">
                          {inv.hosted_invoice_url ? (
                            <a
                              href={inv.hosted_invoice_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-text-secondary hover:text-action-primary transition-colors"
                              aria-label="Abrir cobrança da assinatura no Mercado Pago"
                            >
                              <ExternalLink className="h-4 w-4" />
                              Fatura
                            </a>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
