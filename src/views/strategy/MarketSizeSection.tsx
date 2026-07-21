// ===========================================================================
// Secao "Tamanho de Mercado" (aba Estrategia) do dashboard do Verbum.
// Combina dados REAIS de populacao (IBGE, via api.marketSize) com premissas
// editaveis (workspace.marketAssumptions) para calcular o funil TAM/SAM/SOM
// ao vivo — mercado total, atingivel e obtivel, em pessoas e em R$/ano.
// Inclui distribuicao regional/estadual real, segmentos relacionados e fontes.
// ===========================================================================
import React, { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar as RBar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  type TooltipProps,
} from 'recharts'

import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { useWorkspace } from '../../lib/workspace'
import type { MarketAssumptions, RelatedSegment } from '../../types'
import {
  Card,
  SectionHeader,
  Stat,
  Pill,
  Bar,
  LoadingBlock,
  ErrorBlock,
} from '../../components/ui'
import { NumberField, TextField, SaveBar, FieldLabel } from '../../components/editable'
import { compact, int, pct } from '../../lib/format'

// ---------------------------------------------------------------------------
// Formatacao (R$ pt-BR)
// ---------------------------------------------------------------------------

const brlFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
})
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Dinheiro compacto: "R$ 1,6 mi"
function brlCompact(n: number): string {
  return `R$ ${compact(Number.isFinite(n) ? n : 0)}`
}

