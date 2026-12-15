"use client";

import * as React from 'react';
import { useEffect, useState, useRef, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Search, Plus, RefreshCw, Clock, Bell, Bike, Phone,
  MessageCircle, Smartphone, Globe, Store,
} from 'lucide-react';
import NewOrderModal from '@/components/ui/new-order-modal';

const SOURCE_CONFIG = {
  whatsapp: { label: 'WhatsApp', icon: <MessageCircle className="h-3 w-3" />, color: 'text-green-700', bg: 'bg-green-100' },
  telegram: { label: 'Telegram', icon: <MessageCircle className="h-3 w-3" />, color: 'text-blue-700', bg: 'bg-blue-100' },
  facebook: { label: 'Facebook', icon: <MessageCircle className="h-3 w-3" />, color: 'text-indigo-700', bg: 'bg-indigo-100' },
  instagram: { label: 'Instagram', icon: <Smartphone className="h-3 w-3" />, color: 'text-pink-700', bg: 'bg-pink-100' },
  ifood: { label: 'iFood', icon: <Globe className="h-3 w-3" />, color: 'text-red-700', bg: 'bg-red-100' },
  uber_eats: { label: 'Uber Eats', icon: <Globe className="h-3 w-3" />, color: 'text-green-700', bg: 'bg-green-100' },
  balcao: { label: 'Balcão', icon: <Store className="h-3 w-3" />, color: 'text-amber-700', bg: 'bg-amber-100' },
  website: { label: 'Site', icon: <Globe className="h-3 w-3" />, color: 'text-gray-700', bg: 'bg-gray-100' },
};

const COLUMN_CONFIG = [
  { status: 'new', label: 'Em análise', color: 'text-white', headerBg: 'bg-red-500', bodyBg: 'bg-red-50' },
  { status: 'preparing', label: 'Em produção', color: 'text-white', headerBg: 'bg-amber-500', bodyBg: 'bg-amber-50' },
  { status: 'ready', label: 'Pronto p/ entrega', color: 'text-white', headerBg: 'bg-green-500', bodyBg: 'bg-green-50' },
  { status: 'out_for_delivery', label: 'Saiu p/ entrega', color: 'text-white', headerBg: 'bg-blue-500', bodyBg: 'bg-blue-50' },
  { status: 'finished', label: 'Finalizados', color: 'text-white', headerBg: 'bg-slate-500', bodyBg: 'bg-slate-50' },
];

const NEXT_STATUS = {
  new: 'preparing',
  preparing: 'ready',
  ready: 'out_for_delivery',
  out_for_delivery: 'delivered',
  delivered: 'finished',
};

const ADVANCE_LABEL = {
  new: 'Aceitar pedido →',
  preparing: 'Marcar Pronto',
  out_for_delivery: 'Confirmar Entrega',
  delivered: 'Finalizar',
};

const POLL_INTERVAL_MS = 30000;

function playNewOrderSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const playBeep = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.4, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    playBeep(880, 0, 0.15);
    playBeep(1100, 0.18, 0.15);
    playBeep(880, 0.36, 0.25);
  } catch (e) {}
}

