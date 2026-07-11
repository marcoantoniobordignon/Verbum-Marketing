// ===========================================================================
// Secao "Trends" do dashboard de marketing do Verbum.
// Mostra o que esta em alta no nicho catolico: Google Trends, tendencias
// sociais (Instagram/TikTok) e players em ascensao.
// ===========================================================================
import { useMemo, useState } from 'react'
import {
  Bar as RBar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type {
  Network,
  RisingPlayer,
  SocialTrend,
  TrendTerm,
  TrendsPayload,
} from '../../types'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { compact, int, relativeTime } from '../../lib/format'
import {
  Bar,
  Card,
  Delta,
  ErrorBlock,
  LoadingBlock,
  NetworkBadge,
  Pill,
  SectionHeader,
} from '../../components/ui'

// Hex das cores liturgicas (para uso dentro do recharts, que nao le classes)
const HEX = {
  gold: '#d4af37',
  goldsoft: '#e8cf7d',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
  line: '#3a2f4f',
  panel: '#241d31',
  cream: '#f5efe1',
  muted: '#a99fbc',
} as const

// Estilo compartilhado do tooltip escuro do recharts.
const tooltipStyle = {
  background: HEX.panel,
  border: `1px solid ${HEX.line}`,
  borderRadius: 12,
  color: HEX.cream,
  fontSize: 12,
} as const

// Rotulos legiveis para o tipo de tendencia social.
const KIND_LABEL: Record<SocialTrend['kind'], string> = {
  hashtag: 'Hashtag',
  sound: 'Som',
  format: 'Formato',
  topic: 'Tema',
}

// Rotulos das categorias de players.
const CATEGORY_LABEL: Record<RisingPlayer['category'], string> = {
  aprendizado: 'Aprendizado',
  'app-catolico': 'App católico',
  criador: 'Criador',
  paroquia: 'Paróquia',
  outro: 'Outro',
}

export default function TrendsSection() {
  const { data, loading, error, reload } = useFetch(() => api.trends(), [])

  if (loading) return <LoadingBlock label="Carregando tendências…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data) return <ErrorBlock error="Sem dados de tendências." onRetry={reload} />

  return (
    <div className="fade-in space-y-10">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="📈"
        title="Trends"
        subtitle={`O que está em alta no nicho católico · região ${data.region} · ${relativeTime(
          data.updatedAt,
        )}`}
        right={
          data.sources.googleTrends === 'live' ? (
            <Pill tone="sage">● Google Trends ao vivo</Pill>
          ) : (
            <Pill tone="gold">dados curados</Pill>
          )
        }
      />

      {data.note && <p className="-mt-6 max-w-3xl text-xs text-muted">{data.note}</p>}

      {/* 2. Google Trends */}
      <GoogleTrendsBlock terms={data.googleTrends} live={data.sources.googleTrends === 'live'} />

      {/* 3. Tendencias sociais */}
      <SocialTrendsBlock trends={data.socialTrends} />

      {/* 4. Players em ascensao */}
      <RisingPlayersBlock players={data.risingPlayers} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. GOOGLE TRENDS — a estrela da secao.
// ---------------------------------------------------------------------------
function GoogleTrendsBlock({ terms, live }: { terms: TrendTerm[]; live: boolean }) {
  // Ranking por interesse desc; breakouts sobem para o topo do desempate.
  const ranked = useMemo(
    () =>
      [...terms].sort((a, b) => {
        if (a.breakout !== b.breakout) return a.breakout ? -1 : 1
        return b.interest - a.interest
      }),
    [terms],
  )

  // Dados do grafico horizontal (do maior interesse embaixo para cima).
  const chartData = useMemo(
    () =>
      [...terms]
        .sort((a, b) => a.interest - b.interest)
        .map((t) => ({ term: t.term, interest: t.interest, breakout: t.breakout })),
    [terms],
  )

  const breakoutCount = terms.filter((t) => t.breakout).length

  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <h3 className="font-serif text-xl font-semibold text-cream">Google Trends</h3>
        {live ? (
          <Pill tone="sage">● dados reais</Pill>
        ) : (
          <Pill tone="gold">curado (rate limit)</Pill>
        )}
        {breakoutCount > 0 && (
          <Pill tone="rose">🔥 {breakoutCount} em breakout</Pill>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Grafico de barras horizontal rankeando por interesse */}
        <Card className="card-pad">
          <div className="stat-label mb-3">Índice de interesse (0–100)</div>
          <div style={{ height: Math.max(220, chartData.length * 40) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
              >
                {/* Gradiente ouro para as barras */}
                <defs>
                  <linearGradient id="goldBar" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor={HEX.gold} />
                    <stop offset="100%" stopColor={HEX.goldsoft} />
                  </linearGradient>
                </defs>
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: HEX.muted, fontSize: 11 }}
                  axisLine={{ stroke: HEX.line }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="term"
                  width={130}
                  tick={{ fill: HEX.cream, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: 'rgba(212,175,55,0.08)' }}
                  formatter={(v: number) => [`${v}`, 'Interesse']}
                />
                <RBar dataKey="interest" radius={[0, 6, 6, 0]} barSize={18}>
                  {chartData.map((d) => (
                    // Breakouts recebem tom rose para saltar aos olhos.
                    <Cell
                      key={d.term}
                      fill={d.breakout ? HEX.rose : 'url(#goldBar)'}
                    />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Lista detalhada dos termos */}
        <Card className="card-pad">
          <div className="stat-label mb-3">Termos em alta</div>
          <ul className="space-y-2">
            {ranked.map((t) => (
              <TrendTermRow key={t.term} term={t} />
            ))}
          </ul>
        </Card>
      </div>
    </section>
  )
}

// Linha expansivel de um termo do Google Trends.
function TrendTermRow({ term }: { term: TrendTerm }) {
  const [open, setOpen] = useState(false)
  const hasQueries = term.relatedQueries.length > 0

  return (
    <li
      className={`rounded-xl border p-3 transition ${
        term.breakout ? 'border-rose/40 bg-rose/5' : 'border-line bg-panel/60'
      }`}
    >
      <button
        type="button"
        onClick={() => hasQueries && setOpen((v) => !v)}
        className="flex w-full items-center gap-3 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium text-cream">{term.term}</span>
            {term.breakout && <Pill tone="rose">BREAKOUT</Pill>}
          </div>
          {/* Barra de interesse (0..100) */}
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1">
              <Bar value={term.interest} tone={term.breakout ? 'rose' : 'gold'} />
            </div>
            <span className="w-8 shrink-0 text-right text-xs text-muted">
              {term.interest}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Delta value={term.changePct} />
          {hasQueries && (
            <span className="text-xs text-muted">{open ? 'ocultar' : 'ver termos'}</span>
          )}
        </div>
      </button>

      {/* Consultas relacionadas como chips */}
      {open && hasQueries && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
          {term.relatedQueries.map((q) => (
            <span key={q} className="chip">
              {q}
            </span>
          ))}
        </div>
      )}
    </li>
  )
}

// ---------------------------------------------------------------------------
// 3. TENDENCIAS SOCIAIS — grade de cartoes com filtro por rede.
// ---------------------------------------------------------------------------
type NetworkFilter = Network | 'todas'

function SocialTrendsBlock({ trends }: { trends: SocialTrend[] }) {
  const [filter, setFilter] = useState<NetworkFilter>('todas')

  const filtered = useMemo(
    () => (filter === 'todas' ? trends : trends.filter((t) => t.network === filter)),
    [trends, filter],
  )

  const filters: { id: NetworkFilter; label: string }[] = [
    { id: 'todas', label: 'Todas' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'tiktok', label: 'TikTok' },
  ]

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="font-serif text-xl font-semibold text-cream">Tendências sociais</h3>
          <Pill tone="gold">curado</Pill>
        </div>
        {/* Filtro por rede */}
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                filter === f.id
                  ? 'border-gold/50 bg-gold/10 text-goldsoft'
                  : 'border-line bg-panel text-muted hover:text-cream'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="card-pad text-sm text-muted">
          Nenhuma tendência para esta rede.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <SocialTrendCard key={`${t.network}-${t.title}`} trend={t} />
          ))}
        </div>
      )}
    </section>
  )
}

