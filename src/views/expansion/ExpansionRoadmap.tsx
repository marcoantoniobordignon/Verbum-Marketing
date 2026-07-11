// Roadmap visual estilo Gantt (SO LEITURA) das frentes de expansao do Verbum.
// Projeta QUANDO cada projeto deve acontecer, derivando inicio do estagio e
// duracao do esforco. Nao salva nada — a projecao muda ao mover cards no Kanban.
import React, { useMemo } from 'react'
import type { ExpansionProject, ProjectCategory, ProjectStage, Level } from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { Card, SectionHeader, Pill, LoadingBlock, ErrorBlock } from '../../components/ui'

// ---------------------------------------------------------------------------
// Modelo de projecao (deterministico, calculado no cliente)
// ---------------------------------------------------------------------------

// Trimestres do eixo X — rotulos fixos a partir de "agora".
const QUARTERS = ['Este tri', 'T+1', 'T+2', 'T+3', 'T+4'] as const
const LAST = QUARTERS.length - 1 // indice do ultimo trimestre

// Inicio (indice do trimestre) pelo estagio.
const START_BY_STAGE: Record<ProjectStage, number> = {
  lancado: 0, // concluido — barra no inicio
  desenvolvimento: 0,
  planejamento: 1,
  validacao: 2,
  ideias: 3,
}

// Duracao (em trimestres) pelo esforco.
const DURATION_BY_EFFORT: Record<Level, number> = {
  alto: 2,
  medio: 2,
  baixo: 1,
}

type PillTone = 'default' | 'gold' | 'sage' | 'rose' | 'royal'

// Metadados por categoria (produto=royal, industria=gold, servico=sage).
const CATEGORY: Record<
  ProjectCategory,
  { label: string; group: string; tone: PillTone; emoji: string; bar: string; text: string }
> = {
  produto: {
    label: 'Produto',
    group: 'Produtos',
    tone: 'royal',
    emoji: '📦',
    bar: 'bg-royal/80 border-royal',
    text: 'text-royal',
  },
  industria: {
    label: 'Indústria',
    group: 'Indústria',
    tone: 'gold',
    emoji: '🏭',
    bar: 'bg-gold/80 border-gold',
    text: 'text-goldsoft',
  },
  servico: {
    label: 'Serviço',
    group: 'Serviços',
    tone: 'sage',
    emoji: '🛎️',
    bar: 'bg-sage/80 border-sage',
    text: 'text-sage',
  },
}

// Ordem dos grupos (lanes) no Gantt.
const GROUP_ORDER: ProjectCategory[] = ['produto', 'industria', 'servico']

// Impacto: alto=sage, medio=gold, baixo=default.
function impactTone(level: Level): PillTone {
  if (level === 'alto') return 'sage'
  if (level === 'medio') return 'gold'
  return 'default'
}

// Projecao calculada de um projeto: coluna de inicio, duracao e fim (limitados).
interface Plan {
  project: ExpansionProject
  start: number // 0..LAST
  span: number // >= 1
  done: boolean // lancado = barra concluida
}

// Deriva o plano (inicio + fim limitado ao ultimo trimestre) de um projeto.
function planOf(p: ExpansionProject): Plan {
  const start = START_BY_STAGE[p.stage]
  const rawSpan = DURATION_BY_EFFORT[p.effort]
  const span = Math.max(1, Math.min(rawSpan, LAST - start + 1)) // limita o fim
  return { project: p, start, span, done: p.stage === 'lancado' }
}

// Horizonte de inicio (para o resumo).
type Horizon = 'agora' | 'proximo' | 'depois'
function horizonOf(start: number): Horizon {
  if (start === 0) return 'agora'
  if (start <= 2) return 'proximo'
  return 'depois'
}

// ---------------------------------------------------------------------------
// Linha (row) do Gantt — nome a esquerda + grade de trimestres a direita
// ---------------------------------------------------------------------------

