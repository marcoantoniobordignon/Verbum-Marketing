// ===========================================================================
// Analise de trafego por IA — um gestor de trafego senior le a conta e
// recomenda o que escalar, pausar e corrigir. Chamada POST de 5-15s.
// ===========================================================================
import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { relativeTime } from '../../lib/format'
import { Card, SectionHeader, Pill, ErrorBlock } from '../../components/ui'
import type {
  PaidTrafficPayload,
  TrafficAnalysis,
  TrafficRecommendation,
} from '../../types'

// ----- Auxiliares -----------------------------------------------------------

// Dinheiro compacto em pt-BR: "R$ 12,5 mil".
function brl(n: number): string {
  const v = new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number.isFinite(n) ? n : 0)
  return `R$ ${v}`
}

// ROAS com 2 casas e "x": "3,20x".
function roasFmt(n: number): string {
  return `${(Number.isFinite(n) ? n : 0).toFixed(2).replace('.', ',')}x`
}

// Mensagens rotativas exibidas enquanto a IA "pensa" (5-15s).
const LOADING_MESSAGES = [
  'Lendo campanhas e criativos…',
  'Comparando ROAS ao break-even…',
  'Identificando o que escalar…',
  'Montando recomendações…',
]

// Peso de cada impacto para ordenar (alto primeiro).
const IMPACT_WEIGHT: Record<TrafficRecommendation['impact'], number> = {
  alto: 0,
  medio: 1,
  baixo: 2,
}

// Tom do badge de impacto.
function impactTone(impact: TrafficRecommendation['impact']): 'sage' | 'gold' | 'default' {
  if (impact === 'alto') return 'sage'
  if (impact === 'medio') return 'gold'
  return 'default'
}

function impactLabel(impact: TrafficRecommendation['impact']): string {
  if (impact === 'alto') return 'Impacto alto'
  if (impact === 'medio') return 'Impacto médio'
  return 'Impacto baixo'
}

// ----- Hook de mensagens rotativas ------------------------------------------

function useRotatingMessage(active: boolean): string {
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    if (!active) {
      setIdx(0)
      return
    }
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % LOADING_MESSAGES.length)
    }, 2500)
    return () => clearInterval(id) // limpa o interval ao parar/desmontar
  }, [active])

  return LOADING_MESSAGES[idx]
}

// ----- Contexto rapido (referencia antes de gerar) --------------------------

function QuickContext({ data }: { data: PaidTrafficPayload }) {
  const { totals, breakEvenRoas } = data
  // ROAS blended acima do break-even => a midia esta no lucro.
  const healthy = totals.roas >= breakEvenRoas
  const campaigns = data.campaigns.length

  return (
    <Card className="card-pad fade-in">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* ROAS blended vs break-even */}
        <div>
          <div className="stat-label">ROAS blended</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-serif text-2xl font-semibold text-cream">
              {roasFmt(totals.roas)}
            </span>
            <Pill tone={healthy ? 'sage' : 'rose'}>
              {healthy ? 'no lucro' : 'no prejuízo'}
            </Pill>
          </div>
        </div>

        <div>
          <div className="stat-label">Break-even</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-cream">
            {roasFmt(breakEvenRoas)}
          </div>
          <div className="mt-1 text-xs text-muted">
            margem {data.grossMarginPct.toFixed(0)}% — abaixo disso dá prejuízo
          </div>
        </div>

        <div>
          <div className="stat-label">Campanhas</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-cream">{campaigns}</div>
          <div className="mt-1 text-xs text-muted">Meta + Google</div>
        </div>

        <div>
          <div className="stat-label">Investimento total</div>
          <div className="mt-1 font-serif text-2xl font-semibold text-cream">
            {brl(totals.spend)}
          </div>
          <div className="mt-1 text-xs text-muted">receita {brl(totals.revenue)}</div>
        </div>
      </div>
    </Card>
  )
}

// ----- Estado de carregamento elegante --------------------------------------

