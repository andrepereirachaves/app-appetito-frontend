'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  LayoutDashboard,
  Loader2,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
  Undo2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader, SectionCard, Toast, useToast } from '../_shared';
import {
  AppearanceChannel,
  CHANNELS,
  CUSTOM_COLOR_FIELDS,
  ChannelAppearance,
  CustomColorField,
  DEFAULT_APPEARANCE,
  THEMES,
  applyAllPreview,
  customColorsValid,
  effectiveColors,
  isValidHexColor,
  layoutName,
  layoutsForChannel,
  normalizeAppearance,
  sameChannel,
  sanitizeCustom,
  themeById,
  themeName,
} from '@/lib/appearance';
import { ChannelPreview, LayoutThumbnail } from './preview';

/**
 * Tela de Aparência: layout + tema por canal (cardápio digital, totem e
 * aplicação), com prévia ao vivo e "Aplicar a todos".
 *
 * Decisão do André: esta configuração só existe no painel/desktop.
 * Cardápio e totem apenas leem o que foi salvo no núcleo.
 * O painel fala só com o núcleo, via proxy (/api/proxy/appearance...).
 */

const CHANNEL_ICONS: Record<AppearanceChannel, React.ElementType> = {
  cardapio: Smartphone,
  totem: Monitor,
  aplicacao: LayoutDashboard,
};

type ChannelsState = Record<AppearanceChannel, ChannelAppearance>;

function cloneChannels(channels: ChannelsState): ChannelsState {
  return JSON.parse(JSON.stringify(channels)) as ChannelsState;
}

/** Mensagem honesta a partir da resposta do núcleo, sem fingir sucesso. */
async function errorMessage(res: Response, action: string): Promise<string> {
  let detail = '';
  try {
    const data = await res.json();
    const raw = data?.detail ?? data?.message ?? data?.error;
    if (typeof raw === 'string') detail = raw;
  } catch {
    // corpo não-JSON: segue só com o status
  }
  if (res.status === 503) {
    return (
      `Não foi possível ${action}: o núcleo respondeu 503. ` +
      'A configuração de aparência pode ainda não estar ativada no servidor ' +
      '(migration pendente). Nada foi salvo.'
    );
  }
  if (res.status === 401 || res.status === 403) {
    return `Não foi possível ${action}: sua sessão não tem permissão (HTTP ${res.status}). Entre novamente como dono ou gerente. Nada foi salvo.`;
  }
  return `Não foi possível ${action} (HTTP ${res.status})${detail ? `: ${detail}` : ''}. Nada foi salvo.`;
}

