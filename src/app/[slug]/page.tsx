'use client';

import * as React from 'react';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Product } from '@/components/ui/product-card';
import { ProductOptions, CartItem } from '@/types/order';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  ChevronRight,
  Store,
  Clock,
  Tag,
  Sparkles,
  MapPin,
  Phone,
  Share2,
  ChevronLeft,
} from 'lucide-react';
import ChatWidget from '@/components/chat-widget';
import ProductOptionsModal from '@/components/ui/product-options-modal';

// ─── Types ────────────────────────────────────────────────────────────────────

type Category = {
  id: string;
  name: string;
  description: string | null;
  order: number;
};

type BusinessHours = Record<string, { open: string; close: string }>;

type DeliveryRegion = {
  name: string;
  fee_cents: number;
  min_order_cents?: number;
};

type RestaurantConfig = {
  whatsapp?: string;
  logo_url?: string;
  cover_url?: string;
  accent_color?: string;
  business_hours?: BusinessHours;
  promo_banner?: { text: string; active: boolean };
  min_order_cents?: number;
  delivery_regions?: DeliveryRegion[];
  description?: string;
  footer_text?: string;
  phone?: string;
};

type Restaurant = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  config_json: RestaurantConfig | null;
};

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function isOpen(business_hours?: BusinessHours | null): boolean | null {
  if (!business_hours) return null;
  const now = new Date();
  const dayKey = DAYS[now.getDay()];
  const dayHours = business_hours[dayKey];
  if (!dayHours) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  const [openH, openM] = (dayHours.open ?? '00:00').split(':').map(Number);
  const [closeH, closeM] = (dayHours.close ?? '23:59').split(':').map(Number);
  const openMin = openH * 60 + openM;
  const closeMin = closeH * 60 + closeM;
  return current >= openMin && current < closeMin;
}

// ─── Cart Drawer ───────────────────────────────────────────────────────────────

