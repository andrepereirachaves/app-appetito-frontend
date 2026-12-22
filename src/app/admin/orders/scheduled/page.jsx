'use client';

// Rota do menu Pedidos (BDD 22/12/2026: retornava 404). Reusa o quadro
// de pedidos filtrado pelo canal, sem duplicar a tela.
import { OrdersBoard } from '@/components/orders-board';

export default function OrdersChannelPage() {
  return <OrdersBoard channel="scheduled" />;
}
