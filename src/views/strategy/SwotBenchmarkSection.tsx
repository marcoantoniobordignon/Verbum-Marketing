// Secao "SWOT & Benchmark" (aba de estrategia).
// Combina a matriz SWOT editavel/persistida (workspace) com o benchmark
// qualitativo dos players de aprendizado cristao (api.benchmark()).
import React, { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  Label,
} from 'recharts'
import type { Swot, BenchmarkPlayer } from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { Card, SectionHeader, Pill, Delta, LoadingBlock, ErrorBlock } from '../../components/ui'
import { EditableList, SaveBar } from '../../components/editable'
import { compact, ratioPct } from '../../lib/format'

// ---------------------------------------------------------------------------
// Tokens de cor (hex) usados nos graficos recharts (nao herdam Tailwind).
// ---------------------------------------------------------------------------
const HEX = {
  gold: '#d4af37',
  sage: '#6b8f71',
  rose: '#c96b7f',
  royal: '#5b3d8c',
  muted: '#a99fbc',
} as const

const TOOLTIP_STYLE = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 10,
  color: '#f4efe6',
  fontSize: 12,
} as const

// ===========================================================================
// Componente principal
// ===========================================================================
export default function SwotBenchmarkSection() {
  return (
    <div className="fade-in space-y-10">
      <SectionHeader
        title="SWOT & Benchmark"
        subtitle="Sua matriz estratégica e comparação com os players de aprendizado cristão."
      />
      <SwotMatrix />
      <Benchmark />
    </div>
  )
}

// ===========================================================================
// 2. Matriz SWOT — editavel e persistida
// ===========================================================================
type SwotKey = keyof Swot

// Config de cada quadrante da matriz 2x2.
const QUADRANTS: {
  key: SwotKey
  label: string
  icon: string
  tone: 'sage' | 'rose' | 'gold' | 'royal'
  border: string
  ring: string
}[] = [
  { key: 'strengths', label: 'Forças (interno +)', icon: '💪', tone: 'sage', border: 'border-sage/40', ring: 'bg-sage/5' },
  { key: 'weaknesses', label: 'Fraquezas (interno −)', icon: '⚠️', tone: 'rose', border: 'border-rose/40', ring: 'bg-rose/5' },
  { key: 'opportunities', label: 'Oportunidades (externo +)', icon: '🚀', tone: 'gold', border: 'border-gold/40', ring: 'bg-gold/5' },
  { key: 'threats', label: 'Ameaças (externo −)', icon: '🛡️', tone: 'royal', border: 'border-royal/50', ring: 'bg-royal/10' },
]

// Cruzamentos estrategicos classicos (estaticos, so para orientar o usuario).
const CROSSINGS: { code: string; tone: 'sage' | 'gold' | 'rose' | 'royal'; text: string }[] = [
  { code: 'FO', tone: 'sage', text: 'Use forças para capturar oportunidades (estratégia ofensiva).' },
  { code: 'FA', tone: 'gold', text: 'Use forças para neutralizar ameaças (defesa ativa).' },
  { code: 'DO', tone: 'rose', text: 'Corrija fraquezas aproveitando oportunidades (reforço).' },
  { code: 'DA', tone: 'royal', text: 'Minimize fraquezas e evite ameaças (contenção/sobrevivência).' },
]