function CartDrawer({
  items,
  open,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onCheckout,
  slug: _slug,
}: {
  items: CartItem[];
  open: boolean;
  onClose: () => void;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  slug: string;
}) {
  const total = items.reduce((acc, i) => acc + (i.total_price || i.unit_price * i.quantity), 0);
  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Drawer */}
      <aside
        className={`fixed top-0 right-0 h-full w-full max-w-[400px] bg-surface-card z-50 flex flex-col transition-transform duration-300 ease-out shadow-2xl ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle bg-surface-card">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-5 w-5 text-action-primary" />
            <span className="font-bold text-lg text-text-primary">Carrinho</span>
            {totalItems > 0 && (
              <span className="bg-action-primary text-white text-xs font-bold rounded-full h-5 min-w-[20px] flex items-center justify-center px-1.5">
                {totalItems}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="h-9 w-9 flex items-center justify-center rounded-full text-text-muted hover:text-text-primary hover:bg-surface-subtle transition-all"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-text-muted py-12">
              <div className="h-16 w-16 rounded-full bg-surface-subtle flex items-center justify-center">
                <ShoppingCart className="h-7 w-7 opacity-40" />
              </div>
              <p className="text-sm font-medium">Seu carrinho está vazio</p>
            </div>
          ) : (
            items.map((item: CartItem) => (
              <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-subtle/50">
                {/* Image */}
                <div className="h-14 w-14 rounded-lg bg-surface-subtle shrink-0 overflow-hidden">
                  {item.product.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.product.image_url} alt={item.product.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Store className="h-5 w-5 text-text-muted opacity-40" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-text-primary truncate">{item.product.name}</p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {(item.unit_price / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} cada
                  </p>
                </div>

                {/* Qty controls */}
                <div className="flex items-center gap-2 shrink-0">
                  {item.quantity === 1 ? (
                    <button onClick={() => onRemove(item.id)} className="h-7 w-7 flex items-center justify-center rounded-full text-status-error hover:bg-status-error/10 transition">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button onClick={() => onDecrement(item.id)} className="h-7 w-7 flex items-center justify-center rounded-full border border-border-default text-text-secondary hover:bg-surface-subtle transition">
                      <Minus className="h-3 w-3" />
                    </button>
                  )}
                  <span className="w-6 text-center text-sm font-bold text-text-primary">{item.quantity}</span>
                  <button onClick={() => onIncrement(item.id)} className="h-7 w-7 flex items-center justify-center rounded-full bg-action-primary text-white hover:bg-action-primary-hover transition">
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-5 py-4 border-t border-border-subtle space-y-3 bg-surface-card">
            <div className="flex justify-between text-base font-bold text-text-primary">
              <span>Total</span>
              <span className="text-action-primary">
                {(total / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            </div>
            <button
              onClick={onCheckout}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-action-strong py-3.5 text-sm font-bold text-white shadow-lg hover:bg-action-strong-hover active:scale-[0.98] transition-all"
            >
              Finalizar Pedido
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

// ─── Price Display ─────────────────────────────────────────────────────────────

function PriceDisplay({ product, size = 'md' }: { product: Product; size?: 'sm' | 'md' }) {
  const hasPromo = product.promotional_price_cents != null && product.promotional_price_cents > 0;
  const finalPrice = hasPromo ? product.promotional_price_cents! : product.price_cents;
  return (
    <div className="flex items-baseline gap-1.5 mt-1.5">
      {hasPromo && (
        <span className="text-xs text-text-muted line-through">
          {(product.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
        </span>
      )}
      <span className={`font-bold ${hasPromo ? 'text-status-error' : 'text-action-primary'} ${size === 'sm' ? 'text-sm' : 'text-base'}`}>
        {(finalPrice / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </span>
    </div>
  );
}

// ─── Product Row ───────────────────────────────────────────────────────────────

function ProductRow({ product, onAdd }: { product: Product; onAdd: (p: Product) => void }) {
  const outOfStock = product.is_out_of_stock === true;
  const hasPromo = product.promotional_price_cents != null && product.promotional_price_cents > 0;

  return (
    <div
      className={`flex gap-3 sm:gap-4 rounded-xl bg-surface-card border transition-all duration-200 overflow-hidden ${
        outOfStock
          ? 'opacity-50 border-border-subtle'
          : 'border-border-default hover:border-action-primary/40 hover:shadow-md cursor-pointer'
      }`}
      onClick={outOfStock ? undefined : () => onAdd(product)}
    >
      {/* Image */}
      <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 bg-surface-subtle">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-surface-subtle to-surface-section">
            <Store className="h-8 w-8 text-text-muted/30" />
          </div>
        )}
        {hasPromo && !outOfStock && (
          <span className="absolute top-2 left-2 bg-status-error text-white text-[10px] font-bold uppercase px-2 py-0.5 rounded shadow-sm">
            Promo
          </span>
        )}
        {outOfStock && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white text-[11px] font-bold uppercase bg-black/60 px-3 py-1 rounded">
              Esgotado
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 py-3 pr-3 flex flex-col justify-between">
        <div>
          <h3 className="font-semibold text-text-primary text-[15px] leading-snug line-clamp-1">
            {product.name}
          </h3>
          {product.description && (
            <p className="text-[13px] text-text-muted mt-1 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>
        <div className="flex items-end justify-between mt-2">
          <PriceDisplay product={product} />
          {!outOfStock && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAdd(product);
              }}
              className="shrink-0 h-9 w-9 flex items-center justify-center rounded-lg bg-action-primary text-white hover:bg-action-primary-hover active:scale-90 transition-all shadow-sm"
              aria-label={`Adicionar ${product.name}`}
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Featured Product Card ─────────────────────────────────────────────────────

function FeaturedCard({ product, onClick }: { product: Product; onClick: () => void }) {
  const hasPromo = product.promotional_price_cents != null && product.promotional_price_cents > 0;

  return (
    <div
      onClick={onClick}
      className="shrink-0 w-[150px] sm:w-[170px] rounded-xl border border-border-default bg-surface-card overflow-hidden cursor-pointer hover:shadow-lg hover:border-action-primary/30 transition-all duration-200 snap-start"
    >
      <div className="h-28 sm:h-32 w-full bg-surface-subtle relative overflow-hidden">
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface-subtle to-surface-section">
            <Store className="h-8 w-8 text-text-muted/30" />
          </div>
        )}
        {(product.orders_count ?? 0) > 10 && (
          <span className="absolute top-2 right-2 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-sm">
            #{product.orders_count}
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="text-[13px] font-semibold text-text-primary leading-tight line-clamp-2 min-h-[36px]">
          {product.name}
        </p>
        <PriceDisplay product={product} size="sm" />
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function CatalogPage({ params }: { params: { slug: string } }) {
  const router = useRouter();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const categoryRefs = useRef<Record<string, HTMLElement | null>>({});
  const pillsRef = useRef<HTMLDivElement>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem(`cart-${params.slug}`);
    if (saved) {
      try {
        setCart(JSON.parse(saved));
      } catch {
        /* empty */
      }
    }

    async function fetchCatalog() {
      try {
        const res = await fetch(`/api/catalog/${params.slug}`);

        if (!res.ok) {
          setError(
            res.status === 404 ? 'Restaurante não encontrado.' : 'Erro ao carregar cardápio.',
          );
          return;
        }

        const data = await res.json();
        setRestaurant(data.restaurant);
        setCategories(data.categories ?? []);
        setProducts(
          (data.products ?? []).map(
            (p: {
              id: string;
              name: string;
              description?: string | null;
              price: number;
              promotional_price_cents?: number | null;
              is_out_of_stock?: boolean;
              orders_count?: number;
              image_url?: string | null;
              category_id: string;
              product_type?: 'standard' | 'pizza' | 'variable';
              pizza_category_id?: string | null;
              fractional_pricing_strategy?: string | null;
              sizes?: { id: string; name: string; price: number; max_flavors: number }[];
            }) => ({
              id: p.id,
              name: p.name,
              description: p.description ?? null,
              price_cents: Math.round((p.price as number) * 100),
              promotional_price_cents: p.promotional_price_cents ?? null,
              is_out_of_stock: p.is_out_of_stock ?? false,
              orders_count: p.orders_count ?? 0,
              image_url: p.image_url ?? null,
              category_id: p.category_id,
              product_type: p.product_type ?? 'standard',
              pizza_category_id: p.pizza_category_id ?? null,
              fractional_pricing_strategy: p.fractional_pricing_strategy ?? null,
              sizes: (p.sizes ?? []).map((s: { id: string; size_name?: string; name?: string; price: number; max_flavors: number }) => ({
                id: s.id,
                name: s.name || s.size_name || '',
                price: s.price,
                max_flavors: s.max_flavors,
              })),
            }),
          ),
        );
      } catch {
        setError('Erro de conexão ao servidor.');
      } finally {
        setLoading(false);
      }
    }

    fetchCatalog();
  }, [params.slug]);

  // Persist cart
  useEffect(() => {
    if (!loading) {
      localStorage.setItem(`cart-${params.slug}`, JSON.stringify(cart));
    }
  }, [cart, loading, params.slug]);

  // ── Abandoned Cart Detection ─────────────────────────────────────────────
  useEffect(() => {
    if (loading) return;
    if (cart.length === 0) {
      localStorage.removeItem(`abandoned-cart-${params.slug}`);
      return;
    }
    const timer = setTimeout(() => {
      localStorage.setItem(`abandoned-cart-${params.slug}`, 'true');
    }, 5 * 60 * 1000);
    return () => clearTimeout(timer);
  }, [cart, params.slug, loading]);

  // ── Cart operations ────────────────────────────────────────────────────────
  const handleAddToCartModal = (
    product: Product,
    quantity: number,
    options: ProductOptions | null,
  ) => {
    setCart((prev) => {
      const optionsHash = JSON.stringify(options || {});
      const cartItemId = `${product.id}-${optionsHash}`;

      const existing = prev.find((item) => item.id === cartItemId);
      if (existing) {
        return prev.map((item) =>
          item.id === cartItemId
            ? {
                ...item,
                quantity: item.quantity + quantity,
                total_price: item.unit_price * (item.quantity + quantity),
              }
            : item,
        );
      }
      const unitPrice = options?.size
        ? (product.sizes?.find((s) => s.name === options.size)?.price ?? product.price_cents)
        : product.price_cents;
      return [
        ...prev,
        {
          id: cartItemId,
          product,
          quantity,
          options: options || null,
          unit_price: unitPrice,
          total_price: unitPrice * quantity,
        },
      ];
    });
    setSelectedProduct(null);
    setDrawerOpen(true);
  };

  const increment = useCallback((id: string) => {
    setCart((prev: CartItem[]) =>
      prev.map((i: CartItem) => (i.id === id ? { ...i, quantity: i.quantity + 1 } : i)),
    );
  }, []);

  const decrement = useCallback((id: string) => {
    setCart((prev: CartItem[]) =>
      prev
        .map((i: CartItem) => (i.id === id ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i: CartItem) => i.quantity > 0),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setCart((prev: CartItem[]) => prev.filter((i: CartItem) => i.id !== id));
  }, []);

  const totalItems = cart.reduce((a: number, i: CartItem) => a + i.quantity, 0);
  const totalCents = cart.reduce((a: number, i: CartItem) => a + i.unit_price * i.quantity, 0);

  // ── Filter products ────────────────────────────────────────────────────────
  const filteredProducts = products.filter((p: Product) => {
    const matchQuery =
      !query ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description?.toLowerCase().includes(query.toLowerCase());
    const matchCat = activeCat === 'all' || p.category_id === activeCat;
    return matchQuery && matchCat;
  });

  // ── Scroll to category ─────────────────────────────────────────────────────
  function scrollToCategory(catId: string) {
    setActiveCat(catId);
    setQuery('');
    if (catId === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = categoryRefs.current[catId];
    if (el) {
      const offset = 130;
      const top = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }

  // ── Checkout ────────────────────────────────────────────────────────────────
  function goToCheckout() {
    setDrawerOpen(false);
    router.push(`/${params.slug}/checkout`);
  }

  // ── Loading State ───────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-page">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-[3px] border-action-primary/20 border-t-action-primary animate-spin" />
          <p className="text-sm text-text-muted">Carregando cardápio...</p>
        </div>
      </div>
    );
  }

  // ── Error State ─────────────────────────────────────────────────────────────
  if (error || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-page px-4">
        <div className="text-center space-y-3 max-w-xs">
          <div className="h-14 w-14 rounded-full bg-surface-subtle flex items-center justify-center mx-auto">
            <Store className="h-7 w-7 text-text-muted/40" />
          </div>
          <p className="font-semibold text-text-primary">{error || 'Restaurante não encontrado'}</p>
        </div>
      </div>
    );
  }

  // ── Derived data ────────────────────────────────────────────────────────────
  const visibleCategories = categories.filter((cat) =>
    filteredProducts.some((p) => p.category_id === cat.id),
  );

  const cfg = restaurant.config_json || {};
  const accentColor = cfg.accent_color || '#F97316';
  const openStatus = isOpen(cfg.business_hours);
  // Backend roda em Docker e monta URLs do storage com host.docker.internal,
  // que o browser do host não resolve. Trocar pela porta mapeada local.
  const logoUrl = (cfg.logo_url || 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&q=80&w=200&h=200').replace('host.docker.internal', 'localhost');
  const coverUrl = (cfg.cover_url || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80&w=1200&h=400').replace('host.docker.internal', 'localhost');

  const mostOrdered = products
    .filter((p) => !p.is_out_of_stock)
    .sort((a, b) => (b.orders_count ?? 0) - (a.orders_count ?? 0))
    .slice(0, 6);

  const promoProducts = products.filter(
    (p) => p.promotional_price_cents != null && p.promotional_price_cents > 0 && !p.is_out_of_stock,
  );

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-surface-page">
      {/* ═══════════════════════════════════════════════════════════════════════
          HEADER / HERO
      ═══════════════════════════════════════════════════════════════════════ */}
      <header className="relative bg-surface-card">
        {/* Cover image */}
        <div className="relative h-56 sm:h-64 md:h-72 w-full overflow-hidden bg-surface-subtle">
          <img
            src={coverUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/70" />

          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10">
            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: restaurant.name, url: window.location.href });
                }
              }}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white/90 backdrop-blur-sm shadow-md text-text-secondary hover:bg-white transition"
              aria-label="Compartilhar"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setDrawerOpen(true)}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white/90 backdrop-blur-sm shadow-md text-text-secondary hover:bg-white transition relative"
              aria-label="Abrir carrinho"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-action-strong text-white text-[10px] font-bold rounded-full h-5 min-w-[20px] flex items-center justify-center px-1 shadow">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Restaurant info card */}
        <div className="px-4 -mt-16 relative z-10">
          <div className="bg-surface-card rounded-2xl shadow-lg border border-white/20 p-4">
            <div className="flex items-center gap-3">
              {/* Logo */}
              <div className="h-[68px] w-[68px] rounded-2xl border-2 border-white bg-surface-subtle shadow-lg overflow-hidden shrink-0">
                <img
                  src={logoUrl}
                  alt={restaurant.name}
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
              {/* Name + status */}
              <div className="flex-1 min-w-0">
                <h1 className="font-extrabold text-lg sm:text-xl text-text-primary leading-tight drop-shadow-sm">
                  {restaurant.name}
                </h1>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {openStatus === null ? (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted bg-surface-subtle px-2 py-0.5 rounded">
                      Verifique horário
                    </span>
                  ) : openStatus ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-status-success bg-status-success/10 px-2 py-0.5 rounded">
                      <span className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
                      Aberto
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-status-error bg-status-error/10 px-2 py-0.5 rounded">
                      <span className="w-1.5 h-1.5 rounded-full bg-status-error" />
                      Fechado
                    </span>
                  )}
                  <span className="text-[11px] text-text-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Delivery e Retirada
                  </span>
                </div>
              </div>
            </div>

            {/* Description */}
            {cfg.description && (
              <p className="text-[13px] text-text-muted mt-3 line-clamp-2 leading-relaxed">
                {cfg.description}
              </p>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="px-4 pt-4 pb-6 max-w-2xl mx-auto">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar no cardapio..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveCat('all');
              }}
              className="w-full bg-surface-subtle placeholder:text-text-muted text-text-primary rounded-full pl-10 pr-9 py-2.5 text-sm border border-transparent focus:border-border-focus focus:bg-white focus:shadow-sm focus:outline-none transition-all"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 flex items-center justify-center rounded-full text-text-muted hover:text-text-primary hover:bg-surface-section transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════════════
          CATEGORY PILLS
      ═══════════════════════════════════════════════════════════════════════ */}
      {!query && (
        <nav
          ref={pillsRef}
          className="sticky top-0 z-20 bg-surface-card border-b border-border-subtle overflow-x-auto flex gap-2 px-4 py-3 scrollbar-none"
          style={{ scrollbarWidth: 'none' }}
        >
          <button
            onClick={() => scrollToCategory('all')}
            className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-all ${
              activeCat === 'all'
                ? 'bg-action-primary text-white shadow-sm'
                : 'bg-surface-subtle text-text-secondary hover:bg-surface-section'
            }`}
          >
            Todos
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => scrollToCategory(cat.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-all ${
                activeCat === cat.id
                  ? 'bg-action-primary text-white shadow-sm'
                  : 'bg-surface-subtle text-text-secondary hover:bg-surface-section'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </nav>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          PROMO BANNER
      ═══════════════════════════════════════════════════════════════════════ */}
      {cfg.promo_banner?.active && cfg.promo_banner.text && (
        <div className="max-w-2xl mx-auto px-4 pt-4">
          <div
            className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-white shadow-md flex items-center justify-center gap-2"
            style={{ backgroundColor: accentColor }}
          >
            <Sparkles className="h-4 w-4" />
            {cfg.promo_banner.text}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          FEATURED SECTIONS
      ═══════════════════════════════════════════════════════════════════════ */}
      {!query && (
        <div className="max-w-2xl mx-auto px-4 pt-5 space-y-6">
          {/* Mais Pedidos */}
          {mostOrdered.length >= 3 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h2 className="text-base font-bold text-text-primary">Mais pedidos</h2>
              </div>
              <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 snap-x snap-mandatory">
                {mostOrdered.map((prod) => (
                  <FeaturedCard key={prod.id} product={prod} onClick={() => setSelectedProduct(prod)} />
                ))}
              </div>
            </section>
          )}

          {/* Promoções */}
          {promoProducts.length >= 2 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Tag className="h-4 w-4 text-status-error" />
                <h2 className="text-base font-bold text-text-primary">Promocoes</h2>
              </div>
              <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 snap-x snap-mandatory">
                {promoProducts.map((prod) => (
                  <FeaturedCard key={prod.id} product={prod} onClick={() => setSelectedProduct(prod)} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          PRODUCT LIST
      ═══════════════════════════════════════════════════════════════════════ */}
      <main className="max-w-2xl mx-auto px-4 py-6 pb-28 space-y-6">
        {filteredProducts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Search className="h-10 w-10 text-text-muted/30" />
            <p className="text-sm text-text-muted text-center">
              {query ? `Nenhum resultado para "${query}"` : 'Nenhum produto disponivel'}
            </p>
            {query && (
              <button onClick={() => setQuery('')} className="text-xs text-action-primary font-semibold">
                Limpar busca
              </button>
            )}
          </div>
        )}

        {query ? (
          <div className="space-y-3">
            {filteredProducts.map((prod) => (
              <ProductRow key={prod.id} product={prod} onAdd={setSelectedProduct} />
            ))}
          </div>
        ) : (
          visibleCategories.map((cat) => {
            const catProds = filteredProducts.filter((p) => p.category_id === cat.id);
            if (!catProds.length) return null;
            return (
              <section
                key={cat.id}
                ref={(el) => { categoryRefs.current[cat.id] = el; }}
              >
                <div className="mb-3">
                  <h2 className="text-lg font-bold text-text-primary">{cat.name}</h2>
                  {cat.description && (
                    <p className="text-[13px] text-text-muted mt-0.5">{cat.description}</p>
                  )}
                </div>
                <div className="space-y-3">
                  {catProds.map((prod) => (
                    <ProductRow key={prod.id} product={prod} onAdd={setSelectedProduct} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </main>

      {/* ═══════════════════════════════════════════════════════════════════════
          FLOATING CART BUTTON
      ═══════════════════════════════════════════════════════════════════════ */}
      {totalItems > 0 && !drawerOpen && (
        <div className="fixed bottom-5 left-4 right-4 z-30 max-w-2xl mx-auto">
          <button
            onClick={() => setDrawerOpen(true)}
            className="w-full flex items-center justify-between bg-action-strong text-white rounded-xl px-5 py-3.5 shadow-xl hover:bg-action-strong-hover active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="bg-white/25 rounded-lg px-2 py-0.5 text-sm font-bold">{totalItems}</span>
              <span className="text-sm font-semibold">Ver carrinho</span>
            </div>
            <span className="font-bold">
              {(totalCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          </button>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          CART DRAWER
      ═══════════════════════════════════════════════════════════════════════ */}
      <CartDrawer
        items={cart}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onIncrement={increment}
        onDecrement={decrement}
        onRemove={remove}
        onCheckout={goToCheckout}
        slug={params.slug}
      />

      {/* ═══════════════════════════════════════════════════════════════════════
          FOOTER
      ═══════════════════════════════════════════════════════════════════════ */}
      <footer className="max-w-2xl mx-auto px-4 pb-8 text-center border-t border-border-subtle mt-4 pt-6">
        {cfg.footer_text && (
          <p className="text-[13px] text-text-muted mb-2">{cfg.footer_text}</p>
        )}
        <div className="flex items-center justify-center gap-3 text-[11px] text-text-muted">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {restaurant.name}
          </span>
          {cfg.phone && (
            <a href={`tel:${cfg.phone}`} className="flex items-center gap-1 hover:text-action-primary transition">
              <Phone className="h-3 w-3" /> Contato
            </a>
          )}
        </div>
      </footer>

      {/* ═══════════════════════════════════════════════════════════════════════
          WIDGETS / MODALS
      ═══════════════════════════════════════════════════════════════════════ */}
      <ChatWidget
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        accentColor={
          (restaurant.config_json as { catalog_settings?: { accent_color?: string } } | null)
            ?.catalog_settings?.accent_color
        }
      />

      {selectedProduct && (
        <ProductOptionsModal
          product={selectedProduct}
          allProducts={products}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCartModal}
        />
      )}
    </div>
  );
}
