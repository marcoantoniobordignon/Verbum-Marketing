// ===========================================================================
// Secao de KPIs (aba Estrategia) do dashboard do Verbum.
// Painel financeiro/comercial editavel e persistido em workspace.kpis.
// Alem dos numeros brutos, entrega: totais do periodo, scorecard de saude
// com benchmarks, diagnostico automatico e metricas de aquisicao/retencao
// (CAC, LTV, ROAS, payback, churn, MoM, base ativa estimada).
// ===========================================================================
import React, { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  AreaChart,
  Area,
  Line,
  Bar as RBar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  type TooltipProps,
} from 'recharts'

import { useWorkspace } from '../../lib/workspace'
import type { KpiState, KpiMonth } from '../../types'
import {
  Card,
  SectionHeader,
  Delta,
  Pill,
  LoadingBlock,
  ErrorBlock,
} from '../../components/ui'
import { NumberField, SaveBar, FieldLabel } from '../../components/editable'
import { compact, int } from '../../lib/format'

// ---------------------------------------------------------------------------
// Helpers de formatacao
// ---------------------------------------------------------------------------

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Dinheiro compacto: R$ 12,5 mil
function brlCompact(n: number): string {
  return `R$ ${compact(Number.isFinite(n) ? n : 0)}`
}
function pctBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}%`
}
function signedPct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(digits).replace('.', ',')}%`
}
function xBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}x`
}
function safeDiv(a: number, b: number): number {
  return b === 0 || !Number.isFinite(b) ? 0 : a / b
}
function changePct(curr: number, prev: number): number {
  if (prev === 0 || !Number.isFinite(prev)) return 0
  return ((curr - prev) / Math.abs(prev)) * 100
}

// ---------------------------------------------------------------------------
// Metricas derivadas por mes
// ---------------------------------------------------------------------------

interface DerivedMonth {
  totalExpense: number // despesa total (expenses + adSpend)
  netProfit: number // lucro liquido
  netMarginPct: number // margem liquida (%)
  cac: number // custo de aquisicao
  lifetimeMonths: number // tempo de vida do cliente (meses)
  ltv: number // valor do tempo de vida
  ltvCac: number // razao LTV/CAC
  roas: number // retorno sobre ads (faturamento / ads)
  grossProfitPerCustomer: number // lucro bruto mensal por cliente
  cacPaybackMonths: number // meses p/ recuperar o CAC
  retentionPct: number // retencao mensal (100 - churn)
  mktPctRevenue: number // ads como % do faturamento
}

function derive(m: KpiMonth, grossMarginPct: number): DerivedMonth {
  const totalExpense = m.expenses + m.adSpend
  const netProfit = m.revenue - m.expenses - m.adSpend
  const netMarginPct = safeDiv(netProfit, m.revenue) * 100
  const cac = safeDiv(m.adSpend, m.newCustomers)
  const lifetimeMonths = safeDiv(100, m.churnMonthlyPct)
  const ltv = m.avgTicket * (grossMarginPct / 100) * lifetimeMonths
  const ltvCac = safeDiv(ltv, cac)
  const roas = safeDiv(m.revenue, m.adSpend)
  const grossProfitPerCustomer = m.avgTicket * (grossMarginPct / 100)
  const cacPaybackMonths = safeDiv(cac, grossProfitPerCustomer)
  const retentionPct = 100 - m.churnMonthlyPct
  const mktPctRevenue = safeDiv(m.adSpend, m.revenue) * 100
  return {
    totalExpense,
    netProfit,
    netMarginPct,
    cac,
    lifetimeMonths,
    ltv,
    ltvCac,
    roas,
    grossProfitPerCustomer,
    cacPaybackMonths,
    retentionPct,
    mktPctRevenue,
  }
}

// Linha enriquecida para graficos/cards (inclui contexto de serie).
interface SeriesRow extends DerivedMonth {
  month: string
  label: string
  revenue: number
  expenses: number
  adSpend: number
  newCustomers: number
  avgTicket: number
  churnMonthlyPct: number
  momGrowthPct: number // crescimento do faturamento vs mes anterior
  activeBase: number // base de clientes ativos (estimada)
}

// Constroi a serie completa, modelando a base ativa mes a mes:
// base_t = base_{t-1} * (1 - churn) + novos_clientes
function buildSeries(months: KpiMonth[], grossMarginPct: number): SeriesRow[] {
  let base = 0
  return months.map((m, i) => {
    const d = derive(m, grossMarginPct)
    base = Math.round(base * (1 - m.churnMonthlyPct / 100) + m.newCustomers)
    const momGrowthPct = i > 0 ? changePct(m.revenue, months[i - 1].revenue) : 0
    return {
      ...d,
      month: m.month,
      label: monthLabel(m.month),
      revenue: m.revenue,
      expenses: m.expenses,
      adSpend: m.adSpend,
      newCustomers: m.newCustomers,
      avgTicket: m.avgTicket,
      churnMonthlyPct: m.churnMonthlyPct,
      momGrowthPct,
      activeBase: base,
    }
  })
}

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------

function nextMonth(month: string): string {
  const [y, m] = month.split('-').map((s) => parseInt(s, 10))
  if (!Number.isFinite(y) || !Number.isFinite(m)) return month
  const date = new Date(y, m - 1 + 1, 1)
  const yy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  return `${yy}-${mm}`
}
function monthLabel(month: string): string {
  const [y, m] = month.split('-').map((s) => parseInt(s, 10))
  if (!Number.isFinite(y) || !Number.isFinite(m)) return month
  const d = new Date(y, m - 1, 1)
  const mon = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  return `${mon}/${String(y).slice(-2)}`
}

// ---------------------------------------------------------------------------
// Estilo/tooltip dos graficos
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
const moneyAxisProps = {
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
  width: 52,
} as const
const monthAxisProps = {
  dataKey: 'label',
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
} as const

function makeTooltip(fmt: (v: number) => string) {
  return function TT({ active, payload, label }: TooltipProps<number, string>) {
    if (!active || !payload || payload.length === 0) return null
    return (
      <div style={tooltipStyle}>
        <div className="mb-1 font-semibold">{label}</div>
        {payload.map((p) => (
          <div key={String(p.dataKey)} style={{ color: p.color }}>
            {p.name}: {fmt(Number(p.value ?? 0))}
          </div>
        ))}
      </div>
    )
  }
}
const MoneyTooltip = makeTooltip((v) => brl(v))
const PctTooltip = makeTooltip((v) => pctBr(v))
const MultTooltip = makeTooltip((v) => xBr(v))
const NumTooltip = makeTooltip((v) => int(v))

// ---------------------------------------------------------------------------
// Cartoes reutilizaveis
// ---------------------------------------------------------------------------

type Tone = 'cream' | 'sage' | 'rose' | 'gold'
const toneClass: Record<Tone, string> = {
  cream: 'text-cream',
  sage: 'text-sage',
  rose: 'text-rose',
  gold: 'text-goldsoft',
}

function KpiCard({
  label,
  value,
  delta,
  invert,
  tone = 'cream',
  hint,
  badge,
}: {
  label: string
  value: React.ReactNode
  delta?: number
  invert?: boolean
  tone?: Tone
  hint?: string
  badge?: React.ReactNode
}) {
  return (
    <div className="card card-pad">
      <div className="flex items-center justify-between gap-2">
        <span className="stat-label">{label}</span>
        {badge}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className={`font-serif text-3xl font-semibold ${toneClass[tone]}`}>{value}</div>
        {delta !== undefined && <Delta value={delta} invert={invert} />}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  )
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
      {children}
    </h3>
  )
}

// Celula editavel da tabela.
function CellInput({
  value,
  onChange,
  prefix,
  suffix,
  step = 1,
}: {
  value: number
  onChange: (v: number) => void
  prefix?: string
  suffix?: string
  step?: number
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-line bg-ink/60 px-2 py-1 focus-within:border-gold/60">
      {prefix && <span className="text-xs text-muted">{prefix}</span>}
      <input
        type="number"
        step={step}
        className="w-20 bg-transparent text-right text-sm text-cream outline-none"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      />
      {suffix && <span className="text-xs text-muted">{suffix}</span>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Scorecard de saude — avalia o mes atual contra benchmarks de mercado
// ---------------------------------------------------------------------------

type Status = 'bom' | 'atencao' | 'critico'
const statusMeta: Record<Status, { tone: Tone; pill: 'sage' | 'gold' | 'rose'; dot: string }> = {
  bom: { tone: 'sage', pill: 'sage', dot: '●' },
  atencao: { tone: 'gold', pill: 'gold', dot: '●' },
  critico: { tone: 'rose', pill: 'rose', dot: '●' },
}

interface ScoreItem {
  label: string
  value: string
  status: Status
  reading: string
  benchmark: string
}

// Classifica um valor: higher-better ou lower-better com dois limiares.
function grade(v: number, good: number, warn: number, higherBetter = true): Status {
  if (higherBetter) return v >= good ? 'bom' : v >= warn ? 'atencao' : 'critico'
  return v <= good ? 'bom' : v <= warn ? 'atencao' : 'critico'
}

function buildScorecard(r: SeriesRow): ScoreItem[] {
  const payback =
    r.cacPaybackMonths < 1 ? '< 1 mês' : `${xBr(r.cacPaybackMonths)} meses`
  return [
    {
      label: 'LTV / CAC',
      value: xBr(r.ltvCac),
      status: grade(r.ltvCac, 3, 1),
      benchmark: 'ideal ≥ 3x',
      reading:
        r.ltvCac >= 3
          ? 'Cada real investido em aquisição retorna com folga.'
          : 'Retorno por cliente ainda apertado — reduza CAC ou aumente LTV.',
    },
    {
      label: 'Margem líquida',
      value: pctBr(r.netMarginPct),
      status: grade(r.netMarginPct, 20, 10),
      benchmark: 'saudável ≥ 20%',
      reading:
        r.netMarginPct >= 20
          ? 'Operação lucrativa com boa folga.'
          : 'Margem sob pressão — revise custos e ads.',
    },
    {
      label: 'ROAS',
      value: xBr(r.roas),
      status: grade(r.roas, 3, 1.5),
      benchmark: 'meta ≥ 3x',
      reading:
        r.roas >= 3
          ? 'Mídia paga se paga bem.'
          : 'Retorno de mídia baixo — otimize criativos e segmentação.',
    },
    {
      label: 'Payback do CAC',
      value: payback,
      status: grade(r.cacPaybackMonths, 6, 12, false),
      benchmark: 'ideal < 6 meses',
      reading:
        r.cacPaybackMonths < 6
          ? 'CAC recuperado rápido — dá para escalar aquisição.'
          : 'Demora para recuperar o CAC — cuidado com o caixa.',
    },
    {
      label: 'Churn mensal',
      value: pctBr(r.churnMonthlyPct),
      status: grade(r.churnMonthlyPct, 5, 8, false),
      benchmark: 'ideal ≤ 5%',
      reading:
        r.churnMonthlyPct <= 5
          ? 'Retenção saudável.'
          : 'Cancelamentos altos — invista em ativação e sucesso do cliente.',
    },
    {
      label: 'Crescimento (MoM)',
      value: signedPct(r.momGrowthPct),
      status: grade(r.momGrowthPct, 5, 0),
      benchmark: 'meta > 5%/mês',
      reading:
        r.momGrowthPct >= 5
          ? 'Crescimento consistente mês a mês.'
          : r.momGrowthPct >= 0
            ? 'Cresce, mas desacelerando.'
            : 'Faturamento caiu vs. mês anterior.',
    },
  ]
}

// Gera um diagnostico automatico a partir da serie.
function buildDiagnosis(series: SeriesRow[]): { text: string; tone: Tone }[] {
  if (!series.length) return []
  const last = series[series.length - 1]
  const prev = series.length > 1 ? series[series.length - 2] : undefined
  const out: { text: string; tone: Tone }[] = []

  if (last.ltvCac >= 5) {
    out.push({
      tone: 'sage',
      text: `Unit economics excelente (LTV/CAC ${xBr(last.ltvCac)}). Há folga para investir mais em aquisição e acelerar o crescimento sem comprometer a margem.`,
    })
  } else if (last.ltvCac < 3) {
    out.push({
      tone: 'rose',
      text: `LTV/CAC de ${xBr(last.ltvCac)} está abaixo do ideal (3x). Priorize reduzir CAC (mídia/criativos) ou aumentar LTV (retenção/upsell).`,
    })
  }

  if (prev && last.churnMonthlyPct < prev.churnMonthlyPct) {
    out.push({
      tone: 'sage',
      text: `Churn em queda (${pctBr(prev.churnMonthlyPct)} → ${pctBr(last.churnMonthlyPct)}): retenção melhorando e empurrando o LTV para cima.`,
    })
  } else if (prev && last.churnMonthlyPct > prev.churnMonthlyPct) {
    out.push({
      tone: 'rose',
      text: `Churn subiu (${pctBr(prev.churnMonthlyPct)} → ${pctBr(last.churnMonthlyPct)}). Vale investigar ativação e experiência dos novos clientes.`,
    })
  }

  if (prev && last.cac > prev.cac * 1.1) {
    out.push({
      tone: 'gold',
      text: `CAC subiu ${signedPct(changePct(last.cac, prev.cac))} no mês (${brl(prev.cac)} → ${brl(last.cac)}). Fique de olho na eficiência da mídia.`,
    })
  }

  if (last.momGrowthPct >= 5) {
    out.push({
      tone: 'sage',
      text: `Faturamento cresce ${signedPct(last.momGrowthPct)} no mês — mantenha o que está funcionando e documente os canais que puxam o crescimento.`,
    })
  }

  if (last.mktPctRevenue > 25) {
    out.push({
      tone: 'gold',
      text: `Marketing consome ${pctBr(last.mktPctRevenue)} do faturamento. Acima de ~25% costuma pesar — busque canais orgânicos (o conteúdo do Verbum ajuda aqui).`,
    })
  }

  return out.slice(0, 4)
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function KpisSection() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [draft, setDraft] = useState<KpiState | null>(null)

  useEffect(() => {
    if (workspace) setDraft(structuredClone(workspace.kpis))
  }, [workspace])

  const dirty = useMemo(() => {
    if (!workspace || !draft) return false
    return JSON.stringify(draft) !== JSON.stringify(workspace.kpis)
  }, [workspace, draft])

  const months = useMemo<KpiMonth[]>(() => {
    if (!draft) return []
    return [...draft.months].sort((a, b) => a.month.localeCompare(b.month))
  }, [draft])

  const grossMarginPct = draft?.grossMarginPct ?? 0

  // Serie enriquecida (usada por cards, scorecard, diagnostico e graficos).
  const series = useMemo(() => buildSeries(months, grossMarginPct), [months, grossMarginPct])

  // Totais do periodo.
  const totals = useMemo(() => {
    const totalRevenue = series.reduce((a, r) => a + r.revenue, 0)
    const totalNetProfit = series.reduce((a, r) => a + r.netProfit, 0)
    const totalNewCustomers = series.reduce((a, r) => a + r.newCustomers, 0)
    const totalAdSpend = series.reduce((a, r) => a + r.adSpend, 0)
    return {
      totalRevenue,
      totalNetProfit,
      totalNewCustomers,
      totalAdSpend,
      avgNetMargin: safeDiv(totalNetProfit, totalRevenue) * 100,
      blendedCac: safeDiv(totalAdSpend, totalNewCustomers),
      avgRoas: safeDiv(totalRevenue, totalAdSpend),
      count: series.length,
    }
  }, [series])

  if (loading || !workspace || !draft) return <LoadingBlock label="Carregando KPIs…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />

  const last = series[series.length - 1]
  const prev = series.length > 1 ? series[series.length - 2] : undefined
  const scorecard = last ? buildScorecard(last) : []
  const diagnosis = buildDiagnosis(series)

  // ----- Mutadores do rascunho ---------------------------------------------
  const updateMonth = (idx: number, patch: Partial<KpiMonth>) => {
    setDraft((p) => (p ? { ...p, months: p.months.map((m, i) => (i === idx ? { ...m, ...patch } : m)) } : p))
  }
  const removeMonth = (idx: number) => {
    setDraft((p) => (p ? { ...p, months: p.months.filter((_, i) => i !== idx) } : p))
  }
  const addMonth = () => {
    setDraft((p) => {
      if (!p) return p
      const sorted = [...p.months].sort((a, b) => a.month.localeCompare(b.month))
      const source = sorted[sorted.length - 1]
      const nm: KpiMonth = source
        ? { ...source, month: nextMonth(source.month) }
        : { month: '2026-01', revenue: 0, expenses: 0, adSpend: 0, newCustomers: 0, avgTicket: 0, churnMonthlyPct: 0 }
      return { ...p, months: [...p.months, nm] }
    })
  }
  const setGrossMargin = (v: number) => setDraft((p) => (p ? { ...p, grossMarginPct: v } : p))
  const originalIndex = (month: string) => draft.months.findIndex((m) => m.month === month)

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="📈"
        title="KPIs"
        subtitle="Faturamento, margem, lucro, aquisição, retenção e saúde do negócio"
        right={last ? <Pill tone="gold">Mais recente · {monthLabel(last.month)}</Pill> : undefined}
      />

      {!last ? (
        <Card className="card-pad text-sm text-muted">
          Nenhum mês cadastrado ainda. Adicione um mês na tabela abaixo.
        </Card>
      ) : (
        <>
          {/* 2. Resumo do periodo (acumulados) */}
          <section>
            <GroupTitle>Resumo do período · {totals.count} {totals.count === 1 ? 'mês' : 'meses'}</GroupTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <KpiCard label="Faturamento acumulado" tone="gold" value={brl(totals.totalRevenue)} hint="Soma do período" />
              <KpiCard
                label="Lucro acumulado"
                tone={totals.totalNetProfit >= 0 ? 'sage' : 'rose'}
                value={brl(totals.totalNetProfit)}
                hint="Faturamento − custos − ads"
              />
              <KpiCard label="Margem média" value={pctBr(totals.avgNetMargin)} hint="Lucro / faturamento" />
              <KpiCard label="Clientes no período" value={int(totals.totalNewCustomers)} hint={`CAC médio ${brl(totals.blendedCac)}`} />
              <KpiCard label="ROAS médio" value={xBr(totals.avgRoas)} hint="Faturamento / ads" />
            </div>
          </section>

          {/* 3. Scorecard de saude */}
          <section>
            <GroupTitle>Scorecard de saúde · {monthLabel(last.month)}</GroupTitle>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {scorecard.map((s) => {
                const meta = statusMeta[s.status]
                return (
                  <div key={s.label} className="card card-pad">
                    <div className="flex items-center justify-between gap-2">
                      <span className="stat-label">{s.label}</span>
                      <Pill tone={meta.pill}>
                        {meta.dot} {s.status === 'bom' ? 'saudável' : s.status === 'atencao' ? 'atenção' : 'crítico'}
                      </Pill>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <div className={`font-serif text-3xl font-semibold ${toneClass[meta.tone]}`}>{s.value}</div>
                      <span className="text-xs text-muted">{s.benchmark}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{s.reading}</p>
                  </div>
                )
              })}
            </div>
          </section>

          {/* 4. Diagnostico automatico */}
          {diagnosis.length > 0 && (
            <Card className="card-pad">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-gold">✨</span>
                <h3 className="font-serif text-lg text-cream">Diagnóstico automático</h3>
              </div>
              <ul className="space-y-2">
                {diagnosis.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
                    <span className={toneClass[d.tone]}>{d.tone === 'rose' ? '⚠️' : d.tone === 'gold' ? '◆' : '✓'}</span>
                    <span className="text-cream/90">{d.text}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* 5. Mes mais recente — grupos de metricas */}
          <section>
            <GroupTitle>Receita & rentabilidade · {monthLabel(last.month)}</GroupTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Faturamento" tone="gold" value={brl(last.revenue)} delta={prev ? changePct(last.revenue, prev.revenue) : undefined} hint={monthLabel(last.month)} />
              <KpiCard label="Lucro líquido" tone={last.netProfit >= 0 ? 'sage' : 'rose'} value={brl(last.netProfit)} delta={prev ? changePct(last.netProfit, prev.netProfit) : undefined} hint="Faturamento − despesas − ads" />
              <KpiCard label="Margem líquida" value={pctBr(last.netMarginPct)} delta={prev ? last.netMarginPct - prev.netMarginPct : undefined} hint="Lucro / faturamento" />
              <KpiCard label="Crescimento (MoM)" tone={last.momGrowthPct >= 0 ? 'sage' : 'rose'} value={signedPct(last.momGrowthPct)} hint="Faturamento vs. mês anterior" />
            </div>
          </section>

          <section>
            <GroupTitle>Aquisição</GroupTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="CAC" value={brl(last.cac)} delta={prev ? changePct(last.cac, prev.cac) : undefined} invert hint="Custo por cliente" />
              <KpiCard label="ROAS" tone={last.roas >= 3 ? 'sage' : 'cream'} value={xBr(last.roas)} delta={prev ? changePct(last.roas, prev.roas) : undefined} hint="Faturamento / ads" />
              <KpiCard label="Payback do CAC" value={last.cacPaybackMonths < 1 ? '< 1 mês' : `${xBr(last.cacPaybackMonths)}m`} hint="Tempo p/ recuperar o CAC" />
              <KpiCard label="Marketing / receita" value={pctBr(last.mktPctRevenue)} delta={prev ? last.mktPctRevenue - prev.mktPctRevenue : undefined} invert hint="Peso da mídia paga" />
            </div>
          </section>

          <section>
            <GroupTitle>Valor & retenção</GroupTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="LTV" tone="sage" value={brl(last.ltv)} delta={prev ? changePct(last.ltv, prev.ltv) : undefined} hint={`Vida do cliente ${xBr(last.lifetimeMonths)} meses`} />
              <KpiCard
                label="LTV / CAC"
                tone={last.ltvCac >= 3 ? 'sage' : 'rose'}
                value={xBr(last.ltvCac)}
                hint={last.ltvCac >= 3 ? 'Unit economics saudável' : 'Abaixo do ideal (≥ 3x)'}
              />
              <KpiCard label="Ticket médio" value={brl(last.avgTicket)} delta={prev ? changePct(last.avgTicket, prev.avgTicket) : undefined} hint="Valor por venda" />
              <KpiCard
                label="Retenção mensal"
                tone={last.retentionPct >= 95 ? 'sage' : 'cream'}
                value={pctBr(last.retentionPct)}
                hint={`Churn ${pctBr(last.churnMonthlyPct)} · base ativa ~${int(last.activeBase)}`}
              />
            </div>
          </section>

          {/* 6. Graficos */}
          <div className="space-y-6">
            <Card className="card-pad">
              <h3 className="mb-3 font-serif text-lg text-cream">Faturamento vs. Despesa vs. Lucro</h3>
              <div style={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                    <XAxis {...monthAxisProps} />
                    <YAxis {...moneyAxisProps} tickFormatter={(v: number) => brlCompact(v)} />
                    <Tooltip content={<MoneyTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
                    <RBar dataKey="revenue" name="Faturamento" fill={COLORS.gold} radius={[3, 3, 0, 0]} />
                    <RBar dataKey="totalExpense" name="Despesa total" fill={COLORS.rose} radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="netProfit" name="Lucro líquido" stroke={COLORS.sage} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.sage }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Margem liquida */}
              <ChartCard title="Margem líquida (%)">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis stroke="#8a7fa0" tick={{ fill: '#8a7fa0', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#3a2f4f' }} width={44} tickFormatter={(v: number) => `${Math.round(v)}%`} />
                  <Tooltip content={<PctTooltip />} />
                  <Line type="monotone" dataKey="netMarginPct" name="Margem líquida" stroke={COLORS.gold} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.gold }} />
                </LineChart>
              </ChartCard>

              {/* CAC vs LTV */}
              <ChartCard title="CAC vs. LTV">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis {...moneyAxisProps} tickFormatter={(v: number) => brlCompact(v)} />
                  <Tooltip content={<MoneyTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
                  <Line type="monotone" dataKey="cac" name="CAC" stroke={COLORS.rose} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.rose }} />
                  <Line type="monotone" dataKey="ltv" name="LTV" stroke={COLORS.sage} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.sage }} />
                </LineChart>
              </ChartCard>

              {/* ROAS */}
              <ChartCard title="ROAS (retorno sobre ads)">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis stroke="#8a7fa0" tick={{ fill: '#8a7fa0', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#3a2f4f' }} width={40} tickFormatter={(v: number) => `${Math.round(v)}x`} />
                  <Tooltip content={<MultTooltip />} />
                  <Line type="monotone" dataKey="roas" name="ROAS" stroke={COLORS.gold} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.gold }} />
                </LineChart>
              </ChartCard>

              {/* Crescimento MoM */}
              <ChartCard title="Crescimento mês a mês (%)">
                <ComposedChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis stroke="#8a7fa0" tick={{ fill: '#8a7fa0', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#3a2f4f' }} width={44} tickFormatter={(v: number) => `${Math.round(v)}%`} />
                  <Tooltip content={<PctTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
                  <RBar dataKey="momGrowthPct" name="Crescimento" radius={[3, 3, 0, 0]}>
                    {series.map((r, i) => (
                      <Cell key={i} fill={r.momGrowthPct >= 0 ? COLORS.sage : COLORS.rose} />
                    ))}
                  </RBar>
                </ComposedChart>
              </ChartCard>

              {/* Base ativa estimada */}
              <ChartCard title="Base de clientes ativos (estimada)" full>
                <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="baseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.royal} stopOpacity={0.7} />
                      <stop offset="100%" stopColor={COLORS.royal} stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis stroke="#8a7fa0" tick={{ fill: '#8a7fa0', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#3a2f4f' }} width={48} tickFormatter={(v: number) => compact(v)} />
                  <Tooltip content={<NumTooltip />} />
                  <Area type="monotone" dataKey="activeBase" name="Base ativa" stroke={COLORS.gold} strokeWidth={2} fill="url(#baseGrad)" dot={{ r: 3, fill: COLORS.gold }} />
                </AreaChart>
              </ChartCard>
            </div>
            <p className="text-xs text-muted">
              Base ativa estimada pelo modelo: baseₜ = baseₜ₋₁ × (1 − churn) + novos clientes. É uma projeção a partir de novos clientes e churn, não um número medido.
            </p>
          </div>
        </>
      )}

      {/* 7. Parametro global + tabela editavel */}
      <Card className="card-pad">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-serif text-lg text-cream">Meses</h3>
            <p className="mt-1 text-sm text-muted">Campos editáveis à esquerda; colunas derivadas são calculadas.</p>
          </div>
          <div className="flex items-end gap-3">
            <div className="w-40">
              <NumberField label="Margem bruta (LTV)" value={grossMarginPct} onChange={setGrossMargin} suffix="%" step={0.5} />
            </div>
            <button className="btn-ghost whitespace-nowrap" onClick={addMonth}>+ Adicionar mês</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1320px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                <th className="px-2 py-2 font-medium">Mês</th>
                <th className="px-2 py-2 font-medium">Faturamento</th>
                <th className="px-2 py-2 font-medium">Despesas</th>
                <th className="px-2 py-2 font-medium">Ads</th>
                <th className="px-2 py-2 font-medium">Novos cli.</th>
                <th className="px-2 py-2 font-medium">Ticket</th>
                <th className="px-2 py-2 font-medium">Churn</th>
                <th className="px-2 py-2 text-right font-medium">Lucro</th>
                <th className="px-2 py-2 text-right font-medium">Margem</th>
                <th className="px-2 py-2 text-right font-medium">CAC</th>
                <th className="px-2 py-2 text-right font-medium">LTV</th>
                <th className="px-2 py-2 text-right font-medium">LTV/CAC</th>
                <th className="px-2 py-2 text-right font-medium">ROAS</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {months.map((m) => {
                const idx = originalIndex(m.month)
                const d = derive(m, grossMarginPct)
                return (
                  <tr key={m.month + '-' + idx} className="border-b border-line/60 align-middle">
                    <td className="px-2 py-2"><span className="whitespace-nowrap font-medium text-cream">{monthLabel(m.month)}</span></td>
                    <td className="px-2 py-2"><CellInput prefix="R$" step={100} value={m.revenue} onChange={(v) => updateMonth(idx, { revenue: v })} /></td>
                    <td className="px-2 py-2"><CellInput prefix="R$" step={100} value={m.expenses} onChange={(v) => updateMonth(idx, { expenses: v })} /></td>
                    <td className="px-2 py-2"><CellInput prefix="R$" step={100} value={m.adSpend} onChange={(v) => updateMonth(idx, { adSpend: v })} /></td>
                    <td className="px-2 py-2"><CellInput value={m.newCustomers} onChange={(v) => updateMonth(idx, { newCustomers: v })} /></td>
                    <td className="px-2 py-2"><CellInput prefix="R$" step={10} value={m.avgTicket} onChange={(v) => updateMonth(idx, { avgTicket: v })} /></td>
                    <td className="px-2 py-2"><CellInput suffix="%" step={0.1} value={m.churnMonthlyPct} onChange={(v) => updateMonth(idx, { churnMonthlyPct: v })} /></td>
                    <td className={`px-2 py-2 text-right font-medium ${d.netProfit >= 0 ? 'text-sage' : 'text-rose'}`}>{brl(d.netProfit)}</td>
                    <td className="px-2 py-2 text-right text-cream">{pctBr(d.netMarginPct)}</td>
                    <td className="px-2 py-2 text-right text-cream">{brl(d.cac)}</td>
                    <td className="px-2 py-2 text-right text-cream">{brl(d.ltv)}</td>
                    <td className={`px-2 py-2 text-right font-semibold ${d.ltvCac >= 3 ? 'text-sage' : 'text-rose'}`}>{xBr(d.ltvCac)}</td>
                    <td className="px-2 py-2 text-right text-cream">{xBr(d.roas)}</td>
                    <td className="px-2 py-2 text-right">
                      <button onClick={() => removeMonth(idx)} className="text-muted transition hover:text-rose" title="Remover mês">✕</button>
                    </td>
                  </tr>
                )
              })}
              {months.length === 0 && (
                <tr><td colSpan={14} className="px-2 py-6 text-center text-muted">Nenhum mês. Use “+ Adicionar mês” para começar.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 text-xs text-muted">
          <FieldLabel>Fórmulas</FieldLabel>
          Lucro = faturamento − despesas − ads · CAC = ads / novos clientes · LTV = ticket × margem bruta × (100 / churn) ·
          ROAS = faturamento / ads · Payback = CAC / (ticket × margem bruta) · LTV/CAC saudável ≥ 3x.
        </div>
      </Card>

      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('kpis', draft)} />
    </div>
  )
}

// Wrapper de grafico padrao (titulo + container responsivo).
function ChartCard({ title, children, full }: { title: string; children: React.ReactElement; full?: boolean }) {
  return (
    <Card className={`card-pad ${full ? 'lg:col-span-2' : ''}`}>
      <h3 className="mb-3 font-serif text-lg text-cream">{title}</h3>
      <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </Card>
  )
}