function AnalyzingState() {
  const message = useRotatingMessage(true)
  return (
    <Card className="card-pad fade-in">
      <div className="flex flex-col items-center gap-5 py-10 text-center">
        {/* Spinner dourado */}
        <div className="relative h-14 w-14">
          <div className="absolute inset-0 rounded-full border-2 border-line" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-gold" />
          <div className="absolute inset-0 flex items-center justify-center text-lg">✨</div>
        </div>
        <div>
          <div className="font-serif text-lg text-cream">O gestor de tráfego está analisando</div>
          <div key={message} className="fade-in mt-1 text-sm text-muted">
            {message}
          </div>
        </div>
        {/* Skeleton insinuando o resultado */}
        <div className="mt-2 grid w-full max-w-md gap-2">
          <div className="h-2 w-full animate-pulse rounded-full bg-line/40" />
          <div className="h-2 w-4/5 animate-pulse rounded-full bg-line/40" />
          <div className="h-2 w-2/3 animate-pulse rounded-full bg-line/40" />
        </div>
      </div>
    </Card>
  )
}

// ----- Empty state convidativo ----------------------------------------------

function EmptyState({ onGenerate, disabled }: { onGenerate: () => void; disabled: boolean }) {
  return (
    <Card className="card-pad fade-in border-gold/25">
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="text-4xl">✨</div>
        <h3 className="font-serif text-xl text-cream">Seu gestor de tráfego sênior</h3>
        <p className="max-w-xl text-sm text-muted">
          A IA lê cada campanha e criativo da sua conta, compara o ROAS ao seu ponto de
          equilíbrio e diz — sem rodeios — o que está funcionando, o que está queimando
          verba, o que já está pronto para escalar e o que precisa ser pausado ou
          corrigido. No fim, entrega recomendações acionáveis ordenadas por impacto.
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs text-muted">
          <span className="chip">Diagnóstico</span>
          <span className="chip">Escalar</span>
          <span className="chip">Pausar / corrigir</span>
          <span className="chip">Recomendações</span>
        </div>
        <button className="btn-gold mt-3" onClick={onGenerate} disabled={disabled}>
          Analisar minha conta ✨
        </button>
      </div>
    </Card>
  )
}

// ----- Listas de destaque (funciona / atencao / escalar / pausar) -----------

