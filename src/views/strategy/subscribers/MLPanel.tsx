// ===========================================================================
// Painel de Machine Learning da aba Assinantes (Verbum).
// Ciencia de dados acessivel: matriz de correlacao (heatmap em CSS),
// modelo de churn (reg. logistica) e de LTV (reg. linear) com importancia
// das features, segmentos de risco/valor e previsoes estrategicas.
// Consome data.ml (ja treinado no backend). Nao edita nenhum outro arquivo.
// ===========================================================================
import React, { useMemo } from 'react'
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

import type { SubscribersPayload, FeatureWeight, Segment } from '../../../types'
import { Card, SectionHeader, Stat, Pill } from '../../../components/ui'
import { int } from '../../../lib/format'

// ---------------------------------------------------------------------------
// Helpers de formatacao (pt-BR)
// ---------------------------------------------------------------------------

// Dinheiro em Real (helper local, conforme contrato).
const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Numero decimal fixo com virgula (ex.: 0.8 -> "0,80").
function dec(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(digits).replace('.', ',')
}
// Fracao 0..1 -> "82,0%".
function fracPct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${(n * 100).toFixed(digits).replace('.', ',')}%`
}
// Percentual ja em escala 0..100 -> "12,4%".
function pctBr(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(digits).replace('.', ',')}%`
}
// Coeficiente de correlacao -> "0,74" / "-0,31".
function corrStr(r: number): string {
  if (!Number.isFinite(r)) return '—'
  return r.toFixed(2).replace('.', ',')
}

// ---------------------------------------------------------------------------
// Cores (hex para recharts / heatmap)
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

// ---------------------------------------------------------------------------
// Escala divergente do heatmap.
// r<0 -> rose (quanto mais forte, mais saturado); ~0 -> neutro (panel);
// r>0 -> sage. Interpola em rgba a partir de um fundo escuro (panel).
// ---------------------------------------------------------------------------

// Componentes RGB das cores-alvo.
const ROSE_RGB = [201, 107, 127] as const // #c96b7f
const SAGE_RGB = [107, 143, 113] as const // #6b8f71
// Fundo neutro aproximando o token "panel" (superficie escura).
const NEUTRAL_RGB = [36, 29, 49] as const // ~#241d31

function heatColor(r: number): string {
  const v = Math.max(-1, Math.min(1, Number.isFinite(r) ? r : 0))
  const target = v < 0 ? ROSE_RGB : SAGE_RGB
  const t = Math.abs(v) // 0 (neutro) .. 1 (saturado)
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t)
  const [r0, g0, b0] = NEUTRAL_RGB
  return `rgb(${mix(r0, target[0])}, ${mix(g0, target[1])}, ${mix(b0, target[2])})`
}

// Texto claro sempre; escurece um pouco quando a celula esta bem saturada.
function heatTextColor(r: number): string {
  return Math.abs(r) > 0.55 ? '#0f0b16' : '#f4efe6'
}

// ---------------------------------------------------------------------------
// Tooltip generico para os BarCharts de importancia das features.
// ---------------------------------------------------------------------------

function FeatureTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0].payload as FeatureRow
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{row.feature}</div>
      <div style={{ color: row.fill }}>
        Peso: {dec(row.weight)} · {row.direction}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Preparo dos dados de features para o grafico horizontal divergente.
// ---------------------------------------------------------------------------

interface FeatureRow {
  feature: string
  weight: number
  direction: FeatureWeight['direction']
  fill: string
}

// Ordena por |peso| (desc) e atribui cor por barra.
function buildFeatureRows(
  weights: FeatureWeight[],
  colorOf: (w: FeatureWeight) => string,
): FeatureRow[] {
  return [...weights]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .map((w) => ({
      feature: w.feature,
      weight: w.weight,
      direction: w.direction,
      fill: colorOf(w),
    }))
}

// Dominio simetrico p/ o eixo (centrado em 0), com folga de 15%.
function symmetricDomain(rows: FeatureRow[]): [number, number] {
  const max = rows.reduce((m, r) => Math.max(m, Math.abs(r.weight)), 0) || 1
  const padded = max * 1.15
  return [-padded, padded]
}

// ---------------------------------------------------------------------------
// Grafico de importancia das features (horizontal, divergente).
// ---------------------------------------------------------------------------

