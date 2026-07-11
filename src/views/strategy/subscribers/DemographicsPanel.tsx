// ===========================================================================
// Painel demografico dos assinantes (aba Estrategia > Assinantes > Perfil).
// Mostra TODOS os cortes da base escolhendo o melhor grafico para cada caso:
// donuts para poucas categorias, colunas para ordem natural, barras
// horizontais para rankings, e ComposedChart quando ha churn/LTV por grupo.
// Recebe os dados por prop (nao faz fetch).
// ===========================================================================
import React, { useMemo } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  BarChart,
  ComposedChart,
  Bar as RBar,
  Line,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  type TooltipProps,
} from 'recharts'

import type { SubscribersPayload, Distribution } from '../../../types'
import { Card, SectionHeader, Stat, Pill } from '../../../components/ui'
import { int, pct } from '../../../lib/format'

// ---------------------------------------------------------------------------
// Helpers de formatacao (pt-BR)
// ---------------------------------------------------------------------------

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
// R$ pt-BR (helper local pedido pelo contrato)
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}

// ---------------------------------------------------------------------------
// Paleta (hex do design system, para os graficos recharts)
// ---------------------------------------------------------------------------

const HEX = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
  wine: '#7c2d4a',
  goldsoft: '#e8cf7d',
  muted: '#a99fbc',
} as const

// Cores rotativas para categorias (donuts / celulas)
const PALETTE = [HEX.gold, HEX.royal, HEX.rose, HEX.sage, HEX.wine, HEX.goldsoft, HEX.muted]

const GRID = '#3a2f4f'
const AXIS_TICK = { fill: HEX.muted, fontSize: 11 }

// Tooltip escuro padrao do dashboard
const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

