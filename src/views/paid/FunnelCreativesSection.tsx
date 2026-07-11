// ===========================================================================
// Secao "Funil & Criativos" (aba Trafego Pago) do dashboard do Verbum.
// Visualiza o funil de conversao (impressoes -> compras) com taxas de
// conversao/perda por etapa e destaque do maior gargalo, alem do desempenho
// de criativos (grade de cartoes, leitura automatica e grafico CTR x ROAS).
// Recebe o payload ja carregado pelo componente pai (nao faz fetch).
// ===========================================================================
import React, { useMemo } from 'react'
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  Cell,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  type TooltipProps,
} from 'recharts'

import type { PaidTrafficPayload, FunnelStep, CreativePerf } from '../../types'
import { Card, SectionHeader, Pill } from '../../components/ui'
import { compact, int, pct } from '../../lib/format'

// ---------------------------------------------------------------------------
// Formatacao local
// ---------------------------------------------------------------------------

// Dinheiro em pt-BR (helper local exigido pelo contrato).
const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Multiplicador (ROAS/frequencia): "3,2x".
function xBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}x`
}
function safeDiv(a: number, b: number): number {
  return b === 0 || !Number.isFinite(b) ? 0 : a / b
}

// Paleta (espelha os tokens Tailwind).
const COLORS = {
  gold: '#d4af37',
  royal: '#5b3d8c',
  rose: '#c96b7f',
  sage: '#6b8f71',
} as const

// Tooltip escuro padrao da recharts (fundo/borda exigidos pelo contrato).
const tooltipStyle: React.CSSProperties = {
  background: '#241d31',
  border: '1px solid #3a2f4f',
  borderRadius: 12,
  color: '#f4efe6',
  fontSize: 12,
  padding: '8px 12px',
}

// ---------------------------------------------------------------------------
// Funil — derivacao das transicoes entre etapas
// ---------------------------------------------------------------------------

interface FunnelRow {
  step: FunnelStep
  widthPct: number // largura relativa a maior etapa (topo) — 0..100
  convFromPrev: number // taxa de conversao vs. etapa anterior (%) — 100 no topo
  dropPct: number // taxa de perda vs. etapa anterior (%) — 0 no topo
  prevLabel?: string
}

// Constroi as linhas do funil com conversao e perda entre etapas.
function buildFunnel(funnel: FunnelStep[]): FunnelRow[] {
  const top = funnel.length ? funnel[0].value : 0
  return funnel.map((step, i) => {
    const prev = i > 0 ? funnel[i - 1] : undefined
    const conv = prev ? safeDiv(step.value, prev.value) * 100 : 100
    return {
      step,
      widthPct: top > 0 ? Math.max(4, safeDiv(step.value, top) * 100) : 0,
      convFromPrev: conv,
      dropPct: prev ? 100 - conv : 0,
      prevLabel: prev?.label,
    }
  })
}

// Interpolacao de cor para o degrade do funil (gold no topo -> sage no fundo).
function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function hexLerp(a: string, b: string, t: number): string {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t))
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('')
}
// Cor da banda i (0..n-1): degrade gold -> sage ao descer o funil.
function bandColor(i: number, n: number): string {
  return hexLerp('#d4af37', '#6b8f71', n > 1 ? i / (n - 1) : 0)
}

// ---------------------------------------------------------------------------
// Bloco: Funil de conversao
// ---------------------------------------------------------------------------

function FunnelBlock({ funnel }: { funnel: FunnelStep[] }) {
  const rows = useMemo(() => buildFunnel(funnel), [funnel])

  // Maior gargalo = transicao com maior perda (ignora o topo).
  const worstIdx = useMemo(() => {
    let idx = -1
    let worst = -1
    rows.forEach((r, i) => {
      if (i > 0 && r.dropPct > worst) {
        worst = r.dropPct
        idx = i
      }
    })
    return idx
  }, [rows])

  if (rows.length === 0) {
    return (
      <Card className="card-pad text-sm text-muted">
        Sem dados de funil disponiveis.
      </Card>
    )
  }

  const n = rows.length
  const top = rows[0].step.value
  const bottom = rows[n - 1].step.value
  // Taxa geral (fundo / topo) e cliques -> compra, quando existirem as etapas.
  const overallPct = safeDiv(bottom, top) * 100
  const clicksRow = rows.find((r) => /clique/i.test(r.step.label))
  const clicksToBuyPct = clicksRow ? safeDiv(bottom, clicksRow.step.value) * 100 : undefined

  // ----- Geometria do funil em SVG -----
  const W = 720
  const cx = W / 2
  const PAD = 12
  const BAND_H = 60
  const GAP_H = 42
  const MAXW = 660
  const MINW = 150
  const H = PAD * 2 + n * BAND_H + (n - 1) * GAP_H
  // Escala raiz: mantem etapas pequenas visiveis apos quedas fortes.
  const wOf = (v: number) => MINW + (MAXW - MINW) * Math.sqrt(top > 0 ? v / top : 0)
  const bands = rows.map((r, i) => {
    const y0 = PAD + i * (BAND_H + GAP_H)
    const y1 = y0 + BAND_H
    const wt = wOf(r.step.value)
    const wb = i < n - 1 ? wOf(rows[i + 1].step.value) : wt * 0.82
    return { r, i, y0, y1, wt, wb, color: bandColor(i, n) }
  })

  return (
    <div className="space-y-4">
      <h3 className="section-title text-xl">Funil de conversão</h3>

      {/* Resumo do funil */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card card-pad">
          <div className="stat-label">Conversão geral</div>
          <div className="mt-2 font-serif text-3xl font-semibold text-gold">
            {pct(overallPct, 2)}
          </div>
          <div className="mt-1 text-xs text-muted">
            {rows[n - 1].step.label} / {rows[0].step.label}
          </div>
        </div>
        <div className="card card-pad">
          <div className="stat-label">Cliques → Compra</div>
          <div className="mt-2 font-serif text-3xl font-semibold text-cream">
            {clicksToBuyPct === undefined ? '—' : pct(clicksToBuyPct, 2)}
          </div>
          <div className="mt-1 text-xs text-muted">
            {clicksRow ? `${int(clicksRow.step.value)} cliques` : 'etapa de cliques ausente'}
          </div>
        </div>
        <div className="card card-pad">
          <div className="stat-label">Maior gargalo</div>
          {worstIdx >= 0 ? (
            <>
              <div className="mt-2 font-serif text-3xl font-semibold text-rose">
                −{pct(rows[worstIdx].dropPct, 0)}
              </div>
              <div className="mt-1 text-xs text-muted">
                {rows[worstIdx].prevLabel} → {rows[worstIdx].step.label}
              </div>
            </>
          ) : (
            <div className="mt-2 text-sm text-muted">—</div>
          )}
        </div>
      </div>

      {/* Funil desenhado em SVG (trapezios que estreitam) */}
      <Card className="card-pad">
        <div className="mx-auto w-full" style={{ maxWidth: 780 }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
            <defs>
              {bands.map((b) => (
                <linearGradient key={b.i} id={`fnl-${b.i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={hexLerp(b.color, '#ffffff', 0.18)} />
                  <stop offset="100%" stopColor={b.color} />
                </linearGradient>
              ))}
            </defs>

            {/* Conectores laterais entre as bandas (continuidade do funil). */}
            {bands.slice(0, -1).map((b, i) => {
              const nb = bands[i + 1]
              return (
                <g key={`c${i}`} stroke="#3a2f4f" strokeWidth={1.5} strokeDasharray="3 4">
                  <line x1={cx - b.wb / 2} y1={b.y1} x2={cx - nb.wt / 2} y2={nb.y0} />
                  <line x1={cx + b.wb / 2} y1={b.y1} x2={cx + nb.wt / 2} y2={nb.y0} />
                </g>
              )
            })}

            {/* Bandas (trapezios). */}
            {bands.map((b) => {
              const isWorst = b.i === worstIdx
              const pts = `${cx - b.wt / 2},${b.y0} ${cx + b.wt / 2},${b.y0} ${cx + b.wb / 2},${b.y1} ${cx - b.wb / 2},${b.y1}`
              const cyMid = (b.y0 + b.y1) / 2
              return (
                <g key={b.i}>
                  <polygon
                    points={pts}
                    fill={`url(#fnl-${b.i})`}
                    stroke={isWorst ? COLORS.rose : 'rgba(0,0,0,0.28)'}
                    strokeWidth={isWorst ? 2.5 : 1}
                    style={isWorst ? { filter: 'drop-shadow(0 0 6px rgba(201,107,127,0.55))' } : undefined}
                  />
                  <text x={cx - b.wt / 2 + 18} y={cyMid} dominantBaseline="middle" fontSize={13} fontWeight={600} fill="#1a1523">
                    {b.r.step.label}
                  </text>
                  <text x={cx + b.wt / 2 - 18} y={cyMid} textAnchor="end" dominantBaseline="middle" fontSize={17} fontWeight={800} fill="#1a1523">
                    {compact(b.r.step.value)}
                  </text>
                </g>
              )
            })}

            {/* Taxas de conversao/perda nos vaos entre as bandas. */}
            {bands.slice(0, -1).map((b, i) => {
              const nb = bands[i + 1]
              const gy = (b.y1 + nb.y0) / 2
              const worst = nb.i === worstIdx
              return (
                <text key={`t${i}`} x={cx} y={gy} textAnchor="middle" dominantBaseline="middle" fontSize={12.5}>
                  <tspan fill="#7fae86" fontWeight={700}>{pct(nb.r.convFromPrev, 0)}</tspan>
                  <tspan dx={9} fill={worst ? '#c96b7f' : '#9a8fae'}>{`(−${pct(nb.r.dropPct, 0)})`}</tspan>
                  {worst ? (
                    <tspan dx={9} fill="#c96b7f" fontWeight={700}>⚠ gargalo</tspan>
                  ) : null}
                </text>
              )
            })}
          </svg>
        </div>
        <p className="mt-3 text-center text-xs text-muted">
          Largura proporcional ao volume de cada etapa (escala raiz para legibilidade) · vão entre as etapas mostra a conversão e a perda · destaque em vermelho na maior queda.
        </p>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Criativos — helpers de fadiga e plataforma