function FeatureImportanceChart({
  rows,
  leftLabel,
  rightLabel,
}: {
  rows: FeatureRow[]
  leftLabel: string
  rightLabel: string
}) {
  const domain = symmetricDomain(rows)
  // Altura proporcional ao numero de barras (legivel mesmo com muitas).
  const height = Math.max(180, rows.length * 40 + 24)
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#3a2f4f" opacity={0.35} horizontal={false} />
            <XAxis
              type="number"
              domain={domain}
              stroke="#8a7fa0"
              tick={{ fill: '#8a7fa0', fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
              tickFormatter={(v: number) => dec(v, 1)}
            />
            <YAxis
              type="category"
              dataKey="feature"
              width={148}
              stroke="#8a7fa0"
              tick={{ fill: '#c9bfd6', fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#3a2f4f' }}
            />
            <Tooltip content={<FeatureTooltip />} cursor={{ fill: '#3a2f4f', opacity: 0.25 }} />
            <ReferenceLine x={0} stroke="#8a7fa0" strokeWidth={1.5} />
            <RBar dataKey="weight" radius={[3, 3, 3, 3]} barSize={18}>
              {rows.map((row, i) => (
                <Cell key={i} fill={row.fill} />
              ))}
            </RBar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span>← {leftLabel}</span>
        <span>{rightLabel} →</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cartao de segmento (usado por risco de churn e valor/LTV).
// ---------------------------------------------------------------------------

function SegmentCard({ seg, kind }: { seg: Segment; kind: 'risk' | 'value' }) {
  return (
    <div className="card card-pad">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-serif text-base leading-tight text-cream">{seg.name}</h4>
        <Pill tone="royal">{seg.dimension}</Pill>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="stat-label">Tamanho</div>
          <div className="mt-1 font-serif text-lg font-semibold text-cream">{int(seg.size)}</div>
        </div>
        <div>
          <div className="stat-label">Churn</div>
          <div
            className={`mt-1 font-serif text-lg font-semibold ${
              kind === 'risk' ? 'text-rose' : 'text-cream'
            }`}
          >
            {pctBr(seg.churnRate)}
          </div>
        </div>
        <div>
          <div className="stat-label">LTV médio</div>
          <div
            className={`mt-1 font-serif text-lg font-semibold ${
              kind === 'value' ? 'text-sage' : 'text-cream'
            }`}
          >
            {brl(seg.avgLtv)}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Analise automatica das correlacoes mais fortes (fora da diagonal).
// ---------------------------------------------------------------------------

interface TopCorr {
  a: string
  b: string
  r: number
}

function strongestCorrelations(labels: string[], matrix: number[][], n = 2): TopCorr[] {
  const found: TopCorr[] = []
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const r = matrix[i]?.[j]
      if (typeof r === 'number' && Number.isFinite(r)) {
        found.push({ a: labels[i], b: labels[j], r })
      }
    }
  }
  return found.sort((x, y) => Math.abs(y.r) - Math.abs(x.r)).slice(0, n)
}

// ---------------------------------------------------------------------------
// Meta de confianca das previsoes.
// ---------------------------------------------------------------------------

const confMeta: Record<
  'alta' | 'media' | 'baixa',
  { pill: 'sage' | 'gold' | 'default'; label: string }
> = {
  alta: { pill: 'sage', label: 'confiança alta' },
  media: { pill: 'gold', label: 'confiança média' },
  baixa: { pill: 'default', label: 'confiança baixa' },
}

// ===========================================================================
// Componente principal
// ===========================================================================

export default function MLPanel({ data }: { data: SubscribersPayload }) {
  const ml = data.ml
  const { labels, matrix } = ml.correlations

  // Features ordenadas + coloridas por direcao (memoizadas).
  const churnRows = useMemo(
    () =>
      buildFeatureRows(ml.churnModel.weights, (w) =>
        w.direction === 'reduz' ? COLORS.sage : COLORS.rose,
      ),
    [ml.churnModel.weights],
  )
  // No LTV, "aumenta" (peso positivo) e bom -> sage; "reduz"/negativo -> rose.
  const ltvRows = useMemo(
    () =>
      buildFeatureRows(ml.ltvModel.weights, (w) =>
        w.direction === 'aumenta' ? COLORS.sage : COLORS.rose,
      ),
    [ml.ltvModel.weights],
  )

  const topCorr = useMemo(
    () => strongestCorrelations(labels, matrix, 2),
    [labels, matrix],
  )

  return (
    <div className="fade-in space-y-8">
      {/* 1. Intro ------------------------------------------------------------ */}
      <SectionHeader
        icon="🤖"
        title="Machine Learning"
        subtitle="Correlações e previsões dos modelos treinados na base de assinantes"
      />

      <Card className="card-pad">
        <p className="text-sm leading-relaxed text-cream/90">
          Treinamos dois modelos sobre <span className="font-semibold text-gold">{int(ml.trainedOn)}</span>{' '}
          assinantes: uma <span className="text-cream">regressão logística</span> que estima a
          probabilidade de <span className="text-rose">cancelamento (churn)</span> e uma{' '}
          <span className="text-cream">regressão linear</span> que projeta o{' '}
          <span className="text-sage">valor do cliente (LTV)</span>. Com isso conseguimos entender
          o que mais influencia cada resultado, identificar os segmentos de maior risco e de maior
          valor, e transformar tudo em recomendações acionáveis — sem precisar ler o modelo por dentro.
        </p>
      </Card>

      {/* 2. Matriz de correlacao (heatmap) --------------------------------- */}
      <section>
        <h3 className="mb-1 font-serif text-lg text-cream">Matriz de correlação</h3>
        <p className="mb-4 text-sm text-muted">
          Correlação de Pearson (r) entre variáveis: de −1 (movem-se em sentidos opostos) a +1
          (movem-se juntas). Próximo de 0, sem relação linear.
        </p>

        <Card className="card-pad">
          <div className="overflow-x-auto">
            <table className="border-separate" style={{ borderSpacing: 4 }}>
              <thead>
                <tr>
                  {/* canto vazio */}
                  <th className="sticky left-0 z-10 bg-transparent" />
                  {labels.map((l) => (
                    <th
                      key={l}
                      className="px-1 pb-2 align-bottom text-[11px] font-medium text-muted"
                      style={{ minWidth: 56 }}
                    >
                      <div className="mx-auto max-w-[72px] whitespace-normal leading-tight">{l}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {labels.map((rowLabel, i) => (
                  <tr key={rowLabel}>
                    <th className="sticky left-0 z-10 whitespace-nowrap bg-panel/80 px-2 text-right text-[11px] font-medium text-muted backdrop-blur">
                      {rowLabel}
                    </th>
                    {labels.map((colLabel, j) => {
                      const r = matrix[i]?.[j] ?? 0
                      const isDiag = i === j
                      return (
                        <td key={colLabel} className="p-0">
                          <div
                            className="flex h-11 w-full min-w-[56px] items-center justify-center rounded-md text-xs font-semibold"
                            style={{
                              background: isDiag ? 'rgba(212,175,55,0.14)' : heatColor(r),
                              color: isDiag ? COLORS.gold : heatTextColor(r),
                              border: isDiag ? '1px solid rgba(212,175,55,0.35)' : '1px solid rgba(58,47,79,0.6)',
                            }}
                            title={`${rowLabel} × ${colLabel}: r = ${corrStr(r)}`}
                          >
                            {corrStr(r)}
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Legenda da escala divergente */}
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-muted">
            <span>Escala:</span>
            <div className="flex items-center gap-2">
              <div className="flex h-4 overflow-hidden rounded-full" style={{ width: 180 }}>
                {[-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((v) => (
                  <div key={v} className="h-full flex-1" style={{ background: heatColor(v) }} />
                ))}
              </div>
              <span className="flex w-[180px] justify-between">
                <span>−1</span>
                <span>0</span>
                <span>+1</span>
              </span>
            </div>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: COLORS.rose }} /> negativa
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: COLORS.sage }} /> positiva
            </span>
          </div>
        </Card>

        {/* Leitura automatica das correlacoes mais fortes */}
        {topCorr.length > 0 && (
          <Card className="card-pad mt-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-gold">✨</span>
              <h4 className="font-serif text-base text-cream">O que mais salta aos olhos</h4>
            </div>
            <ul className="space-y-2 text-sm leading-relaxed">
              {topCorr.map((c, idx) => {
                const strong = Math.abs(c.r) >= 0.5
                const dir = c.r >= 0 ? 'na mesma direção' : 'em direções opostas'
                return (
                  <li key={idx} className="flex items-start gap-2">
                    <span className={c.r >= 0 ? 'text-sage' : 'text-rose'}>
                      {c.r >= 0 ? '↗' : '↘'}
                    </span>
                    <span className="text-cream/90">
                      <span className="font-medium text-cream">{c.a}</span> e{' '}
                      <span className="font-medium text-cream">{c.b}</span> têm correlação{' '}
                      {strong ? <span className="font-semibold">forte</span> : 'moderada'} (r ={' '}
                      <span className={c.r >= 0 ? 'text-sage' : 'text-rose'}>{corrStr(c.r)}</span>) — tendem a se
                      mover {dir}.
                    </span>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
      </section>

      {/* 3. Modelo de churn ------------------------------------------------- */}
      <section>
        <h3 className="mb-4 font-serif text-lg text-cream">Modelo de churn (cancelamento)</h3>
        <Card className="card-pad border-rose/30">
          {/* Metricas principais */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat
              label="AUC"
              value={dec(ml.churnModel.auc)}
              hint="Poder de separar quem cancela de quem fica · quanto maior, melhor (0,5 = aleatório)"
            />
            <Stat
              label="Acurácia"
              value={dec(ml.churnModel.accuracy)}
              hint="Acertos no conjunto de validação · quanto maior, melhor (0,5 = aleatório)"
            />
          </div>

          {/* Importancia das features */}
          <div className="mt-6">
            <h4 className="mb-1 font-serif text-base text-cream">Importância das variáveis</h4>
            <p className="mb-3 text-xs text-muted">
              Coeficiente padronizado de cada variável. Verde reduz a chance de churn; vermelho aumenta.
            </p>
            <FeatureImportanceChart
              rows={churnRows}
              leftLabel="reduz churn"
              rightLabel="aumenta churn"
            />
          </div>

          {/* Segmentos de maior risco */}
          <div className="mt-6">
            <h4 className="mb-3 font-serif text-base text-cream">Segmentos de maior risco</h4>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {ml.churnModel.topRiskSegments.map((seg, i) => (
                <SegmentCard key={`${seg.name}-${i}`} seg={seg} kind="risk" />
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* 4. Modelo de LTV --------------------------------------------------- */}
      <section>
        <h3 className="mb-4 font-serif text-lg text-cream">Modelo de LTV (valor do cliente)</h3>
        <Card className="card-pad border-sage/30">
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat
              label="R²"
              value={dec(ml.ltvModel.r2)}
              hint="De 0 a 1 · quanto do LTV o modelo consegue explicar"
            />
            <div className="card card-pad">
              <div className="stat-label">Leitura</div>
              <p className="mt-2 text-sm leading-relaxed text-cream/90">
                O modelo explica {fracPct(ml.ltvModel.r2)} da variação do LTV entre os assinantes —
                o restante depende de fatores fora dos dados atuais.
              </p>
            </div>
          </div>

          {/* Importancia das features */}
          <div className="mt-6">
            <h4 className="mb-1 font-serif text-base text-cream">Importância das variáveis</h4>
            <p className="mb-3 text-xs text-muted">
              Verde puxa o LTV para cima; vermelho puxa para baixo. Ordenado por magnitude do peso.
            </p>
            <FeatureImportanceChart
              rows={ltvRows}
              leftLabel="reduz LTV"
              rightLabel="aumenta LTV"
            />
          </div>

          {/* Segmentos de maior valor */}
          <div className="mt-6">
            <h4 className="mb-3 font-serif text-base text-cream">Segmentos de maior valor</h4>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {ml.ltvModel.topValueSegments.map((seg, i) => (
                <SegmentCard key={`${seg.name}-${i}`} seg={seg} kind="value" />
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* 5. Previsoes estrategicas ----------------------------------------- */}
      <section>
        <h3 className="mb-1 font-serif text-lg text-cream">Previsões estratégicas</h3>
        <p className="mb-4 text-sm text-muted">
          Recomendações acionáveis derivadas dos modelos — o que fazer com o que os dados mostram.
        </p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ml.predictions.map((p, i) => {
            const meta = confMeta[p.confidence]
            return (
              <div key={`${p.title}-${i}`} className="card card-pad flex flex-col">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h4 className="font-serif text-base leading-tight text-cream">{p.title}</h4>
                  <Pill tone={meta.pill}>{meta.label}</Pill>
                </div>
                <p className="flex-1 text-sm leading-relaxed text-cream/85">{p.detail}</p>
                {p.metric && (
                  <div className="mt-3">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-semibold text-goldsoft">
                      📊 {p.metric}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
