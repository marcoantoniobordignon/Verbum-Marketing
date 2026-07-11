// ===========================================================================
// Secao Benchmark — compara o Verbum com os maiores players de "aprendizado"
// e "app-catolico". Tabela comparativa, grafico por metrica, cartoes de
// posicionamento e leitura rapida de gaps calculada no cliente.
// ===========================================================================
import { useMemo, useState } from 'react'
import {
  Bar as RBar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { compact, ratioPct, relativeTime } from '../../lib/format'
import type { BenchmarkPayload, BenchmarkPlayer } from '../../types'
import {
  Bar,
  Card,
  Delta,
  ErrorBlock,
  LoadingBlock,
  Pill,
  SectionHeader,
} from '../../components/ui'

// ----- Constantes de cor (espelham os tokens Tailwind) ---------------------
const GOLD = '#d4af37'
const ROYAL = '#5b3d8c'
const MUTED = '#a99fbc'
const LINE = '#3a2f4f'
const PANEL = '#241d31'
const CREAM = '#f4efe6'

// ----- Filtros de categoria ------------------------------------------------
type CategoryFilter = 'todos' | 'aprendizado' | 'app-catolico'

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'aprendizado', label: 'Aprendizado' },
  { id: 'app-catolico', label: 'App católico' },
]

const CATEGORY_LABEL: Record<BenchmarkPlayer['category'], string> = {
  aprendizado: 'Aprendizado',
  'app-catolico': 'App católico',
}

// ----- Metricas do grafico e da ordenacao ----------------------------------
type MetricKey = 'social' | 'engagement' | 'growth'

const METRICS: { id: MetricKey; label: string }[] = [
  { id: 'social', label: 'Seguidores (IG + TikTok)' },
  { id: 'engagement', label: 'Engajamento' },
  { id: 'growth', label: 'Crescimento 30d' },
]

// Valor bruto de uma metrica para um player.
function metricValue(p: BenchmarkPlayer, m: MetricKey): number {
  if (m === 'social') return p.instagramFollowers + p.tiktokFollowers
  if (m === 'engagement') return p.engagementRate
  return p.growthPct30d
}