function SwotMatrix() {
  const { workspace, loading, saveStatus, save } = useWorkspace()

  // Rascunho local, sincronizado a partir do workspace ao carregar.
  const [draft, setDraft] = useState<Swot | null>(null)

  useEffect(() => {
    if (workspace?.swot) setDraft(workspace.swot)
  }, [workspace?.swot])

  if (loading || !workspace) return <LoadingBlock label="Carregando matriz SWOT…" />
  if (!draft) return <LoadingBlock label="Preparando editor…" />

  const dirty = JSON.stringify(draft) !== JSON.stringify(workspace.swot)

  // Atualiza um dos quatro arrays do SWOT.
  const setList = (key: SwotKey, items: string[]) =>
    setDraft((prev) => (prev ? { ...prev, [key]: items } : prev))

  return (
    <section>
      <div className="mb-4">
        <h3 className="font-serif text-xl font-semibold text-cream">Matriz SWOT</h3>
        <p className="mt-1 text-sm text-muted">
          Análise interna (forças/fraquezas) e externa (oportunidades/ameaças) do Verbum.
        </p>
      </div>

      {/* Matriz 2x2: 2 colunas no desktop, 1 no mobile */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {QUADRANTS.map((q) => (
          <Card key={q.key} className={`card-pad ${q.border} ${q.ring}`}>
            <div className="mb-3 flex items-center gap-2">
              <span className="text-xl">{q.icon}</span>
              <h4 className="font-semibold text-cream">{q.label}</h4>
              <span className="ml-auto">
                <Pill tone={q.tone}>{draft[q.key].length}</Pill>
              </span>
            </div>
            <EditableList
              items={draft[q.key]}
              onChange={(items) => setList(q.key, items)}
              tone={q.tone}
            />
          </Card>
        ))}
      </div>

      {/* Rodape: cruzamentos estrategicos (FO/FA/DO/DA) */}
      <Card className="card-pad mt-4">
        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
          Cruzamentos estratégicos
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CROSSINGS.map((c) => (
            <div key={c.code} className="rounded-lg border border-line bg-ink/40 p-3">
              <Pill tone={c.tone}>{c.code}</Pill>
              <p className="mt-2 text-xs leading-relaxed text-muted">{c.text}</p>
            </div>
          ))}
        </div>
      </Card>

      <SaveBar
        status={saveStatus}
        dirty={dirty}
        onSave={() => save('swot', draft)}
        hint={dirty ? 'Matriz SWOT com alterações não salvas.' : undefined}
      />
    </section>
  )
}

// ===========================================================================
// 3. Benchmark — players de aprendizado cristao (qualitativo/estrategico)
// ===========================================================================
type BenchmarkFilter = 'aprendizado' | 'todos'

