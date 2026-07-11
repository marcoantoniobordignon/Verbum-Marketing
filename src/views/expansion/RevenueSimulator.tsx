// ===========================================================================
// Simulador de Receita — cenario "e se" para uma nova frente de expansao.
// Tudo em estado local (useState); NAO persiste nada no workspace.
// O usuario ajusta premissas e ve a projecao deterministica de 12 meses:
// receita, base de clientes, break-even, LTV/CAC e ROI.
// ===========================================================================
import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  Line,
  Bar as RBar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  type TooltipProps,
} from 'recharts'

import { useWorkspace } from '../../lib/workspace'
import { Card, SectionHeader, Stat, Pill, Bar, LoadingBlock } from '../../components/ui'
import { NumberField, TextField, FieldLabel } from '../../components/editable'
import { int } from '../../lib/format'

// ---------------------------------------------------------------------------
// Helpers de formatacao (pt-BR)
// ---------------------------------------------------------------------------

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
// Dinheiro em Real (pt-BR).
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Dinheiro compacto para eixos: R$ 12,5 mil.
function brlCompact(n: number): string {
  return `R$ ${new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(
    Number.isFinite(n) ? n : 0,
  )}`
}
function pctBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}%`
}
function xBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}x`
}
function safeDiv(a: number, b: number): number {
  return b === 0 || !Number.isFinite(b) ? 0 : a / b
}

// ---------------------------------------------------------------------------
// Modelo de receita
// ---------------------------------------------------------------------------

type Model = 'recorrente' | 'unico'

interface Assumptions {
  name: string
  model: Model
  price: number // preco (R$)
  marketSize: number // tamanho do mercado-alvo (nº de potenciais)
  conversionPct: number // % do mercado convertido em 12 meses
  churnMonthlyPct: number // churn mensal (%) — so recorrente
  cac: number // custo de aquisicao (R$)
  initialInvestment: number // investimento inicial (R$)
  grossMarginPct: number // margem bruta (%)
}

interface MonthRow {
  m: number // 1..12
  label: string // "M1"..
  novos: number // novos clientes no mes
  base: number // base de clientes (recorrente: ativa; unico: acumulada)
  revenue: number // receita do mes
  grossProfit: number // lucro bruto do mes (receita×margem − novos×CAC)
  cumProfit: number // lucro bruto acumulado ja descontando o investimento
}

interface SimResult {
  rows: MonthRow[]
  totalRevenue: number // receita 12m
  finalBase: number // clientes ao fim
  finalMonthlyRevenue: number // receita do 12º mes (MRR no recorrente)
  ltv: number // LTV por cliente
  ltvCac: number // razao LTV/CAC
  grossProfit12m: number // lucro bruto acumulado dos 12 meses (sem investimento)
  breakEvenMonth: number | null // 1º mes com acumulado (com investimento) ≥ 0
  roiPct: number // ROI 12m (%)
}

// Motor deterministico: adoção linear ao longo de 12 meses.
function simulate(a: Assumptions): SimResult {
  const months = 12
  const churn = a.model === 'recorrente' ? a.churnMonthlyPct / 100 : 0
  const margin = a.grossMarginPct / 100
  // Novos clientes por mes = (mercado × conversao) / 12.
  const novosMes = safeDiv(a.marketSize * (a.conversionPct / 100), months)

  const rows: MonthRow[] = []
  let base = 0
  let cumProfit = -a.initialInvestment // acumulado comeca negativo no investimento
  let breakEvenMonth: number | null = null

  for (let m = 1; m <= months; m++) {
    const novos = novosMes
    let revenue: number
    if (a.model === 'recorrente') {
      // base_t = base_{t-1} × (1 − churn) + novos; receita = base × preco.
      base = base * (1 - churn) + novos
      revenue = base * a.price
    } else {
      // Único: receita = novos × preco; base = clientes acumulados.
      base = base + novos
      revenue = novos * a.price
    }
    const grossProfit = revenue * margin - novos * a.cac
    cumProfit += grossProfit
    if (breakEvenMonth === null && cumProfit >= 0) breakEvenMonth = m
    rows.push({ m, label: `M${m}`, novos, base, revenue, grossProfit, cumProfit })
  }

  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0)
  const grossProfit12m = rows.reduce((s, r) => s + r.grossProfit, 0)
  const last = rows[rows.length - 1]
  // LTV recorrente = preco × margem × (1/churn); unico = preco × margem.
  const ltv =
    a.model === 'recorrente'
      ? a.price * margin * safeDiv(1, churn)
      : a.price * margin
  const ltvCac = safeDiv(ltv, a.cac)
  const roiPct = safeDiv(grossProfit12m - a.initialInvestment, a.initialInvestment) * 100

  return {
    rows,
    totalRevenue,
    finalBase: last.base,
    finalMonthlyRevenue: last.revenue,
    ltv,
    ltvCac,
    grossProfit12m,
    breakEvenMonth,
    roiPct,
  }
}

