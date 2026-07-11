// ===========================================================================
// Secao "Campanhas" do dashboard de trafego pago do Verbum.
// Analise por campanha, no padrao de um gestor de trafego: filtros por
// plataforma/etapa/status, resumo recomputado, tabela ordenavel, breakdown
// por etapa do funil e mini grafico de ROAS por campanha.
// Recebe os dados por props (nao faz fetch).
// ===========================================================================
import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar as RBar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  type TooltipProps,
} from 'recharts'

import type {
  PaidTrafficPayload,
  PaidCampaign,
  PaidMetrics,
  AdPlatform,
  FunnelStage,
} from '../../types'
import { compact, int, pct } from '../../lib/format'
import { SectionHeader, Pill } from '../../components/ui'

// Helper local: formata valores em R$ (pt-BR).
function brl(n: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
  }).format(n)
}

// Paleta hex espelhando os tokens Tailwind (recharts nao le classes).
const HEX = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  sage: '#6b8f71',
  rose: '#c96b7f',
} as const

// Estilo do tooltip escuro da recharts.
const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

// ---------------------------------------------------------------------------
// Rotulos e metadados de plataforma / etapa
// ---------------------------------------------------------------------------

const PLATFORM_META: Record<AdPlatform, { label: string; emoji: string }> = {
  meta: { label: 'Meta', emoji: '🔵' },
  google: { label: 'Google', emoji: '🔍' },
}

// Etapa do funil com nomenclatura TOFU/MOFU/BOFU.
const STAGE_META: Record<
  FunnelStage,
  { label: string; acronym: string; goal: string; color: string }
> = {
  topo: { label: 'Topo', acronym: 'TOFU', goal: 'reconhecimento', color: HEX.royal },
  meio: { label: 'Meio', acronym: 'MOFU', goal: 'consideracao', color: HEX.gold },
  fundo: { label: 'Fundo', acronym: 'BOFU', goal: 'conversao', color: HEX.sage },
}

// ---------------------------------------------------------------------------
// Tipos de filtro e ordenacao
// ---------------------------------------------------------------------------

type PlatformFilter = 'all' | AdPlatform
type StageFilter = 'all' | FunnelStage
type StatusFilter = 'all' | 'ativa' | 'pausada'

type SortKey = 'spend' | 'roas' | 'cpa' | 'conversions'
type SortDir = 'asc' | 'desc'

// ---------------------------------------------------------------------------
// Botoes de filtro (estado local no componente principal)
// ---------------------------------------------------------------------------

function FilterGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { key: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-wide text-muted">{label}</span>
      <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-panel p-1">
        {options.map((o) => (
          <button
            key={o.key}
            onClick={() => onChange(o.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              value === o.key
                ? 'bg-gold/20 text-goldsoft'
                : 'text-muted hover:text-cream'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Resumo (totais recomputados das campanhas visiveis)
// ---------------------------------------------------------------------------

// Agrega spend, revenue e conversions e recalcula ROAS e CPA.
function aggregate(campaigns: PaidCampaign[]) {
  const spend = campaigns.reduce((s, c) => s + c.metrics.spend, 0)
  const revenue = campaigns.reduce((s, c) => s + c.metrics.revenue, 0)
  const conversions = campaigns.reduce((s, c) => s + c.metrics.conversions, 0)
  const roas = spend > 0 ? revenue / spend : 0
  const cpa = conversions > 0 ? spend / conversions : 0
  return { spend, revenue, conversions, roas, cpa }
}

function SummaryTile({
  label,
  value,
  tone = 'cream',
}: {
  label: string
  value: string
  tone?: 'cream' | 'sage' | 'rose' | 'gold'
}) {
  const toneClass: Record<string, string> = {
    cream: 'text-cream',
    sage: 'text-sage',
    rose: 'text-rose',
    gold: 'text-goldsoft',
  }
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wide text-muted">{label}</span>
      <span className={`font-serif text-xl font-semibold ${toneClass[tone]}`}>
        {value}
      </span>
    </div>
  )
}

function FilteredSummary({
  campaigns,
  breakEvenRoas,
}: {
  campaigns: PaidCampaign[]
  breakEvenRoas: number
}) {
  const agg = useMemo(() => aggregate(campaigns), [campaigns])
  const profitable = agg.roas >= breakEvenRoas
  return (
    <div className="card card-pad">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm text-cream">
          Resumo dos filtrados ·{' '}
          <span className="text-goldsoft">{campaigns.length}</span>{' '}
          {campaigns.length === 1 ? 'campanha exibida' : 'campanhas exibidas'}
        </span>
        <span className="text-xs text-muted">
          Break-even ROAS {breakEvenRoas.toFixed(2)}x
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryTile label="Investimento" value={brl(agg.spend)} />
        <SummaryTile label="Receita" value={brl(agg.revenue)} />
        <SummaryTile label="Conversoes" value={int(agg.conversions)} />
        <SummaryTile
          label="ROAS"
          value={`${agg.roas.toFixed(2)}x`}
          tone={profitable ? 'sage' : 'rose'}
        />
        <SummaryTile label="CPA" value={brl(agg.cpa)} tone="gold" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Badges de plataforma / etapa
// ---------------------------------------------------------------------------

function PlatformBadge({ platform }: { platform: AdPlatform }) {
  const m = PLATFORM_META[platform]
  return (
    <Pill tone={platform === 'meta' ? 'royal' : 'gold'}>
      <span>{m.emoji}</span>
      {m.label}
    </Pill>
  )
}

function StageBadge({ stage }: { stage: FunnelStage }) {
  const m = STAGE_META[stage]
  const tone = stage === 'topo' ? 'royal' : stage === 'meio' ? 'gold' : 'sage'
  return (
    <Pill tone={tone as 'royal' | 'gold' | 'sage'}>
      {m.label} · {m.acronym}
    </Pill>
  )
}

// Pill de status conforme regra: ativa=sage, pausada=gold, encerrada=muted.
function StatusPill({ status }: { status: PaidCampaign['status'] }) {
  const map = {
    ativa: { tone: 'sage' as const, label: 'Ativa' },
    pausada: { tone: 'gold' as const, label: 'Pausada' },
    encerrada: { tone: 'default' as const, label: 'Encerrada' },
  }
  const m = map[status]
  return <Pill tone={m.tone}>{m.label}</Pill>
}

// ---------------------------------------------------------------------------
// Tabela ordenavel
// ---------------------------------------------------------------------------

// Cabecalho clicavel: exibe indicador de direcao quando ativo.
function SortHeader({
  label,
  active,
  dir,
  onClick,
}: {
  label: string
  active: boolean
  dir: SortDir
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 font-medium transition ${
        active ? 'text-goldsoft' : 'text-muted hover:text-cream'
      }`}
    >
      {label}
      <span className="text-[10px]">{active ? (dir === 'asc' ? '▲' : '▼') : ''}</span>
    </button>
  )
}

function CampaignTable({
  campaigns,
  breakEvenRoas,
  sortKey,
  sortDir,
  onSort,
  bestRoasId,
}: {
  campaigns: PaidCampaign[]
  breakEvenRoas: number
  sortKey: SortKey
  sortDir: SortDir
  onSort: (k: SortKey) => void
  bestRoasId: string | null
}) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm" style={{ minWidth: 1200 }}>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-4 py-3 font-medium">Campanha</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right">
                <SortHeader
                  label="Investimento"
                  active={sortKey === 'spend'}
                  dir={sortDir}
                  onClick={() => onSort('spend')}
                />
              </th>
              <th className="px-4 py-3 text-right font-medium">Impressoes</th>
              <th className="px-4 py-3 text-right font-medium">CTR</th>
              <th className="px-4 py-3 text-right font-medium">CPC</th>
              <th className="px-4 py-3 text-right">
                <SortHeader
                  label="Conversoes"
                  active={sortKey === 'conversions'}
                  dir={sortDir}
                  onClick={() => onSort('conversions')}
                />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader
                  label="CPA"
                  active={sortKey === 'cpa'}
                  dir={sortDir}
                  onClick={() => onSort('cpa')}
                />
              </th>
              <th className="px-4 py-3 text-right font-medium">Receita</th>
              <th className="px-4 py-3 text-right">
                <SortHeader
                  label="ROAS"
                  active={sortKey === 'roas'}
                  dir={sortDir}
                  onClick={() => onSort('roas')}
                />
              </th>
              <th className="px-4 py-3 text-right font-medium">Freq.</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => {
              const m = c.metrics
              const below = m.roas < breakEvenRoas
              const isBest = c.id === bestRoasId
              // Linhas: melhor ROAS levemente esverdeada; abaixo do break-even levemente avermelhada.
              const rowTint = isBest
                ? 'bg-sage/10'
                : below
                ? 'bg-rose/5'
                : ''
              return (
                <tr
                  key={c.id}
                  className={`border-b border-line/60 align-top ${rowTint}`}
                >
                  <td className="px-4 py-3">
                    <div className="mb-1.5 font-medium text-cream">{c.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PlatformBadge platform={c.platform} />
                      <StageBadge stage={c.stage} />
                    </div>
                    <div className="mt-1 text-[11px] text-muted">{c.objective}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={c.status} />
                  </td>
                  <td className="px-4 py-3 text-right text-cream">{brl(m.spend)}</td>
                  <td className="px-4 py-3 text-right text-muted">
                    {compact(m.impressions)}
                  </td>
                  <td className="px-4 py-3 text-right text-muted">{pct(m.ctr)}</td>
                  <td className="px-4 py-3 text-right text-muted">{brl(m.cpc)}</td>
                  <td className="px-4 py-3 text-right text-cream">
                    {int(m.conversions)}
                  </td>
                  <td className="px-4 py-3 text-right text-muted">
                    {brl(m.costPerConversion)}
                  </td>
                  <td className="px-4 py-3 text-right text-cream">{brl(m.revenue)}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`font-serif text-base font-semibold ${
                        below ? 'text-rose' : 'text-sage'
                      }`}
                    >
                      {m.roas.toFixed(2)}x
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-muted">
                    {m.frequency.toFixed(1)}
                  </td>
                </tr>
              )
            })}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-sm text-muted">
                  Nenhuma campanha para os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Breakdown por etapa do funil (TOFU / MOFU / BOFU)
// ---------------------------------------------------------------------------

const STAGE_ORDER: FunnelStage[] = ['topo', 'meio', 'fundo']

function StageBreakdown({
  campaigns,
  breakEvenRoas,
}: {
  campaigns: PaidCampaign[]
  breakEvenRoas: number
}) {
  // Agrega as campanhas visiveis por etapa do funil.
  const byStage = useMemo(() => {
    return STAGE_ORDER.map((stage) => {
      const group = campaigns.filter((c) => c.stage === stage)
      return { stage, count: group.length, ...aggregate(group) }
    })
  }, [campaigns])

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {byStage.map((s) => {
        const meta = STAGE_META[s.stage]
        const below = s.count > 0 && s.roas < breakEvenRoas
        return (
          <div key={s.stage} className="card card-pad">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-serif text-lg text-cream">
                  {meta.label}
                  <span className="ml-2 text-xs text-muted">{meta.acronym}</span>
                </div>
                <div className="text-[11px] text-muted">{meta.goal}</div>
              </div>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{ background: `${meta.color}22`, color: meta.color }}
              >
                {s.count} {s.count === 1 ? 'campanha' : 'campanhas'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wide text-muted">
                  Invest.
                </span>
                <span className="font-serif text-sm text-cream">{brl(s.spend)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wide text-muted">
                  ROAS
                </span>
                <span
                  className={`font-serif text-sm font-semibold ${
                    s.count === 0 ? 'text-muted' : below ? 'text-rose' : 'text-sage'
                  }`}
                >
                  {s.roas.toFixed(2)}x
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wide text-muted">
                  Conv.
                </span>
                <span className="font-serif text-sm text-cream">
                  {int(s.conversions)}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mini grafico: ROAS por campanha (horizontal, ordenado)
// ---------------------------------------------------------------------------

type RoasRow = { name: string; roas: number }

function RoasTooltip({
  active,
  payload,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0].payload as RoasRow
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{row.name}</div>
      <div>ROAS: {row.roas.toFixed(2)}x</div>
    </div>
  )
}

function RoasChart({
  campaigns,
  breakEvenRoas,
}: {
  campaigns: PaidCampaign[]
  breakEvenRoas: number
}) {
  // Ordena por ROAS desc para leitura de ranking.
  const data = useMemo<RoasRow[]>(
    () =>
      [...campaigns]
        .sort((a, b) => b.metrics.roas - a.metrics.roas)
        .map((c) => ({ name: c.name, roas: Number(c.metrics.roas.toFixed(2)) })),
    [campaigns],
  )

  if (data.length === 0) return null

  // Altura proporcional ao numero de barras (grafico horizontal).
  const height = Math.max(180, data.length * 38 + 40)

  return (
    <div className="card card-pad">
      <h3 className="mb-1 font-serif text-lg text-cream">ROAS por campanha</h3>
      <div className="mb-3 text-xs text-muted">
        Verde acima do break-even ({breakEvenRoas.toFixed(2)}x), vermelho abaixo.
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#3a2f4f"
              opacity={0.4}
              horizontal={false}
            />
            <XAxis
              type="number"
              tickFormatter={(v: number) => `${v}x`}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={160}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
            />
            <Tooltip content={<RoasTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
            <ReferenceLine
              x={breakEvenRoas}
              stroke={HEX.gold}
              strokeDasharray="4 4"
              label={{
                value: 'break-even',
                position: 'top',
                fill: HEX.gold,
                fontSize: 10,
              }}
            />
            <RBar dataKey="roas" radius={[0, 4, 4, 0]}>
              {data.map((row, i) => (
                <Cell
                  key={i}
                  fill={row.roas >= breakEvenRoas ? HEX.sage : HEX.rose}
                />
              ))}
            </RBar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function CampaignsSection({ data }: { data: PaidTrafficPayload }) {
  const [platform, setPlatform] = useState<PlatformFilter>('all')
  const [stage, setStage] = useState<StageFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('spend')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  // Alterna a coluna de ordenacao (toggle asc/desc se ja ativa).
  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  // Aplica os filtros de plataforma, etapa e status.
  const filtered = useMemo<PaidCampaign[]>(() => {
    return data.campaigns.filter((c) => {
      if (platform !== 'all' && c.platform !== platform) return false
      if (stage !== 'all' && c.stage !== stage) return false
      if (status !== 'all' && c.status !== status) return false
      return true
    })
  }, [data.campaigns, platform, stage, status])

  // Aplica a ordenacao selecionada.
  const sorted = useMemo<PaidCampaign[]>(() => {
    const pick = (c: PaidCampaign): number => {
      const m = c.metrics
      switch (sortKey) {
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
    const arr = [...filtered]
    arr.sort((a, b) => (sortDir === 'asc' ? pick(a) - pick(b) : pick(b) - pick(a)))
    return arr
  }, [filtered, sortKey, sortDir])

  // Campanha de maior ROAS entre as filtradas (para destaque na tabela).
  const bestRoasId = useMemo<string | null>(() => {
    if (filtered.length === 0) return null
    return filtered.reduce((best, c) =>
      c.metrics.roas > best.metrics.roas ? c : best,
    ).id
  }, [filtered])

  return (
    <div className="fade-in space-y-6">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="📋"
        title="Campanhas"
        subtitle="Desempenho por campanha, plataforma e etapa do funil"
      />

      {/* 2. Filtros */}
      <div className="card card-pad">
        <div className="flex flex-wrap gap-6">
          <FilterGroup<PlatformFilter>
            label="Plataforma"
            value={platform}
            onChange={setPlatform}
            options={[
              { key: 'all', label: 'Todas' },
              { key: 'meta', label: 'Meta' },
              { key: 'google', label: 'Google' },
            ]}
          />
          <FilterGroup<StageFilter>
            label="Etapa do funil"
            value={stage}
            onChange={setStage}
            options={[
              { key: 'all', label: 'Todas' },
              { key: 'topo', label: 'Topo' },
              { key: 'meio', label: 'Meio' },
              { key: 'fundo', label: 'Fundo' },
            ]}
          />
          <FilterGroup<StatusFilter>
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { key: 'all', label: 'Todas' },
              { key: 'ativa', label: 'Ativas' },
              { key: 'pausada', label: 'Pausadas' },
            ]}
          />
        </div>
      </div>

      {/* 3. Resumo dos filtrados */}
      <FilteredSummary campaigns={filtered} breakEvenRoas={data.breakEvenRoas} />

      {/* 4. Tabela ordenavel */}
      <CampaignTable
        campaigns={sorted}
        breakEvenRoas={data.breakEvenRoas}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        bestRoasId={bestRoasId}
      />

      {/* 5. Breakdown por etapa do funil */}
      <div className="space-y-3">
        <h3 className="section-title text-lg">Por etapa do funil</h3>
        <StageBreakdown campaigns={filtered} breakEvenRoas={data.breakEvenRoas} />
      </div>

      {/* 6. Mini grafico: ROAS por campanha */}
      <RoasChart campaigns={filtered} breakEvenRoas={data.breakEvenRoas} />
    </div>
  )
}
