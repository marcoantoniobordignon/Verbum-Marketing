// ===========================================================================
// Secao de Visao Geral do Trafego Pago (Meta Ads + Google Ads).
// Painel blended (MER) no padrao dos melhores media buyers:
//   KPIs blended, comparativo Meta vs Google, tendencias de 30 dias,
//   scorecard de saude e diagnostico automatico deterministico.
// Recebe os dados por props (o container ja faz o fetch) — nao busca nada.
// ===========================================================================
import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  LineChart,
  Bar as RBar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
  type TooltipProps,
} from 'recharts'

import { compact, int, pct } from '../../lib/format'
import type {
  PaidTrafficPayload,
  PaidMetrics,
  PlatformSummary,
  PaidTimePoint,
  PaidCampaign,
  AdPlatform,
} from '../../types'
import {
  Card,
  SectionHeader,
  Stat,
  Pill,
} from '../../components/ui'

// ---------------------------------------------------------------------------
// Helpers de formatacao
// ---------------------------------------------------------------------------

// Formatador de moeda (R$ pt-BR) — helper local pedido no contrato.
const brlFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
})
function brl(n: number): string {
  return brlFmt.format(n)
}

// ROAS no padrao brasileiro: "7,8x".
function roasStr(n: number): string {
  return `${n.toFixed(1).replace('.', ',')}x`
}