// ---------------------------------------------------------------------------

const fatigueMeta: Record<
  CreativePerf['fatigue'],
  { tone: 'sage' | 'gold' | 'rose'; label: string }
> = {
  ok: { tone: 'sage', label: 'saudavel' },
  atencao: { tone: 'gold', label: 'atencao (freq)' },
  saturado: { tone: 'rose', label: 'saturado — renovar' },
}

const platformMeta: Record<CreativePerf['platform'], { tone: 'royal' | 'gold'; label: string; emoji: string }> = {
  meta: { tone: 'royal', label: 'Meta', emoji: '❖' },
  google: { tone: 'gold', label: 'Google', emoji: '🔍' },
}

// Metrica compacta reutilizada nos cartoes.
function CreativeMetric({
  label,
  value,
  tone = 'cream',
}: {
  label: string
  value: string
  tone?: 'cream' | 'sage' | 'rose' | 'gold'
}) {
  const toneClass = {
    cream: 'text-cream',
    sage: 'text-sage',
    rose: 'text-rose',
    gold: 'text-goldsoft',
  }[tone]
  return (
    <div className="flex flex-col">
      <span className={`font-serif text-base ${toneClass}`}>{value}</span>
      <span className="text-[10px] uppercase tracking-wide text-muted">{label}</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cartao de criativo
// ---------------------------------------------------------------------------

function CreativeCard({
  creative,
  breakEven,
  badge,
}: {
  creative: CreativePerf
  breakEven: number
  badge?: { tone: 'gold' | 'rose'; label: string }
}) {
  const plat = platformMeta[creative.platform]
  const fat = fatigueMeta[creative.fatigue]
  const roasHealthy = creative.roas >= breakEven

  return (
    <Card
      className={`card-pad flex flex-col ${
        badge?.tone === 'gold' ? 'border-gold/50 bg-gold/5' : ''
      } ${badge?.tone === 'rose' ? 'border-rose/40' : ''}`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="text-4xl leading-none">{creative.thumbnailEmoji}</div>
        <div className="flex flex-col items-end gap-1">
          {badge && <Pill tone={badge.tone}>{badge.label}</Pill>}
          <Pill tone={fat.tone}>{fat.label}</Pill>
        </div>
      </div>

      <p className="mb-2 line-clamp-2 text-sm font-medium text-cream">{creative.name}</p>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Pill tone={plat.tone}>
          <span>{plat.emoji}</span>
          {plat.label}
        </Pill>
        <span className="chip">{creative.format}</span>
      </div>

      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-3">
        <CreativeMetric label="Gasto" value={brl(creative.spend)} />
        <CreativeMetric label="CTR" value={pct(creative.ctr)} />
        <CreativeMetric
          label="ROAS"
          value={xBr(creative.roas)}
          tone={roasHealthy ? 'sage' : 'rose'}
        />
        {/* Hook rate so aparece quando aplicavel (> 0). */}
        {creative.hookRate > 0 && (
          <CreativeMetric label="Hook rate" value={pct(creative.hookRate)} />
        )}
        <CreativeMetric label="Frequencia" value={xBr(creative.frequency)} />
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Bloco: leitura automatica (campeao + em fadiga)
// ---------------------------------------------------------------------------

function CreativeReading({
  sorted,
  breakEven,
}: {
  sorted: CreativePerf[]
  breakEven: number
}) {
  if (sorted.length === 0) return null
  const champion = sorted[0]
  const fatigued = sorted.filter((c) => c.fatigue === 'saturado')
  const attention = sorted.filter((c) => c.fatigue === 'atencao')

  return (
    <Card className="card-pad">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-gold">✨</span>
        <h3 className="font-serif text-lg text-cream">Leitura</h3>
      </div>
      <ul className="space-y-2 text-sm leading-relaxed">
        <li className="flex items-start gap-2">
          <span className="text-sage">✓</span>
          <span className="text-cream/90">
            Campeao: <strong className="text-goldsoft">{champion.name}</strong> lidera com ROAS{' '}
            {xBr(champion.roas)} ({pct(champion.ctr)} de CTR
            {champion.hookRate > 0 ? `, hook rate ${pct(champion.hookRate)}` : ''}).{' '}
            {champion.roas >= breakEven
              ? 'Acima do break-even — bom candidato a escalar o orcamento.'
              : 'Ainda abaixo do break-even — monitore antes de escalar.'}
          </span>
        </li>
        {fatigued.length > 0 && (
          <li className="flex items-start gap-2">
            <span className="text-rose">⚠️</span>
            <span className="text-cream/90">
              {fatigued.length === 1 ? 'Criativo saturado' : `${fatigued.length} criativos saturados`}
              {' '}
              ({fatigued.map((c) => c.name).join(', ')}) com frequencia alta. Renove os criativos
              saturados para recuperar CTR e CPM.
            </span>
          </li>
        )}
        {attention.length > 0 && (
          <li className="flex items-start gap-2">
            <span className="text-goldsoft">◆</span>
            <span className="text-cream/90">
              {attention.length === 1 ? 'Um criativo dando sinais de fadiga' : `${attention.length} criativos dando sinais de fadiga`}
              {' '}
              ({attention.map((c) => c.name).join(', ')}) — prepare variacoes antes que a frequencia
              derrube o desempenho.
            </span>
          </li>
        )}
        {fatigued.length === 0 && attention.length === 0 && (
          <li className="flex items-start gap-2">
            <span className="text-sage">✓</span>
            <span className="text-cream/90">
              Nenhum criativo em fadiga no momento — biblioteca saudavel.
            </span>
          </li>
        )}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Grafico: CTR (x) x ROAS (y) por criativo
// ---------------------------------------------------------------------------

// Cor do ponto por fadiga: saturado = vermelho, saudavel = verde, atencao = ouro.
function pointColor(c: CreativePerf): string {
  if (c.fatigue === 'saturado') return COLORS.rose
  if (c.fatigue === 'atencao') return COLORS.gold
  return COLORS.sage
}

interface ScatterPoint {
  x: number // CTR (%)
  y: number // ROAS
  z: number // gasto (tamanho da bolha)
  name: string
  fill: string
  format: string
  fatigue: CreativePerf['fatigue']
}

function ScatterTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  const p = payload[0].payload as ScatterPoint
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{p.name}</div>
      <div>CTR: {pct(p.x)}</div>
      <div>ROAS: {xBr(p.y)}</div>
      <div>Gasto: {brl(p.z)}</div>
      <div className="text-muted">{p.format} · {fatigueMeta[p.fatigue].label}</div>
    </div>
  )
}

function CreativeScatter({
  creatives,
  breakEven,
}: {
  creatives: CreativePerf[]
  breakEven: number
}) {
  const data = useMemo<ScatterPoint[]>(
    () =>
      creatives.map((c) => ({
        x: c.ctr,
        y: c.roas,
        z: Math.max(c.spend, 1),
        name: c.name,
        fill: pointColor(c),
        format: c.format,
        fatigue: c.fatigue,
      })),
    [creatives],
  )

  return (
    <Card className="card-pad">
      <h3 className="mb-1 font-serif text-lg text-cream">CTR x ROAS por criativo</h3>
      <p className="mb-3 text-xs text-muted">
        Eixo Y = ROAS · linha tracejada = break-even ({xBr(breakEven)}) · tamanho da bolha = gasto ·
        vermelho = saturado, verde = saudavel.
      </p>
      <div style={{ height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 16, bottom: 16, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.4} />
            <XAxis
              type="number"
              dataKey="x"
              name="CTR"
              unit="%"
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              tickFormatter={(v: number) => pct(v, 1)}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="ROAS"
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              width={44}
              tickFormatter={(v: number) => `${v.toFixed(1).replace('.', ',')}x`}
            />
            <ZAxis type="number" dataKey="z" range={[60, 340]} name="Gasto" />
            <ReferenceLine
              y={breakEven}
              stroke={COLORS.rose}
              strokeDasharray="4 4"
              label={{ value: 'break-even', fill: COLORS.rose, fontSize: 10, position: 'insideTopRight' }}
            />
            <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: '3 3', stroke: '#3a2f4f' }} />
            <Scatter data={data}>
              {data.map((p, i) => (
                <Cell key={i} fill={p.fill} fillOpacity={0.85} stroke={p.fill} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Bloco: desempenho de criativos (grade + leitura + grafico)
// ---------------------------------------------------------------------------

function CreativesBlock({
  creatives,
  breakEven,
}: {
  creatives: CreativePerf[]
  breakEven: number
}) {
  // Ordena por ROAS desc; primeiro = melhor, ultimo = pior.
  const sorted = useMemo(
    () => [...creatives].sort((a, b) => b.roas - a.roas),
    [creatives],
  )

  if (sorted.length === 0) {
    return (
      <Card className="card-pad text-sm text-muted">
        Nenhum criativo para exibir.
      </Card>
    )
  }

  const bestId = sorted[0].id
  const worstId = sorted[sorted.length - 1].id

  return (
    <div className="space-y-4">
      <h3 className="section-title text-xl">Desempenho de criativos</h3>

      {/* Leitura automatica */}
      <CreativeReading sorted={sorted} breakEven={breakEven} />

      {/* Grade de cartoes (ordenada por ROAS) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sorted.map((c) => {
          let badge: { tone: 'gold' | 'rose'; label: string } | undefined
          if (c.id === bestId) badge = { tone: 'gold', label: '★ Melhor ROAS' }
          else if (c.id === worstId && sorted.length > 1) badge = { tone: 'rose', label: 'Pior ROAS' }
          return <CreativeCard key={c.id} creative={c} breakEven={breakEven} badge={badge} />
        })}
      </div>

      {/* Grafico CTR x ROAS */}
      <CreativeScatter creatives={sorted} breakEven={breakEven} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function FunnelCreativesSection({ data }: { data: PaidTrafficPayload }) {
  return (
    <div className="fade-in space-y-10">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="🔻"
        title="Funil & Criativos"
        subtitle="Onde os leads caem e quais criativos performam"
        right={data.live === false ? <Pill>dados-semente</Pill> : undefined}
      />

      {/* 2. Funil de conversao */}
      <FunnelBlock funnel={data.funnel} />

      {/* 3. Desempenho de criativos */}
      <CreativesBlock creatives={data.creatives} breakEven={data.breakEvenRoas} />
    </div>
  )
}