// Formatacao amigavel de uma metrica.
function metricFormat(v: number, m: MetricKey): string {
  if (m === 'social') return compact(v)
  if (m === 'engagement') return ratioPct(v)
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`
}

// Colunas ordenaveis da tabela.
type SortKey =
  | 'name'
  | 'instagramFollowers'
  | 'tiktokFollowers'
  | 'engagementRate'
  | 'postingFrequencyWeek'
  | 'growthPct30d'

// ===========================================================================
export default function BenchmarkSection() {
  const { data, loading, error, reload } = useFetch<BenchmarkPayload>(
    () => api.benchmark(),
    [],
  )

  const [category, setCategory] = useState<CategoryFilter>('todos')
  const [metric, setMetric] = useState<MetricKey>('social')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'instagramFollowers',
    dir: 'desc',
  })

  const players = data?.players ?? []
  const us = useMemo(() => players.find((p) => p.isUs), [players])

  // Filtra por categoria mas sempre inclui o Verbum como referencia.
  const filtered = useMemo(() => {
    if (category === 'todos') return players
    return players.filter((p) => p.isUs || p.category === category)
  }, [players, category])

  // Ordena a tabela; o Verbum permanece no fluxo normal de ordenacao.
  const sorted = useMemo(() => {
    const list = [...filtered]
    list.sort((a, b) => {
      const dir = sort.dir === 'asc' ? 1 : -1
      if (sort.key === 'name') return a.name.localeCompare(b.name) * dir
      return (a[sort.key] - b[sort.key]) * dir
    })
    return list
  }, [filtered, sort])

  if (loading) return <LoadingBlock label="Carregando benchmark…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data || players.length === 0) {
    return <ErrorBlock error="Sem dados de benchmark." onRetry={reload} />
  }

  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' },
    )
  }

  return (
    <div className="fade-in space-y-8">
      <SectionHeader
        icon="⚖️"
        title="Benchmark"
        subtitle="Verbum vs. maiores players — aprendizado e app católico"
        right={
          data.updatedAt ? (
            <span className="text-xs text-muted">
              Atualizado {relativeTime(data.updatedAt)}
            </span>
          ) : undefined
        }
      />

      {/* ----- Filtro por categoria ----- */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setCategory(f.id)}
            className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
              category === f.id
                ? 'border-gold/50 bg-gold/10 text-goldsoft'
                : 'border-line bg-panel text-muted hover:text-cream'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ----- Tabela comparativa ----- */}
      <ComparisonTable rows={sorted} sort={sort} onSort={toggleSort} />

      {/* ----- Grafico comparativo ----- */}
      <MetricChart rows={filtered} metric={metric} onMetric={setMetric} />

      {/* ----- Leitura rapida / gaps ----- */}
      {us && <GapReadout us={us} all={players} />}

      {/* ----- Cartoes de posicionamento ----- */}
      <div>
        <h3 className="section-title mb-4 text-lg">Posicionamento por player</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <PositioningCard key={p.id} player={p} />
          ))}
        </div>
      </div>
    </div>
  )
}

// ===========================================================================
// Tabela comparativa — uma linha por player, Verbum destacado.
// ===========================================================================
function ComparisonTable({
  rows,
  sort,
  onSort,
}: {
  rows: BenchmarkPlayer[]
  sort: { key: SortKey; dir: 'asc' | 'desc' }
  onSort: (key: SortKey) => void
}) {
  // Cabecalho clicavel com indicador de ordenacao.
  function Th({
    label,
    sortKey,
    align = 'right',
  }: {
    label: string
    sortKey?: SortKey
    align?: 'left' | 'right'
  }) {
    const active = sortKey && sort.key === sortKey
    return (
      <th
        className={`px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted ${
          align === 'left' ? 'text-left' : 'text-right'
        } ${sortKey ? 'cursor-pointer select-none hover:text-cream' : ''}`}
        onClick={sortKey ? () => onSort(sortKey) : undefined}
      >
        <span className="inline-flex items-center gap-1">
          {label}
          {active && <span className="text-gold">{sort.dir === 'asc' ? '▲' : '▼'}</span>}
        </span>
      </th>
    )
  }

  return (
    <Card className="card-pad overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line">
            <Th label="Player" sortKey="name" align="left" />
            <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted">
              Categoria
            </th>
            <Th label="IG" sortKey="instagramFollowers" />
            <Th label="TikTok" sortKey="tiktokFollowers" />
            <Th label="Engajamento" sortKey="engagementRate" />
            <Th label="Posts/sem" sortKey="postingFrequencyWeek" />
            <Th label="Cresc. 30d" sortKey="growthPct30d" />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr
              key={p.id}
              className={`border-b border-line/60 ${
                p.isUs ? 'bg-gold/10 ring-1 ring-inset ring-gold/40' : ''
              }`}
            >
              <td className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{p.logoEmoji}</span>
                  <span
                    className={`font-medium ${p.isUs ? 'text-goldsoft' : 'text-cream'}`}
                  >
                    {p.name}
                  </span>
                  {p.isUs && (
                    <span className="rounded-full border border-gold/50 bg-gold/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-goldsoft">
                      Você
                    </span>
                  )}
                </div>
              </td>
              <td className="px-3 py-3">
                <Pill tone={p.category === 'app-catolico' ? 'royal' : 'default'}>
                  {CATEGORY_LABEL[p.category]}
                </Pill>
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-cream">
                {compact(p.instagramFollowers)}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-cream">
                {compact(p.tiktokFollowers)}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-cream">
                {ratioPct(p.engagementRate)}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-cream">
                {p.postingFrequencyWeek}
              </td>
              <td className="px-3 py-3 text-right">
                <div className="flex justify-end">
                  <Delta value={p.growthPct30d} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

// ===========================================================================
// Grafico comparativo — BarChart com metrica selecionavel; Verbum em gold.
// ===========================================================================
function MetricChart({
  rows,
  metric,
  onMetric,
}: {
  rows: BenchmarkPlayer[]
  metric: MetricKey
  onMetric: (m: MetricKey) => void
}) {
  // Dados ordenados desc pela metrica ativa para leitura de ranking.
  const chartData = useMemo(
    () =>
      [...rows]
        .map((p) => ({
          id: p.id,
          name: p.name,
          isUs: p.isUs,
          value: metricValue(p, metric),
        }))
        .sort((a, b) => b.value - a.value),
    [rows, metric],
  )

  return (
    <Card className="card-pad">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title text-lg">Comparativo por métrica</h3>
        <div className="flex flex-wrap gap-2">
          {METRICS.map((m) => (
            <button
              key={m.id}
              onClick={() => onMetric(m.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                metric === m.id
                  ? 'border-gold/50 bg-gold/10 text-goldsoft'
                  : 'border-line bg-panel text-muted hover:text-cream'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
            <CartesianGrid stroke={LINE} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: MUTED, fontSize: 12 }}
              axisLine={{ stroke: LINE }}
              tickLine={false}
              interval={0}
              angle={-18}
              textAnchor="end"
              height={54}
            />
            <YAxis
              tick={{ fill: MUTED, fontSize: 12 }}
              axisLine={{ stroke: LINE }}
              tickLine={false}
              tickFormatter={(v: number) =>
                metric === 'social' ? compact(v) : metricFormat(v, metric)
              }
              width={54}
            />
            <Tooltip
              cursor={{ fill: 'rgba(212,175,55,0.08)' }}
              contentStyle={{
                background: PANEL,
                border: `1px solid ${LINE}`,
                borderRadius: 12,
                color: CREAM,
              }}
              labelStyle={{ color: CREAM, fontWeight: 600 }}
              formatter={(v: number) => [metricFormat(v, metric), METRICS.find((m) => m.id === metric)?.label ?? '']}
            />
            <RBar dataKey="value" radius={[6, 6, 0, 0]}>
              {chartData.map((d) => (
                <Cell key={d.id} fill={d.isUs ? GOLD : ROYAL} />
              ))}
            </RBar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ===========================================================================
// Leitura rapida / gaps — compara o Verbum com a media dos concorrentes.
// ===========================================================================
function GapReadout({ us, all }: { us: BenchmarkPlayer; all: BenchmarkPlayer[] }) {
  const gaps = useMemo(() => computeGaps(us, all), [us, all])

  return (
    <Card className="card-pad">
      <h3 className="section-title mb-1 text-lg">Leitura rápida</h3>
      <p className="mb-4 text-sm text-muted">
        Verbum comparado à média dos concorrentes.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {gaps.map((g) => (
          <div
            key={g.label}
            className="rounded-xl border border-line bg-panel2 p-4"
          >
            <div className="stat-label">{g.label}</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-serif text-2xl font-semibold text-cream">
                {g.usDisplay}
              </span>
              <Delta value={g.diffPct} invert={g.invert} />
            </div>
            <p className="mt-1 text-xs text-muted">{g.note}</p>
          </div>
        ))}
      </div>
    </Card>
  )
}

interface GapItem {
  label: string
  usDisplay: string
  diffPct: number // variacao % vs media dos concorrentes
  invert: boolean // se menor é melhor (nao usado aqui, mantido por clareza)
  note: string
}

// Calcula os gaps do Verbum vs media (e lider) dos concorrentes (isUs === false).
function computeGaps(us: BenchmarkPlayer, all: BenchmarkPlayer[]): GapItem[] {
  const rivals = all.filter((p) => !p.isUs)
  if (rivals.length === 0) return []

  const avg = (fn: (p: BenchmarkPlayer) => number) =>
    rivals.reduce((s, p) => s + fn(p), 0) / rivals.length
  const max = (fn: (p: BenchmarkPlayer) => number) =>
    Math.max(...rivals.map(fn))

  // Variacao percentual relativa (positiva = Verbum acima da referencia).
  const rel = (usV: number, ref: number) => (ref === 0 ? 0 : ((usV - ref) / ref) * 100)

  const engAvg = avg((p) => p.engagementRate)
  const igAvg = avg((p) => p.instagramFollowers)
  const ttMax = max((p) => p.tiktokFollowers)
  const growthAvg = avg((p) => p.growthPct30d)

  const engDiff = rel(us.engagementRate, engAvg)
  const igDiff = rel(us.instagramFollowers, igAvg)
  const ttDiff = rel(us.tiktokFollowers, ttMax)
  const growthDiff = rel(us.growthPct30d, growthAvg)

  const dir = (d: number) => (d >= 0 ? 'acima' : 'abaixo')

  return [
    {
      label: 'Engajamento',
      usDisplay: ratioPct(us.engagementRate),
      diffPct: round(engDiff),
      invert: false,
      note: `${Math.abs(round(engDiff))}% ${dir(engDiff)} da média (${ratioPct(engAvg)}).`,
    },
    {
      label: 'Seguidores no Instagram',
      usDisplay: compact(us.instagramFollowers),
      diffPct: round(igDiff),
      invert: false,
      note: `${Math.abs(round(igDiff))}% ${dir(igDiff)} da média (${compact(igAvg)}).`,
    },
    {
      label: 'Seguidores no TikTok',
      usDisplay: compact(us.tiktokFollowers),
      diffPct: round(ttDiff),
      invert: false,
      note: `${Math.abs(round(ttDiff))}% ${dir(ttDiff)} do líder (${compact(ttMax)}).`,
    },
    {
      label: 'Crescimento 30d',
      usDisplay: `${us.growthPct30d >= 0 ? '+' : ''}${us.growthPct30d.toFixed(1)}%`,
      diffPct: round(growthDiff),
      invert: false,
      note: `${Math.abs(round(growthDiff))}% ${dir(growthDiff)} da média (${growthAvg.toFixed(1)}%).`,
    },
  ]
}

function round(n: number): number {
  return Math.round(n * 10) / 10
}

// ===========================================================================
// Cartao de posicionamento — pilares, formatos (mini barras) e forças.
// ===========================================================================
function PositioningCard({ player }: { player: BenchmarkPlayer }) {
  return (
    <Card
      className={`card-pad ${player.isUs ? 'bg-gold/10 ring-1 ring-inset ring-gold/40' : ''}`}
    >
      {/* Cabecalho do card */}
      <div className="mb-3 flex items-center gap-2">
        <span className="text-2xl">{player.logoEmoji}</span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`truncate font-serif text-lg font-semibold ${
                player.isUs ? 'text-goldsoft' : 'text-cream'
              }`}
            >
              {player.name}
            </span>
            {player.isUs && (
              <span className="rounded-full border border-gold/50 bg-gold/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-goldsoft">
                Você
              </span>
            )}
          </div>
          <div className="mt-0.5">
            <Pill tone={player.category === 'app-catolico' ? 'royal' : 'default'}>
              {CATEGORY_LABEL[player.category]}
            </Pill>
          </div>
        </div>
      </div>

      <p className="mb-4 text-sm text-muted">{player.positioning}</p>

      {/* Pilares de conteudo */}
      {player.contentPillars.length > 0 && (
        <div className="mb-4">
          <div className="stat-label mb-2">Pilares</div>
          <div className="flex flex-wrap gap-1.5">
            {player.contentPillars.map((pillar) => (
              <span
                key={pillar}
                className="rounded-full border border-line bg-panel px-2.5 py-0.5 text-xs text-cream"
              >
                {pillar}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Formatos com mini barras */}
      {player.formats.length > 0 && (
        <div className="mb-4">
          <div className="stat-label mb-2">Formatos</div>
          <div className="space-y-2">
            {player.formats.map((f) => (
              <div key={f.format}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-cream">{f.format}</span>
                  <span className="tabular-nums text-muted">{f.sharePct}%</span>
                </div>
                <Bar value={f.sharePct} max={100} tone={player.isUs ? 'gold' : 'royal'} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Forças */}
      {player.strengths.length > 0 && (
        <div>
          <div className="stat-label mb-2">Forças</div>
          <ul className="space-y-1">
            {player.strengths.map((s) => (
              <li key={s} className="flex gap-2 text-sm text-cream">
                <span className="mt-0.5 text-gold">◆</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
