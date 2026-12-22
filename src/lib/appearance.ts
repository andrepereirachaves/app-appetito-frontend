/**
 * Catálogo de Aparência (layouts + temas por canal).
 *
 * Decisão do André: a configuração de cores/temas/layouts do cardápio
 * digital e do totem é feita só no painel (a versão desktop exibe o
 * painel, então esta mesma tela serve aos dois). Cardápio e totem apenas
 * leem e aplicam a configuração salva no núcleo.
 *
 * Contrato do núcleo (app-appetito-backend):
 *   GET  /appearance
 *        -> { version: 1, persisted, channels: { cardapio, aplicacao, totem } }
 *   PUT  /appearance/{channel}   { layout, theme, custom? }
 *   POST /appearance/apply-all   { layout, theme, custom? }
 *        (layout vai para cardapio+totem; tema e cores customizadas vão
 *         para os três canais; a aplicação mantém o layout de painel dela)
 *   custom = cores por componente nas cores da marca do restaurante:
 *        { primary_color, background_color, surface_color, text_color,
 *          header_color, accent_color } — todos hex #RRGGBB, todos opcionais.
 *
 * O painel fala com o núcleo pelo proxy (/api/proxy/appearance...), que
 * encaminha sem o prefixo /api/v1 e com o JWT da sessão.
 *
 * As paletas abaixo foram extraídas dos 10 modelos de referência
 * (cardápio/totem) e normalizadas em tokens. Layout não define cor e
 * tema não define estrutura: qualquer layout combina com qualquer tema.
 */

export type AppearanceChannel = 'cardapio' | 'aplicacao' | 'totem';

/**
 * Cores personalizadas por componente, nas cores da marca do restaurante.
 * O tema preset é o ponto de partida; cada campo presente aqui
 * sobrescreve o token correspondente do tema na prévia e no canal real.
 * Todos os valores são hex #RRGGBB.
 */
export interface CustomColors {
  /** Primária / botões */
  primary_color?: string;
  /** Fundo da tela */
  background_color?: string;
  /** Superfície / cards */
  surface_color?: string;
  /** Texto */
  text_color?: string;
  /** Cabeçalho */
  header_color?: string;
  /** Preço / destaque */
  accent_color?: string;
}

export type CustomColorField = keyof CustomColors;

export const CUSTOM_COLOR_FIELDS: {
  field: CustomColorField;
  label: string;
  description: string;
}[] = [
  { field: 'primary_color', label: 'Primária / botões', description: 'Botões principais e ações.' },
  { field: 'background_color', label: 'Fundo', description: 'Fundo geral da tela.' },
  { field: 'surface_color', label: 'Superfície / cards', description: 'Cards e blocos de conteúdo.' },
  { field: 'text_color', label: 'Texto', description: 'Texto principal.' },
  { field: 'header_color', label: 'Cabeçalho', description: 'Faixa do topo com o nome da loja.' },
  { field: 'accent_color', label: 'Preço / destaque', description: 'Preços e elementos de destaque.' },
];

export interface ChannelAppearance {
  layout: string;
  theme: string;
  custom?: CustomColors | null;
}

export interface AppearanceConfig {
  version: number;
  persisted: boolean;
  channels: Record<AppearanceChannel, ChannelAppearance>;
}

export interface ThemeTokens {
  bg: string;
  surface: string;
  card: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  accent: string;
  soft: string;
  border: string;
}

export interface AppearanceTheme {
  id: string;
  name: string;
  description: string;
  dark: boolean;
  tokens: ThemeTokens;
}

export interface AppearanceLayout {
  id: string;
  name: string;
  description: string;
}

export const CHANNELS: { id: AppearanceChannel; label: string; description: string }[] = [
  {
    id: 'cardapio',
    label: 'Cardápio digital',
    description: 'O que o cliente vê no celular ao pedir pelo link ou QR Code.',
  },
  {
    id: 'totem',
    label: 'Totem',
    description: 'A tela de autoatendimento na loja.',
  },
  {
    id: 'aplicacao',
    label: 'Aplicação',
    description: 'Este painel de gestão (e a versão desktop, que exibe o painel).',
  },
];