// ---------------------------------------------------------------------------
// Estilo/tooltip dos graficos (paleta escura do dashboard)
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
const monthAxisProps = {
  dataKey: 'label',
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
} as const

// Tooltip por chave: cada dataKey escolhe seu proprio formatador.
function KeyedTooltip(fmts: Record<string, (v: number) => string>) {
  return function TT({ active, payload, label }: TooltipProps<number, string>) {
    if (!active || !payload || payload.length === 0) return null
    return (
      <div style={tooltipStyle}>
        <div className="mb-1 font-semibold">{label}</div>
        {payload.map((p) => {
          const key = String(p.dataKey)
          const fmt = fmts[key] ?? ((v: number) => int(v))
          return (
            <div key={key} style={{ color: p.color }}>
              {p.name}: {fmt(Number(p.value ?? 0))}
            </div>
          )
        })}
      </div>
    )
  }
}
const RevenueBaseTooltip = KeyedTooltip({ revenue: (v) => brl(v), base: (v) => int(v) })
const CumProfitTooltip = KeyedTooltip({ cumProfit: (v) => brl(v) })

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function RevenueSimulator() {
  const { workspace, loading } = useWorkspace()

  // Premissas em estado local, inicializadas a partir do workspace (com defaults).
  const [a, setA] = useState<Assumptions>(() => ({
    name: 'Verbum Kids',
    model: 'recorrente',
    price: workspace?.offer.price ?? 197,
    marketSize: 50000,
    conversionPct: 3,
    churnMonthlyPct: 5,
    cac: 60,
    initialInvestment: 40000,
    grossMarginPct: workspace?.kpis.grossMarginPct ?? 85,
  }))

  // Atualiza premissas iniciais quando o workspace terminar de carregar (uma vez util).
  const patch = <K extends keyof Assumptions>(k: K, v: Assumptions[K]) =>
    setA((p) => ({ ...p, [k]: v }))

  // Recalcula ao vivo conforme os inputs mudam.
  const sim = useMemo(() => simulate(a), [a])

  // Leitura automatica (1-2 frases).
  const reading = useMemo(() => {
    if (sim.breakEvenMonth !== null) {
      return `"${a.name || 'A nova frente'}" atinge break-even no mês ${sim.breakEvenMonth} e retorna ${pctBr(
        sim.roiPct,
        0,
      )} sobre o investimento em 12 meses. LTV/CAC de ${xBr(sim.ltvCac)}${
        sim.ltvCac >= 3 ? ' — economia unitária saudável.' : ' — abaixo do ideal (≥ 3x).'
      }`
    }
    return `"${a.name || 'A nova frente'}" não se paga em 12 meses (investimento de ${brl(
      a.initialInvestment,
    )} ainda não recuperado). Reduza o CAC, aumente a conversão ou o preço para antecipar o break-even.`
  }, [sim, a.name, a.initialInvestment])

  if (loading || !workspace) return <LoadingBlock label="Carregando simulador…" />

  const isRecurring = a.model === 'recorrente'

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="🧮"
        title="Simulador de Receita"
        subtitle="Modele o potencial de uma nova oferta em 12 meses — receita, clientes, break-even e ROI"
        right={<Pill tone="royal">◆ Simulação · não é salva</Pill>}
      />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,360px)_1fr]">
        {/* 2. Painel de premissas */}
        <Card className="card-pad h-fit space-y-4">
          <div>
            <h3 className="font-serif text-lg text-cream">Premissas</h3>
            <p className="mt-1 text-xs text-muted">
              Ajuste os números — a projeção recalcula ao vivo.
            </p>
          </div>

          <TextField
            label="Nome da frente"
            value={a.name}
            onChange={(v) => patch('name', v)}
            placeholder="Ex.: Verbum Kids"
          />

          {/* Toggle de modelo */}
          <div>
            <FieldLabel>Modelo</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => patch('model', 'recorrente')}
                className={`rounded-lg border px-3 py-2 text-sm transition ${
                  isRecurring
                    ? 'border-gold/60 bg-gold/10 text-goldsoft'
                    : 'border-line bg-ink/60 text-muted hover:text-cream'
                }`}
              >
                Recorrente (assinatura)
              </button>
              <button
                onClick={() => patch('model', 'unico')}
                className={`rounded-lg border px-3 py-2 text-sm transition ${
                  !isRecurring
                    ? 'border-gold/60 bg-gold/10 text-goldsoft'
                    : 'border-line bg-ink/60 text-muted hover:text-cream'
                }`}
              >
                Único (one-time)
              </button>
            </div>
          </div>

          <NumberField
            label="Preço"
            prefix="R$"
            step={10}
            value={a.price}
            onChange={(v) => patch('price', v)}
          />
          <NumberField
            label="Tamanho do mercado-alvo"
            suffix="pessoas"
            step={1000}
            value={a.marketSize}
            onChange={(v) => patch('marketSize', v)}
          />
          <NumberField
            label="Taxa de conversão (12m)"
            suffix="%"
            step={0.5}
            value={a.conversionPct}
            onChange={(v) => patch('conversionPct', v)}
          />
          {isRecurring && (
            <NumberField
              label="Churn mensal"
              suffix="%"
              step={0.5}
              value={a.churnMonthlyPct}
              onChange={(v) => patch('churnMonthlyPct', v)}
            />
          )}
          <NumberField
            label="CAC estimado"
            prefix="R$"
            step={5}
            value={a.cac}
            onChange={(v) => patch('cac', v)}
          />
          <NumberField
            label="Investimento inicial"
            prefix="R$"
            step={1000}
            value={a.initialInvestment}
            onChange={(v) => patch('initialInvestment', v)}
          />
          <NumberField
            label="Margem bruta"
            suffix="%"
            step={1}
            value={a.grossMarginPct}
            onChange={(v) => patch('grossMarginPct', v)}
          />

          <p className="border-t border-line/60 pt-3 text-xs leading-relaxed text-muted">
            Cenário hipotético. Preço e margem iniciam a partir da sua oferta atual, mas nada aqui
            altera o workspace.
          </p>
        </Card>

        {/* 3. Resultados */}
        <div className="space-y-6">
          {/* Leitura automatica */}
          <Card className="card-pad">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-gold">✨</span>
              <h3 className="font-serif text-lg text-cream">Leitura automática</h3>
            </div>
            <p className="text-sm leading-relaxed text-cream/90">{reading}</p>
          </Card>

          {/* Cards de resultado */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Receita 12m" value={brl(sim.totalRevenue)} hint="Soma dos 12 meses" />
            <Stat label="Clientes ao fim" value={int(sim.finalBase)} hint={isRecurring ? 'Base ativa no M12' : 'Acumulado'} />
            <Stat
              label={isRecurring ? 'MRR final' : 'Receita do M12'}
              value={brl(sim.finalMonthlyRevenue)}
              hint={isRecurring ? 'Receita mensal recorrente' : 'Receita do 12º mês'}
            />
            <Stat label="LTV" value={brl(sim.ltv)} hint="Valor do tempo de vida" />
            <div className="card card-pad">
              <div className="stat-label">LTV / CAC</div>
              <div className="mt-2 flex items-baseline gap-2">
                <div
                  className={`font-serif text-3xl font-semibold ${
                    sim.ltvCac >= 3 ? 'text-sage' : 'text-rose'
                  }`}
                >
                  {xBr(sim.ltvCac)}
                </div>
                <span className="text-xs text-muted">ideal ≥ 3x</span>
              </div>
              <div className="mt-3">
                <Bar value={sim.ltvCac} max={5} tone={sim.ltvCac >= 3 ? 'sage' : 'rose'} />
              </div>
            </div>
            <Stat
              label="Break-even"
              value={sim.breakEvenMonth !== null ? `Mês ${sim.breakEvenMonth}` : '—'}
              hint={sim.breakEvenMonth !== null ? 'Payback do investimento' : 'não atinge em 12m'}
            />
            <div className="card card-pad">
              <div className="stat-label">ROI 12m</div>
              <div className="mt-2 flex items-baseline gap-2">
                <div
                  className={`font-serif text-3xl font-semibold ${
                    sim.roiPct >= 0 ? 'text-sage' : 'text-rose'
                  }`}
                >
                  {pctBr(sim.roiPct, 0)}
                </div>
              </div>
              <div className="mt-1 text-xs text-muted">Lucro bruto − investimento</div>
            </div>
          </div>

          {/* Grafico (a): receita mensal (barras) + base de clientes (linha, eixo 2) */}
          <Card className="card-pad">
            <h3 className="mb-3 font-serif text-lg text-cream">
              Receita mensal &amp; base de clientes · 12 meses
            </h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sim.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis
                    yAxisId="money"
                    stroke="#8a7fa0"
                    tick={{ fill: '#8a7fa0', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#3a2f4f' }}
                    width={64}
                    tickFormatter={(v: number) => brlCompact(v)}
                  />
                  <YAxis
                    yAxisId="clients"
                    orientation="right"
                    stroke="#8a7fa0"
                    tick={{ fill: '#8a7fa0', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#3a2f4f' }}
                    width={48}
                    tickFormatter={(v: number) =>
                      new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(v)
                    }
                  />
                  <Tooltip content={<RevenueBaseTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
                  <RBar
                    yAxisId="money"
                    dataKey="revenue"
                    name="Receita mensal"
                    fill={COLORS.gold}
                    radius={[3, 3, 0, 0]}
                  />
                  <Line
                    yAxisId="clients"
                    type="monotone"
                    dataKey="base"
                    name={isRecurring ? 'Base ativa' : 'Clientes acumulados'}
                    stroke={COLORS.royal}
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: COLORS.royal }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Grafico (b): lucro acumulado com investimento + ReferenceLine em 0 */}
          <Card className="card-pad">
            <h3 className="mb-3 font-serif text-lg text-cream">
              Lucro acumulado (com investimento inicial)
            </h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sim.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
                  <XAxis {...monthAxisProps} />
                  <YAxis
                    stroke="#8a7fa0"
                    tick={{ fill: '#8a7fa0', fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: '#3a2f4f' }}
                    width={64}
                    tickFormatter={(v: number) => brlCompact(v)}
                  />
                  <Tooltip content={<CumProfitTooltip />} />
                  {/* Linha do break-even (lucro acumulado = 0) */}
                  <ReferenceLine
                    y={0}
                    stroke={COLORS.sage}
                    strokeDasharray="4 4"
                    label={{ value: 'break-even', fill: COLORS.sage, fontSize: 11, position: 'insideTopRight' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumProfit"
                    name="Lucro acumulado"
                    stroke={COLORS.gold}
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: COLORS.gold }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Modelo: novos clientes/mês = (mercado × conversão) / 12 (adoção linear).{' '}
              {isRecurring
                ? 'Base ativa = base anterior × (1 − churn) + novos.'
                : 'Receita = novos × preço.'}{' '}
              Lucro bruto = receita × margem − novos × CAC. O acumulado começa em −{brl(a.initialInvestment)}.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