// Tooltip generico para distribuicoes: contagem + % (+ churn/LTV se houver).
function DistTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  const d = payload[0].payload as Distribution
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{d.label}</div>
      <div className="text-muted">
        {int(d.value)} assinantes · {pct(d.pct)}
      </div>
      {d.churnRate !== undefined && (
        <div style={{ color: HEX.rose }}>Churn: {pct(d.churnRate)}</div>
      )}
      {d.avgLtv !== undefined && (
        <div style={{ color: HEX.goldsoft }}>LTV: {brl(d.avgLtv)}</div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Blocos de grafico reutilizaveis
// ---------------------------------------------------------------------------

// Donut para poucas categorias (genero, plano, estado civil).
function DonutChart({ data }: { data: Distribution[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip content={<DistTooltip />} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            wrapperStyle={{ fontSize: 12, color: HEX.muted }}
            formatter={(value) => <span style={{ color: HEX.muted }}>{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

// Colunas verticais (faixa etaria) — mantem ordem natural do array.
function ColumnChart({ data, color = HEX.royal }: { data: Distribution[]; color?: string }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} stroke={GRID} />
          <YAxis tick={AXIS_TICK} stroke={GRID} tickFormatter={(v) => int(Number(v))} />
          <Tooltip cursor={{ fill: 'rgba(169,159,188,0.08)' }} content={<DistTooltip />} />
          <RBar dataKey="value" name="Assinantes" fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// Barras horizontais (rankings: estados, cidades, canais).
function HBarChart({
  data,
  color = HEX.gold,
  height = 'h-72',
}: {
  data: Distribution[]
  color?: string
  height?: string
}) {
  return (
    <div className={`${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 40, bottom: 4, left: 8 }}
        >
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={AXIS_TICK} stroke={GRID} tickFormatter={(v) => int(Number(v))} />
          <YAxis
            type="category"
            dataKey="label"
            tick={AXIS_TICK}
            stroke={GRID}
            width={104}
            interval={0}
          />
          <Tooltip cursor={{ fill: 'rgba(169,159,188,0.08)' }} content={<DistTooltip />} />
          <RBar dataKey="value" name="Assinantes" fill={color} radius={[0, 6, 6, 0]}>
            <LabelList
              dataKey="pct"
              position="right"
              formatter={(v: number) => pct(v)}
              style={{ fill: HEX.muted, fontSize: 11 }}
            />
          </RBar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// Volume (colunas) + churn (linha, eixo secundario). Revela grupos que cancelam mais.
function VolumeVsChurn({ data }: { data: Distribution[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} stroke={GRID} />
          <YAxis
            yAxisId="left"
            tick={AXIS_TICK}
            stroke={GRID}
            tickFormatter={(v) => int(Number(v))}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={AXIS_TICK}
            stroke={GRID}
            tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
          />
          <Tooltip cursor={{ fill: 'rgba(169,159,188,0.08)' }} content={<DistTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: HEX.muted }} />
          <RBar
            yAxisId="left"
            dataKey="value"
            name="Assinantes"
            fill={HEX.royal}
            radius={[6, 6, 0, 0]}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="churnRate"
            name="Churn (%)"
            stroke={HEX.rose}
            strokeWidth={2.5}
            dot={{ r: 3, fill: HEX.rose }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// Canal x churn x LTV: barras de LTV + linha de churn (eixo secundario).
function ChannelQuality({ data }: { data: Distribution[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={AXIS_TICK} stroke={GRID} />
          <YAxis
            yAxisId="left"
            tick={AXIS_TICK}
            stroke={GRID}
            tickFormatter={(v) => `R$ ${int(Number(v))}`}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={AXIS_TICK}
            stroke={GRID}
            tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
          />
          <Tooltip cursor={{ fill: 'rgba(169,159,188,0.08)' }} content={<DistTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: HEX.muted }} />
          <RBar
            yAxisId="left"
            dataKey="avgLtv"
            name="LTV médio (R$)"
            fill={HEX.gold}
            radius={[6, 6, 0, 0]}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="churnRate"
            name="Churn (%)"
            stroke={HEX.rose}
            strokeWidth={2.5}
            dot={{ r: 3, fill: HEX.rose }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Utilitarios de leitura rapida (destaques automaticos)
// ---------------------------------------------------------------------------

// Retorna o item de maior valor segundo um seletor numerico.
function maxBy(list: Distribution[], sel: (d: Distribution) => number | undefined): Distribution | undefined {
  return list.reduce<Distribution | undefined>((best, d) => {
    const v = sel(d)
    if (v === undefined) return best
    if (!best) return d
    const b = sel(best)
    return b === undefined || v > b ? d : best
  }, undefined)
}

// Retorna o item de menor valor segundo um seletor numerico.
function minBy(list: Distribution[], sel: (d: Distribution) => number | undefined): Distribution | undefined {
  return list.reduce<Distribution | undefined>((best, d) => {
    const v = sel(d)
    if (v === undefined) return best
    if (!best) return d
    const b = sel(best)
    return b === undefined || v < b ? d : best
  }, undefined)
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function DemographicsPanel({ data }: { data: SubscribersPayload }) {
  // Destaques dinamicos para o painel de leitura rapida.
  const insights = useMemo(() => {
    const topVolume = maxBy(data.byAcquisition, (d) => d.value)
    const bestRetention = minBy(data.byAcquisition, (d) => d.churnRate)
    const bestLtv = maxBy(data.byAcquisition, (d) => d.avgLtv)
    const worstFaithChurn = maxBy(data.byFaithDuration, (d) => d.churnRate)
    return { topVolume, bestRetention, bestLtv, worstFaithChurn }
  }, [data])

  // Cidades: garante top 10 (as distribuicoes ja vem ordenadas por frequencia).
  const topCities = useMemo(() => data.byCity.slice(0, 10), [data.byCity])

  return (
    <div className="space-y-8">
      {/* ---------- Cards de topo ---------- */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total de assinantes" value={int(data.total)} />
        <Stat
          label="Ativos"
          value={int(data.active)}
          hint={`${pct((data.active / Math.max(1, data.total)) * 100)} da base`}
        />
        <Stat
          label="Cancelados"
          value={int(data.churned)}
          hint={`churn geral ${pct(data.overallChurnRate)}`}
        />
        <Stat label="LTV médio" value={brl(data.avgLtv)} />
        <Stat label="Idade média" value={`${data.avgAgeYears.toFixed(0)} anos`} />
        <Stat label="Tempo médio de fé" value={`${data.avgFaithYears.toFixed(0)} anos`} />
      </div>

      {/* ---------- Perfil pessoal (genero, plano, estado civil, idade) ---------- */}
      <section className="space-y-4">
        <SectionHeader
          icon="🧭"
          title="Perfil dos assinantes"
          subtitle="Quem são as pessoas por trás da base"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Gênero</h3>
            <DonutChart data={data.byGender} />
          </Card>

          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Plano</h3>
            <DonutChart data={data.byPlan} />
          </Card>

          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Estado civil</h3>
            <DonutChart data={data.byMaritalStatus} />
          </Card>

          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Faixa etária</h3>
            <ColumnChart data={data.byAge} color={HEX.royal} />
          </Card>
        </div>
      </section>

      {/* ---------- Vivencia da fe (volume + churn) ---------- */}
      <section className="space-y-4">
        <SectionHeader
          icon="✝️"
          title="Vivência da fé"
          subtitle="Tempo de fé por grupo e sua relação com o churn — recém-conversos tendem a cancelar mais"
        />
        <Card className="card-pad">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="section-title font-serif text-base">Tempo de fé × churn</h3>
            <div className="flex gap-2">
              <Pill tone="royal">Volume</Pill>
              <Pill tone="rose">Churn</Pill>
            </div>
          </div>
          <VolumeVsChurn data={data.byFaithDuration} />
        </Card>
      </section>

      {/* ---------- Aquisicao (como conheceu) ---------- */}
      <section className="space-y-4">
        <SectionHeader
          icon="📣"
          title="Como conheceu o Verbum"
          subtitle="Volume por canal e a qualidade dos assinantes que cada canal traz"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Volume por canal</h3>
            <HBarChart data={data.byAcquisition} color={HEX.gold} />
          </Card>

          <Card className="card-pad">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="section-title font-serif text-base">Qualidade por canal</h3>
              <div className="flex gap-2">
                <Pill tone="gold">LTV</Pill>
                <Pill tone="rose">Churn</Pill>
              </div>
            </div>
            <ChannelQuality data={data.byAcquisition} />
          </Card>
        </div>
      </section>

      {/* ---------- Geografia (estados + cidades) ---------- */}
      <section className="space-y-4">
        <SectionHeader
          icon="🗺️"
          title="Distribuição geográfica"
          subtitle="Onde estão os assinantes"
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Por estado</h3>
            <HBarChart data={data.byState} color={HEX.sage} height="h-80" />
          </Card>

          <Card className="card-pad">
            <h3 className="section-title mb-3 font-serif text-base">Top 10 cidades</h3>
            <HBarChart data={topCities} color={HEX.royal} height="h-80" />
          </Card>
        </div>
      </section>

      {/* ---------- Leitura rapida (destaques automaticos) ---------- */}
      <section className="space-y-4">
        <SectionHeader
          icon="💡"
          title="Leitura rápida"
          subtitle="Destaques gerados automaticamente a partir dos dados"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {insights.topVolume && (
            <Card className="card-pad">
              <div className="stat-label text-gold">Canal que mais traz assinantes</div>
              <p className="mt-2 text-cream">
                <span className="font-serif text-lg font-semibold">{insights.topVolume.label}</span>{' '}
                responde por {pct(insights.topVolume.pct)} da base ({int(insights.topVolume.value)}{' '}
                assinantes).
              </p>
            </Card>
          )}

          {insights.bestRetention && insights.bestRetention.churnRate !== undefined && (
            <Card className="card-pad">
              <div className="stat-label text-sage">Melhor retenção</div>
              <p className="mt-2 text-cream">
                <span className="font-serif text-lg font-semibold">
                  {insights.bestRetention.label}
                </span>{' '}
                tem o menor churn: {pct(insights.bestRetention.churnRate)} — o canal que mais fideliza.
              </p>
            </Card>
          )}

          {insights.bestLtv && insights.bestLtv.avgLtv !== undefined && (
            <Card className="card-pad">
              <div className="stat-label text-goldsoft">Maior LTV por canal</div>
              <p className="mt-2 text-cream">
                <span className="font-serif text-lg font-semibold">{insights.bestLtv.label}</span>{' '}
                traz os assinantes mais valiosos: LTV médio de {brl(insights.bestLtv.avgLtv)}.
              </p>
            </Card>
          )}

          {insights.worstFaithChurn && insights.worstFaithChurn.churnRate !== undefined && (
            <Card className="card-pad">
              <div className="stat-label text-rose">Fé × cancelamento</div>
              <p className="mt-2 text-cream">
                O grupo{' '}
                <span className="font-serif text-lg font-semibold">
                  {insights.worstFaithChurn.label}
                </span>{' '}
                tem o maior churn: {pct(insights.worstFaithChurn.churnRate)} — recém-conversos exigem
                mais acompanhamento.
              </p>
            </Card>
          )}
        </div>
      </section>
    </div>
  )
}
