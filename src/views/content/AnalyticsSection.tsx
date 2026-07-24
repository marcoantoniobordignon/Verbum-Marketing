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

// ---------------------------------------------------------------------------
// Ranking de reels (lista/tabela ordenavel pelo que "deu mais certo")
// ---------------------------------------------------------------------------

// Reel enriquecido com a taxa de salvamento (salvos/views) para ranquear.
type RankedReel = TopPost & { saveRate: number }
type ReelSortKey = 'views' | 'likes' | 'saves' | 'saveRate' | 'shares' | 'comments' | 'engagementRate'

const REEL_COLS: { key: ReelSortKey; label: string; kind: 'int' | 'pct' }[] = [
  { key: 'views', label: 'Views', kind: 'int' },
  { key: 'likes', label: 'Curtidas', kind: 'int' },
  { key: 'saves', label: 'Salvos', kind: 'int' },
  { key: 'saveRate', label: 'Tx. salv.', kind: 'pct' },
  { key: 'shares', label: 'Compart.', kind: 'int' },
  { key: 'comments', label: 'Coment.', kind: 'int' },
  { key: 'engagementRate', label: 'Eng.', kind: 'pct' },
]

// Janelas de periodo (0 = todos os reels).
const REEL_PERIODS: { key: number; label: string }[] = [
  { key: 0, label: 'Tudo' },
  { key: 7, label: '7d' },
  { key: 30, label: '30d' },
  { key: 90, label: '90d' },
]

function rankMedal(i: number): string {
  return i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1)
}