// Data ISO -> "dd/mm" curto para o eixo X das series.
function ddmm(iso: string): string {
  const d = new Date(iso)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}`
}

// ---------------------------------------------------------------------------
// Paleta (espelha os tokens Tailwind) + estilo de tooltip escuro
// ---------------------------------------------------------------------------

const COLORS = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
  muted: '#a99fbc',
} as const

// Cor de marca por plataforma: Meta em royal, Google em gold.
const PLATFORM_COLOR: Record<AdPlatform, string> = {
  meta: COLORS.royal,
  google: COLORS.gold,
}

const PLATFORM_LABEL: Record<AdPlatform, string> = {
  meta: 'Meta',
  google: 'Google',
}

const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

// Eixo X compartilhado (datas curtas dd/mm).
const dateAxisProps = {
  dataKey: 'date',
  tickFormatter: ddmm,
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
  minTickGap: 24,
} as const

// ---------------------------------------------------------------------------
// 1. Pills de status por plataforma
// ---------------------------------------------------------------------------

// Traduz o status de uma fonte para um Pill com tom/label adequados.
function StatusPill({
  platform,
  status,
}: {
  platform: AdPlatform
  status: PaidTrafficPayload['sources']['meta']
}) {
  const nome = PLATFORM_LABEL[platform]
  if (status === 'live') {
    return <Pill tone="sage">● {nome} ao vivo</Pill>
  }
  if (status === 'seed') {
    return <Pill tone="gold">{nome} exemplo</Pill>
  }
  // key-required
  return <Pill tone="royal">{nome}: requer token</Pill>
}

// ---------------------------------------------------------------------------
// 2. KPIs blended (MER)
// ---------------------------------------------------------------------------

function BlendedKpis({
  totals,
  breakEvenRoas,
}: {
  totals: PaidMetrics
  breakEvenRoas: number
}) {
  const lucrativo = totals.roas >= breakEvenRoas
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* ROAS em destaque — ocupa duas colunas em telas medias/grandes */}
      <Card className={`card-pad sm:col-span-2 ${lucrativo ? 'border-sage/50 bg-sage/5' : 'border-rose/50 bg-rose/5'}`}>
        <div className="stat-label">ROAS blended (MER)</div>
        <div className="mt-2 flex items-baseline gap-3">
          <div className={`font-serif text-5xl font-semibold ${lucrativo ? 'text-sage' : 'text-rose'}`}>
            {roasStr(totals.roas)}
          </div>
          <span className={`text-sm font-semibold ${lucrativo ? 'text-sage' : 'text-rose'}`}>
            {lucrativo ? 'lucrativo' : 'no prejuizo'}
          </span>
        </div>
        <div className="mt-1 text-xs text-muted">
          break-even {roasStr(breakEvenRoas)} · {brl(totals.revenue)} de receita
        </div>
      </Card>

      <Stat label="Investimento" value={brl(totals.spend)} hint="ultimos 30 dias" />
      <Stat label="Receita atribuida" value={brl(totals.revenue)} hint={`${int(totals.conversions)} conversoes`} />

      <Stat label="Conversoes" value={int(totals.conversions)} hint={`taxa ${pct(totals.conversionRate)}`} />
      <Stat label="CPA" value={brl(totals.costPerConversion)} hint="custo por conversao" />
      <Stat label="CTR" value={pct(totals.ctr)} hint={`${int(totals.clicks)} cliques`} />
      <Stat label="CPC" value={brl(totals.cpc)} hint={`CPM ${brl(totals.cpm)}`} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. Meta vs Google — cards + BarChart comparativo com metrica selecionavel
// ---------------------------------------------------------------------------

// Mini-metrica compacta usada nos cards de plataforma.
function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-serif text-lg text-cream">{value}</span>
      <span className="text-[10px] uppercase tracking-wide text-muted">{label}</span>
    </div>
  )
}

function PlatformCard({ p }: { p: PlatformSummary }) {
  const color = PLATFORM_COLOR[p.platform]
  return (
    <Card className="card-pad">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{ background: color }}
            aria-hidden
          />
          <h4 className="font-serif text-xl text-cream">{PLATFORM_LABEL[p.platform]}</h4>
        </div>
        <StatusPill platform={p.platform} status={p.status} />
      </div>
      <div className="grid grid-cols-3 gap-3 border-t border-line pt-3">
        <Mini label="Investido" value={brl(p.metrics.spend)} />
        <Mini label="ROAS" value={roasStr(p.metrics.roas)} />
        <Mini label="CPA" value={brl(p.metrics.costPerConversion)} />
        <Mini label="Conversoes" value={int(p.metrics.conversions)} />
        <Mini label="CTR" value={pct(p.metrics.ctr)} />
        <Mini label="Receita" value={brl(p.metrics.revenue)} />
      </div>
      {p.note && <p className="mt-3 text-xs text-muted">{p.note}</p>}
    </Card>
  )
}

// Metricas comparaveis no grafico de plataformas.
type CompareMetric = 'spend' | 'roas' | 'cpa' | 'conversions'

const COMPARE_OPTS: { key: CompareMetric; label: string }[] = [
  { key: 'spend', label: 'Investimento' },
  { key: 'roas', label: 'ROAS' },
  { key: 'cpa', label: 'CPA' },
  { key: 'conversions', label: 'Conversoes' },
]

// Extrai o valor da metrica selecionada de um PaidMetrics.
function pickCompare(m: PaidMetrics, metric: CompareMetric): number {
  switch (metric) {
    case 'spend':
      return m.spend
    case 'roas':
      return m.roas
    case 'cpa':
      return m.costPerConversion
    case 'conversions':
      return m.conversions
  }
}

// Formata o valor conforme a metrica (moeda, multiplicador ou inteiro).
function formatCompare(v: number, metric: CompareMetric): string {
  if (metric === 'roas') return roasStr(v)
  if (metric === 'conversions') return int(v)
  return brl(v)
}

function PlatformCompareChart({ platforms }: { platforms: PlatformSummary[] }) {
  const [metric, setMetric] = useState<CompareMetric>('spend')

  const data = useMemo(
    () =>
      platforms.map((p) => ({
        platform: PLATFORM_LABEL[p.platform],
        color: PLATFORM_COLOR[p.platform],
        value: pickCompare(p.metrics, metric),
      })),
    [platforms, metric],
  )

  const label = COMPARE_OPTS.find((o) => o.key === metric)?.label ?? ''

  return (
    <Card className="card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-serif text-lg text-cream">Meta vs. Google · {label}</h4>
        <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-panel p-1">
          {COMPARE_OPTS.map((o) => (
            <button
              key={o.key}
              onClick={() => setMetric(o.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                metric === o.key ? 'bg-gold/20 text-goldsoft' : 'text-muted hover:text-cream'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis
              dataKey="platform"
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
            />
            <YAxis
              tickFormatter={(v: number) =>
                metric === 'roas' ? `${v.toFixed(1)}x` : compact(v)
              }
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={52}
            />
            <Tooltip
              cursor={{ fill: '#3a2f4f', opacity: 0.3 }}
              contentStyle={tooltipStyle}
              formatter={(v: number) => [formatCompare(v, metric), label]}
            />
            <RBar dataKey="value" name={label} radius={[4, 4, 0, 0]}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </RBar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// 4. Tendencias (serie de 30 dias)
// ---------------------------------------------------------------------------

// Tooltip para o grafico Investimento vs Receita.
function SpendRevTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{ddmm(String(label))}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} style={{ color: p.color }}>
          {p.name}: {brl(Number(p.value ?? 0))}
        </div>
      ))}
    </div>
  )
}

// Tooltip para o ROAS diario.
function RoasTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{ddmm(String(label))}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} style={{ color: p.color }}>
          {p.name}: {roasStr(Number(p.value ?? 0))}
        </div>
      ))}
    </div>
  )
}

function TrendsCharts({
  series,
  breakEvenRoas,
}: {
  series: PaidTimePoint[]
  breakEvenRoas: number
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Investimento (barras) vs Receita (linha) */}
      <Card className="card-pad">
        <h4 className="mb-3 font-serif text-lg text-cream">Investimento vs. Receita</h4>
        <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
              <XAxis {...dateAxisProps} />
              <YAxis
                tickFormatter={(v: number) => compact(v)}
                stroke="#8a7fa0"
                tick={{ fill: '#8a7fa0', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#3a2f4f' }}
                width={48}
              />
              <Tooltip content={<SpendRevTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
              <RBar dataKey="spend" name="Investimento" fill={COLORS.royal} radius={[3, 3, 0, 0]} />
              <Line
                type="monotone"
                dataKey="revenue"
                name="Receita"
                stroke={COLORS.gold}
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* ROAS diario com linha de referencia no break-even */}
      <Card className="card-pad">
        <h4 className="mb-3 font-serif text-lg text-cream">
          ROAS diario · break-even {roasStr(breakEvenRoas)}
        </h4>
        <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
              <XAxis {...dateAxisProps} />
              <YAxis
                tickFormatter={(v: number) => `${v.toFixed(0)}x`}
                stroke="#8a7fa0"
                tick={{ fill: '#8a7fa0', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#3a2f4f' }}
                width={40}
              />
              <Tooltip content={<RoasTooltip />} />
              {/* Linha tracejada de break-even: acima = lucro, abaixo = prejuizo */}
              <ReferenceLine
                y={breakEvenRoas}
                stroke={COLORS.rose}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: `break-even ${roasStr(breakEvenRoas)}`,
                  position: 'insideTopRight',
                  fill: COLORS.rose,
                  fontSize: 11,
                }}
              />
              <Line
                type="monotone"
                dataKey="roas"
                name="ROAS"
                stroke={COLORS.sage}
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 5. Scorecard de saude
// ---------------------------------------------------------------------------

type Health = 'bom' | 'atencao' | 'critico'

// Mapeia o status de saude para tom/cor visual.
const HEALTH_META: Record<Health, { tone: 'sage' | 'gold' | 'rose'; icon: string; text: string }> = {
  bom: { tone: 'sage', icon: '✓', text: 'text-sage' },
  atencao: { tone: 'gold', icon: '◆', text: 'text-goldsoft' },
  critico: { tone: 'rose', icon: '⚠️', text: 'text-rose' },
}

interface HealthItem {
  label: string
  value: string
  status: Health
  reading: string
}

// Avalia os totais contra benchmarks e devolve os itens do scorecard.
function buildScorecard(totals: PaidMetrics, breakEvenRoas: number): HealthItem[] {
  const items: HealthItem[] = []

  // ROAS vs break-even.
  const roasStatus: Health =
    totals.roas >= breakEvenRoas * 1.5 ? 'bom' : totals.roas >= breakEvenRoas ? 'atencao' : 'critico'
  items.push({
    label: 'ROAS vs break-even',
    value: roasStr(totals.roas),
    status: roasStatus,
    reading:
      roasStatus === 'bom'
        ? `Folga confortavel sobre o break-even (${roasStr(breakEvenRoas)}) — pronto para escalar.`
        : roasStatus === 'atencao'
        ? `Lucrativo, mas perto do break-even (${roasStr(breakEvenRoas)}) — margem apertada.`
        : `Abaixo do break-even (${roasStr(breakEvenRoas)}) — a midia esta dando prejuizo.`,
  })

  // CTR.
  const ctrStatus: Health = totals.ctr >= 1.5 ? 'bom' : totals.ctr >= 0.8 ? 'atencao' : 'critico'
  items.push({
    label: 'CTR',
    value: pct(totals.ctr),
    status: ctrStatus,
    reading:
      ctrStatus === 'bom'
        ? 'Criativos e segmentacao atraentes — bom apetite do publico.'
        : ctrStatus === 'atencao'
        ? 'CTR mediano — vale testar novos ganchos e criativos.'
        : 'CTR baixo — criativo ou publico desalinhados; renove os anuncios.',
  })

  // CPA (custo por aquisicao). Referencia de ticket: bom < 60, atencao < 120.
  const cpaStatus: Health =
    totals.costPerConversion < 60 ? 'bom' : totals.costPerConversion < 120 ? 'atencao' : 'critico'
  items.push({
    label: 'CPA',
    value: brl(totals.costPerConversion),
    status: cpaStatus,
    reading:
      cpaStatus === 'bom'
        ? 'Custo de aquisicao baixo frente ao ticket — economia saudavel.'
        : cpaStatus === 'atencao'
        ? 'CPA moderado — de olho na relacao com o ticket medio.'
        : 'CPA alto — provavelmente acima do ticket; revise oferta e funil.',
  })

  // Taxa de conversao (%).
  const cvrStatus: Health =
    totals.conversionRate >= 2 ? 'bom' : totals.conversionRate >= 1 ? 'atencao' : 'critico'
  items.push({
    label: 'Taxa de conversao',
    value: pct(totals.conversionRate),
    status: cvrStatus,
    reading:
      cvrStatus === 'bom'
        ? 'Pagina e oferta convertem bem o trafego que chega.'
        : cvrStatus === 'atencao'
        ? 'Conversao razoavel — teste a landing page e a proposta.'
        : 'Conversao baixa — gargalo na pagina ou publico frio demais.',
  })

  // Frequencia (fadiga de anuncio).
  const freqStatus: Health = totals.frequency <= 2.5 ? 'bom' : totals.frequency <= 3.5 ? 'atencao' : 'critico'
  items.push({
    label: 'Frequencia',
    value: totals.frequency.toFixed(1).replace('.', ','),
    status: freqStatus,
    reading:
      freqStatus === 'bom'
        ? 'Exposicao saudavel — sem sinais de saturacao.'
        : freqStatus === 'atencao'
        ? 'Frequencia subindo — vigie a fadiga do criativo.'
        : 'Publico saturado — amplie o alcance ou troque os criativos.',
  })

  return items
}

function Scorecard({ totals, breakEvenRoas }: { totals: PaidMetrics; breakEvenRoas: number }) {
  const items = useMemo(() => buildScorecard(totals, breakEvenRoas), [totals, breakEvenRoas])
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {items.map((it) => {
        const meta = HEALTH_META[it.status]
        return (
          <Card key={it.label} className={`card-pad border-${meta.tone}/40`}>
            <div className="flex items-center justify-between gap-2">
              <span className="stat-label">{it.label}</span>
              <Pill tone={meta.tone}>
                {meta.icon} {it.status}
              </Pill>
            </div>
            <div className={`mt-2 font-serif text-2xl font-semibold ${meta.text}`}>{it.value}</div>
            <p className="mt-2 text-xs text-muted">{it.reading}</p>
          </Card>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 6. Diagnostico automatico (deterministico, sem IA)
// ---------------------------------------------------------------------------

type InsightTone = 'sage' | 'gold' | 'rose'

interface Insight {
  tone: InsightTone
  text: string
}

const INSIGHT_ICON: Record<InsightTone, string> = {
  sage: '✓',
  gold: '◆',
  rose: '⚠️',
}

const INSIGHT_TEXT: Record<InsightTone, string> = {
  sage: 'text-sage',
  gold: 'text-goldsoft',
  rose: 'text-rose',
}

// Gera de 3 a 5 insights a partir dos dados brutos, sem chamada de IA.
function buildInsights(data: PaidTrafficPayload): Insight[] {
  const { totals, breakEvenRoas, campaigns, creatives } = data
  const out: Insight[] = []

  // 1. ROAS blended vs break-even.
  const mult = breakEvenRoas > 0 ? totals.roas / breakEvenRoas : 0
  if (totals.roas >= breakEvenRoas) {
    out.push({
      tone: mult >= 1.5 ? 'sage' : 'gold',
      text: `ROAS blended ${roasStr(totals.roas)}, ${mult.toFixed(1).replace('.', ',')}x acima do break-even (${roasStr(
        breakEvenRoas,
      )}) — ${mult >= 1.5 ? 'ha margem para escalar o investimento.' : 'margem existe, mas escale com cautela.'}`,
    })
  } else {
    out.push({
      tone: 'rose',
      text: `ROAS blended ${roasStr(totals.roas)} abaixo do break-even (${roasStr(
        breakEvenRoas,
      )}) — a operacao esta no vermelho; corte o desperdicio antes de escalar.`,
    })
  }

  // 2. Melhor e pior campanha por ROAS.
  if (campaigns.length > 0) {
    const sorted = [...campaigns].sort((a, b) => b.metrics.roas - a.metrics.roas)
    const best = sorted[0]
    const worst = sorted[sorted.length - 1]
    out.push({
      tone: 'sage',
      text: `Melhor campanha: "${best.name}" (${PLATFORM_LABEL[best.platform]}) com ROAS ${roasStr(
        best.metrics.roas,
      )} — modelo a replicar em novos conjuntos.`,
    })
    if (worst.id !== best.id) {
      const worstBad = worst.metrics.roas < breakEvenRoas
      out.push({
        tone: worstBad ? 'rose' : 'gold',
        text: `Pior campanha: "${worst.name}" (${PLATFORM_LABEL[worst.platform]}) com ROAS ${roasStr(
          worst.metrics.roas,
        )} — ${worstBad ? 'abaixo do break-even; pause ou reestruture.' : 'puxa a media para baixo; otimize verba.'}`,
      })
    }

    // 4. Campanhas ativas no prejuizo.
    const ativasRuins = campaigns.filter((c) => c.status === 'ativa' && c.metrics.roas < breakEvenRoas)
    if (ativasRuins.length > 0) {
      const nomes = ativasRuins.slice(0, 3).map((c) => `"${c.name}"`).join(', ')
      out.push({
        tone: 'rose',
        text: `${ativasRuins.length} campanha(s) ativa(s) com ROAS abaixo do break-even: ${nomes}${
          ativasRuins.length > 3 ? '…' : ''
        } — queimando verba agora.`,
      })
    }
  }

  // 3. Criativo saturado (fadiga).
  const saturados = creatives.filter((c) => c.fatigue !== 'ok')
  if (saturados.length > 0) {
    const pior = [...saturados].sort((a, b) => b.frequency - a.frequency)[0]
    out.push({
      tone: pior.fatigue === 'saturado' ? 'rose' : 'gold',
      text: `Criativo "${pior.name}" com fadiga ${pior.fatigue} (freq. ${pior.frequency
        .toFixed(1)
        .replace('.', ',')}) — troque o anuncio para recuperar CTR e CPA.`,
    })
  }

  // Limita a 5 insights, priorizando os primeiros gerados.
  return out.slice(0, 5)
}

function Diagnostics({ data }: { data: PaidTrafficPayload }) {
  const insights = useMemo(() => buildInsights(data), [data])
  return (
    <div className="space-y-3">
      {insights.map((it, i) => (
        <Card key={i} className={`card-pad flex items-start gap-3 border-${it.tone}/40`}>
          <span className={`mt-0.5 text-lg ${INSIGHT_TEXT[it.tone]}`}>{INSIGHT_ICON[it.tone]}</span>
          <p className="text-sm text-cream">{it.text}</p>
        </Card>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function OverviewSection({ data }: { data: PaidTrafficPayload }) {
  const { totals, platforms, series, sources, breakEvenRoas } = data

  return (
    <div className="fade-in space-y-10">
      {/* 1. Cabecalho + pills de status por plataforma */}
      <SectionHeader
        icon="🎯"
        title="Visao Geral"
        subtitle="Meta Ads + Google Ads · ultimos 30 dias"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill platform="meta" status={sources.meta} />
            <StatusPill platform="google" status={sources.google} />
          </div>
        }
      />

      {/* 2. KPIs blended (MER) */}
      <BlendedKpis totals={totals} breakEvenRoas={breakEvenRoas} />

      {/* 3. Meta vs Google */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Meta vs. Google</h3>
        <div className="grid gap-4 lg:grid-cols-2">
          {platforms.map((p) => (
            <PlatformCard key={p.platform} p={p} />
          ))}
        </div>
        <PlatformCompareChart platforms={platforms} />
      </div>

      {/* 4. Tendencias (30 dias) */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Tendencias · 30 dias</h3>
        <TrendsCharts series={series} breakEvenRoas={breakEvenRoas} />
      </div>

      {/* 5. Scorecard de saude */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Scorecard de saude</h3>
        <Scorecard totals={totals} breakEvenRoas={breakEvenRoas} />
      </div>

      {/* 6. Diagnostico automatico */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Diagnostico automatico</h3>
        <Diagnostics data={data} />
      </div>
    </div>
  )
}