// Gera id simples sem dependencias externas.
function newId(): string {
  return `seg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

// ---------------------------------------------------------------------------
// Cores / estilo dos graficos (hex recharts do design system)
// ---------------------------------------------------------------------------

const COLORS = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
  muted: '#a99fbc',
} as const

const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

// Tooltip escuro que formata numeros de pessoas.
function PeopleTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{label}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} style={{ color: p.color }}>
          {p.name}: {int(Number(p.value ?? 0))}
        </div>
      ))}
    </div>
  )
}

const axisNum = {
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
} as const

// ---------------------------------------------------------------------------
// Niveis do funil TAM/SAM/SOM
// ---------------------------------------------------------------------------

interface FunnelLevel {
  key: 'pop' | 'tam' | 'sam' | 'som'
  label: string
  meaning: string // o que a sigla significa em linguagem simples
  people: number
  value: number // R$/ano
  color: string
  highlight?: boolean
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function MarketSizeSection() {
  // Dado REAL (IBGE) e premissas editaveis (workspace).
  const fetchState = useFetch(() => api.marketSize(), [])
  const { data, loading: loadingData, error: errorData, reload: reloadData } = fetchState
  const {
    workspace,
    loading: loadingWs,
    error: errorWs,
    reload: reloadWs,
    saveStatus,
    save,
  } = useWorkspace()

  // Estado local editavel (clone das premissas do workspace).
  const [assumptions, setAssumptions] = useState<MarketAssumptions | null>(null)
  useEffect(() => {
    if (workspace) setAssumptions(structuredClone(workspace.marketAssumptions))
  }, [workspace])

  const dirty = useMemo(() => {
    if (!workspace || !assumptions) return false
    return JSON.stringify(assumptions) !== JSON.stringify(workspace.marketAssumptions)
  }, [workspace, assumptions])

  // ----- Calculo do funil (recalcula ao vivo) ------------------------------
  const funnel = useMemo<FunnelLevel[]>(() => {
    if (!data || !assumptions) return []
    const pop = data.brazilPopulation
    const a = assumptions
    const tam = pop * (a.catholicPct / 100)
    const sam =
      tam * (a.internetPct / 100) * (a.ageTargetPct / 100) * (a.interestPct / 100)
    const som = sam * (a.payingPct / 100)
    const t = a.avgAnnualTicket
    return [
      {
        key: 'pop',
        label: 'População do Brasil',
        meaning: `Base real do IBGE (${data.populationYear})`,
        people: pop,
        value: pop * t,
        color: COLORS.muted,
      },
      {
        key: 'tam',
        label: 'TAM · Mercado total',
        meaning: 'Católicos no Brasil (teto teórico)',
        people: tam,
        value: tam * t,
        color: COLORS.royal,
      },
      {
        key: 'sam',
        label: 'SAM · Mercado atingível',
        meaning: 'Com internet, na faixa etária e interessados',
        people: sam,
        value: sam * t,
        color: COLORS.gold,
      },
      {
        key: 'som',
        label: 'SOM · Mercado obtível',
        meaning: 'Quem realmente pagaria (realista)',
        people: som,
        value: som * t,
        color: COLORS.sage,
        highlight: true,
      },
    ]
  }, [data, assumptions])

  // ----- Distribuicao regional (dado real) + TAM por regiao ----------------
  const regionData = useMemo(() => {
    if (!data || !assumptions) return []
    return data.byRegion.map((r) => ({
      region: r.region,
      populacao: r.population,
      tam: Math.round(r.population * (assumptions.catholicPct / 100)),
      pct: r.pct,
    }))
  }, [data, assumptions])

  // Top-8 estados (dado real do IBGE).
  const topStates = useMemo(() => {
    if (!data) return []
    return [...data.byState]
      .sort((a, b) => b.population - a.population)
      .slice(0, 8)
      .map((s) => ({ uf: s.uf, name: s.name, populacao: s.population }))
  }, [data])

  // ----- Segmentos relacionados (pessoas = pop x populationPct/100) --------
  const segments = useMemo(() => {
    if (!data || !assumptions) return []
    const pop = data.brazilPopulation
    return assumptions.relatedSegments.map((s) => ({
      ...s,
      people: pop * (s.populationPct / 100),
    }))
  }, [data, assumptions])
  const maxSegPeople = useMemo(
    () => segments.reduce((m, s) => Math.max(m, s.people), 0),
    [segments],
  )

  // ----- Loading / erro combinados -----------------------------------------
  if (loadingData || loadingWs || !data || !assumptions) {
    return <LoadingBlock label="Carregando dados de mercado (IBGE)…" />
  }
  if (errorData) return <ErrorBlock error={errorData} onRetry={reloadData} />
  if (errorWs) return <ErrorBlock error={errorWs} onRetry={reloadWs} />

  const som = funnel.find((l) => l.key === 'som')!
  const tam = funnel.find((l) => l.key === 'tam')!
  const sam = funnel.find((l) => l.key === 'sam')!
  const popBR = data.brazilPopulation

  // ----- Mutadores das premissas -------------------------------------------
  const setField = (patch: Partial<MarketAssumptions>) =>
    setAssumptions((p) => (p ? { ...p, ...patch } : p))

  const updateSegment = (id: string, patch: Partial<RelatedSegment>) =>
    setAssumptions((p) =>
      p
        ? {
            ...p,
            relatedSegments: p.relatedSegments.map((s) =>
              s.id === id ? { ...s, ...patch } : s,
            ),
          }
        : p,
    )
  const removeSegment = (id: string) =>
    setAssumptions((p) =>
      p ? { ...p, relatedSegments: p.relatedSegments.filter((s) => s.id !== id) } : p,
    )
  const addSegment = () =>
    setAssumptions((p) =>
      p
        ? {
            ...p,
            relatedSegments: [
              ...p.relatedSegments,
              { id: newId(), name: 'Novo segmento', populationPct: 1, note: '' },
            ],
          }
        : p,
    )

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="🌎"
        title="Tamanho de Mercado"
        subtitle="TAM · SAM · SOM — ancorado em dados reais do IBGE"
        right={
          data.live ? (
            <Pill tone="sage">● IBGE ao vivo</Pill>
          ) : (
            <Pill tone="gold">dados de referência</Pill>
          )
        }
      />

      {/* 2a. Cards de resumo */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="TAM · católicos no Brasil" value={compact(tam.people)} hint={`${brlCompact(tam.value)}/ano teórico`} />
        <Stat label="SAM · atingível" value={compact(sam.people)} hint={`${brlCompact(sam.value)}/ano`} />
        <Stat label="SOM · obtível" value={compact(som.people)} hint="Quem realmente pagaria" />
        <div className="card card-pad border-sage/40 bg-sage/5">
          <div className="stat-label">Receita potencial realista</div>
          <div className="mt-2 font-serif text-3xl font-semibold text-sage">{brl(som.value)}</div>
          <div className="mt-1 text-xs text-muted">SOM × ticket médio anual · /ano</div>
        </div>
      </div>

      {/* 2b. Funil descendente TAM/SAM/SOM (peca central) */}
      <Card className="card-pad">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg text-cream">Funil de mercado</h3>
            <p className="mt-1 text-sm text-muted">
              De toda a população do Brasil até quem realmente pagaria. Largura indicativa;
              números exatos ao lado.
            </p>
          </div>
          <Pill tone="sage">SOM em destaque</Pill>
        </div>

        <div className="space-y-3">
          {funnel.map((l) => {
            // Largura proporcional (com piso p/ legibilidade dos menores).
            const ratio = popBR > 0 ? l.people / popBR : 0
            const width = 34 + 66 * ratio
            const shareOfPop = ratio * 100
            return (
              <div key={l.key} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                {/* Barra do nivel */}
                <div className="min-w-0 flex-1">
                  <div
                    className={`relative overflow-hidden rounded-lg px-4 py-3 transition-all ${
                      l.highlight ? 'ring-1 ring-sage/60' : ''
                    }`}
                    style={{
                      width: `${width}%`,
                      minWidth: 180,
                      background: `linear-gradient(90deg, ${l.color}33, ${l.color}14)`,
                      borderLeft: `3px solid ${l.color}`,
                    }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-cream">{l.label}</span>
                      <span className="whitespace-nowrap font-serif text-lg font-semibold text-cream">
                        {compact(l.people)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-3">
                      <span className="truncate text-xs text-muted">{l.meaning}</span>
                      <span className="whitespace-nowrap text-xs text-goldsoft">{brlCompact(l.value)}/ano</span>
                    </div>
                  </div>
                </div>
                {/* Numeros exatos */}
                <div className="shrink-0 text-xs text-muted sm:w-44 sm:text-right">
                  <span className="text-cream">{int(l.people)}</span> pessoas
                  <span className="mx-1 text-line">·</span>
                  {pct(shareOfPop)} da pop.
                </div>
              </div>
            )
          })}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          <span className="text-cream">TAM</span> = todos os católicos no Brasil (teto teórico).{' '}
          <span className="text-cream">SAM</span> = quem tem internet, está na faixa etária e demonstra
          interesse. <span className="text-cream">SOM</span> = a fatia que realmente pagaria — o mercado
          acionável hoje.
        </p>
      </Card>

      {/* 3. Premissas editaveis */}
      <Card className="card-pad">
        <div className="mb-4">
          <h3 className="font-serif text-lg text-cream">Premissas do funil</h3>
          <p className="mt-1 text-sm text-muted">
            Ajuste os percentuais e o funil recalcula na hora.
            <span className="ml-1 text-sage">Verde</span> = ancorado em fonte (IBGE);
            <span className="ml-1 text-goldsoft">dourado</span> = premissa sua (editável).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <NumberField
              label="% de católicos (IBGE/Censo)"
              value={assumptions.catholicPct}
              onChange={(v) => setField({ catholicPct: v })}
              suffix="%"
              step={0.5}
            />
            <SourceTag kind="fonte">Censo IBGE de religião</SourceTag>
          </div>
          <div>
            <NumberField
              label="% com internet (IBGE/TIC)"
              value={assumptions.internetPct}
              onChange={(v) => setField({ internetPct: v })}
              suffix="%"
              step={0.5}
            />
            <SourceTag kind="fonte">PNAD/TIC Domicílios</SourceTag>
          </div>
          <div>
            <NumberField
              label="% na faixa etária-alvo"
              value={assumptions.ageTargetPct}
              onChange={(v) => setField({ ageTargetPct: v })}
              suffix="%"
              step={0.5}
            />
            <SourceTag kind="premissa">Premissa sua</SourceTag>
          </div>
          <div>
            <NumberField
              label="% interessado em aprofundar a fé"
              value={assumptions.interestPct}
              onChange={(v) => setField({ interestPct: v })}
              suffix="%"
              step={0.5}
            />
            <SourceTag kind="premissa">Premissa sua</SourceTag>
          </div>
          <div>
            <NumberField
              label="% disposto a pagar"
              value={assumptions.payingPct}
              onChange={(v) => setField({ payingPct: v })}
              suffix="%"
              step={0.5}
            />
            <SourceTag kind="premissa">Premissa sua</SourceTag>
          </div>
          <div>
            <NumberField
              label="Ticket médio anual"
              value={assumptions.avgAnnualTicket}
              onChange={(v) => setField({ avgAnnualTicket: v })}
              prefix="R$"
              step={10}
            />
            <SourceTag kind="premissa">Premissa sua</SourceTag>
          </div>
        </div>
      </Card>

      {/* 4. Distribuicao regional (dado real do IBGE) */}
      <Card className="card-pad">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg text-cream">Onde o mercado se concentra</h3>
            <p className="mt-1 text-sm text-muted">
              População por região (IBGE) e o TAM correspondente (× {pct(assumptions.catholicPct)} católicos).
            </p>
          </div>
          {data.live && <Pill tone="sage">● dado real</Pill>}
        </div>
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
              <XAxis dataKey="region" {...axisNum} />
              <YAxis {...axisNum} width={52} tickFormatter={(v: number) => compact(v)} />
              <Tooltip content={<PeopleTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
              <RBar dataKey="populacao" name="População" fill={COLORS.royal} radius={[3, 3, 0, 0]} />
              <RBar dataKey="tam" name="TAM (católicos)" fill={COLORS.gold} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Bonus: top-8 estados em barras horizontais */}
        {topStates.length > 0 && (
          <div className="mt-6">
            <FieldLabel>Top 8 estados por população (IBGE)</FieldLabel>
            <div style={{ height: Math.max(200, topStates.length * 34) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topStates}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 0, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} horizontal={false} />
                  <XAxis type="number" {...axisNum} tickFormatter={(v: number) => compact(v)} />
                  <YAxis type="category" dataKey="uf" {...axisNum} width={44} />
                  <Tooltip content={<PeopleTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
                  <RBar dataKey="populacao" name="População" radius={[0, 3, 3, 0]}>
                    {topStates.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? COLORS.gold : COLORS.royal} />
                    ))}
                  </RBar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Card>

      {/* 5. Segmentos relacionados */}
      <Card className="card-pad">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg text-cream">Segmentos relacionados</h3>
            <p className="mt-1 text-sm text-muted">
              O nicho vs. segmentos adjacentes (cristãos amplos, jovens, EAD…). Pessoas = população ×
              % do segmento.
            </p>
          </div>
          <button className="btn-ghost whitespace-nowrap" onClick={addSegment}>
            + Adicionar segmento
          </button>
        </div>

        <div className="space-y-4">
          {segments.map((s) => (
            <div key={s.id} className="rounded-xl border border-line bg-ink/40 p-4">
              <div className="grid gap-3 md:grid-cols-[1fr_140px_auto] md:items-start">
                <TextField
                  label="Segmento"
                  value={s.name}
                  onChange={(v) => updateSegment(s.id, { name: v })}
                  placeholder="Nome do segmento"
                />
                <NumberField
                  label="% da população"
                  value={s.populationPct}
                  onChange={(v) => updateSegment(s.id, { populationPct: v })}
                  suffix="%"
                  step={0.5}
                />
                <button
                  onClick={() => removeSegment(s.id)}
                  className="mt-6 text-muted transition hover:text-rose"
                  title="Remover segmento"
                >
                  ✕
                </button>
              </div>
              <div className="mt-3">
                <TextField
                  label="Nota"
                  value={s.note}
                  onChange={(v) => updateSegment(s.id, { note: v })}
                  placeholder="Por que este segmento importa…"
                />
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1">
                  <Bar value={s.people} max={maxSegPeople || 1} tone="royal" />
                </div>
                <span className="whitespace-nowrap font-serif text-lg font-semibold text-cream">
                  {compact(s.people)}
                </span>
                <span className="whitespace-nowrap text-xs text-muted">{pct(s.populationPct)} da pop.</span>
              </div>
            </div>
          ))}
          {segments.length === 0 && (
            <p className="py-4 text-center text-sm text-muted">
              Nenhum segmento cadastrado. Use “+ Adicionar segmento”.
            </p>
          )}
        </div>
      </Card>

      {/* 6. Fontes */}
      <Card className="card-pad">
        <div className="mb-4 flex items-center gap-2">
          <span className="text-gold">📚</span>
          <h3 className="font-serif text-lg text-cream">Fontes</h3>
        </div>
        <p className="mb-4 text-sm text-muted">
          A <span className="text-sage">população é real (IBGE)</span>. Os percentuais de religião e
          internet são de <span className="text-goldsoft">referência</span> e editáveis nas premissas
          acima.
        </p>
        <ul className="space-y-2">
          {data.references.map((r, i) => (
            <li
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-ink/40 px-4 py-2.5"
            >
              <div className="min-w-0">
                <span className="text-sm text-cream">{r.label}</span>
                <span className="ml-2 text-sm font-semibold text-goldsoft">{r.value}</span>
              </div>
              <div className="flex items-center gap-2">
                <Pill tone={r.source === 'IBGE' ? 'sage' : 'gold'}>{r.source}</Pill>
                {r.url && (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-muted underline decoration-line underline-offset-2 transition hover:text-cream"
                  >
                    ver fonte ↗
                  </a>
                )}
              </div>
            </li>
          ))}
          {data.references.length === 0 && (
            <li className="text-sm text-muted">Sem referências cadastradas.</li>
          )}
        </ul>
        {data.note && <p className="mt-4 text-xs text-muted">{data.note}</p>}
      </Card>

      {/* 7. SaveBar (persiste as premissas) */}
      <SaveBar
        status={saveStatus}
        dirty={dirty}
        onSave={() => save('marketAssumptions', assumptions)}
        hint={dirty ? 'Premissas alteradas — salve para persistir.' : undefined}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Selo que distingue premissa (editavel) de fonte (ancorada em dado real).
// ---------------------------------------------------------------------------
function SourceTag({ kind, children }: { kind: 'fonte' | 'premissa'; children: React.ReactNode }) {
  const isFonte = kind === 'fonte'
  return (
    <span
      className={`mt-1.5 inline-flex items-center gap-1 text-[11px] ${
        isFonte ? 'text-sage' : 'text-goldsoft'
      }`}
    >
      <span>{isFonte ? '◆' : '✎'}</span>
      {children}
    </span>
  )
}
