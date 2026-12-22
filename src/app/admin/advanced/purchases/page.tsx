'use client';

import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { PageHeader, SectionCard, InfoCard } from '@/app/admin/settings/_shared';

// BDD 22/12/2026 (honestidade): esta tela exibia compras fictícias
// fixas no código (fornecedores, valores e totais inventados) como se
// fossem do restaurante, sem chamar API alguma. O núcleo ainda não
// tem endpoint de compras/estoque, então a tela declara isso em vez
// de mostrar dado de exemplo como real. Quando o endpoint existir,
// listar aqui somente o que o servidor devolver.

export default function PurchasesPage() {
  return (
    <div className="flex flex-col gap-space-8 pb-space-12 animate-in fade-in duration-500">
      <PageHeader
        title="Compras"
        description="Controle de compras e insumos do seu restaurante."
      />

      <SectionCard title="Histórico de Compras" icon={ShoppingCart}>
        <div className="flex flex-col items-center py-12 text-text-muted gap-2">
          <ShoppingCart className="h-8 w-8 opacity-50" />
          <p className="text-sm font-bold text-text-secondary">
            Controle de compras em breve
          </p>
          <p className="text-sm text-center max-w-md">
            Ainda não há registro de compras no servidor, por isso nenhum histórico, fornecedor
            ou total é exibido aqui. Quando o módulo estiver disponível, suas compras reais
            aparecem nesta tela.
          </p>
        </div>
      </SectionCard>

      <InfoCard icon={ShoppingCart}>
        Nenhum dado de exemplo é mostrado como se fosse do seu restaurante.
      </InfoCard>
    </div>
  );
}