function Benchmark() {
  const { data, loading, error, reload } = useFetch(() => api.benchmark(), [])
  const [filter, setFilter] = useState<BenchmarkFilter>('aprendizado')

  if (loading) return <LoadingBlock label="Carregando benchmark…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data) return <ErrorBlock error="Sem dados de benchmark." onRetry={reload} />

  const all = data.players

  // Filtro: por padrao mostra 'aprendizado' + o Verbum; "todos" mostra tudo.
  const players =
    filter === 'todos' ? all : all.filter((p) => p.category === 'aprendizado' || p.isUs)

  const us = all.find((p) => p.isUs) ?? null

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-semibold text-cream">
            Benchmark — aprendizado cristão
          </h3>
          <p className="mt-1 text-sm text-muted">
            Foco em posicionamento e diferenciação estratégica frente aos concorrentes.
          </p>
        </div>
        {/* Toggle Aprendizado / Todos */}
        <div className="inline-flex rounded-lg border border-line bg-ink/40 p-1">
          {(['aprendizado', 'todos'] as BenchmarkFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition ${
                filter === f ? 'bg-gold/20 text-goldsoft' : 'text-muted hover:text-cream'
              }`}
            >
              {f === 'aprendizado' ? 'Aprendizado' : 'Todos'}
            </button>
          ))}
        </div>
      </div>

      <ComparisonTable players={players} />
      <PositioningMap players={players} />
      <PositioningCards players={players} />
      <GapReading us={us} peers={all} />
    </section>
  )
}

// --- Tabela/grade comparativa ----------------------------------------------
function ComparisonTable({ players }: { players: BenchmarkPlayer[] }) {
  return (
    <Card className="card-pad overflow-hidden">
      <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
        Comparativo dos players
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
              <th className="py-2 pr-4 font-medium">Player</th>
              <th className="py-2 pr-4 font-medium">Categoria</th>
              <th className="py-2 pr-4 font-medium">Posicionamento</th>
              <th className="py-2 pr-4 text-right font-medium">Crescimento 30d</th>
              <th className="py-2 pr-4 text-right font-medium">Seguidores</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr
                key={p.id}
                className={`border-b border-line/60 align-top ${p.isUs ? 'bg-gold/10' : ''}`}
              >
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{p.logoEmoji}</span>
                    <span className="font-medium text-cream">{p.name}</span>
                    {p.isUs && <Pill tone="gold">Você</Pill>}
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <Pill tone={p.category === 'aprendizado' ? 'sage' : 'royal'}>
                    {p.category === 'aprendizado' ? 'Aprendizado' : 'App católico'}
                  </Pill>
                </td>
                <td className="max-w-[280px] py-3 pr-4 text-xs leading-relaxed text-muted">
                  {p.positioning}
                </td>
                <td className="py-3 pr-4 text-right">
                  <Delta value={p.growthPct30d} />
                </td>
                <td className="py-3 pr-4 text-right font-medium text-cream">
                  {compact(p.instagramFollowers + p.tiktokFollowers)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// --- Mapa de posicionamento (ScatterChart) ---------------------------------
interface ScatterDatum {
  x: number // frequencia de postagem/semana
  y: number // engajamento (%)
  name: string
  logoEmoji: string
  isUs: boolean
}

function PositioningMap({ players }: { players: BenchmarkPlayer[] }) {
  const points: ScatterDatum[] = useMemo(
    () =>
      players.map((p) => ({
        x: p.postingFrequencyWeek,
        y: +(p.engagementRate * 100).toFixed(2),
        name: p.name,
        logoEmoji: p.logoEmoji,
        isUs: p.isUs,
      })),
    [players],
  )

  return (
    <Card className="card-pad">
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
        Mapa de posicionamento
      </h4>
      <p className="mb-3 text-xs text-muted">
        Eixo X: posts por semana · Eixo Y: engajamento (%). O Verbum aparece em dourado.
      </p>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 16, bottom: 24, left: 4 }}>
            <CartesianGrid stroke="#3a2f4f" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              name="Posts/semana"
              tick={{ fill: HEX.muted, fontSize: 11 }}
              stroke="#3a2f4f"
            >
              <Label value="Frequência (posts/semana)" position="bottom" fill={HEX.muted} fontSize={11} />
            </XAxis>
            <YAxis
              type="number"
              dataKey="y"
              name="Engajamento"
              unit="%"
              tick={{ fill: HEX.muted, fontSize: 11 }}
              stroke="#3a2f4f"
            >
              <Label
                value="Engajamento (%)"
                angle={-90}
                position="insideLeft"
                fill={HEX.muted}
                fontSize={11}
                style={{ textAnchor: 'middle' }}
              />
            </YAxis>
            <ZAxis range={[120, 120]} />
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: HEX.muted }}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: '#f4efe6' }}
              formatter={(value: number, key: string) =>
                key === 'Engajamento' ? [`${value}%`, 'Engajamento'] : [value, 'Posts/semana']
              }
              content={<ScatterTooltip />}
            />
            <Scatter data={points} name="Players">
              {points.map((pt, i) => (
                <Cell key={i} fill={pt.isUs ? HEX.gold : HEX.royal} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// Tooltip customizado escuro para o mapa de posicionamento.
function ScatterTooltip({ active, payload }: { active?: boolean; payload?: { payload: ScatterDatum }[] }) {
  if (!active || !payload || payload.length === 0) return null
  const d = payload[0].payload
  return (
    <div style={TOOLTIP_STYLE} className="px-3 py-2">
      <div className="flex items-center gap-2 font-medium">
        <span>{d.logoEmoji}</span>
        <span>{d.name}</span>
        {d.isUs && <span style={{ color: HEX.gold }}>· Você</span>}
      </div>
      <div style={{ color: HEX.muted }} className="mt-1 text-xs">
        {d.x} posts/sem · {d.y}% engajamento
      </div>
    </div>
  )
}

// --- Cartoes de posicionamento ---------------------------------------------
function PositioningCards({ players }: { players: BenchmarkPlayer[] }) {
  return (
    <div>
      <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
        Cartões de posicionamento
      </h4>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {players.map((p) => (
          <Card
            key={p.id}
            className={`card-pad ${p.isUs ? 'border-gold/50 bg-gold/10' : ''}`}
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="text-2xl">{p.logoEmoji}</span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-cream">{p.name}</span>
                  {p.isUs && <Pill tone="gold">Você</Pill>}
                </div>
                <span className="text-xs text-muted">
                  {p.category === 'aprendizado' ? 'Aprendizado' : 'App católico'}
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-cream/90">{p.positioning}</p>

            {/* Pilares de conteudo como chips */}
            {p.contentPillars.length > 0 && (
              <div className="mt-3">
                <div className="mb-1.5 text-xs uppercase tracking-wider text-muted">Pilares</div>
                <div className="flex flex-wrap gap-1.5">
                  {p.contentPillars.map((pillar, i) => (
                    <Pill key={i} tone="royal">
                      {pillar}
                    </Pill>
                  ))}
                </div>
              </div>
            )}

            {/* Forcas como bullets */}
            {p.strengths.length > 0 && (
              <div className="mt-3">
                <div className="mb-1.5 text-xs uppercase tracking-wider text-muted">Forças</div>
                <ul className="space-y-1">
                  {p.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-muted">
                      <span className="mt-0.5 text-sage">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}

// --- Leitura de gaps: Verbum vs. media dos players 'aprendizado' -----------
function GapReading({ us, peers }: { us: BenchmarkPlayer | null; peers: BenchmarkPlayer[] }) {
  // Media calculada apenas entre concorrentes de 'aprendizado' (exclui o Verbum).
  const stats = useMemo(() => {
    const rivals = peers.filter((p) => p.category === 'aprendizado' && !p.isUs)
    if (!us || rivals.length === 0) return null
    const avgEng = rivals.reduce((s, p) => s + p.engagementRate, 0) / rivals.length
    const avgGrowth = rivals.reduce((s, p) => s + p.growthPct30d, 0) / rivals.length
    return {
      rivals: rivals.length,
      engDiff: us.engagementRate - avgEng, // fracao 0..1
      avgEng,
      growthDiff: us.growthPct30d - avgGrowth, // pontos percentuais
      avgGrowth,
    }
  }, [us, peers])

  if (!us || !stats) return null

  return (
    <Card className="card-pad">
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
        Leitura de gaps
      </h4>
      <p className="mb-4 text-xs text-muted">
        Verbum comparado à média de {stats.rivals} player(s) de aprendizado cristão.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GapCard
          title="Engajamento"
          usValue={ratioPct(us.engagementRate)}
          avgValue={ratioPct(stats.avgEng)}
          diffLabel={`${stats.engDiff >= 0 ? '+' : ''}${(stats.engDiff * 100).toFixed(1).replace('.', ',')} p.p.`}
          positive={stats.engDiff >= 0}
        />
        <GapCard
          title="Crescimento 30d"
          usValue={`${us.growthPct30d.toFixed(1).replace('.', ',')}%`}
          avgValue={`${stats.avgGrowth.toFixed(1).replace('.', ',')}%`}
          diffLabel=""
          positive={stats.growthDiff >= 0}
          delta={stats.growthDiff}
        />
      </div>
    </Card>
  )
}

function GapCard({
  title,
  usValue,
  avgValue,
  diffLabel,
  positive,
  delta,
}: {
  title: string
  usValue: string
  avgValue: string
  diffLabel: string
  positive: boolean
  delta?: number
}) {
  return (
    <div className={`rounded-lg border p-4 ${positive ? 'border-sage/40 bg-sage/5' : 'border-rose/40 bg-rose/5'}`}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-cream">{title}</span>
        {delta !== undefined ? (
          <Delta value={delta} suffix=" p.p." />
        ) : (
          <span className={`text-sm font-semibold ${positive ? 'text-sage' : 'text-rose'}`}>
            {diffLabel}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <div>
          <div className="text-xs text-muted">Verbum</div>
          <div className="font-serif text-xl font-semibold text-cream">{usValue}</div>
        </div>
        <span className="text-muted">vs.</span>
        <div>
          <div className="text-xs text-muted">Média</div>
          <div className="font-serif text-xl font-semibold text-muted">{avgValue}</div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        {positive
          ? `O Verbum está acima da média em ${title.toLowerCase()}. Mantenha e amplifique.`
          : `O Verbum está abaixo da média em ${title.toLowerCase()}. Priorize melhorar este ponto.`}
      </p>
    </div>
  )
}
