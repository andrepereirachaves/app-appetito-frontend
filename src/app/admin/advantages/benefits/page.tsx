'use client';

import React from 'react';
import Link from 'next/link';
import {
  Award,
  Gift,
  Zap,
  Headphones,
  Cloud,
  Shield,
  Smartphone,
  BarChart,
  Bot,
} from 'lucide-react';
import { PageHeader, SectionCard, InfoCard } from '@/app/admin/settings/_shared';

const BENEFITS = [
  {
    icon: Cloud,
    title: 'Painel na Nuvem',
    desc: 'Acesse o painel pelo navegador. Desktop e totem rodam localmente no restaurante e sincronizam com o núcleo.',
  },
  {
    icon: Smartphone,
    title: 'Cardápio Digital',
    desc: 'Cardápio online com link próprio. Clientes acessam pelo celular e fazem pedidos sem precisar de app.',
  },
  {
    icon: Bot,
    title: 'Robô de Atendimento IA',
    desc: 'Atendimento automatizado no WhatsApp (em implantação): responde com base no seu cardápio real.',
  },
  {
    icon: Zap,
    title: 'PDV no Painel',
    desc: 'Frente de caixa no painel para registrar vendas do balcão e do salão.',
  },
  {
    icon: Headphones,
    title: 'Suporte de Configuração',
    desc: 'Ajuda para tirar dúvidas de configuração e uso do painel.',
  },
  {
    icon: BarChart,
    title: 'Relatórios de Vendas',
    desc: 'Acompanhe vendas e ticket médio a partir dos pedidos registrados no sistema.',
  },
  {
    icon: Shield,
    title: 'Segurança de Dados',
    desc: 'Acesso com login protegido e dados do restaurante separados por conta.',
  },
  {
    icon: Gift,
    title: 'Atualizações Constantes',
    desc: 'O Appetito evolui com base no feedback dos restaurantes.',
  },
];

export default function BenefitsPage() {
  return (
    <div className="flex flex-col gap-space-8 pb-space-12 max-w-5xl animate-in fade-in duration-500">
      <PageHeader
        title="Vantagens Appétito"
        description="O que o Appétito oferece hoje para o seu restaurante."
      />

      {/* Benefits Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {BENEFITS.map((b) => (
          <div
            key={b.title}
            className="bg-surface-card border border-border-default rounded-radius-xl p-5 shadow-sm hover:shadow-card-hover transition-all hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-radius-lg bg-action-primary/10 text-action-primary w-fit mb-4">
              <b.icon className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-text-primary mb-1">{b.title}</h3>
            <p className="text-xs text-text-secondary leading-relaxed">{b.desc}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Planos e assinatura"
        icon={Award}
        description="Preços e condições vigentes ficam na tela de Planos, consultados direto no servidor."
      >
        <p className="text-sm text-text-secondary">
          A assinatura é cobrada pelo Mercado Pago: cartão recorrente automático ou Pix mensal
          avulso, sem débito automático no Pix (você gera e paga a cobrança todo mês, com
          tolerância de 7 dias após o vencimento). Consulte os planos
          disponíveis e o status da sua assinatura em{' '}
          <Link href="/admin/settings/account/plans" className="font-bold text-action-primary underline underline-offset-2">
            Configurações → Conta → Planos
          </Link>
          .
        </p>
      </SectionCard>

      <InfoCard icon={Award}>
        Sem comissão por pedido. O status e as faturas da assinatura aparecem em Planos e Fatura, sempre a partir dos dados do servidor.
      </InfoCard>
    </div>
  );
}