function OrderCard({ order, status, isNew, onAdvance, onAssignCourier, couriers, assigning }) {
  const formatTime = (isoString) => {
    try { return new Date(isoString).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch { return '--:--'; }
  };
  const formatCurrency = (amount) => Number(amount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <Card className={`p-3 bg-white shadow-sm flex flex-col gap-2 transition-all duration-300 ${isNew ? 'ring-2 ring-red-400 shadow-red-200 shadow-md border-red-200' : 'border-border-subtle'}`}>
      {isNew && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-red-500 animate-pulse">
          <Bell className="h-3 w-3" /> NOVO PEDIDO
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm text-text-primary">Pedido #{order.id.split('-')[0].toUpperCase()}</span>
        <span className="flex items-center gap-1 text-xs text-text-muted">
          <Clock className="h-3 w-3" /> {formatTime(order.created_at)}
        </span>
      </div>
      <div className="text-xs text-text-secondary space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold">{order.type === 'local' ? 'Balcão' : order.type === 'delivery' ? 'Delivery' : 'Retirada'}</span>
          {order.table_id && <span className="text-text-muted">· Mesa {order.table_id}</span>}
          {order.order_source && order.order_source !== 'website' && (
            <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${SOURCE_CONFIG[order.order_source]?.color ?? 'text-gray-700'} ${SOURCE_CONFIG[order.order_source]?.bg ?? 'bg-gray-100'}`}>
              {SOURCE_CONFIG[order.order_source]?.icon} {SOURCE_CONFIG[order.order_source]?.label}
            </span>
          )}
        </div>
        {order.notes && <p className="text-text-muted truncate">📝 {order.notes}</p>}
      </div>
      <ul className="text-xs text-text-secondary space-y-0.5 border-t border-border-subtle pt-2">
        {order.order_items?.map((item, idx) => (
          <li key={idx}>
            <span className="font-medium">{item.quantity}x</span> {item.product_name ?? 'Item'}
            {item.notes && <span className="text-text-muted"> – {item.notes}</span>}
            {item.options && (item.options.size || (item.options.addons && item.options.addons.length > 0)) && (
              <div className="pl-4 mt-0.5 text-[10px] text-text-muted">
                {item.options.size && <div className="font-medium text-text-secondary">Tamanho: {item.options.size}</div>}
                {item.options?.addons?.map((addon, addIdx) => <div key={addIdx}>+ {addon.name}</div>)}
              </div>
            )}
          </li>
        ))}
      </ul>
      {status === 'out_for_delivery' && order.courier && (
        <div className="flex items-center gap-2 text-xs bg-blue-100 text-blue-800 px-2 py-1.5 rounded-radius-md border border-blue-200">
          <Bike className="h-3.5 w-3.5 shrink-0" />
          <span className="font-medium">{order.courier.name}</span>
          <a href={`tel:${order.courier.phone}`} className="ml-auto flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">
            <Phone className="h-3 w-3" /> {order.courier.phone}
          </a>
        </div>
      )}
      {status === 'ready' && order.type === 'delivery' && (
        <div className="pt-1">
          <select
            className="w-full text-xs border border-border-default rounded-radius-md px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-action-primary/30"
            defaultValue=""
            onChange={(e) => { if (e.target.value) onAssignCourier(order.id, e.target.value); }}
            disabled={assigning.has(order.id)}
          >
            <option value="" disabled>{assigning.has(order.id) ? 'Atribuindo...' : 'Selecionar entregador...'}</option>
            {couriers.filter((c) => c.vehicle_type !== '').map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
          </select>
        </div>
      )}
      {status === 'ready' && order.type !== 'delivery' && (
        <button onClick={() => onAdvance(order.id)} className="w-full text-xs font-bold py-2 rounded-radius-md transition-colors bg-green-500 hover:bg-green-600 text-white">Finalizar</button>
      )}
      <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
        <span className="text-sm font-bold text-text-primary">Total: {formatCurrency(order.total)}</span>
      </div>
      {ADVANCE_LABEL[status] && (
        <button onClick={() => onAdvance(order.id)} className={`w-full text-xs font-bold py-2 rounded-radius-md transition-colors ${status === 'new' ? 'bg-red-500 hover:bg-red-600 text-white' : status === 'preparing' ? 'bg-amber-500 hover:bg-amber-600 text-white' : status === 'out_for_delivery' ? 'bg-blue-500 hover:bg-blue-600 text-white' : status === 'delivered' ? 'bg-slate-500 hover:bg-slate-600 text-white' : 'bg-green-500 hover:bg-green-600 text-white'}`}>
          {ADVANCE_LABEL[status]}
        </button>
      )}
    </Card>
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [showNewOrderModal, setShowNewOrderModal] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState(new Set());
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [couriers, setCouriers] = useState([]);
  const [assigning, setAssigning] = useState(new Set());

  const knownIdsRef = useRef(new Set());
  const isFirstFetch = useRef(true);

  const fetchCouriers = useCallback(async () => {
    try {
      const res = await fetch('/api/proxy/delivery/couriers');
      if (res.ok) setCouriers((await res.json()) || []);
    } catch {}
  }, []);

  const fetchOrders = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch('/api/proxy/orders/');
      if (!res.ok) throw new Error('Falha ao buscar pedidos');
      const data = (await res.json()) || [];
      setOrders(data);

      if (!isFirstFetch.current) {
        const incomingIds = new Set(data.map((o) => o.id));
        const freshIds = Array.from(incomingIds).filter((id) => !knownIdsRef.current.has(id));
        if (freshIds.length > 0) {
          playNewOrderSound();
          setHasNewAlert(true);
          setNewOrderIds((prev) => new Set([...Array.from(prev), ...freshIds]));
          setTimeout(() => setHasNewAlert(false), 8000);
          setTimeout(() => {
            setNewOrderIds((prev) => {
              const updated = new Set(Array.from(prev));
              freshIds.forEach((id) => updated.delete(id));
              return updated;
            });
          }, 10000);
        }
      }
      knownIdsRef.current = new Set(Array.from(data.map((o) => o.id)));
      isFirstFetch.current = false;
    } catch {
      setError('Não foi possível carregar os pedidos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchCouriers();
    const interval = setInterval(() => fetchOrders(true), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchOrders, fetchCouriers]);

  const assignCourier = async (orderId, courierId) => {
    setAssigning((prev) => new Set(prev).add(orderId));
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}/courier`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courier_id: courierId }),
      });
      if (!res.ok) throw new Error();
      await advanceOrder(orderId, 'ready');
    } catch {
      fetchOrders(true);
    } finally {
      setAssigning((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  const getNextStatus = (order) => {
    if (order.type !== 'delivery' && order.status === 'ready') return 'finished';
    return NEXT_STATUS[order.status] ?? null;
  };

  const advanceOrder = async (orderId, _currentStatus) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextStatus = getNextStatus(order);
    if (!nextStatus) return;

    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
    try {
      const res = await fetch(`/api/proxy/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error();
    } catch {
      fetchOrders(true);
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId) return;

    const newStatus = destination.droppableId;
    setOrders((prev) => prev.map((o) => (o.id === draggableId ? { ...o, status: newStatus } : o)));

    try {
      const res = await fetch(`/api/proxy/orders/${draggableId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error();
    } catch {
      fetchOrders(true);
    }
  };

  const formatTime = (isoString) => {
    try { return new Date(isoString).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch { return '--:--'; }
  };

  const formatCurrency = (amount) => Number(amount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const getOrdersByStatus = (status) => {
    const todayStr = new Date().toLocaleDateString('pt-BR');
    return orders
      .filter((o) => o.status === status)
      .filter((o) => {
        if (status === 'finished') {
          try {
            const orderDateStr = new Date(o.created_at).toLocaleDateString('pt-BR');
            if (orderDateStr !== todayStr) return false;
          } catch { return false; }
        }
        return true;
      })
      .filter((o) => {
        if (!search) return true;
        const s = search.toLowerCase();
        return o.id.toLowerCase().includes(s) || o.notes?.toLowerCase().includes(s);
      });
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-center gap-3 shrink-0 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente ou número do pedido"
            className="w-full pl-10 pr-4 py-2 text-sm border border-border-default rounded-radius-md bg-surface-card focus:outline-none focus:ring-2 focus:ring-action-primary/30"
          />
        </div>
        {hasNewAlert && (
          <div className="flex items-center gap-2 bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-radius-full shadow-md animate-bounce">
            <Bell className="h-3.5 w-3.5" /> Novo pedido!
          </div>
        )}
        <Button variant="secondary" size="sm" onClick={() => fetchOrders()} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> {loading ? 'Atualizando...' : 'Atualizar'}
        </Button>
        <Button variant="primary" size="sm" className="gap-2" onClick={() => setShowNewOrderModal(true)}>
          <Plus className="h-4 w-4" /> Novo pedido
        </Button>
      </div>
      <p className="text-xs text-text-muted shrink-0 -mt-2">
        ↻ Atualização automática a cada {POLL_INTERVAL_MS / 1000}s • som ativado ao receber novos pedidos
      </p>
      {error && <div className="text-center py-4 text-status-error text-sm font-medium">{error}</div>}
      {showNewOrderModal && <NewOrderModal onClose={() => setShowNewOrderModal(false)} onOrderCreated={() => { setShowNewOrderModal(false); fetchOrders(); }} />}

      <div className="flex-1 min-h-0 overflow-x-auto">
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="grid grid-cols-4 gap-3 h-full min-w-[900px]">
            {COLUMN_CONFIG.map(({ status, label, color, headerBg, bodyBg }) => {
              const cols = getOrdersByStatus(status);
              return (
                <div key={status} className="flex flex-col rounded-radius-xl overflow-hidden border border-border-subtle shadow-sm">
                  <div className={`${headerBg} ${color} flex items-center justify-between px-4 py-3 shrink-0`}>
                    <span className="font-bold text-sm">{label}</span>
                    <span className="text-xs font-bold bg-white/20 rounded-radius-full w-6 h-6 flex items-center justify-center">{cols.length}</span>
                  </div>
                  <Droppable droppableId={status}>
                    {(provided, snapshot) => (
                      <div 
                        {...provided.droppableProps} 
                        ref={provided.innerRef} 
                        className={`${bodyBg} flex-1 p-3 space-y-3 overflow-y-auto transition-colors ${snapshot.isDraggingOver ? 'bg-opacity-80 ring-2 ring-inset ring-action-primary/20' : ''}`}
                      >
                        {cols.length === 0 ? (
                          <div className="h-32 flex flex-col items-center justify-center text-xs text-text-muted text-center px-4">
                            <p className="font-medium">Nenhum pedido no momento.</p>
                            <p>Receba pedidos e visualize-os aqui.</p>
                          </div>
                        ) : (
                          cols.map((order, index) => (
                            <Draggable key={order.id} draggableId={order.id} index={index}>
                              {(provided) => (
                                <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                                  <OrderCard 
                                    order={order} 
                                    status={status} 
                                    isNew={newOrderIds.has(order.id)} 
                                    onAdvance={(id) => advanceOrder(id, status)} 
                                    onAssignCourier={assignCourier} 
                                    couriers={couriers} 
                                    assigning={assigning} 
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))
                        )}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      </div>
    </div>
  );
}