function HighlightList({
  title,
  items,
  icon,
  tone,
}: {
  title: string
  items: string[]
  icon: string
  tone: 'sage' | 'rose'
}) {
  const titleColor = tone === 'sage' ? 'text-sage' : 'text-rose'
  return (
    <Card className="card-pad">
      <h3 className={`section-title mb-4 text-lg ${titleColor}`}>{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Nada a destacar aqui.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item, i) => (
            <li key={i} className="flex gap-3 text-sm leading-snug text-cream/90">
              <span className="flex-none">{icon}</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

// ----- Cartao de recomendacao -----------------------------------------------

function RecommendationCard({ rec }: { rec: TrafficRecommendation }) {
  return (
    <Card className="card-pad flex flex-col gap-4 fade-in">
      {/* Cabecalho: titulo + badge de impacto */}
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-serif text-lg leading-snug text-cream">{rec.title}</h4>
        <Pill tone={impactTone(rec.impact)}>{impactLabel(rec.impact)}</Pill>
      </div>

      {/* Por que */}
      <div>
        <div className="stat-label mb-1">Por quê</div>
        <p className="text-sm leading-snug text-cream/90">{rec.rationale}</p>
      </div>

      {/* Faca (acao em destaque) */}
      <div className="mt-auto rounded-xl border border-gold/20 bg-gold/5 p-3">
        <div className="stat-label mb-1 text-goldsoft">Faça</div>
        <p className="text-sm font-medium text-cream">{rec.action}</p>
      </div>
    </Card>
  )
}

// ----- Resultado completo ---------------------------------------------------

function AnalysisResult({ analysis }: { analysis: TrafficAnalysis }) {
  // Ordena recomendacoes por impacto (alto primeiro), estavel.
  const recs = [...analysis.recommendations].sort(
    (a, b) => IMPACT_WEIGHT[a.impact] - IMPACT_WEIGHT[b.impact],
  )

  return (
    <div className="flex flex-col gap-6 fade-in">
      {/* Selo de origem + carimbo de tempo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {analysis.live ? (
          <Pill tone="sage">IA ao vivo ✓</Pill>
        ) : (
          <Pill tone="gold">análise offline — configure ANTHROPIC_API_KEY</Pill>
        )}
        <span className="text-xs text-muted">Gerada {relativeTime(analysis.generatedAt)}</span>
      </div>

      {/* Diagnostico em destaque */}
      <Card className="card-pad border-gold/25">
        <div className="stat-label mb-2 text-goldsoft">Diagnóstico</div>
        <p className="font-serif text-xl leading-relaxed text-cream">{analysis.summary}</p>
      </Card>

      {/* O que funciona x Pontos de atencao */}
      <div className="grid gap-6 md:grid-cols-2">
        <HighlightList
          title="O que está funcionando"
          items={analysis.wins}
          icon="✓"
          tone="sage"
        />
        <HighlightList
          title="Pontos de atenção"
          items={analysis.issues}
          icon="⚠️"
          tone="rose"
        />
      </div>

      {/* Pronto para escalar x Pausar / corrigir */}
      <div className="grid gap-6 md:grid-cols-2">
        <HighlightList
          title="Pronto para escalar"
          items={analysis.scaleReady}
          icon="🚀"
          tone="sage"
        />
        <HighlightList
          title="Pausar / corrigir"
          items={analysis.pauseOrFix}
          icon="✋"
          tone="rose"
        />
      </div>

      {/* Recomendacoes — o destaque */}
      <div>
        <div className="mb-4 flex items-end justify-between gap-3">
          <h3 className="section-title text-xl">Recomendações</h3>
          <span className="text-xs text-muted">{recs.length} ordenadas por impacto</span>
        </div>
        {recs.length === 0 ? (
          <Card className="card-pad">
            <p className="text-sm text-muted">Nenhuma recomendação no momento.</p>
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {recs.map((rec, i) => (
              <RecommendationCard key={i} rec={rec} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ----- Componente principal -------------------------------------------------

export default function AiTrafficSection({ data }: { data: PaidTrafficPayload }) {
  // Estado da analise (disparada por botao — nao usa useFetch).
  const [analysis, setAnalysis] = useState<TrafficAnalysis | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Evita setState apos desmontar.
  const aliveRef = useRef(true)
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  async function runAnalysis() {
    setAnalyzing(true)
    setError(null)
    try {
      const result = await api.analyzeTraffic()
      if (aliveRef.current) setAnalysis(result)
    } catch (e) {
      if (aliveRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (aliveRef.current) setAnalyzing(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        icon="✨"
        title="Análise por IA"
        subtitle="Um gestor de tráfego sênior lê sua conta e recomenda o que escalar, pausar e corrigir."
      />

      {/* Contexto rapido: referencia antes de gerar */}
      <QuickContext data={data} />

      {/* Acao principal */}
      <Card className="card-pad">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm text-muted">
            A leitura completa da conta leva de 5 a 15 segundos. Gere uma nova análise
            sempre que os números mudarem.
          </p>
          <button className="btn-gold" onClick={runAnalysis} disabled={analyzing}>
            {analyzing ? 'Analisando…' : analysis ? 'Analisar de novo ✨' : 'Analisar minha conta ✨'}
          </button>
        </div>
      </Card>

      {/* Corpo: loading, erro, resultado ou empty state */}
      {analyzing ? (
        <AnalyzingState />
      ) : error ? (
        <ErrorBlock error={error} onRetry={runAnalysis} />
      ) : analysis ? (
        <AnalysisResult analysis={analysis} />
      ) : (
        <EmptyState onGenerate={runAnalysis} disabled={analyzing} />
      )}
    </div>
  )
}