/** Layouts de vitrine, compartilhados por cardápio e totem. */
export const SHOWCASE_LAYOUTS: AppearanceLayout[] = [
  { id: 'layout-01', name: 'Claro lateral', description: 'Categorias numa barra lateral, cards ao lado.' },
  { id: 'layout-02', name: 'Foto grande', description: 'Foto de destaque no topo e cards grandes.' },
  { id: 'layout-03', name: 'Monte seu prato', description: 'Passo a passo para montar o prato.' },
  { id: 'layout-04', name: 'Azul da marca', description: 'Foto grande com a cor da marca em destaque.' },
  { id: 'layout-05', name: 'Sorveteria', description: 'Montagem guiada, ideal para sorvetes e açaí.' },
  { id: 'layout-06', name: 'Lista prática', description: 'Lista compacta, leitura rápida dos itens.' },
  { id: 'layout-07', name: 'Preto premium', description: 'Visual elegante, fotos e tipografia de destaque.' },
  { id: 'layout-08', name: 'Brasa', description: 'Clima de churrasco, cards generosos.' },
  { id: 'layout-09', name: 'Promoções', description: 'Ofertas e combos em primeiro plano.' },
  { id: 'layout-10', name: 'Chef inteligente', description: 'Sugestões do chef e combinações recomendadas.' },
];

/** Layouts da aplicação: estrutura do painel, não vitrine. */
export const PANEL_LAYOUTS: AppearanceLayout[] = [
  { id: 'painel-lateral', name: 'Menu lateral', description: 'Navegação na lateral, conteúdo ao lado.' },
  { id: 'painel-topo', name: 'Menu no topo', description: 'Navegação horizontal no topo da tela.' },
  { id: 'painel-compacto', name: 'Compacto', description: 'Densidade maior, mais informação por tela.' },
];

export function layoutsForChannel(channel: AppearanceChannel): AppearanceLayout[] {
  return channel === 'aplicacao' ? PANEL_LAYOUTS : SHOWCASE_LAYOUTS;
}

export function layoutName(channel: AppearanceChannel, layoutId: string): string {
  return layoutsForChannel(channel).find((l) => l.id === layoutId)?.name ?? layoutId;
}

