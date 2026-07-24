// ===========================================================================
// Secao de Analytics do dashboard do Verbum.
// Mostra KPIs, series temporais, audiencia, melhores horarios e top posts
// para Instagram e TikTok, com seletor de rede local.
// ===========================================================================
import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar as RBar,
  PieChart,
  Pie,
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
import {
  compact,
  int,
  ratioPct,
  dateShort,
  relativeTime,
} from '../../lib/format'
import type {
  AnalyticsPayload,
  AccountAnalytics,
  TopPost,
  MetricPoint,
  Network,
} from '../../types'
import {
  Card,
  SectionHeader,
  Stat,
  Pill,
  Bar,
  NetworkBadge,
  LoadingBlock,
  ErrorBlock,
} from '../../components/ui'

// Paleta usada nos graficos (espelha os tokens Tailwind).
const COLORS = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
} as const

// Cor por rede para manter consistencia visual entre graficos.
const NETWORK_COLOR: Record<Network, string> = {
  instagram: COLORS.rose,
  tiktok: COLORS.royal,
}

const NETWORK_LABEL: Record<Network, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
}

// Estilo comum do tooltip escuro da recharts.
const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

type NetFilter = 'all' | Network

// ---------------------------------------------------------------------------
// Tooltips customizados
// ---------------------------------------------------------------------------

// Tooltip para valores inteiros (seguidores, alcance).
function IntTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{dateShort(String(label))}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} style={{ color: p.color }}>
          {p.name}: {int(Number(p.value ?? 0))}
        </div>
      ))}
    </div>
  )
}

// Tooltip para fracoes 0..1 formatadas como %.
function PctTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{dateShort(String(label))}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} style={{ color: p.color }}>
          {p.name}: {ratioPct(Number(p.value ?? 0))}
        </div>
      ))}
    </div>
  )
}

// Eixo X compartilhado (datas curtas).
const dateAxisProps = {
  dataKey: 'date',
  tickFormatter: dateShort,
  stroke: '#8a7fa0',
  tick: { fill: '#8a7fa0', fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: '#3a2f4f' },
} as const

// ---------------------------------------------------------------------------
// Helpers de series
// ---------------------------------------------------------------------------

// Combina series de multiplas contas por data em linhas unicas.
// Ex.: { date, instagram, tiktok }.
type MergedRow = { date: string } & Partial<Record<Network, number>>

function mergeSeries(
  accounts: AccountAnalytics[],
  pick: (a: AccountAnalytics) => MetricPoint[],
): MergedRow[] {
  const byDate = new Map<string, MergedRow>()
  for (const acc of accounts) {
    for (const point of pick(acc)) {
      const row = byDate.get(point.date) ?? { date: point.date }
      row[acc.network] = point.value
      byDate.set(point.date, row)
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date))
}

// ---------------------------------------------------------------------------
// Seletor de rede
// ---------------------------------------------------------------------------

