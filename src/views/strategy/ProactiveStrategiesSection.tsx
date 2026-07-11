// Aba "Estrategias Proativas": antecipa o mercado descobrindo necessidades
// reprimidas, tendencias latentes e monitorando o nivel de consciencia dos leads.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type {
  MarketSignal,
  MarketResearch,
  RepressedNeed,
  LatentTrend,
  AwarenessDistribution,
  SignalSource,
} from '../../types'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { Card, SectionHeader, Pill, ErrorBlock } from '../../components/ui'
import { relativeTime, pct } from '../../lib/format'

// ---------------------------------------------------------------------------
// Auxiliares de status/estilo
// ---------------------------------------------------------------------------

// Badge honesto por status de fonte.
function StatusBadge({ status }: { status: MarketSignal['status'] }) {
  if (status === 'live') return <Pill tone="sage">● ao vivo</Pill>
  if (status === 'seed') return <Pill tone="gold">curado</Pill>
  return <Pill tone="royal">requer chave</Pill>
}

// Emoji por fonte, so para dar textura visual aos cartoes.
const sourceEmoji: Record<SignalSource, string> = {
  'google-trends': '📈',
  reddit: '👽',
  youtube: '▶️',
  blogs: '📝',
  social: '💬',
}

// ---------------------------------------------------------------------------
// Bloco 2 — Fontes de sinais (multi-fonte)
// ---------------------------------------------------------------------------