export default function AppearanceSettingsPage() {
  const { toast, show } = useToast();
  const [activeChannel, setActiveChannel] = useState<AppearanceChannel>('cardapio');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [saved, setSaved] = useState<ChannelsState>(cloneChannels(DEFAULT_APPEARANCE.channels));
  const [draft, setDraft] = useState<ChannelsState>(cloneChannels(DEFAULT_APPEARANCE.channels));
  const [restaurantName, setRestaurantName] = useState('');
  const [saving, setSaving] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const [showApplyAll, setShowApplyAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/proxy/appearance');
      if (!res.ok) throw new Error(await errorMessage(res, 'carregar a aparência'));
      const config = normalizeAppearance(await res.json());
      setPersisted(config.persisted);
      setSaved(cloneChannels(config.channels));
      setDraft(cloneChannels(config.channels));
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a aparência. Nada foi alterado.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Nome do restaurante para a prévia (melhor esforço: sem ele, usa genérico).
    fetch('/api/proxy/settings/restaurant')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const name = data?.name ?? data?.restaurant?.name;
        if (typeof name === 'string' && name.trim()) setRestaurantName(name.trim());
      })
      .catch(() => {});
  }, [load]);

  const dirtyChannels = useMemo(
    () =>
      (Object.keys(draft) as AppearanceChannel[]).filter(
        (channel) => !sameChannel(draft[channel], saved[channel]),
      ),
    [draft, saved],
  );
  const isDirty = dirtyChannels.length > 0;
  const activeDirty = dirtyChannels.includes(activeChannel);
  const current = draft[activeChannel];
  const currentTheme = themeById(current.theme);
  const hasCustom = !!current.custom && Object.keys(current.custom).length > 0;
  const customValid = customColorsValid(current.custom);
  // Seletores mostram a cor efetiva: customizada ou a do tema preset.
  const colors = effectiveColors(current);

  // Avisa antes de fechar/recarregar a aba com alterações não salvas.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  function updateCurrent(patch: Partial<ChannelAppearance>) {
    setActionError(null);
    setDraft((prev) => ({
      ...prev,
      [activeChannel]: { ...prev[activeChannel], ...patch },
    }));
  }

  function setCustomColor(field: CustomColorField, value: string) {
    setActionError(null);
    setDraft((prev) => ({
      ...prev,
      [activeChannel]: {
        ...prev[activeChannel],
        custom: { ...(prev[activeChannel].custom ?? {}), [field]: value },
      },
    }));
  }

  function discard() {
    setDraft(cloneChannels(saved));
    setActionError(null);
    show('success', 'Alterações descartadas. Voltou ao que está salvo.');
  }

  /** Depois de gravar, relê do núcleo para mostrar a verdade do servidor. */
  async function refreshFromServer(fallback: ChannelsState) {
    try {
      const res = await fetch('/api/proxy/appearance');
      if (!res.ok) throw new Error('refresh falhou');
      const config = normalizeAppearance(await res.json());
      setPersisted(config.persisted);
      setSaved(cloneChannels(config.channels));
      setDraft(cloneChannels(config.channels));
    } catch {
      // O núcleo confirmou a gravação; mantém o estado local como salvo.
      setPersisted(true);
      setSaved(cloneChannels(fallback));
      setDraft(cloneChannels(fallback));
    }
  }

  async function saveChannel() {
    if (!customValid) {
      setActionError('Alguma cor personalizada está fora do formato #RRGGBB. Corrija ou volte às cores do tema.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/proxy/appearance/${activeChannel}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          layout: current.layout,
          theme: current.theme,
          custom: sanitizeCustom(current.custom) ?? {},
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, 'salvar a aparência'));
      // Só o canal salvo vira "salvo"; alterações dos outros canais seguem pendentes.
      await refreshFromServer({ ...cloneChannels(saved), [activeChannel]: draft[activeChannel] });
      // Restaura edições não salvas dos demais canais após a releitura.
      setDraft((prev) => {
        const next = cloneChannels(prev);
        (Object.keys(next) as AppearanceChannel[]).forEach((channel) => {
          if (channel !== activeChannel && dirtyChannels.includes(channel)) {
            next[channel] = draft[channel];
          }
        });
        return next;
      });
      const label = CHANNELS.find((c) => c.id === activeChannel)?.label;
      show('success', `Aparência de ${label} salva no núcleo.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível salvar. Nada foi salvo.');
    } finally {
      setSaving(false);
    }
  }

  const applyAllResult = useMemo(
    () => applyAllPreview(draft, activeChannel),
    [draft, activeChannel],
  );

  async function confirmApplyAll() {
    setApplyingAll(true);
    setActionError(null);
    try {
      // Aplica canal a canal com PUT, em vez de confiar no apply-all
      // do núcleo: o BDD 22/12/2026 mostrou o subconjunto gravando
      // layout de vitrine também na aplicação, contra o anunciado.
      // Aqui a aplicação recebe tema+cores e MANTÉM o layout de painel
      // dela; cardápio e totem recebem o layout de vitrine. E custom
      // vai como {} quando é só preset (nunca null).
      const expected = applyAllResult;
      const channels: AppearanceChannel[] = ['cardapio', 'totem', 'aplicacao'];
      for (const channel of channels) {
        const target = expected[channel];
        const res = await fetch(`/api/proxy/appearance/${channel}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            layout: target.layout,
            theme: target.theme,
            custom: sanitizeCustom(target.custom) ?? {},
          }),
        });
        if (!res.ok) {
          throw new Error(
            `${await errorMessage(res, `aplicar a todos os canais (falhou em ${channel})`)} ` +
              'Canais anteriores podem já ter sido atualizados; confira as abas.',
          );
        }
      }
      setShowApplyAll(false);
      await refreshFromServer(expected);
      show('success', 'Layout e tema aplicados aos três canais.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Não foi possível aplicar a todos. Nada foi salvo.',
      );
      setShowApplyAll(false);
    } finally {
      setApplyingAll(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center" role="status" aria-label="Carregando aparência">
        <Loader2 className="h-8 w-8 animate-spin text-action-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl pb-12">
      {toast && <Toast type={toast.type} message={toast.message} />}

      <PageHeader
        title="Aparência"
        description="Layout e tema de cores de cada canal, configurados aqui no painel. O cardápio e o totem só leem o que você salvar."
        badgePrimary="Configurações"
      >
        <Button variant="ghost" onClick={discard} disabled={!isDirty || saving} className="flex items-center gap-2">
          <Undo2 className="h-4 w-4" />
          Descartar alterações
        </Button>
        <Button
          variant="secondary"
          onClick={() => setShowApplyAll(true)}
          disabled={!!loadError || saving || !customValid}
          className="flex items-center gap-2"
        >
          <Copy className="h-4 w-4" />
          Aplicar a todos
        </Button>
        <Button
          variant="strong"
          onClick={saveChannel}
          disabled={!activeDirty || saving || !!loadError || !customValid}
          className="flex items-center gap-2"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar {CHANNELS.find((c) => c.id === activeChannel)?.label}
        </Button>
      </PageHeader>

      {loadError && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center gap-3 rounded-radius-xl border border-status-error/30 bg-status-error/10 px-5 py-4 text-sm font-medium text-status-error"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span className="flex-1">{loadError}</span>
          <Button variant="secondary" size="sm" onClick={load}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Tentar de novo
          </Button>
        </div>
      )}

      {!loadError && !persisted && (
        <div className="mb-6 rounded-radius-xl border border-border-default bg-surface-subtle px-5 py-3 text-sm font-medium text-text-secondary">
          Ainda não há aparência salva para o seu restaurante: a prévia mostra o padrão
          (layout Claro lateral + tema Claro). Escolha e salve para gravar no núcleo.
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-radius-xl border border-status-error/30 bg-status-error/10 px-5 py-4 text-sm font-medium text-status-error"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {isDirty && (
        <p role="status" className="mb-4 flex items-center gap-2 text-sm font-semibold text-action-primary">
          <span className="h-2 w-2 rounded-full bg-action-primary" aria-hidden />
          Alterações não salvas em: {dirtyChannels.map((c) => CHANNELS.find((x) => x.id === c)?.label).join(', ')}.
          Nada muda para o cliente até você salvar.
        </p>
      )}

      {/* Abas por canal */}
      <div role="tablist" aria-label="Canal" className="mb-8 flex flex-wrap gap-2 border-b border-border-subtle pb-px">
        {CHANNELS.map((channel) => {
          const Icon = CHANNEL_ICONS[channel.id];
          const isActive = activeChannel === channel.id;
          return (
            <button
              key={channel.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveChannel(channel.id)}
              className={`flex min-h-[44px] items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition-colors ${
                isActive
                  ? 'border-action-primary bg-action-primary/5 text-action-primary'
                  : 'border-transparent text-text-secondary hover:bg-surface-subtle hover:text-text-primary'
              }`}
            >
              <Icon className="h-4 w-4" />
              {channel.label}
              {dirtyChannels.includes(channel.id) && (
                <span className="h-2 w-2 rounded-full bg-action-primary" aria-label="alterações não salvas" />
              )}
            </button>
          );
        })}
      </div>

      <p className="-mt-4 mb-6 text-sm text-text-secondary">
        {CHANNELS.find((c) => c.id === activeChannel)?.description}{' '}
        Salvo agora: <strong>{layoutName(activeChannel, saved[activeChannel].layout)}</strong> + tema{' '}
        <strong>{themeName(saved[activeChannel].theme)}</strong>.
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <SectionCard
            title="Layout"
            description="A estrutura da tela. Layout não define cor: combina com qualquer tema."
            icon={LayoutDashboard}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Layout">
              {layoutsForChannel(activeChannel).map((layout) => {
                const selected = current.layout === layout.id;
                return (
                  <button
                    key={layout.id}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateCurrent({ layout: layout.id })}
                    className={`rounded-radius-lg border-2 p-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                      selected
                        ? 'border-action-primary bg-action-primary/5'
                        : 'border-border-default hover:border-border-focus'
                    }`}
                  >
                    <LayoutThumbnail channel={activeChannel} layoutId={layout.id} tokens={currentTheme.tokens} />
                    <span className="mt-2 flex items-center gap-1 text-sm font-bold text-text-primary">
                      {layout.name}
                      {selected && <Check className="h-4 w-4 text-action-primary" aria-hidden />}
                    </span>
                    <span className="block text-xs text-text-secondary">{layout.description}</span>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Tema de cores"
            description="As cores do canal, sem mudar a estrutura."
            icon={Palette}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Tema de cores">
              {THEMES.map((theme) => {
                const selected = current.theme === theme.id;
                const swatches = [
                  theme.tokens.bg,
                  theme.tokens.primary,
                  theme.tokens.accent,
                  theme.tokens.soft,
                  theme.tokens.text,
                ];
                return (
                  <button
                    key={theme.id}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateCurrent({ theme: theme.id, custom: null })}
                    className={`rounded-radius-lg border-2 p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                      selected
                        ? 'border-action-primary bg-action-primary/5'
                        : 'border-border-default hover:border-border-focus'
                    }`}
                  >
                    <span className="flex overflow-hidden rounded-md border border-border-default" aria-hidden>
                      {swatches.map((color) => (
                        <span key={color} className="h-6 flex-1" style={{ background: color }} />
                      ))}
                    </span>
                    <span className="mt-2 flex items-center gap-1 text-sm font-bold text-text-primary">
                      {theme.name}
                      {selected && <Check className="h-4 w-4 text-action-primary" aria-hidden />}
                    </span>
                    <span className="block text-xs text-text-secondary">{theme.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t border-border-subtle pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-text-primary">
                    Cores da sua marca, por componente
                  </h3>
                  <p className="text-xs text-text-secondary">
                    O tema {currentTheme.name} é o ponto de partida: os seletores já vêm com as
                    cores dele. Troque só o que quiser nas cores do seu restaurante, neste canal.
                    Escolher outro tema preenche os seletores com as cores dele.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateCurrent({ custom: null })}
                  disabled={!hasCustom}
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Voltar às cores do tema
                </Button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {CUSTOM_COLOR_FIELDS.map(({ field, label, description }) => {
                  const value = colors[field];
                  const customized = current.custom?.[field] !== undefined;
                  const invalid = customized && !isValidHexColor(value);
                  return (
                    <div
                      key={field}
                      className={`rounded-radius-lg border p-3 ${
                        customized ? 'border-action-primary/60 bg-action-primary/5' : 'border-border-default'
                      }`}
                    >
                      <p className="flex items-center gap-2 text-sm font-bold text-text-primary">
                        {label}
                        {customized && (
                          <span className="rounded-full bg-action-primary/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-action-primary">
                            Sua cor
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-text-secondary">{description}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="color"
                          aria-label={`Cor de ${label}`}
                          value={isValidHexColor(value) ? value : '#f07d0a'}
                          onChange={(e) => setCustomColor(field, e.target.value)}
                          className="h-11 w-14 shrink-0 cursor-pointer rounded-md border border-border-default bg-surface-card p-1"
                        />
                        <input
                          type="text"
                          aria-label={`Cor de ${label} em hexadecimal`}
                          value={value}
                          onChange={(e) => setCustomColor(field, e.target.value.trim())}
                          placeholder="#RRGGBB"
                          spellCheck={false}
                          className={`h-11 w-28 rounded-md border bg-surface-card px-3 font-mono text-sm uppercase text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                            invalid ? 'border-status-error' : 'border-border-default'
                          }`}
                        />
                        {invalid && (
                          <span role="alert" className="text-xs font-semibold text-status-error">
                            Use #RRGGBB
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {!customValid && (
                <p role="alert" className="mt-3 text-sm font-semibold text-status-error">
                  Corrija as cores fora do formato #RRGGBB para salvar — ou volte às cores do
                  tema e salve só o tema.
                </p>
              )}
            </div>
          </SectionCard>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <SectionCard
            title="Prévia ao vivo"
            description={`${layoutName(activeChannel, current.layout)} + tema ${themeName(current.theme)}${hasCustom ? ' + cores da sua marca' : ''}`}
            icon={CHANNEL_ICONS[activeChannel]}
          >
            <ChannelPreview
              channel={activeChannel}
              appearance={current}
              restaurantName={restaurantName}
            />
            <p className="mt-4 text-center text-xs text-text-secondary">
              Prévia com itens de exemplo. O canal real usa seu cardápio e sua identidade.
            </p>
          </SectionCard>
        </div>
      </div>

      {/* Aplicar a todos: prévia dos três canais antes de confirmar */}
      {showApplyAll && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => !applyingAll && setShowApplyAll(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-all-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-radius-xl bg-surface-card p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !applyingAll) setShowApplyAll(false);
            }}
          >
            <div className="mb-2 flex items-start justify-between gap-4">
              <div>
                <h2 id="apply-all-title" className="text-xl font-extrabold text-text-primary">
                  Aplicar a todos os canais?
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  O tema <strong>{themeName(draft[activeChannel].theme)}</strong>
                  {draft[activeChannel].custom ? ' e as cores personalizadas da sua marca vão' : ' vai'} para os três
                  canais. O layout{' '}
                  <strong>
                    {layoutName(
                      'cardapio',
                      activeChannel === 'aplicacao' ? draft.cardapio.layout : draft[activeChannel].layout,
                    )}
                  </strong>{' '}
                  vai para o cardápio e o totem; a aplicação mantém o layout de painel dela
                  ({layoutName('aplicacao', draft.aplicacao.layout)}).
                  {activeChannel === 'aplicacao' &&
                    ' Como você está na aba Aplicação, o layout de vitrine aplicado é o escolhido no cardápio.'}
                </p>
              </div>
              <button
                aria-label="Fechar"
                onClick={() => setShowApplyAll(false)}
                disabled={applyingAll}
                className="rounded-full p-2 text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-6 py-4 md:grid-cols-3">
              {CHANNELS.map((channel) => (
                <div key={channel.id} className="flex flex-col items-center gap-2">
                  <p className="text-sm font-bold text-text-primary">{channel.label}</p>
                  <ChannelPreview
                    channel={channel.id}
                    appearance={applyAllResult[channel.id]}
                    restaurantName={restaurantName}
                    small
                  />
                  <p className="text-center text-xs text-text-secondary">
                    {layoutName(channel.id, applyAllResult[channel.id].layout)} + tema{' '}
                    {themeName(applyAllResult[channel.id].theme)}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-border-subtle pt-4">
              <Button variant="ghost" onClick={() => setShowApplyAll(false)} disabled={applyingAll}>
                Cancelar
              </Button>
              <Button variant="strong" onClick={confirmApplyAll} disabled={applyingAll} className="flex items-center gap-2">
                {applyingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                Confirmar e aplicar aos três
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