/** Temas (tokens de cor) extraídos dos 10 modelos de referência. */
export const THEMES: AppearanceTheme[] = [
  {
    id: 'claro',
    name: 'Claro',
    description: 'Fundo claro e quente, laranja de destaque.',
    dark: false,
    tokens: {
      bg: '#f6f4ef', surface: '#ffffff', card: '#ffffff', text: '#1d1a16',
      muted: '#6f675c', primary: '#f07d0a', primaryText: '#ffffff',
      accent: '#0b7fc4', soft: '#fdeeda', border: '#e8dfd2',
    },
  },
  {
    id: 'preto-laranja',
    name: 'Preto e laranja',
    description: 'Fundo preto quente com laranja vibrante.',
    dark: true,
    tokens: {
      bg: '#0d0b09', surface: '#171310', card: '#201914', text: '#fff6ec',
      muted: '#c9b6a3', primary: '#f07d0a', primaryText: '#ffffff',
      accent: '#ffc21c', soft: '#2e2013', border: '#38291b',
    },
  },
  {
    id: 'monte-seu-prato',
    name: 'Monte seu prato',
    description: 'Creme acolhedor, laranja queimado.',
    dark: false,
    tokens: {
      bg: '#fdf6ec', surface: '#fffaf2', card: '#ffffff', text: '#33241a',
      muted: '#7a6655', primary: '#e86a00', primaryText: '#ffffff',
      accent: '#0b7fc4', soft: '#fbe8cf', border: '#ecd9bd',
    },
  },
  {
    id: 'azul-marca',
    name: 'Azul da marca',
    description: 'Azul claro e limpo, laranja como acento.',
    dark: false,
    tokens: {
      bg: '#eef6fb', surface: '#ffffff', card: '#ffffff', text: '#122a3a',
      muted: '#5d7585', primary: '#0b7fc4', primaryText: '#ffffff',
      accent: '#f07d0a', soft: '#dceef9', border: '#cfe3f0',
    },
  },
  {
    id: 'sorveteria',
    name: 'Sorveteria',
    description: 'Pêssego suave com rosa de destaque.',
    dark: false,
    tokens: {
      bg: '#fff3e6', surface: '#ffffff', card: '#ffffff', text: '#3a2110',
      muted: '#8a6a52', primary: '#f07d0a', primaryText: '#ffffff',
      accent: '#e83e8c', soft: '#ffe3c7', border: '#f3d9bd',
    },
  },
  {
    id: 'lista-pratica',
    name: 'Lista prática',
    description: 'Bege discreto, leitura rápida e sóbria.',
    dark: false,
    tokens: {
      bg: '#faf6ef', surface: '#fffdf8', card: '#ffffff', text: '#33291d',
      muted: '#84735f', primary: '#b85c00', primaryText: '#ffffff',
      accent: '#0b7fc4', soft: '#f1e4cf', border: '#e6d7bf',
    },
  },
  {
    id: 'preto-premium',
    name: 'Preto premium',
    description: 'Preto elegante com dourado.',
    dark: true,
    tokens: {
      bg: '#0a0a0c', surface: '#131316', card: '#1a1a1e', text: '#f7f1e3',
      muted: '#b3a88f', primary: '#c9920e', primaryText: '#ffffff',
      accent: '#f07d0a', soft: '#26221a', border: '#2e2a22',
    },
  },
  {
    id: 'brasa',
    name: 'Brasa',
    description: 'Marrom escuro de churrasco, vermelho de brasa.',
    dark: true,
    tokens: {
      bg: '#160d0b', surface: '#211310', card: '#2b1913', text: '#fff1e6',
      muted: '#cfae9c', primary: '#d63a12', primaryText: '#ffffff',
      accent: '#ffb020', soft: '#3a1f14', border: '#45271a',
    },
  },
  {
    id: 'promocoes',
    name: 'Promoções',
    description: 'Amarelo claro com vermelho de oferta.',
    dark: false,
    tokens: {
      bg: '#fff8e1', surface: '#ffffff', card: '#ffffff', text: '#2b1a08',
      muted: '#7a6547', primary: '#e02b20', primaryText: '#ffffff',
      accent: '#ffc21c', soft: '#ffefc2', border: '#f0dcb0',
    },
  },
  {
    id: 'chef',
    name: 'Chef inteligente',
    description: 'Neutro refinado, azul e laranja equilibrados.',
    dark: false,
    tokens: {
      bg: '#f7f5f0', surface: '#ffffff', card: '#ffffff', text: '#23201b',
      muted: '#6e675c', primary: '#0b7fc4', primaryText: '#ffffff',
      accent: '#f07d0a', soft: '#e3eef5', border: '#e2ddd2',
    },
  },
];

export function themeById(themeId: string): AppearanceTheme {
  return THEMES.find((t) => t.id === themeId) ?? THEMES[0];
}

export function themeName(themeId: string): string {
  return THEMES.find((t) => t.id === themeId)?.name ?? themeId;
}

/** Preset padrão quando ainda não há configuração salva no núcleo. */
export const DEFAULT_APPEARANCE: AppearanceConfig = {
  version: 1,
  persisted: false,
  channels: {
    cardapio: { layout: 'layout-01', theme: 'claro', custom: null },
    aplicacao: { layout: 'painel-lateral', theme: 'claro', custom: null },
    totem: { layout: 'layout-01', theme: 'claro', custom: null },
  },
};

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