function NetworkSelector({
  value,
  onChange,
}: {
  value: NetFilter
  onChange: (v: NetFilter) => void
}) {
  const opts: { key: NetFilter; label: string }[] = [
    { key: 'all', label: 'Todas' },
    { key: 'instagram', label: 'Instagram' },
    { key: 'tiktok', label: 'TikTok' },
  ]
  return (
    <div className="inline-flex gap-1 rounded-full border border-line bg-panel p-1">
      {opts.map((o) => (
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
  )
}

// ---------------------------------------------------------------------------
// KPIs por conta
// ---------------------------------------------------------------------------

function AccountKpis({ account }: { account: AccountAnalytics }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <NetworkBadge network={account.network} />
        <span className="text-sm text-muted">{account.handle}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Seguidores"
          value={compact(account.followers)}
          delta={account.followersGrowthPct30d}
          hint={`${account.followersDelta30d >= 0 ? '+' : ''}${int(
            account.followersDelta30d,
          )} em 30d`}
        />
        <Stat
          label="Alcance 30d"
          value={compact(account.reach30d)}
          hint={`${compact(account.impressions30d)} impressoes`}
        />
        <Stat
          label="Engajamento"
          value={ratioPct(account.engagementRate)}
          hint={`${int(account.avgLikes)} curtidas medias`}
        />
        <Stat
          label="Posts (30d)"
          value={int(account.postsCount30d)}
          hint={`${int(account.avgComments)} coment. · ${int(
            account.avgShares,
          )} shares`}
        />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Grafico de crescimento de seguidores
// ---------------------------------------------------------------------------

function FollowersChart({ accounts }: { accounts: AccountAnalytics[] }) {
  const data = useMemo(
    () => mergeSeries(accounts, (a) => a.followersSeries),
    [accounts],
  )
  return (
    <Card className="card-pad">
      <h3 className="mb-3 font-serif text-lg text-cream">
        Crescimento de seguidores
      </h3>
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              {accounts.map((a) => (
                <linearGradient
                  key={a.network}
                  id={`grad-${a.network}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor={NETWORK_COLOR[a.network]}
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="100%"
                    stopColor={NETWORK_COLOR[a.network]}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis {...dateAxisProps} />
            <YAxis
              tickFormatter={(v: number) => compact(v)}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={44}
            />
            <Tooltip content={<IntTooltip />} />
            {accounts.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
            )}
            {accounts.map((a) => (
              <Area
                key={a.network}
                type="monotone"
                dataKey={a.network}
                name={NETWORK_LABEL[a.network]}
                stroke={NETWORK_COLOR[a.network]}
                strokeWidth={2}
                fill={`url(#grad-${a.network})`}
                connectNulls
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Grafico de engajamento (linha, %) e alcance (barras) lado a lado
// ---------------------------------------------------------------------------

function EngagementChart({ accounts }: { accounts: AccountAnalytics[] }) {
  const data = useMemo(
    () => mergeSeries(accounts, (a) => a.engagementSeries),
    [accounts],
  )
  return (
    <Card className="card-pad">
      <h3 className="mb-3 font-serif text-lg text-cream">
        Taxa de engajamento
      </h3>
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis {...dateAxisProps} />
            <YAxis
              tickFormatter={(v: number) => ratioPct(v, 0)}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={44}
            />
            <Tooltip content={<PctTooltip />} />
            {accounts.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
            )}
            {accounts.map((a) => (
              <Line
                key={a.network}
                type="monotone"
                dataKey={a.network}
                name={NETWORK_LABEL[a.network]}
                stroke={NETWORK_COLOR[a.network]}
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function ReachChart({ accounts }: { accounts: AccountAnalytics[] }) {
  const data = useMemo(
    () => mergeSeries(accounts, (a) => a.reachSeries),
    [accounts],
  )
  return (
    <Card className="card-pad">
      <h3 className="mb-3 font-serif text-lg text-cream">Alcance diario</h3>
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis {...dateAxisProps} />
            <YAxis
              tickFormatter={(v: number) => compact(v)}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={44}
            />
            <Tooltip content={<IntTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
            {accounts.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
            )}
            {accounts.map((a) => (
              <RBar
                key={a.network}
                dataKey={a.network}
                name={NETWORK_LABEL[a.network]}
                fill={NETWORK_COLOR[a.network]}
                radius={[3, 3, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Audiencia
// ---------------------------------------------------------------------------

// Cores em rotacao para as fatias do donut.
const PIE_COLORS = [COLORS.gold, COLORS.royal, COLORS.rose, COLORS.sage]

function AudienceBlock({ account }: { account: AccountAnalytics }) {
  const { genderSplit, ageBrackets, topCities } = account.audience
  const maxAge = Math.max(...ageBrackets.map((b) => b.pct), 1)
  const maxCity = Math.max(...topCities.map((c) => c.pct), 1)

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Genero — donut */}
      <Card className="card-pad">
        <h3 className="mb-2 font-serif text-lg text-cream">Genero</h3>
        <div className="mb-2 text-xs text-muted">
          <NetworkBadge network={account.network} />
        </div>
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={genderSplit}
                dataKey="pct"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={48}
                outerRadius={76}
                paddingAngle={2}
                stroke="none"
              >
                {genderSplit.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v: number, n: string) => [`${v}%`, n]}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Faixa etaria — barras */}
      <Card className="card-pad">
        <h3 className="mb-3 font-serif text-lg text-cream">Faixa etaria</h3>
        <div className="space-y-3">
          {ageBrackets.map((b) => (
            <div key={b.bracket}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-cream">{b.bracket}</span>
                <span className="text-muted">{b.pct}%</span>
              </div>
              <Bar value={b.pct} max={maxAge} tone="royal" />
            </div>
          ))}
        </div>
      </Card>

      {/* Principais cidades — lista com Bar */}
      <Card className="card-pad">
        <h3 className="mb-3 font-serif text-lg text-cream">Principais cidades</h3>
        <div className="space-y-3">
          {topCities.map((c) => (
            <div key={c.city}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-cream">{c.city}</span>
                <span className="text-muted">{c.pct}%</span>
              </div>
              <Bar value={c.pct} max={maxCity} tone="gold" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Melhores horarios
// ---------------------------------------------------------------------------

function BestTimesBlock({ account }: { account: AccountAnalytics }) {
  // Ordena por score desc.
  const times = useMemo(
    () => [...account.bestTimes].sort((a, b) => b.score - a.score),
    [account.bestTimes],
  )
  return (
    <Card className="card-pad">
      <h3 className="mb-1 font-serif text-lg text-cream">Melhores horarios</h3>
      <div className="mb-3 text-xs text-muted">
        Quando publicar em {NETWORK_LABEL[account.network]}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {times.map((t, i) => (
          <div key={`${t.day}-${t.hour}`} className="flex items-center gap-3">
            <div className="w-28 shrink-0 text-sm">
              <span className="text-cream">{t.day}</span>{' '}
              <span className="text-muted">
                {String(t.hour).padStart(2, '0')}h
              </span>
            </div>
            <div className="flex-1">
              <Bar value={t.score} max={100} tone="gold" />
            </div>
            <div className="w-8 shrink-0 text-right text-xs text-muted">
              {t.score}
            </div>
            {i === 0 && <span title="Melhor horario">⭐</span>}
          </div>
        ))}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Top posts
// ---------------------------------------------------------------------------

function PostMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-serif text-base text-cream">{value}</span>
      <span className="text-[10px] uppercase tracking-wide text-muted">
        {label}
      </span>
    </div>
  )
}

function TopPostCard({ post, best }: { post: TopPost; best: boolean }) {
  return (
    <Card
      className={`card-pad flex flex-col ${
        best ? 'border-gold/50 bg-gold/5' : ''
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        {post.thumbnailUrl ? (
          <a
            href={post.permalink || post.thumbnailUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0"
          >
            <img
              src={post.thumbnailUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-lg object-cover ring-1 ring-line"
              onError={(e) => {
                const el = e.currentTarget
                el.replaceWith(
                  Object.assign(document.createElement('div'), {
                    className: 'text-4xl leading-none',
                    textContent: post.thumbnailEmoji,
                  }),
                )
              }}
            />
          </a>
        ) : (
          <div className="text-4xl leading-none">{post.thumbnailEmoji}</div>
        )}
        <div className="flex flex-col items-end gap-1">
          <NetworkBadge network={post.network} />
          {best && <Pill tone="gold">★ Destaque</Pill>}
        </div>
      </div>
      <p className="mb-2 line-clamp-2 text-sm text-cream">{post.caption}</p>
      <div className="mb-3 flex items-center gap-2 text-xs text-muted">
        <span className="chip">{post.format}</span>
        <span>{dateShort(post.postedAt)}</span>
        <span className="text-goldsoft">
          {ratioPct(post.engagementRate)} eng.
        </span>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-3">
        <PostMetric label="Views" value={compact(post.views)} />
        <PostMetric label="Curtidas" value={compact(post.likes)} />
        <PostMetric label="Coment." value={compact(post.comments)} />
        <PostMetric label="Shares" value={compact(post.shares)} />
        <PostMetric label="Salvos" value={compact(post.saves)} />
        <PostMetric label="Eng." value={ratioPct(post.engagementRate)} />
      </div>
    </Card>
  )
}

function TopPostsGrid({ posts }: { posts: TopPost[] }) {
  // Ordena por engajamento desc; o primeiro recebe destaque.
  const sorted = useMemo(
    () => [...posts].sort((a, b) => b.engagementRate - a.engagementRate),
    [posts],
  )
  if (sorted.length === 0) {
    return (
      <Card className="card-pad text-sm text-muted">
        Nenhum post para a rede selecionada.
      </Card>
    )
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {sorted.map((p, i) => (
        <TopPostCard key={p.id} post={p} best={i === 0} />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function AnalyticsSection() {
  const { data, loading, error, reload } = useFetch<AnalyticsPayload>(
    () => api.analytics(),
    [],
  )
  const [filter, setFilter] = useState<NetFilter>('all')

  // Contas visiveis conforme o filtro de rede.
  const visibleAccounts = useMemo<AccountAnalytics[]>(() => {
    if (!data) return []
    return filter === 'all'
      ? data.accounts
      : data.accounts.filter((a) => a.network === filter)
  }, [data, filter])

  // Conta usada em audiencia/horarios: a filtrada, ou Instagram por padrao.
  const focusAccount = useMemo<AccountAnalytics | undefined>(() => {
    if (visibleAccounts.length === 0) return undefined
    if (filter === 'all') {
      return (
        visibleAccounts.find((a) => a.network === 'instagram') ??
        visibleAccounts[0]
      )
    }
    return visibleAccounts[0]
  }, [visibleAccounts, filter])

  // Posts filtrados pela rede.
  const visiblePosts = useMemo<TopPost[]>(() => {
    if (!data) return []
    return filter === 'all'
      ? data.topPosts
      : data.topPosts.filter((p) => p.network === filter)
  }, [data, filter])

  if (loading) return <LoadingBlock label="Carregando analytics…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data) return null

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="📊"
        title="Analytics"
        subtitle={`Instagram e TikTok · atualizado ${relativeTime(
          data.updatedAt,
        )}`}
        right={
          <div className="flex items-center gap-3">
            {data.live === false && <Pill>dados-semente</Pill>}
            {/* 2. Seletor de rede */}
            <NetworkSelector value={filter} onChange={setFilter} />
          </div>
        }
      />

      {/* 3. KPIs por conta visivel */}
      <div className="space-y-6">
        {visibleAccounts.map((acc) => (
          <AccountKpis key={acc.network} account={acc} />
        ))}
      </div>

      {/* 4. Crescimento de seguidores */}
      <FollowersChart accounts={visibleAccounts} />

      {/* 5. Engajamento + alcance lado a lado */}
      <div className="grid gap-6 lg:grid-cols-2">
        <EngagementChart accounts={visibleAccounts} />
        <ReachChart accounts={visibleAccounts} />
      </div>

      {/* 6. Audiencia (conta em foco) */}
      {focusAccount && (
        <div className="space-y-4">
          <h3 className="section-title text-xl">Audiencia</h3>
          <AudienceBlock account={focusAccount} />
        </div>
      )}

      {/* 7. Melhores horarios */}
      {focusAccount && <BestTimesBlock account={focusAccount} />}

      {/* 8. Top posts */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Top posts</h3>
        <TopPostsGrid posts={visiblePosts} />
      </div>
    </div>
  )
}
