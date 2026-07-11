// ===========================================================================
// Analise por IA — a joia da coroa do sistema de marketing do Verbum.
// Uma estrategista de crescimento que le os dados e ADAPTA o que funciona
// nos concorrentes para o perfil do Verbum (app catolico de aprendizado).
// ===========================================================================
import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { relativeTime } from '../../lib/format'
import {
  Card,
  SectionHeader,
  Pill,
  NetworkBadge,
  ErrorBlock,
} from '../../components/ui'
import type {
  AIAnalysis,
  AIAnalysisRequest,
  ContentIdea,
} from '../../types'

// ----- Auxiliares -----------------------------------------------------------

// Mensagens rotativas exibidas enquanto a IA "pensa" (chamada de 5-15s).
const LOADING_MESSAGES = [
  'Analisando métricas do Verbum…',
  'Estudando os concorrentes…',
  'Mapeando o que já funciona…',
  'Adaptando ideias para o Verbum…',
  'Montando o plano semanal…',
]

// Dias da semana na ordem Seg→Dom para a grade do plano de postagem.
const WEEK_ORDER = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const WEEK_LABEL: Record<string, string> = {
  seg: 'Segunda',
  ter: 'Terça',
  qua: 'Quarta',
  qui: 'Quinta',
  sex: 'Sexta',
  sáb: 'Sábado',
  dom: 'Domingo',
}

// Normaliza o rotulo de dia vindo do backend para uma chave curta (seg, ter…).
function dayKey(day: string): string {
  const d = day
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove acentos para casar "sáb", "domingo" etc.
  if (d.startsWith('seg')) return 'seg'
  if (d.startsWith('ter')) return 'ter'
  if (d.startsWith('qua')) return 'qua'
  if (d.startsWith('qui')) return 'qui'
  if (d.startsWith('sex')) return 'sex'
  if (d.startsWith('sab')) return 'sáb'
  if (d.startsWith('dom')) return 'dom'
  return d
}

// Tom do Pill de impacto estimado.
function impactTone(impact: ContentIdea['estimatedImpact']): 'sage' | 'gold' | 'default' {
  if (impact === 'alto') return 'sage'
  if (impact === 'medio') return 'gold'
  return 'default'
}

function impactLabel(impact: ContentIdea['estimatedImpact']): string {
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
    }, 2200)
    return () => clearInterval(id) // limpa o interval ao desmontar/parar
  }, [active])

  return LOADING_MESSAGES[idx]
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
          <div className="font-serif text-lg text-cream">A IA está trabalhando</div>
          <div key={message} className="fade-in mt-1 text-sm text-muted">
            {message}
          </div>
        </div>
        {/* Skeleton insinuando o resultado que vem a seguir */}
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
        <h3 className="font-serif text-xl text-cream">Sua estrategista de crescimento</h3>
        <p className="max-w-xl text-sm text-muted">
          A IA lê as métricas do Verbum, estuda o que faz os concorrentes crescerem e
          traduz isso em ideias de conteúdo prontas para produzir — com gancho, roteiro
          e CTA — além de um plano de postagem para a semana.
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs text-muted">
          <span className="chip">Diagnóstico</span>
          <span className="chip">Oportunidades e riscos</span>
          <span className="chip">Ideias acionáveis</span>
          <span className="chip">Plano semanal</span>
        </div>
        <button className="btn-gold mt-3" onClick={onGenerate} disabled={disabled}>
          Gerar análise ✨
        </button>
      </div>
    </Card>
  )
}

// ----- Cartao de ideia de conteudo ------------------------------------------

function IdeaCard({ idea }: { idea: ContentIdea }) {
  return (
    <Card className="card-pad flex flex-col gap-4 fade-in">
      {/* Cabecalho: titulo + selos */}
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-serif text-lg leading-snug text-cream">{idea.title}</h4>
        <Pill tone={impactTone(idea.estimatedImpact)}>{impactLabel(idea.estimatedImpact)}</Pill>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NetworkBadge network={idea.network} />
        <Pill>{idea.format}</Pill>
      </div>

      {/* Gancho em destaque */}
      <div className="rounded-xl border border-gold/20 bg-gold/5 p-3">
        <div className="stat-label mb-1 text-goldsoft">Gancho</div>
        <p className="font-serif text-base italic leading-snug text-cream">“{idea.hook}”</p>
      </div>

      {/* Inspiracao */}
      <p className="text-xs text-muted">
        <span className="font-medium text-cream">Inspirado em:</span> {idea.inspiredBy}
      </p>

      {/* Roteiro numerado */}
      <div>
        <div className="stat-label mb-2">Roteiro</div>
        <ol className="flex flex-col gap-2">
          {idea.script.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-cream/90">
              <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-xs font-semibold text-goldsoft">
                {i + 1}
              </span>
              <span className="pt-0.5 leading-snug">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Rodape com CTA em destaque */}
      <div className="mt-auto rounded-xl border border-line bg-panel2 p-3">
        <div className="stat-label mb-1">Chamada para ação</div>
        <p className="text-sm font-medium text-cream">{idea.cta}</p>
      </div>
    </Card>
  )
}

// ----- Plano de postagem semanal --------------------------------------------