function SocialTrendCard({ trend }: { trend: SocialTrend }) {
  return (
    <Card className="card-pad flex flex-col gap-3" elevated>
      <div className="flex items-center justify-between gap-2">
        <NetworkBadge network={trend.network} />
        <Pill tone="royal">{KIND_LABEL[trend.kind]}</Pill>
      </div>

      <h4 className="font-serif text-lg font-semibold text-cream">{trend.title}</h4>

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted">{trend.volume}</span>
        <Delta value={trend.changePct} />
      </div>

      <p className="text-sm leading-relaxed text-muted">{trend.whyItMatters}</p>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// 4. PLAYERS EM ASCENSAO — ranking por crescimento em 30 dias.
// ---------------------------------------------------------------------------
function RisingPlayersBlock({ players }: { players: RisingPlayer[] }) {
  const ranked = useMemo(
    () => [...players].sort((a, b) => b.growthPct30d - a.growthPct30d),
    [players],
  )

  // Maior crescimento serve de teto para as mini-barras proporcionais.
  const maxGrowth = useMemo(
    () => Math.max(1, ...ranked.map((p) => p.growthPct30d)),
    [ranked],
  )

  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <h3 className="font-serif text-xl font-semibold text-cream">Players em ascensão</h3>
        <Pill tone="sage">crescimento 30d</Pill>
        <Pill tone="gold">curado</Pill>
      </div>

      <Card className="card-pad">
        <ul className="divide-y divide-line">
          {ranked.map((p, i) => (
            <li key={`${p.network}-${p.handle}`} className="flex items-center gap-4 py-3">
              {/* Posicao no ranking */}
              <div className="w-6 shrink-0 text-center font-serif text-lg font-semibold text-muted">
                {i + 1}
              </div>

              {/* Nome + handle + selos */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium text-cream">{p.name}</span>
                  <NetworkBadge network={p.network} />
                  <Pill>{CATEGORY_LABEL[p.category]}</Pill>
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {p.handle} · {compact(p.followers)} seguidores
                </div>
                {/* Mini-barra proporcional ao crescimento */}
                <div className="mt-2">
                  <Bar value={p.growthPct30d} max={maxGrowth} tone="sage" />
                </div>
                {p.note && <p className="mt-2 text-xs text-muted">{p.note}</p>}
              </div>

              {/* Crescimento em destaque verde */}
              <div className="shrink-0 text-right">
                <div className="inline-flex items-center gap-1 font-serif text-2xl font-semibold text-sage">
                  <span className="text-base">▲</span>
                  {int(p.growthPct30d)}%
                </div>
                <div className="stat-label mt-0.5">30 dias</div>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