function SignalCard({ signal }: { signal: MarketSignal }) {
  return (
    <Card className="card-pad flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">{sourceEmoji[signal.source]}</span>
          <span className="font-serif text-lg font-semibold text-cream">{signal.label}</span>
        </div>
        <StatusBadge status={signal.status} />
      </div>
      <p className="text-xs leading-relaxed text-muted">{signal.note}</p>
      <ul className="flex flex-col gap-2">
        {signal.items.map((item, i) => (
          <li key={i} className="flex items-start justify-between gap-3 border-t border-line/60 pt-2">
            <span className="text-sm text-cream/90">
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-goldsoft underline decoration-gold/30 underline-offset-2 hover:decoration-gold"
                >
                  {item.text}
                </a>
              ) : (
                item.text
              )}
            </span>
            {item.metric && (
              <span className="shrink-0 text-xs font-semibold text-sage">{item.metric}</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function SignalsGrid() {
  const { data, loading, error, reload } = useFetch(() => api.marketSignals(), [])

  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card card-pad">
            <div className="h-3 w-24 animate-pulse rounded bg-line/40" />
            <div className="mt-3 h-16 w-full animate-pulse rounded bg-line/30" />
          </div>
        ))}
      </div>
    )
  }

  // Resumo honesto: total de fontes e quantas estao ao vivo.
  const total = data.signals.length
  const live = data.signals.filter((s) => s.status === 'live').length

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          <span className="font-semibold text-cream">{total}</span> fontes ·{' '}
          <span className="font-semibold text-sage">{live} ao vivo</span>
        </p>
        <span className="text-xs text-muted">atualizado {relativeTime(data.updatedAt)}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.signals.map((s) => (
          <SignalCard key={s.source} signal={s} />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Bloco 3 — Necessidades reprimidas
// ---------------------------------------------------------------------------

function intensityTone(intensity: RepressedNeed['intensity']): 'rose' | 'gold' | 'default' {
  if (intensity === 'alta') return 'rose'
  if (intensity === 'media') return 'gold'
  return 'default'
}

function RepressedNeedCard({ item }: { item: RepressedNeed }) {
  return (
    <Card className="card-pad flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-serif text-base font-semibold text-cream">{item.need}</h4>
        <Pill tone={intensityTone(item.intensity)}>{item.intensity}</Pill>
      </div>
      <p className="text-sm text-cream/85">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">sinal: </span>
        {item.evidence}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {item.sources.map((s, i) => (
          <span
            key={i}
            className="rounded-full border border-line bg-panel2 px-2 py-0.5 text-[11px] text-muted"
          >
            {s}
          </span>
        ))}
      </div>
      <div className="rounded-lg border border-sage/30 bg-sage/10 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-sage">
          como o Verbum atende
        </div>
        <p className="mt-1 text-sm text-cream/90">{item.opportunity}</p>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Bloco 3 — Tendencias latentes
// ---------------------------------------------------------------------------

function horizonTone(horizon: LatentTrend['horizon']): 'rose' | 'gold' | 'royal' {
  if (horizon === 'agora') return 'rose'
  if (horizon === '3-6 meses') return 'gold'
  return 'royal'
}

function LatentTrendCard({ item }: { item: LatentTrend }) {
  return (
    <Card className="card-pad flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-serif text-base font-semibold text-cream">{item.trend}</h4>
        <Pill tone={horizonTone(item.horizon)}>{item.horizon}</Pill>
      </div>
      <p className="text-sm text-cream/85">{item.signal}</p>
      <div className="rounded-lg border border-line bg-panel2 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">
          por que a maioria nao ve
        </div>
        <p className="mt-1 text-sm text-cream/80">{item.whyMissed}</p>
      </div>
      <div className="rounded-lg border border-gold/25 bg-gold/10 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-goldsoft">
          como se antecipar
        </div>
        <p className="mt-1 text-sm text-cream/90">{item.action}</p>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Bloco 4 — Monitor de nivel de consciencia (Eugene Schwartz)
// ---------------------------------------------------------------------------

interface AwarenessLevel {
  key: keyof Pick<
    AwarenessDistribution,
    'unaware' | 'problemAware' | 'solutionAware' | 'productAware' | 'mostAware'
  >
  label: string
  color: string // hex, graduando royal -> gold -> sage
}

// Ordem do funil, do topo (menos consciente) ao fundo (mais consciente).
const AWARENESS_LEVELS: AwarenessLevel[] = [
  { key: 'unaware', label: 'Inconsciente', color: '#5b3d8c' },
  { key: 'problemAware', label: 'Consciente do problema', color: '#7a5aa0' },
  { key: 'solutionAware', label: 'Consciente da solução', color: '#d4af37' },
  { key: 'productAware', label: 'Consciente do produto', color: '#a0a15f' },
  { key: 'mostAware', label: 'O mais consciente', color: '#6b8f71' },
]

function AwarenessMonitor({ awareness }: { awareness: AwarenessDistribution }) {
  // Descobre o nivel com maior concentracao para destacar.
  const values = AWARENESS_LEVELS.map((lvl) => ({ ...lvl, value: awareness[lvl.key] }))
  const maxValue = Math.max(...values.map((v) => v.value))

  // Mapa rotulo do contentByLevel -> angle, tolerante a variacoes de caixa.
  const angleByLevel = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of awareness.contentByLevel) m.set(c.level.trim().toLowerCase(), c.angle)
    return m
  }, [awareness.contentByLevel])

  return (
    <Card className="card-pad flex flex-col gap-5">
      <div>
        <h3 className="font-serif text-xl font-semibold text-cream">Nível de consciência dos leads</h3>
        <p className="mt-1 text-sm text-muted">
          Distribuição estimada pelos 5 níveis de Eugene Schwartz.
        </p>
      </div>

      {/* Barra empilhada horizontal */}
      <div>
        <div className="flex h-9 w-full overflow-hidden rounded-lg border border-line">
          {values.map((v) => (
            <div
              key={v.key}
              className="flex items-center justify-center transition-all"
              style={{ width: `${v.value}%`, backgroundColor: v.color }}
              title={`${v.label}: ${pct(v.value, 0)}`}
            >
              {v.value >= 8 && (
                <span className="px-1 text-xs font-semibold text-ink/90">{pct(v.value, 0)}</span>
              )}
            </div>
          ))}
        </div>
        {/* Legenda / funil detalhado */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {values.map((v) => {
            const isMax = v.value === maxValue
            return (
              <div
                key={v.key}
                className={`rounded-lg border p-2 ${
                  isMax ? 'border-gold/50 bg-gold/10' : 'border-line bg-panel2'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: v.color }}
                  />
                  <span className="text-[11px] leading-tight text-muted">{v.label}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-serif text-lg font-semibold text-cream">
                    {pct(v.value, 0)}
                  </span>
                  {isMax && <span className="text-[10px] font-semibold text-goldsoft">maior</span>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Insight estrategico */}
      <div className="rounded-lg border border-royal/40 bg-royal/10 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-cream/70">
          Onde priorizar
        </div>
        <p className="mt-1 text-sm text-cream/90">{awareness.insight}</p>
      </div>

      {/* Conteudo recomendado por nivel */}
      <div>
        <h4 className="mb-2 text-sm font-semibold text-cream">Conteúdo recomendado por nível</h4>
        <div className="overflow-hidden rounded-lg border border-line">
          {AWARENESS_LEVELS.map((lvl, i) => {
            const value = awareness[lvl.key]
            const isMax = value === maxValue
            const angle =
              angleByLevel.get(lvl.label.trim().toLowerCase()) ??
              awareness.contentByLevel[i]?.angle ??
              '—'
            return (
              <div
                key={lvl.key}
                className={`flex items-start gap-3 border-t border-line/60 p-3 first:border-t-0 ${
                  isMax ? 'bg-gold/5' : ''
                }`}
              >
                <span
                  className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: lvl.color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-cream">{lvl.label}</span>
                    <span className="text-xs text-muted">{pct(value, 0)}</span>
                  </div>
                  <p className="mt-0.5 text-sm text-cream/80">{angle}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Bloco 3 — Motor de pesquisa por IA (estado local, sem useFetch)
// ---------------------------------------------------------------------------

// Mensagens rotativas enquanto a IA trabalha (5-15s).
const LOADING_MESSAGES = [
  'Lendo sinais das fontes…',
  'Cruzando com o avatar…',
  'Identificando desejos reprimidos…',
  'Mapeando tendências latentes…',
  'Mapeando níveis de consciência…',
]

function ResearchLoading() {
  const [idx, setIdx] = useState(0)

  // Alterna as mensagens; limpa o intervalo no cleanup.
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % LOADING_MESSAGES.length), 1800)
    return () => clearInterval(id)
  }, [])

  return (
    <Card className="card-pad flex flex-col items-center gap-4 py-12 text-center fade-in">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/30" />
        <span className="relative text-3xl">✨</span>
      </div>
      <div>
        <p className="font-serif text-lg text-cream">{LOADING_MESSAGES[idx]}</p>
        <p className="mt-1 text-xs text-muted">A pesquisa pode levar de 5 a 15 segundos.</p>
      </div>
      <div className="flex gap-1.5">
        {LOADING_MESSAGES.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              i === idx ? 'bg-gold' : 'bg-line'
            }`}
          />
        ))}
      </div>
    </Card>
  )
}

function ResearchEmpty({ onGenerate }: { onGenerate: () => void }) {
  return (
    <Card className="card-pad flex flex-col items-center gap-4 py-10 text-center fade-in">
      <span className="text-4xl">🔮</span>
      <div className="max-w-xl">
        <h3 className="font-serif text-xl font-semibold text-cream">Motor de pesquisa de mercado</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A IA cruza os sinais das fontes acima com o avatar do Verbum para revelar{' '}
          <span className="text-cream">necessidades reprimidas</span>,{' '}
          <span className="text-cream">tendências latentes</span> que a maioria ainda não percebe e o{' '}
          <span className="text-cream">nível de consciência</span> dos seus leads.
        </p>
      </div>
      <button className="btn-gold" onClick={onGenerate}>
        Gerar pesquisa de mercado ✨
      </button>
    </Card>
  )
}

function ResearchResult({ research }: { research: MarketResearch }) {
  return (
    <div className="flex flex-col gap-6 fade-in">
      {/* Origem + diagnostico */}
      <Card className="card-pad flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {research.live ? (
            <Pill tone="sage">IA ao vivo ✓</Pill>
          ) : (
            <Pill tone="gold">análise offline — configure ANTHROPIC_API_KEY</Pill>
          )}
          <span className="text-xs text-muted">gerado {relativeTime(research.generatedAt)}</span>
        </div>
        <p className="font-serif text-lg leading-relaxed text-cream">{research.summary}</p>
        {research.sourcesUsed.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-line/60 pt-3">
            {research.sourcesUsed.map((s, i) => (
              <span
                key={i}
                className="rounded-full border border-line bg-panel2 px-2 py-0.5 text-[11px] text-muted"
                title={s.note}
              >
                {s.name}
                {s.status === 'live' ? ' · ao vivo' : s.status === 'seed' ? ' · curado' : ' · sem chave'}
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Necessidades reprimidas */}
      <div>
        <h3 className="mb-3 font-serif text-lg font-semibold text-cream">
          Necessidades e desejos reprimidos
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {research.repressedNeeds.map((item, i) => (
            <RepressedNeedCard key={i} item={item} />
          ))}
        </div>
      </div>

      {/* Tendencias latentes */}
      <div>
        <h3 className="mb-3 font-serif text-lg font-semibold text-cream">Tendências latentes</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {research.latentTrends.map((item, i) => (
            <LatentTrendCard key={i} item={item} />
          ))}
        </div>
      </div>

      {/* Monitor de consciencia (so aparece com pesquisa gerada) */}
      <AwarenessMonitor awareness={research.awareness} />
    </div>
  )
}

function ResearchEngine() {
  const [research, setResearch] = useState<MarketResearch | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const aliveRef = useRef(true)

  // Evita setState apos desmontar.
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  async function generate() {
    setLoading(true)
    setError(null)
    try {
      const data = await api.research()
      if (aliveRef.current) setResearch(data)
    } catch (e) {
      if (aliveRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (aliveRef.current) setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title text-lg">Pesquisa de mercado por IA</h3>
          <p className="mt-1 text-sm text-muted">
            Descobre o que o mercado ainda não pediu em voz alta.
          </p>
        </div>
        {research && !loading && (
          <button className="btn-ghost" onClick={generate}>
            Regenerar ✨
          </button>
        )}
      </div>

      {loading ? (
        <ResearchLoading />
      ) : error ? (
        <ErrorBlock error={error} onRetry={generate} />
      ) : research ? (
        <ResearchResult research={research} />
      ) : (
        <ResearchEmpty onGenerate={generate} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Secao principal
// ---------------------------------------------------------------------------

export default function ProactiveStrategiesSection() {
  return (
    <div className="flex flex-col gap-8 fade-in">
      <SectionHeader
        title="Estratégias Proativas"
        subtitle="Antecipe o mercado: necessidades reprimidas, tendências latentes e nível de consciência dos leads"
      />

      {/* 2. Fontes de sinais multi-fonte */}
      <section className="flex flex-col gap-3">
        <h3 className="section-title text-lg">Fontes de sinais</h3>
        <p className="-mt-1 text-sm text-muted">
          Escutamos vários canais. As fontes ao vivo trazem dados reais; as curadas são
          referências mantidas manualmente.
        </p>
        <SignalsGrid />
      </section>

      {/* 3 + 4. Motor de pesquisa por IA (inclui monitor de consciencia) */}
      <section>
        <ResearchEngine />
      </section>
    </div>
  )
}