function GanttRow({ plan }: { plan: Plan }) {
  const { project, start, span, done } = plan
  const cat = CATEGORY[project.category]

  return (
    <div className="grid grid-cols-[160px_1fr] items-center gap-3 sm:grid-cols-[200px_1fr]">
      {/* Nome do projeto */}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 text-xs" aria-hidden>
            {cat.emoji}
          </span>
          <span
            className="truncate font-serif text-sm font-medium text-cream"
            title={project.title}
          >
            {project.title}
          </span>
        </div>
      </div>

      {/* Grade de 5 colunas com a barra posicionada */}
      <div className="relative">
        {/* Trilhos verticais + destaque de "Este tri" */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-5">
          {QUARTERS.map((_, i) => (
            <div
              key={i}
              className={`border-l ${i === 0 ? 'border-gold/25 bg-gold/[0.04]' : 'border-line/40'}`}
            />
          ))}
        </div>

        {/* Barra do projeto */}
        <div className="relative grid h-9 grid-cols-5 items-center">
          <div
            className="min-w-0 px-1"
            style={{ gridColumn: `${start + 1} / span ${span}` }}
          >
            <div
              title={project.description || project.title}
              className={`flex h-7 items-center gap-1.5 overflow-hidden rounded-md border px-2 shadow-sm transition ${
                done
                  ? 'border-sage/60 bg-sage/20 [background-image:repeating-linear-gradient(45deg,transparent,transparent_5px,rgba(255,255,255,0.06)_5px,rgba(255,255,255,0.06)_10px)]'
                  : cat.bar
              }`}
            >
              {done && <span className="shrink-0 text-[11px] text-sage">✓</span>}
              <span
                className={`truncate text-[11px] font-semibold ${done ? 'text-sage' : 'text-cream'}`}
              >
                {project.title}
              </span>
              {/* Badge de impacto */}
              <span
                className={`ml-auto shrink-0 rounded-full px-1.5 text-[9px] font-semibold uppercase tracking-wide ${
                  project.impact === 'alto'
                    ? 'bg-sage/30 text-sage'
                    : project.impact === 'medio'
                      ? 'bg-gold/30 text-goldsoft'
                      : 'bg-line/60 text-muted'
                }`}
                title={`Impacto ${project.impact}`}
              >
                {project.impact}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Grupo (lane) de uma categoria
// ---------------------------------------------------------------------------

function GanttGroup({ category, plans }: { category: ProjectCategory; plans: Plan[] }) {
  const cat = CATEGORY[category]
  if (plans.length === 0) return null

  // Ordena por inicio (mais cedo primeiro); desempate por titulo.
  const ordered = [...plans].sort(
    (a, b) => a.start - b.start || a.project.title.localeCompare(b.project.title),
  )

  return (
    <div className="flex flex-col gap-2">
      {/* Cabecalho do grupo */}
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-sm ${cat.bar}`} aria-hidden />
        <span className={`text-xs font-semibold uppercase tracking-wide ${cat.text}`}>
          {cat.group}
        </span>
        <span className="rounded-full bg-line/50 px-2 py-0.5 text-[10px] text-muted">
          {plans.length}
        </span>
        <div className="h-px flex-1 bg-line/40" />
      </div>

      <div className="flex flex-col gap-1.5">
        {ordered.map((plan) => (
          <GanttRow key={plan.project.id} plan={plan} />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Resumo / legenda
// ---------------------------------------------------------------------------

function Summary({ plans }: { plans: Plan[] }) {
  // Contagem por horizonte de inicio.
  const counts = useMemo(() => {
    const c = { agora: 0, proximo: 0, depois: 0 }
    for (const p of plans) c[horizonOf(p.start)]++
    return c
  }, [plans])

  const horizonCards: { key: Horizon; label: string; hint: string; tone: string }[] = [
    { key: 'agora', label: 'Este tri (Agora)', hint: 'em andamento ou lançado', tone: 'border-gold/30 bg-gold/5' },
    { key: 'proximo', label: 'T+1 / T+2 (Próximo)', hint: 'planejamento e validação', tone: 'border-royal/30 bg-royal/10' },
    { key: 'depois', label: 'T+3+ (Depois)', hint: 'ainda em ideias', tone: 'border-line bg-panel/40' },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Cards por horizonte */}
      <div className="grid gap-3 sm:grid-cols-3">
        {horizonCards.map((h) => (
          <div key={h.key} className={`flex flex-col rounded-lg border p-3 ${h.tone}`}>
            <span className="font-serif text-2xl font-semibold text-cream">{counts[h.key]}</span>
            <span className="mt-0.5 text-xs font-medium text-cream/90">{h.label}</span>
            <span className="text-[11px] text-muted">{h.hint}</span>
          </div>
        ))}
      </div>

      {/* Legenda de cores por categoria */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-[11px] uppercase tracking-wide text-muted">Legenda:</span>
        {GROUP_ORDER.map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5 text-xs text-cream/85">
            <span className={`h-2.5 w-4 rounded-sm border ${CATEGORY[c].bar}`} aria-hidden />
            {CATEGORY[c].group}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-xs text-cream/85">
          <span
            className="h-2.5 w-4 rounded-sm border border-sage/60 bg-sage/20 [background-image:repeating-linear-gradient(45deg,transparent,transparent_3px,rgba(255,255,255,0.12)_3px,rgba(255,255,255,0.12)_6px)]"
            aria-hidden
          />
          Concluído (lançado)
        </span>
      </div>

      {/* Nota explicativa */}
      <p className="rounded-lg border border-line bg-panel/40 p-3 text-xs leading-relaxed text-muted">
        Esta é uma <span className="text-cream/90">projeção estimada</span>, não um cronograma fixo:
        o início de cada frente vem do estágio no Kanban (lançado/em desenvolvimento → agora;
        planejamento → T+1; validação → T+2; ideias → T+3) e a duração vem do esforço. Ajuste o
        roadmap movendo os cards no Kanban de Expansão.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function ExpansionRoadmap() {
  const { workspace, loading, error, reload } = useWorkspace()

  // Calcula o plano de cada projeto (memoizado).
  const plans = useMemo<Plan[]>(
    () => (workspace ? workspace.expansion.projects.map(planOf) : []),
    [workspace],
  )

  // Agrupa os planos por categoria.
  const byCategory = useMemo(() => {
    const map: Record<ProjectCategory, Plan[]> = { produto: [], industria: [], servico: [] }
    for (const p of plans) map[p.project.category].push(p)
    return map
  }, [plans])

  // --- Estados de carregamento ----------------------------------------------

  if (loading) return <LoadingBlock label="Carregando roadmap…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  const hasProjects = plans.length > 0

  // --- Render ---------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        title="Roadmap"
        subtitle="Linha do tempo projetada das frentes de expansão (estimada a partir do estágio e do esforço)"
        right={<Pill tone="gold">Projeção · só leitura</Pill>}
      />

      {!hasProjects ? (
        <Card className="card-pad flex flex-col items-center gap-3 py-12 text-center">
          <span className="text-3xl">🗺️</span>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            Nenhuma frente de expansão ainda. Crie projetos no Kanban de Expansão e eles aparecerão
            aqui posicionados na linha do tempo.
          </p>
        </Card>
      ) : (
        <>
          {/* Gantt — rola horizontalmente em telas estreitas */}
          <Card className="card-pad">
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[640px]">
                {/* Cabecalho dos trimestres */}
                <div className="mb-3 grid grid-cols-[160px_1fr] gap-3 sm:grid-cols-[200px_1fr]">
                  <span className="text-[11px] uppercase tracking-wide text-muted">Frente</span>
                  <div className="grid grid-cols-5">
                    {QUARTERS.map((q, i) => (
                      <div
                        key={q}
                        className={`border-l pl-2 text-[11px] font-medium ${
                          i === 0
                            ? 'border-gold/25 text-goldsoft'
                            : 'border-line/40 text-muted'
                        }`}
                      >
                        {q}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Lanes por categoria */}
                <div className="flex flex-col gap-5">
                  {GROUP_ORDER.map((c) => (
                    <GanttGroup key={c} category={c} plans={byCategory[c]} />
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Resumo + legenda + nota */}
          <Card className="card-pad">
            <Summary plans={plans} />
          </Card>
        </>
      )}
    </div>
  )
}
