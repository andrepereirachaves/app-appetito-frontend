'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, TrendingUp, ShoppingBag, Receipt } from 'lucide-react';
import {
  PageHeader,
  SectionCard,
  InfoCard,
  LoadErrorBanner,
} from '@/app/admin/settings/_shared';

// BDD 22/12/2026 (honestidade): esta tela inventava tempo de preparo,
// conversão, horário de pico, categoria/produto mais vendidos, período
// fixo e tendências (+12% etc.) a partir de só dois campos reais.
// Agora mostra apenas o que o servidor devolve em
// GET /finance/summary; indicador sem fonte aparece como
// indisponível, nunca com número fictício.

interface FinanceSummary {
  total_orders?: number;
  total_revenue?: number;
  avg_ticket?: number;
}

export default function PerformancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch('/api/proxy/finance/summary?period=month');
        if (!res.ok) throw new Error('Falha ao carregar');
        const data = await res.json();
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('Resposta inesperada do servidor');
        }
        setSummary(data);
      } catch {
        setSummary(null);
        setLoadError(
          'Não foi possível carregar os indicadores do servidor. Os valores abaixo aparecem como “—”, sem números inventados.',
        );
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const formatMoney = (v: number) =>
    Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (loading)
    return (
      <div className="flex h-full items-center justify-center py-space-20">
        <Loader2 className="h-8 w-8 animate-spin text-action-primary" />
      </div>
    );

  const kpis = [
    {
      label: 'Pedidos no Mês',
      value:
        summary && typeof summary.total_orders === 'number'
          ? String(summary.total_orders)
          : '—',
      icon: ShoppingBag,
    },
    {
      label: 'Receita no Mês',
      value:
        summary && typeof summary.total_revenue === 'number'
          ? formatMoney(summary.total_revenue)
          : '—',
      icon: TrendingUp,
    },
    {
      label: 'Ticket Médio no Mês',
      value:
        summary && typeof summary.avg_ticket === 'number'
          ? formatMoney(summary.avg_ticket)
          : '—',
      icon: Receipt,
    },
  ];

  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader
        title="Meu Desempenho"
        description="Indicadores do mês calculados pelo servidor a partir dos pedidos registrados."
      />

      {loadError && (
        <LoadErrorBanner message={loadError} onRetry={() => window.location.reload()} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-surface-card border border-border-default rounded-radius-xl p-5 shadow-sm hover:shadow-card-hover transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-text-muted uppercase tracking-wider">
                {kpi.label}
              </p>
              <kpi.icon className="h-5 w-5 text-action-primary/60" />
            </div>
            <p className="text-2xl font-black text-text-primary">{kpi.value}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Indicadores ainda não disponíveis"
        icon={TrendingUp}
        description="Tempo de preparo/entrega, conversão, horário de pico, clientes recorrentes e produtos mais vendidos ainda não são calculados pelo servidor, por isso não são exibidos aqui."
      >
        <p className="text-sm text-text-secondary">
          Quando o núcleo passar a calcular esses indicadores a partir dos pedidos reais, eles
          aparecem nesta tela. Até lá, nenhum número estimado é mostrado como se fosse dado do
          seu restaurante.
        </p>
      </SectionCard>

      <InfoCard icon={TrendingUp}>
        Os indicadores acima vêm do resumo financeiro do servidor para o mês corrente. O
        detalhamento por período fica em Financeiro e Relatórios.
      </InfoCard>
    </div>
  );
}
