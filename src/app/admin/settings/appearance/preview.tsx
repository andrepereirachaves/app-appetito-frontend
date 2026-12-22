'use client';

import React from 'react';
import {
  AppearanceChannel,
  ChannelAppearance,
  ThemeTokens,
  themeById,
} from '@/lib/appearance';

/**
 * Prévia ao vivo de um canal, desenhada com os tokens do tema escolhido
 * (e a cor primária personalizada, se houver). É uma miniatura fiel à
 * estrutura do layout — não é o cardápio/totem real, e usa itens de
 * exemplo genéricos. O nome do restaurante entra quando disponível.
 */

const SAMPLE_ITEMS = [
  { name: 'Prato do dia', desc: 'Acompanha arroz, feijão e salada', price: 'R$ 24,90' },
  { name: 'Especial da casa', desc: 'Receita mais pedida da semana', price: 'R$ 32,90' },
  { name: 'Sobremesa do chef', desc: 'Feita na casa, todo dia', price: 'R$ 12,90' },
];

const CATEGORIES = ['Almoço', 'Lanches', 'Bebidas', 'Sobremesas'];

/** Estrutura de cada layout de vitrine (layout não define cor). */
const SHOWCASE_STRUCTURE: Record<string, string> = {
  'layout-01': 'sidebar',
  'layout-02': 'hero',
  'layout-03': 'builder',
  'layout-04': 'hero',
  'layout-05': 'builder',
  'layout-06': 'list',
  'layout-07': 'elegant',
  'layout-08': 'elegant',
  'layout-09': 'promo',
  'layout-10': 'elegant',
};

/** Tokens do tema com as cores customizadas por componente por cima. */
type PreviewTokens = ThemeTokens & { header: string; headerCustom: string | null; price: string };

function tokensFor(appearance: ChannelAppearance): PreviewTokens {
  const t = themeById(appearance.theme).tokens;
  const custom = appearance.custom ?? {};
  return {
    ...t,
    primary: custom.primary_color ?? t.primary,
    bg: custom.background_color ?? t.bg,
    surface: custom.surface_color ?? t.surface,
    card: custom.surface_color ?? t.card,
    text: custom.text_color ?? t.text,
    accent: custom.accent_color ?? t.accent,
    header: custom.header_color ?? t.surface,
    headerCustom: custom.header_color ?? null,
    // Preço usa a cor de destaque quando o restaurante a personalizou;
    // sem custom, mantém a primária do tema (visual dos modelos).
    price: custom.accent_color ?? custom.primary_color ?? t.primary,
  };
}

function ItemCard({ t, item, large }: { t: PreviewTokens; item: (typeof SAMPLE_ITEMS)[number]; large?: boolean }) {
  return (
    <div
      className="rounded-xl border p-2"
      style={{ background: t.card, borderColor: t.border, color: t.text }}
    >
      <div
        className={`${large ? 'h-14' : 'h-9'} rounded-lg mb-1.5`}
        style={{ background: `linear-gradient(135deg, ${t.soft}, ${t.accent}55)` }}
        aria-hidden
      />
      <p className="text-[11px] font-bold leading-tight">{item.name}</p>
      <p className="text-[9px] leading-tight" style={{ color: t.muted }}>
        {item.desc}
      </p>
      <div className="mt-1.5 flex items-center justify-between">
        <span className="whitespace-nowrap text-[11px] font-extrabold" style={{ color: t.price }}>
          {item.price}
        </span>
        <span
          className="rounded-full px-2 py-0.5 text-[9px] font-bold"
          style={{ background: t.primary, color: t.primaryText }}
        >
          Adicionar
        </span>
      </div>
    </div>
  );
}