/** Mantém só campos conhecidos com hex válido; vazio vira null. */
export function sanitizeCustom(custom: CustomColors | null | undefined): CustomColors | null {
  if (!custom || typeof custom !== 'object') return null;
  const out: CustomColors = {};
  for (const { field } of CUSTOM_COLOR_FIELDS) {
    const value = custom[field];
    if (typeof value === 'string' && isValidHexColor(value)) out[field] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** true se todo campo custom presente está em #RRGGBB (sem custom = válido). */
export function customColorsValid(custom: CustomColors | null | undefined): boolean {
  if (!custom) return true;
  return CUSTOM_COLOR_FIELDS.every(({ field }) => {
    const value = custom[field];
    return value === undefined || (typeof value === 'string' && isValidHexColor(value));
  });
}

/**
 * Cor efetiva de cada componente: a customizada do restaurante quando
 * existe, senão a do tema preset. É o que preenche os seletores e a prévia.
 */
export function effectiveColors(
  appearance: ChannelAppearance,
): Record<CustomColorField, string> {
  const t = themeById(appearance.theme).tokens;
  const custom = appearance.custom ?? {};
  return {
    primary_color: custom.primary_color ?? t.primary,
    background_color: custom.background_color ?? t.bg,
    surface_color: custom.surface_color ?? t.surface,
    text_color: custom.text_color ?? t.text,
    header_color: custom.header_color ?? t.surface,
    accent_color: custom.accent_color ?? t.accent,
  };
}

/** Normaliza a resposta do núcleo, com fallback seguro por canal. */
export function normalizeAppearance(data: unknown): AppearanceConfig {
  const raw = (data ?? {}) as Partial<AppearanceConfig>;
  const channels = (raw.channels ?? {}) as Partial<Record<AppearanceChannel, ChannelAppearance>>;
  const pick = (channel: AppearanceChannel): ChannelAppearance => {
    const fallback = DEFAULT_APPEARANCE.channels[channel];
    const value = channels[channel];
    if (!value || typeof value !== 'object') return { ...fallback };
    const layout = layoutsForChannel(channel).some((l) => l.id === value.layout)
      ? value.layout
      : fallback.layout;
    const theme = THEMES.some((t) => t.id === value.theme) ? value.theme : fallback.theme;
    return {
      layout,
      theme,
      custom: sanitizeCustom(value.custom),
    };
  };
  return {
    version: typeof raw.version === 'number' ? raw.version : 1,
    persisted: raw.persisted === true,
    channels: {
      cardapio: pick('cardapio'),
      aplicacao: pick('aplicacao'),
      totem: pick('totem'),
    },
  };
}

export function sameChannel(a: ChannelAppearance, b: ChannelAppearance): boolean {
  if (a.layout !== b.layout || a.theme !== b.theme) return false;
  return CUSTOM_COLOR_FIELDS.every(
    ({ field }) => (a.custom?.[field] ?? null) === (b.custom?.[field] ?? null),
  );
}

/**
 * Como o "Aplicar a todos" fica em cada canal, espelhando a regra do
 * núcleo: o layout vai para cardápio e totem (a aplicação mantém o
 * layout de painel dela) e o tema + as cores customizadas por componente
 * vão para os três canais.
 * A partir da aba Aplicação, o layout de vitrine aplicado é o que está
 * escolhido no cardápio (a aplicação não tem layout de vitrine).
 */
export function applyAllPreview(
  draft: Record<AppearanceChannel, ChannelAppearance>,
  fromChannel: AppearanceChannel,
): Record<AppearanceChannel, ChannelAppearance> {
  const theme = draft[fromChannel].theme;
  const custom = draft[fromChannel].custom ?? null;
  const showcaseLayout =
    fromChannel === 'aplicacao' ? draft.cardapio.layout : draft[fromChannel].layout;
  return {
    cardapio: { ...draft.cardapio, layout: showcaseLayout, theme, custom },
    totem: { ...draft.totem, layout: showcaseLayout, theme, custom },
    aplicacao: { ...draft.aplicacao, theme, custom },
  };
}