function ReelsRanking({ posts }: { posts: TopPost[] }) {
  const [sortKey, setSortKey] = useState<ReelSortKey>('views')
  const [days, setDays] = useState<number>(0)
  const reels = useMemo<RankedReel[]>(() => {
    const only = posts.filter((p) => p.format === 'reel')
    const pool = only.length ? only : posts
    const now = Date.now()
    const windowed = days
      ? pool.filter(
          (p) => p.postedAt && (now - new Date(p.postedAt).getTime()) / 86400000 <= days,
        )
      : pool
    return windowed
      .map((p) => ({ ...p, saveRate: p.views ? p.saves / p.views : 0 }))
      .sort((a, b) => (b[sortKey] as number) - (a[sortKey] as number))
  }, [posts, sortKey, days])

  return (
    <Card className="card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-cream">Ranking de reels</h3>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted">
            {reels.length} reels · ordenar por{' '}
            <span className="text-goldsoft">
              {REEL_COLS.find((c) => c.key === sortKey)?.label}
            </span>
          </span>
          {/* Filtro de periodo */}
          <div className="inline-flex gap-1 rounded-full border border-line bg-panel p-1">
            {REEL_PERIODS.map((pr) => (
              <button
                key={pr.key}
                onClick={() => setDays(pr.key)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                  days === pr.key ? 'bg-gold/20 text-goldsoft' : 'text-muted hover:text-cream'
                }`}
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {reels.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">
          Nenhum reel neste período.
        </p>
      ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="w-10 py-2 pr-2 text-center font-medium">#</th>
              <th className="py-2 pr-2 font-medium">Reel</th>
              {REEL_COLS.map((c) => (
                <th key={c.key} className="py-2 px-2 text-right font-medium">
                  <button
                    onClick={() => setSortKey(c.key)}
                    className={`transition hover:text-cream ${
                      sortKey === c.key ? 'text-goldsoft' : ''
                    }`}
                    title={`Ordenar por ${c.label}`}
                  >
                    {c.label} {sortKey === c.key ? '▾' : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reels.map((p, i) => (
              <tr
                key={p.id}
                className={`border-b border-line/60 align-middle transition hover:bg-panel/60 ${
                  i < 3 ? 'bg-gold/5' : ''
                }`}
              >
                <td className="py-2 pr-2 text-center text-base">{rankMedal(i)}</td>
                <td className="py-2 pr-2">
                  <a
                    href={p.permalink || p.thumbnailUrl || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3"
                  >
                    {p.thumbnailUrl ? (
                      <img
                        src={p.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-md object-cover ring-1 ring-line"
                      />
                    ) : (
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-panel text-xl ring-1 ring-line">
                        {p.thumbnailEmoji}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="line-clamp-1 text-cream">{p.caption || 'Reel'}</span>
                      <span className="text-[11px] text-muted">{dateShort(p.postedAt)}</span>
                    </span>
                  </a>
                </td>
                {REEL_COLS.map((c) => {
                  const raw = p[c.key] as number
                  const val = c.kind === 'pct' ? ratioPct(raw) : compact(raw)
                  return (
                    <td
                      key={c.key}
                      className={`py-2 px-2 text-right tabular-nums ${
                        sortKey === c.key ? 'font-semibold text-goldsoft' : 'text-cream'
                      }`}
                    >
                      {val}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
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
// Reel real em destaque (capa vertical do CDN + metricas)
// ---------------------------------------------------------------------------

function FeaturedReel({ posts }: { posts: TopPost[] }) {
  // Melhor reel real (com capa) por views; fallback para o primeiro com capa.
  const reel = useMemo(() => {
    const withCover = posts.filter((p) => p.thumbnailUrl)
    if (!withCover.length) return null
    const reels = withCover.filter((p) => p.format === 'reel')
    const pool = reels.length ? reels : withCover
    return [...pool].sort((a, b) => b.views - a.views)[0]
  }, [posts])
  if (!reel) return null
  return (
    <Card className="card-pad">
      <div className="flex flex-col gap-5 sm:flex-row">
        {/* Capa vertical real do reel */}
        <a
          href={reel.permalink || reel.thumbnailUrl}
          target="_blank"
          rel="noreferrer"
          className="relative mx-auto w-40 shrink-0 sm:mx-0"
        >
          <img
            src={reel.thumbnailUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="aspect-[9/16] w-40 rounded-xl object-cover ring-1 ring-line"
          />
          <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-cream">
            ▶ {reel.format}
          </span>
        </a>
        {/* Info + metricas */}
        <div className="flex flex-1 flex-col">
          <div className="mb-1 flex items-center gap-2">
            <Pill tone="gold">★ Reel em destaque</Pill>
            <span className="text-xs text-muted">{dateShort(reel.postedAt)}</span>
          </div>
          <p className="mb-4 line-clamp-3 text-sm text-cream">{reel.caption}</p>
          <div className="mt-auto grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Views" value={compact(reel.views)} />
            <Stat label="Curtidas" value={compact(reel.likes)} />
            <Stat label="Salvos" value={compact(reel.saves)} />
            <Stat label="Compart." value={compact(reel.shares)} />
            <Stat label="Coment." value={compact(reel.comments)} />
            <Stat label="Engajamento" value={ratioPct(reel.engagementRate)} />
          </div>
        </div>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Alcance por publico: seguidores x nao-seguidores (viralidade)
// ---------------------------------------------------------------------------

function ReachByAudienceChart({ account }: { account: AccountAnalytics }) {
  const data = account.reachByAudienceSeries ?? []
  if (!data.length) return null
  const viral = account.viralReachPct ?? 0
  return (
    <Card className="card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg text-cream">
          Alcance: seguidores × não-seguidores
        </h3>
        <Pill tone="gold">{ratioPct(viral, 0)} do alcance vem de não-seguidores</Pill>
      </div>
      <div style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="grad-nonfollowers" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLORS.gold} stopOpacity={0.5} />
                <stop offset="100%" stopColor={COLORS.gold} stopOpacity={0.03} />
              </linearGradient>
              <linearGradient id="grad-followers-aud" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLORS.rose} stopOpacity={0.5} />
                <stop offset="100%" stopColor={COLORS.rose} stopOpacity={0.03} />
              </linearGradient>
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
            <Legend wrapperStyle={{ fontSize: 12, color: '#8a7fa0' }} />
            <Area
              type="monotone"
              dataKey="nonFollowers"
              name="Não-seguidores"
              stackId="1"
              stroke={COLORS.gold}
              strokeWidth={2}
              fill="url(#grad-nonfollowers)"
            />
            <Area
              type="monotone"
              dataKey="followers"
              name="Seguidores"
              stackId="1"
              stroke={COLORS.rose}
              strokeWidth={2}
              fill="url(#grad-followers-aud)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Novos seguidores por dia (delta diario)
// ---------------------------------------------------------------------------

function NewFollowersChart({ account }: { account: AccountAnalytics }) {
  const data = account.newFollowersSeries ?? []
  if (!data.length) return null
  return (
    <Card className="card-pad">
      <h3 className="mb-3 font-serif text-lg text-cream">Novos seguidores por dia</h3>
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis {...dateAxisProps} />
            <YAxis
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={36}
            />
            <Tooltip content={<IntTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.3 }} />
            <RBar dataKey="value" name="Novos seguidores" fill={COLORS.sage} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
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

  // So Instagram por enquanto — TikTok removido ate termos dados reais dele.
  const igAccounts = useMemo<AccountAnalytics[]>(
    () => (data ? data.accounts.filter((a) => a.network === 'instagram') : []),
    [data],
  )
  const igPosts = useMemo<TopPost[]>(
    () => (data ? data.topPosts.filter((p) => p.network === 'instagram') : []),
    [data],
  )
  const focusAccount = igAccounts[0]

  if (loading) return <LoadingBlock label="Carregando analytics…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data) return null

  const isLiveInsta = focusAccount?.source === 'verbum-insta'

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="📊"
        title="Analytics"
        subtitle={`Instagram ${focusAccount?.handle ?? ''} · atualizado ${relativeTime(
          data.updatedAt,
        )}`}
        right={
          data.live === false ? (
            <Pill>dados-semente</Pill>
          ) : isLiveInsta ? (
            <Pill tone="gold">● ao vivo · Verbum-Insta</Pill>
          ) : undefined
        }
      />

      {/* 2. KPIs */}
      <div className="space-y-6">
        {igAccounts.map((acc) => (
          <AccountKpis key={acc.network} account={acc} />
        ))}
      </div>

      {/* 3. Reel real em destaque (capa vertical + metricas) */}
      <FeaturedReel posts={igPosts} />

      {/* 4. Crescimento de seguidores */}
      <FollowersChart accounts={igAccounts} />

      {/* 5. Alcance por publico (viralidade) — dado trazido do Verbum-Insta */}
      {focusAccount && <ReachByAudienceChart account={focusAccount} />}

      {/* 6. Engajamento + novos seguidores/dia (ou alcance diario no fallback) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <EngagementChart accounts={igAccounts} />
        {focusAccount?.newFollowersSeries?.length ? (
          <NewFollowersChart account={focusAccount} />
        ) : (
          <ReachChart accounts={igAccounts} />
        )}
      </div>

      {/* 7. Audiencia (conta em foco) */}
      {focusAccount && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="section-title text-xl">Audiencia</h3>
            {focusAccount.audienceReal ? (
              <span className="text-xs text-goldsoft">● demografia real dos seguidores</span>
            ) : (
              <span className="text-xs text-muted">
                (demografia ilustrativa — ainda nao coletada pelo Verbum-Insta)
              </span>
            )}
          </div>
          <AudienceBlock account={focusAccount} />
        </div>
      )}

      {/* 8. Melhores horarios */}
      {focusAccount && <BestTimesBlock account={focusAccount} />}

      {/* 9. Ranking de reels (lista ordenavel) */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Reels que mais deram certo</h3>
        <ReelsRanking posts={igPosts} />
      </div>

      {/* 10. Top posts */}
      <div className="space-y-4">
        <h3 className="section-title text-xl">Top posts</h3>
        <TopPostsGrid posts={igPosts} />
      </div>
    </div>
  )
}