function PostingPlan({ plan }: { plan: AIAnalysis['postingPlan'] }) {
  // Agrupa por dia da semana mantendo a ordem Seg→Dom.
  const byDay = new Map<string, AIAnalysis['postingPlan']>()
  for (const item of plan) {
    const key = dayKey(item.day)
    const list = byDay.get(key) ?? []
    list.push(item)
    byDay.set(key, list)
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {WEEK_ORDER.map((key) => {
        const items = byDay.get(key) ?? []
        const hasContent = items.length > 0
        return (
          <div
            key={key}
            className={`card card-pad flex flex-col gap-3 ${
              hasContent ? '' : 'opacity-60'
            }`}
          >
            <div className="stat-label text-center">{WEEK_LABEL[key] ?? key}</div>
            {hasContent ? (
              items.map((item, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-2">
                  <NetworkBadge network={item.network} />
                  <p className="text-xs leading-snug text-cream/90">{item.theme}</p>
                </div>
              ))
            ) : (
              <p className="text-center text-xs text-muted">Descanso</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ----- Resultado completo da analise ----------------------------------------

function AnalysisResult({ analysis }: { analysis: AIAnalysis }) {
  return (
    <div className="flex flex-col gap-6 fade-in">
      {/* Selo de origem (IA ao vivo x offline) + carimbo de tempo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {analysis.live ? (
          <Pill tone="gold">IA ao vivo ✓</Pill>
        ) : (
          <Pill>análise offline — configure ANTHROPIC_API_KEY no .env para IA ao vivo</Pill>
        )}
        <span className="text-xs text-muted">Gerada {relativeTime(analysis.generatedAt)}</span>
      </div>

      {/* Diagnostico em destaque */}
      <Card className="card-pad border-gold/25">
        <div className="stat-label mb-2 text-goldsoft">Diagnóstico</div>
        <p className="font-serif text-xl leading-relaxed text-cream">{analysis.summary}</p>
      </Card>

      {/* Oportunidades x Riscos */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="card-pad">
          <h3 className="section-title mb-4 text-lg text-sage">Oportunidades</h3>
          <ul className="flex flex-col gap-3">
            {analysis.opportunities.map((op, i) => (
              <li key={i} className="flex gap-3 text-sm leading-snug text-cream/90">
                <span className="flex-none text-sage">✅</span>
                <span>{op}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="card-pad">
          <h3 className="section-title mb-4 text-lg text-rose">Riscos</h3>
          <ul className="flex flex-col gap-3">
            {analysis.risks.map((r, i) => (
              <li key={i} className="flex gap-3 text-sm leading-snug text-cream/90">
                <span className="flex-none text-rose">⚠️</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Ideias de conteudo — o destaque */}
      <div>
        <div className="mb-4 flex items-end justify-between gap-3">
          <h3 className="section-title text-xl">Ideias de conteúdo</h3>
          <span className="text-xs text-muted">{analysis.ideas.length} prontas para produzir</span>
        </div>
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          {analysis.ideas.map((idea, i) => (
            <IdeaCard key={i} idea={idea} />
          ))}
        </div>
      </div>

      {/* Plano de postagem semanal */}
      <div>
        <h3 className="section-title mb-4 text-xl">Plano de postagem da semana</h3>
        <PostingPlan plan={analysis.postingPlan} />
      </div>
    </div>
  )
}

// ----- Componente principal -------------------------------------------------

export default function AIAnalystSection() {
  // Carrega o benchmark para popular o seletor de player-foco.
  const benchmark = useFetch(() => api.benchmark(), [])

  // Estado do formulario.
  const [focusPlayerId, setFocusPlayerId] = useState<string>('')
  const [goal, setGoal] = useState<string>('')

  // Estado da analise (disparada por botao — nao usa useFetch).
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null)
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
    // Monta a request omitindo campos vazios.
    const req: AIAnalysisRequest = {}
    if (focusPlayerId) req.focusPlayerId = focusPlayerId
    if (goal.trim()) req.goal = goal.trim()
    try {
      const result = await api.analyze(req)
      if (aliveRef.current) setAnalysis(result)
    } catch (e) {
      if (aliveRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (aliveRef.current) setAnalyzing(false)
    }
  }

  const players = benchmark.data?.players ?? []

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        icon="✨"
        title="Análise por IA"
        subtitle="Estrategista de crescimento que adapta o que funciona nos concorrentes para o Verbum."
      />

      {/* Painel de controle */}
      <Card className="card-pad">
        <div className="grid gap-5 md:grid-cols-2">
          {/* Player-foco */}
          <div className="flex flex-col gap-2">
            <label htmlFor="ia-focus" className="stat-label">
              Inspirar-se em
            </label>
            <select
              id="ia-focus"
              value={focusPlayerId}
              onChange={(e) => setFocusPlayerId(e.target.value)}
              disabled={analyzing}
              className="rounded-xl border border-line bg-panel px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/50 disabled:opacity-50"
            >
              <option value="">Visão geral</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {benchmark.loading && (
              <span className="text-xs text-muted">Carregando concorrentes…</span>
            )}
            {benchmark.error && (
              <span className="text-xs text-rose">Falha ao carregar concorrentes.</span>
            )}
          </div>

          {/* Objetivo livre */}
          <div className="flex flex-col gap-2">
            <label htmlFor="ia-goal" className="stat-label">
              Objetivo (opcional)
            </label>
            <textarea
              id="ia-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              disabled={analyzing}
              rows={3}
              placeholder="ex: aumentar salvamentos no Instagram"
              className="resize-none rounded-xl border border-line bg-panel px-3 py-2 text-sm text-cream outline-none transition placeholder:text-muted/60 focus:border-gold/50 disabled:opacity-50"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          {analysis && !analyzing && (
            <span className="text-xs text-muted">Ajuste e gere novamente quando quiser.</span>
          )}
          <button className="btn-gold" onClick={runAnalysis} disabled={analyzing}>
            {analyzing ? 'Gerando…' : 'Gerar análise ✨'}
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