function ItemRow({ t, item, compact }: { t: PreviewTokens; item: (typeof SAMPLE_ITEMS)[number]; compact?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border ${compact ? 'p-1.5' : 'p-2'}`}
      style={{ background: t.card, borderColor: t.border, color: t.text }}
    >
      <div
        className={`${compact ? 'h-8 w-8' : 'h-10 w-10'} shrink-0 rounded-lg`}
        style={{ background: `linear-gradient(135deg, ${t.soft}, ${t.accent}55)` }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-bold leading-tight">{item.name}</p>
        {!compact && (
          <p className="truncate text-[9px] leading-tight" style={{ color: t.muted }}>
            {item.desc}
          </p>
        )}
        <p className="text-[11px] font-extrabold" style={{ color: t.price }}>
          {item.price}
        </p>
      </div>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
        style={{ background: t.primary, color: t.primaryText }}
        aria-hidden
      >
        +
      </span>
    </div>
  );
}

function ShowcaseBody({
  t,
  structure,
  restaurantName,
  channel,
}: {
  t: PreviewTokens;
  structure: string;
  restaurantName: string;
  channel: AppearanceChannel;
}) {
  const header = (
    <div className="px-3 pt-3 pb-2" style={{ background: t.header, color: t.text }}>
      <p className="text-[13px] font-extrabold leading-tight">{restaurantName}</p>
      <p className="text-[9px]" style={{ color: t.muted }}>
        {channel === 'totem' ? 'Toque para fazer seu pedido' : 'Aberto agora · entrega e retirada'}
      </p>
    </div>
  );
  const cartBar = (
    <div className="px-3 pb-3 pt-1">
      <div
        className="flex items-center justify-between rounded-full px-3 py-2 text-[10px] font-bold"
        style={{ background: t.primary, color: t.primaryText }}
      >
        <span>{channel === 'totem' ? 'Finalizar pedido' : 'Ver sacola · 2 itens'}</span>
        <span>R$ 57,80</span>
      </div>
    </div>
  );

  if (structure === 'sidebar') {
    return (
      <div className="flex h-full flex-col" style={{ background: t.bg }}>
        {header}
        <div className="flex flex-1 gap-2 px-3 pb-2 min-h-0">
          <div className="flex w-16 shrink-0 flex-col gap-1">
            {CATEGORIES.map((cat, i) => (
              <span
                key={cat}
                className="rounded-lg px-1.5 py-1.5 text-[9px] font-bold"
                style={
                  i === 0
                    ? { background: t.primary, color: t.primaryText }
                    : { background: t.soft, color: t.text }
                }
              >
                {cat}
              </span>
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-1.5 min-w-0">
            {SAMPLE_ITEMS.map((item) => (
              <ItemRow key={item.name} t={t} item={item} compact />
            ))}
          </div>
        </div>
        {cartBar}
      </div>
    );
  }

  if (structure === 'hero' || structure === 'promo') {
    return (
      <div className="flex h-full flex-col" style={{ background: t.bg }}>
        <div
          className="px-3 pt-4 pb-3"
          style={{
            background: t.headerCustom ?? `linear-gradient(135deg, ${t.primary}, ${t.accent})`,
            color: t.primaryText,
          }}
        >
          {structure === 'promo' && (
            <span
              className="mb-1 inline-block rounded-full px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-wide"
              style={{ background: t.accent, color: '#1d1a16' }}
            >
              Promoção do dia
            </span>
          )}
          <p className="text-[15px] font-extrabold leading-tight">{restaurantName}</p>
          <p className="text-[9px] opacity-90">
            {structure === 'promo' ? 'Combos com desconto hoje' : 'Peça pelo celular, sem fila'}
          </p>
        </div>
        <div className="flex gap-1.5 px-3 py-2">
          {CATEGORIES.slice(0, 3).map((cat, i) => (
            <span
              key={cat}
              className="rounded-full px-2 py-1 text-[9px] font-bold"
              style={
                i === 0
                  ? { background: t.primary, color: t.primaryText }
                  : { background: t.soft, color: t.text }
              }
            >
              {cat}
            </span>
          ))}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-1.5 px-3 pb-2 content-start">
          <ItemCard t={t} item={SAMPLE_ITEMS[0]} large />
          <ItemCard t={t} item={SAMPLE_ITEMS[1]} large />
        </div>
        {cartBar}
      </div>
    );
  }

  if (structure === 'builder') {
    return (
      <div className="flex h-full flex-col" style={{ background: t.bg }}>
        {header}
        <div className="flex flex-1 flex-col gap-2 px-3 pb-2">
          {['1. Escolha o prato', '2. Acompanhamentos', '3. Finalize'].map((step, i) => (
            <div
              key={step}
              className="rounded-xl border p-2"
              style={{ background: t.card, borderColor: t.border, color: t.text }}
            >
              <p className="text-[10px] font-extrabold" style={{ color: i === 1 ? t.primary : t.text }}>
                {step}
              </p>
              {i === 1 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {['Arroz', 'Feijão', 'Farofa', 'Salada'].map((opt, j) => (
                    <span
                      key={opt}
                      className="rounded-full px-2 py-0.5 text-[9px] font-bold"
                      style={
                        j < 2
                          ? { background: t.primary, color: t.primaryText }
                          : { background: t.soft, color: t.text }
                      }
                    >
                      {opt}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          <ItemRow t={t} item={SAMPLE_ITEMS[0]} />
        </div>
        {cartBar}
      </div>
    );
  }

  if (structure === 'elegant') {
    return (
      <div className="flex h-full flex-col" style={{ background: t.bg }}>
        <div className="px-3 pt-4 pb-2 text-center" style={{ color: t.text }}>
          <p className="text-[8px] font-bold uppercase tracking-[0.2em]" style={{ color: t.primary }}>
            Cardápio
          </p>
          <p className="font-serif text-[16px] font-bold leading-tight">{restaurantName}</p>
          <div className="mx-auto mt-1.5 h-px w-10" style={{ background: t.primary }} aria-hidden />
        </div>
        <div className="flex flex-1 flex-col gap-2 px-4 pb-2">
          {SAMPLE_ITEMS.map((item) => (
            <div key={item.name} style={{ color: t.text }}>
              <div className="flex items-baseline gap-1">
                <span className="text-[11px] font-bold">{item.name}</span>
                <span className="flex-1 border-b border-dotted" style={{ borderColor: t.muted }} aria-hidden />
                <span className="whitespace-nowrap text-[11px] font-extrabold" style={{ color: t.price }}>
                  {item.price}
                </span>
              </div>
              <p className="text-[9px]" style={{ color: t.muted }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
        {cartBar}
      </div>
    );
  }

  // list
  return (
    <div className="flex h-full flex-col" style={{ background: t.bg }}>
      {header}
      <div className="flex gap-1.5 px-3 pb-2">
        {CATEGORIES.map((cat, i) => (
          <span
            key={cat}
            className="rounded-full px-2 py-1 text-[9px] font-bold"
            style={
              i === 0
                ? { background: t.primary, color: t.primaryText }
                : { background: t.soft, color: t.text }
            }
          >
            {cat}
          </span>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-2">
        {SAMPLE_ITEMS.map((item) => (
          <ItemRow key={item.name} t={t} item={item} compact />
        ))}
        <ItemRow t={t} item={{ name: 'Suco natural 500ml', desc: '', price: 'R$ 9,90' }} compact />
      </div>
      {cartBar}
    </div>
  );
}

function PanelBody({ t, layout, restaurantName }: { t: PreviewTokens; layout: string; restaurantName: string }) {
  const navItems = ['Dashboard', 'Pedidos', 'Cardápio', 'Financeiro'];
  const content = (
    <div className="flex flex-1 flex-col gap-2 p-3 min-w-0" style={{ background: t.bg }}>
      <p className="text-[12px] font-extrabold" style={{ color: t.text }}>
        {restaurantName}
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: 'Pedidos hoje', value: '42' },
          { label: 'Vendas', value: 'R$ 1.8k' },
          { label: 'Ticket médio', value: 'R$ 43' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border p-1.5"
            style={{ background: t.card, borderColor: t.border, color: t.text }}
          >
            <p className="text-[8px]" style={{ color: t.muted }}>
              {kpi.label}
            </p>
            <p className="text-[12px] font-extrabold" style={{ color: t.primary }}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>
      {['Pedido #1042 · em preparo', 'Pedido #1041 · saiu para entrega', 'Pedido #1040 · entregue'].map(
        (row) => (
          <div
            key={row}
            className={`rounded-lg border ${layout === 'painel-compacto' ? 'px-2 py-1' : 'px-2 py-1.5'} text-[9px] font-semibold`}
            style={{ background: t.card, borderColor: t.border, color: t.text }}
          >
            {row}
          </div>
        ),
      )}
      <span
        className="mt-auto self-start rounded-full px-3 py-1 text-[9px] font-bold"
        style={{ background: t.primary, color: t.primaryText }}
      >
        Novo pedido
      </span>
    </div>
  );

  if (layout === 'painel-topo') {
    return (
      <div className="flex h-full flex-col" style={{ background: t.bg }}>
        <div
          className="flex items-center gap-2 px-3 py-2"
          style={{ background: t.header, borderBottom: `1px solid ${t.border}` }}
        >
          <span className="text-[11px] font-extrabold" style={{ color: t.primary }}>
            Appetito
          </span>
          {navItems.map((item, i) => (
            <span
              key={item}
              className="rounded-full px-2 py-0.5 text-[9px] font-bold"
              style={
                i === 0
                  ? { background: t.primary, color: t.primaryText }
                  : { color: t.muted }
              }
            >
              {item}
            </span>
          ))}
        </div>
        {content}
      </div>
    );
  }

  return (
    <div className="flex h-full" style={{ background: t.bg }}>
      <div
        className={`flex ${layout === 'painel-compacto' ? 'w-14' : 'w-20'} shrink-0 flex-col gap-1 p-2`}
        style={{ background: t.header, borderRight: `1px solid ${t.border}` }}
      >
        <span className="px-1 pb-1 text-[11px] font-extrabold" style={{ color: t.primary }}>
          Appetito
        </span>
        {navItems.map((item, i) => (
          <span
            key={item}
            className="truncate rounded-lg px-1.5 py-1 text-[9px] font-bold"
            style={
              i === 0
                ? { background: t.soft, color: t.primary }
                : { color: t.muted }
            }
          >
            {item}
          </span>
        ))}
      </div>
      {content}
    </div>
  );
}

export function ChannelPreview({
  channel,
  appearance,
  restaurantName,
  small = false,
}: {
  channel: AppearanceChannel;
  appearance: ChannelAppearance;
  restaurantName: string;
  small?: boolean;
}) {
  const t = tokensFor(appearance);
  const name = restaurantName.trim() || 'Seu restaurante';

  if (channel === 'aplicacao') {
    return (
      <div
        data-testid="preview-aplicacao"
        className={`overflow-hidden rounded-xl border border-gray-300 bg-white shadow-sm ${small ? 'w-full' : 'w-full max-w-md'}`}
      >
        <div className="flex items-center gap-1.5 border-b border-gray-200 bg-gray-100 px-3 py-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
          <span className="ml-2 truncate rounded bg-white px-2 py-0.5 text-[9px] text-gray-500">
            painel.appetito · {name}
          </span>
        </div>
        <div className={small ? 'h-56' : 'h-72'}>
          <PanelBody t={t} layout={appearance.layout} restaurantName={name} />
        </div>
      </div>
    );
  }

  const structure = SHOWCASE_STRUCTURE[appearance.layout] ?? 'list';
  const isTotem = channel === 'totem';
  return (
    <div
      data-testid={`preview-${channel}`}
      className={`mx-auto overflow-hidden border-[6px] border-gray-900 bg-white shadow-md ${
        isTotem
          ? `${small ? 'w-44' : 'w-60'} rounded-[1.4rem]`
          : `${small ? 'w-44' : 'w-64'} rounded-[2rem]`
      }`}
    >
      {!isTotem && (
        <div className="flex justify-center bg-gray-900 pb-1" aria-hidden>
          <span className="h-1.5 w-16 rounded-full bg-gray-700" />
        </div>
      )}
      <div className={small ? (isTotem ? 'h-72' : 'h-80') : isTotem ? 'h-[26rem]' : 'h-[28rem]'}>
        <ShowcaseBody t={t} structure={structure} restaurantName={name} channel={channel} />
      </div>
    </div>
  );
}

/** Miniatura estrutural de um layout, para a grade de escolha. */
export function LayoutThumbnail({
  channel,
  layoutId,
  tokens,
}: {
  channel: AppearanceChannel;
  layoutId: string;
  tokens: ThemeTokens;
}) {
  const t = tokens;
  const bar = (w: string, color = t.border) => (
    <span className="block h-1.5 rounded-full" style={{ width: w, background: color }} aria-hidden />
  );

  if (channel === 'aplicacao') {
    if (layoutId === 'painel-topo') {
      return (
        <div className="flex h-16 flex-col gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
          <div className="flex gap-1 rounded p-1" style={{ background: t.surface }}>
            {bar('22%', t.primary)}
            {bar('22%')}
            {bar('22%')}
          </div>
          <div className="grid flex-1 grid-cols-3 gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="rounded" style={{ background: t.card, border: `1px solid ${t.border}` }} />
            ))}
          </div>
        </div>
      );
    }
    const compact = layoutId === 'painel-compacto';
    return (
      <div className="flex h-16 gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
        <div
          className={`flex ${compact ? 'w-5' : 'w-8'} flex-col gap-1 rounded p-1`}
          style={{ background: t.surface }}
        >
          {bar('90%', t.primary)}
          {bar('90%')}
          {bar('90%')}
        </div>
        <div className={`grid flex-1 ${compact ? 'grid-rows-4' : 'grid-rows-3'} gap-1`}>
          {[0, 1, 2, 3].slice(0, compact ? 4 : 3).map((i) => (
            <span key={i} className="rounded" style={{ background: t.card, border: `1px solid ${t.border}` }} />
          ))}
        </div>
      </div>
    );
  }

  const structure = SHOWCASE_STRUCTURE[layoutId] ?? 'list';
  if (structure === 'sidebar') {
    return (
      <div className="flex h-16 gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
        <div className="flex w-6 flex-col gap-1">
          <span className="h-3 rounded" style={{ background: t.primary }} />
          <span className="h-3 rounded" style={{ background: t.soft }} />
          <span className="h-3 rounded" style={{ background: t.soft }} />
        </div>
        <div className="grid flex-1 grid-rows-3 gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="rounded" style={{ background: t.card, border: `1px solid ${t.border}` }} />
          ))}
        </div>
      </div>
    );
  }
  if (structure === 'hero' || structure === 'promo') {
    return (
      <div className="flex h-16 flex-col gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
        <div
          className="flex h-6 items-end rounded p-1"
          style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.accent})` }}
        >
          {structure === 'promo' && (
            <span className="rounded-full px-1 text-[6px] font-extrabold" style={{ background: t.accent, color: '#1d1a16' }}>
              PROMO
            </span>
          )}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-1">
          <span className="rounded" style={{ background: t.card, border: `1px solid ${t.border}` }} />
          <span className="rounded" style={{ background: t.card, border: `1px solid ${t.border}` }} />
        </div>
      </div>
    );
  }
  if (structure === 'builder') {
    return (
      <div className="flex h-16 flex-col gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
        {[t.primary, t.border, t.border].map((color, i) => (
          <div
            key={i}
            className="flex flex-1 items-center gap-1 rounded px-1"
            style={{ background: t.card, border: `1px solid ${t.border}` }}
          >
            <span
              className="flex h-3 w-3 items-center justify-center rounded-full text-[7px] font-extrabold"
              style={{ background: color, color: t.primaryText }}
            >
              {i + 1}
            </span>
            {bar('55%')}
          </div>
        ))}
      </div>
    );
  }
  if (structure === 'elegant') {
    return (
      <div className="flex h-16 flex-col items-center gap-1.5 rounded-lg p-2" style={{ background: t.bg }} aria-hidden>
        {bar('40%', t.primary)}
        {bar('70%')}
        {bar('60%')}
        {bar('65%')}
      </div>
    );
  }
  return (
    <div className="flex h-16 flex-col gap-1 rounded-lg p-1.5" style={{ background: t.bg }} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex flex-1 items-center gap-1 rounded px-1"
          style={{ background: t.card, border: `1px solid ${t.border}` }}
        >
          <span className="h-3 w-3 rounded" style={{ background: t.soft }} />
          {bar('50%')}
          <span className="ml-auto">{bar('18px', t.primary)}</span>
        </div>
      ))}
    </div>
  );
}
