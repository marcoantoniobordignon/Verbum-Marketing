// Kanban de projetos futuros de expansao do Verbum + consultor de IA.
// Arrasta cards entre estagios (drag-and-drop HTML5 nativo), edita/exclui,
// prioriza numa matriz impacto x esforco e sugere novas frentes com IA.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ExpansionBoard as ExpansionBoardT,
  ExpansionProject,
  ExpansionIdeas,
  ExpansionSuggestion,
  ProjectCategory,
  ProjectStage,
  Level,
} from '../../types'
import { api } from '../../lib/api'
import { useWorkspace } from '../../lib/workspace'
import { Card, SectionHeader, Pill, LoadingBlock, ErrorBlock } from '../../components/ui'
import { TextField, SaveBar, FieldLabel } from '../../components/editable'
import { relativeTime } from '../../lib/format'

// ---------------------------------------------------------------------------
// Auxiliares — metadados de categoria/estagio/niveis
// ---------------------------------------------------------------------------

// Id unico sem libs externas.
function uid(): string {
  return crypto.randomUUID?.() ?? String(Date.now() + Math.random())
}

// Clone raso do board (projetos sao objetos planos).
function cloneBoard(b: ExpansionBoardT): ExpansionBoardT {
  return { projects: b.projects.map((p) => ({ ...p })) }
}

type PillTone = 'default' | 'gold' | 'sage' | 'rose' | 'royal'

// Cor de cada categoria (produto=royal, industria=gold, servico=sage).
const CATEGORY: Record<ProjectCategory, { label: string; tone: PillTone; emoji: string }> = {
  produto: { label: 'Produto', tone: 'royal', emoji: '📦' },
  industria: { label: 'Indústria', tone: 'gold', emoji: '🏭' },
  servico: { label: 'Serviço', tone: 'sage', emoji: '🛎️' },
}

// Colunas do kanban, na ordem do fluxo.
const STAGES: { key: ProjectStage; label: string }[] = [
  { key: 'ideias', label: 'Ideias' },
  { key: 'validacao', label: 'Validação' },
  { key: 'planejamento', label: 'Planejamento' },
  { key: 'desenvolvimento', label: 'Em desenvolvimento' },
  { key: 'lancado', label: 'Lançado' },
]

// Impacto: alto=sage, medio=gold, baixo=muted.
function impactTone(level: Level): PillTone {
  if (level === 'alto') return 'sage'
  if (level === 'medio') return 'gold'
  return 'default'
}

// Filtros de categoria (inclui "todas").
type CategoryFilter = 'todas' | ProjectCategory
const CATEGORY_FILTERS: { key: CategoryFilter; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'produto', label: 'Produtos' },
  { key: 'industria', label: 'Indústria' },
  { key: 'servico', label: 'Serviços' },
]

// ---------------------------------------------------------------------------
// Card de projeto (arrastavel)
// ---------------------------------------------------------------------------

function ProjectCard({
  project,
  onDragStart,
  onEdit,
  onDelete,
}: {
  project: ExpansionProject
  onDragStart: (id: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const cat = CATEGORY[project.category]
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', project.id)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart(project.id)
      }}
      className="group cursor-grab rounded-lg border border-line bg-panel2 p-3 transition hover:border-gold/40 active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-serif text-sm font-semibold leading-tight text-cream">{project.title}</h4>
        {/* Acoes do card */}
        <div className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            onClick={() => onEdit(project.id)}
            className="text-xs text-muted transition hover:text-goldsoft"
            title="Editar"
          >
            ✎
          </button>
          <button
            onClick={() => onDelete(project.id)}
            className="text-xs text-muted transition hover:text-rose"
            title="Excluir"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Pill tone={cat.tone}>
          <span>{cat.emoji}</span>
          {cat.label}
        </Pill>
        <Pill tone={impactTone(project.impact)}>impacto: {project.impact}</Pill>
        <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted">
          esforço: {project.effort}
        </span>
      </div>

      {project.description && (
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-cream/75">{project.description}</p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Coluna do kanban (alvo de drop)
// ---------------------------------------------------------------------------

function KanbanColumn({
  stage,
  projects,
  onDropProject,
  onAdd,
  children,
}: {
  stage: { key: ProjectStage; label: string }
  projects: ExpansionProject[]
  onDropProject: (stage: ProjectStage) => void
  onAdd: (stage: ProjectStage) => void
  children: React.ReactNode
}) {
  const [over, setOver] = useState(false)

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault() // permite o drop
        e.dataTransfer.dropEffect = 'move'
        if (!over) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        onDropProject(stage.key)
      }}
      className={`flex w-[240px] shrink-0 flex-col rounded-xl border bg-panel/60 transition ${
        over ? 'border-gold bg-gold/5 shadow-glow' : 'border-line'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-cream">{stage.label}</span>
          <span className="rounded-full bg-line/50 px-2 py-0.5 text-[11px] text-muted">
            {projects.length}
          </span>
        </div>
        <button
          onClick={() => onAdd(stage.key)}
          className="text-sm text-muted transition hover:text-goldsoft"
          title="Novo projeto nesta coluna"
        >
          +
        </button>
      </div>
      <div className="flex min-h-[80px] flex-col gap-2 p-2">
        {children}
        {projects.length === 0 && (
          <p className="px-2 py-6 text-center text-[11px] text-muted">Arraste um card ou clique em +</p>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Painel de edicao de card (modal simples)
// ---------------------------------------------------------------------------

function EditPanel({
  project,
  onSave,
  onCancel,
}: {
  project: ExpansionProject
  onSave: (p: ExpansionProject) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<ExpansionProject>({ ...project })

  const selectBase =
    'w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm fade-in"
      onClick={onCancel}
    >
      <Card
        className="card-pad w-full max-w-lg"
        // Impede que o clique dentro feche o modal.
      >
        <div onClick={(e) => e.stopPropagation()} className="flex flex-col gap-4">
          <h3 className="font-serif text-lg font-semibold text-cream">Editar projeto</h3>

          <TextField
            label="Título"
            value={draft.title}
            onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
            placeholder="Nome do projeto"
          />

          <TextField
            label="Descrição"
            value={draft.description}
            onChange={(v) => setDraft((d) => ({ ...d, description: v }))}
            placeholder="O que é este projeto?"
            textarea
            rows={3}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel>Categoria</FieldLabel>
              <select
                className={selectBase}
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value as ProjectCategory }))}
              >
                <option value="produto">Produto</option>
                <option value="industria">Indústria</option>
                <option value="servico">Serviço</option>
              </select>
            </div>
            <div>
              <FieldLabel>Impacto</FieldLabel>
              <select
                className={selectBase}
                value={draft.impact}
                onChange={(e) => setDraft((d) => ({ ...d, impact: e.target.value as Level }))}
              >
                <option value="alto">Alto</option>
                <option value="medio">Médio</option>
                <option value="baixo">Baixo</option>
              </select>
            </div>
            <div>
              <FieldLabel>Esforço</FieldLabel>
              <select
                className={selectBase}
                value={draft.effort}
                onChange={(e) => setDraft((d) => ({ ...d, effort: e.target.value as Level }))}
              >
                <option value="alto">Alto</option>
                <option value="medio">Médio</option>
                <option value="baixo">Baixo</option>
              </select>
            </div>
          </div>

          <TextField
            label="Notas (opcional)"
            value={draft.notes ?? ''}
            onChange={(v) => setDraft((d) => ({ ...d, notes: v }))}
            placeholder="Anotações internas"
            textarea
            rows={2}
          />

          <div className="flex justify-end gap-2 border-t border-line/60 pt-3">
            <button className="btn-ghost" onClick={onCancel}>
              Cancelar
            </button>
            <button
              className="btn-gold"
              onClick={() => onSave({ ...draft, title: draft.title.trim() || 'Sem título' })}
            >
              Salvar
            </button>
          </div>
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Matriz Impacto x Esforco (priorizacao rapida)
// ---------------------------------------------------------------------------

// Reduz os 3 niveis a 2 lados da matriz. alto=alto; medio/baixo=baixo.
function isHigh(level: Level): boolean {
  return level === 'alto'
}

function PriorityMatrix({ projects }: { projects: ExpansionProject[] }) {
  // 4 quadrantes: por impacto (alto/baixo) e esforco (baixo/alto).
  const quadrants = useMemo(() => {
    const q = {
      quickWins: [] as ExpansionProject[], // alto impacto, baixo esforco
      bigBets: [] as ExpansionProject[], // alto impacto, alto esforco
      fillIns: [] as ExpansionProject[], // baixo impacto, baixo esforco
      thankless: [] as ExpansionProject[], // baixo impacto, alto esforco
    }
    for (const p of projects) {
      const hiImpact = isHigh(p.impact)
      const hiEffort = isHigh(p.effort)
      if (hiImpact && !hiEffort) q.quickWins.push(p)
      else if (hiImpact && hiEffort) q.bigBets.push(p)
      else if (!hiImpact && !hiEffort) q.fillIns.push(p)
      else q.thankless.push(p)
    }
    return q
  }, [projects])

  const cell = (
    title: string,
    hint: string,
    items: ExpansionProject[],
    tone: 'sage' | 'gold' | 'default' | 'rose',
  ) => {
    const border: Record<string, string> = {
      sage: 'border-sage/40 bg-sage/5',
      gold: 'border-gold/30 bg-gold/5',
      default: 'border-line bg-panel/40',
      rose: 'border-rose/30 bg-rose/5',
    }
    const dot: Record<string, string> = {
      sage: 'text-sage',
      gold: 'text-goldsoft',
      default: 'text-muted',
      rose: 'text-rose',
    }
    return (
      <div className={`flex min-h-[120px] flex-col rounded-lg border p-3 ${border[tone]}`}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-cream/90">{title}</span>
          <span className={`text-[11px] ${dot[tone]}`}>{hint}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.length === 0 ? (
            <span className="text-[11px] text-muted">—</span>
          ) : (
            items.map((p) => (
              <span
                key={p.id}
                className="rounded-md border border-line bg-panel2 px-2 py-1 text-[11px] text-cream/85"
                title={`${CATEGORY[p.category].label} · impacto ${p.impact} · esforço ${p.effort}`}
              >
                {CATEGORY[p.category].emoji} {p.title}
              </span>
            ))
          )}
        </div>
      </div>
    )
  }

  return (
    <Card className="card-pad flex flex-col gap-4">
      <div>
        <h3 className="font-serif text-lg font-semibold text-cream">Matriz Impacto × Esforço</h3>
        <p className="mt-1 text-sm text-muted">
          Priorize: alto impacto + baixo esforço são as vitórias rápidas.
        </p>
      </div>
      <div className="flex gap-3">
        {/* Rotulo vertical do eixo impacto */}
        <div className="flex flex-col items-center justify-center">
          <span className="whitespace-nowrap text-[11px] uppercase tracking-wider text-muted [writing-mode:vertical-rl] [transform:rotate(180deg)]">
            Impacto →
          </span>
        </div>
        <div className="flex-1">
          <div className="grid grid-cols-2 gap-3">
            {cell('Vitórias rápidas', 'faça já', quadrants.quickWins, 'sage')}
            {cell('Grandes apostas', 'planeje', quadrants.bigBets, 'gold')}
            {cell('Preenchimento', 'quando sobrar', quadrants.fillIns, 'default')}
            {cell('Ingrato', 'evite', quadrants.thankless, 'rose')}
          </div>
          {/* Rotulo horizontal do eixo esforco */}
          <div className="mt-2 grid grid-cols-2 gap-3 text-center text-[11px] uppercase tracking-wider text-muted">
            <span>← Baixo esforço</span>
            <span>Alto esforço →</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Consultor de IA — sugestoes de expansao
// ---------------------------------------------------------------------------

const AI_LOADING_MESSAGES = [
  'Lendo os dados do Verbum…',
  'Pesquisando o mercado…',
  'Cruzando com seus ativos…',
  'Montando as frentes…',
]

function AiLoading() {
  const [idx, setIdx] = useState(0)

  // Rotaciona mensagens; limpa o intervalo no cleanup.
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % AI_LOADING_MESSAGES.length), 1800)
    return () => clearInterval(id)
  }, [])

  return (
    <Card className="card-pad flex flex-col items-center gap-4 py-10 text-center fade-in">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/30" />
        <span className="relative text-3xl">✨</span>
      </div>
      <div>
        <p className="font-serif text-lg text-cream">{AI_LOADING_MESSAGES[idx]}</p>
        <p className="mt-1 text-xs text-muted">Pode levar de 5 a 15 segundos.</p>
      </div>
      <div className="flex gap-1.5">
        {AI_LOADING_MESSAGES.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${i === idx ? 'bg-gold' : 'bg-line'}`}
          />
        ))}
      </div>
    </Card>
  )
}

// Card de sugestao da IA com botao para jogar no board.
function SuggestionCard({
  s,
  onAdd,
}: {
  s: ExpansionSuggestion
  onAdd: (s: ExpansionSuggestion) => void
}) {
  const cat = CATEGORY[s.category]
  return (
    <Card className="card-pad flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-serif text-base font-semibold text-cream">{s.title}</h4>
        <Pill tone={cat.tone}>
          <span>{cat.emoji}</span>
          {cat.label}
        </Pill>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Pill tone={impactTone(s.impact)}>impacto: {s.impact}</Pill>
        <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted">
          esforço: {s.effort}
        </span>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">por quê</div>
        <p className="mt-0.5 text-sm text-cream/85">{s.rationale}</p>
      </div>

      <div className="rounded-lg border border-gold/25 bg-gold/10 p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-goldsoft">sinal de mercado</div>
        <p className="mt-0.5 text-sm text-cream/90">{s.marketSignal}</p>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">1º passo</div>
        <p className="mt-0.5 text-sm text-cream/85">{s.firstStep}</p>
      </div>

      <button className="btn-ghost mt-auto self-start" onClick={() => onAdd(s)}>
        + Adicionar ao board
      </button>
    </Card>
  )
}

// Badge honesto por status de fonte usada pela IA.
function sourceStatusLabel(status: 'live' | 'seed' | 'key-required'): string {
  if (status === 'live') return 'ao vivo'
  if (status === 'seed') return 'curado'
  return 'sem chave'
}

function AiConsultant({ onAddSuggestion }: { onAddSuggestion: (s: ExpansionSuggestion) => void }) {
  const [ideas, setIdeas] = useState<ExpansionIdeas | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const aliveRef = useRef(true)

  // Evita setState apos desmontar.
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  async function generate() {
    setLoading(true)
    setError(null)
    try {
      const data = await api.suggestExpansion()
      if (aliveRef.current) setIdeas(data)
    } catch (e) {
      if (aliveRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (aliveRef.current) setLoading(false)
    }
  }

  return (
    <Card className="card-pad flex flex-col gap-4 border-gold/30 bg-gold/5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title text-lg">Consultor de expansão por IA</h3>
          <p className="mt-1 text-sm text-muted">
            Novas frentes de produto, indústria e serviço com base nos ativos do Verbum e no mercado.
          </p>
        </div>
        <button className="btn-gold" onClick={generate} disabled={loading}>
          {ideas ? 'Regenerar ✨' : 'Sugerir expansão com IA ✨'}
        </button>
      </div>

      {loading ? (
        <AiLoading />
      ) : error ? (
        <ErrorBlock error={error} onRetry={generate} />
      ) : ideas ? (
        <div className="flex flex-col gap-4 fade-in">
          {/* Origem + resumo */}
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-panel2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {ideas.live ? (
                <Pill tone="sage">IA ao vivo ✓</Pill>
              ) : (
                <Pill tone="gold">offline — configure ANTHROPIC_API_KEY</Pill>
              )}
              <span className="text-xs text-muted">gerado {relativeTime(ideas.generatedAt)}</span>
            </div>
            <p className="font-serif text-base leading-relaxed text-cream">{ideas.summary}</p>
            {ideas.sourcesUsed.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-line/60 pt-3">
                {ideas.sourcesUsed.map((src, i) => (
                  <span
                    key={i}
                    className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted"
                    title={src.note}
                  >
                    {src.name} · {sourceStatusLabel(src.status)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Grade de sugestoes */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ideas.suggestions.map((s, i) => (
              <SuggestionCard key={i} s={s} onAdd={onAddSuggestion} />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <span className="text-3xl">🧭</span>
          <p className="max-w-lg text-sm leading-relaxed text-muted">
            Peça à IA frentes de expansão sob medida — cada sugestão vem com o porquê, o sinal de
            mercado e o primeiro passo, pronta para virar um card no board.
          </p>
        </div>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function ExpansionBoard() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [board, setBoard] = useState<ExpansionBoardT>({ projects: [] })
  const [filter, setFilter] = useState<CategoryFilter>('todas')
  const [editingId, setEditingId] = useState<string | null>(null)
  const dragIdRef = useRef<string | null>(null)

  // Clona o board do workspace ao carregar/atualizar.
  useEffect(() => {
    if (workspace) setBoard(cloneBoard(workspace.expansion))
  }, [workspace])

  // dirty = diferenca com o estado persistido.
  const dirty = useMemo(() => {
    if (!workspace) return false
    return JSON.stringify(board) !== JSON.stringify(workspace.expansion)
  }, [board, workspace])

  // Contagem por categoria (sobre todos os projetos).
  const counts = useMemo(() => {
    const c: Record<CategoryFilter, number> = {
      todas: board.projects.length,
      produto: 0,
      industria: 0,
      servico: 0,
    }
    for (const p of board.projects) c[p.category]++
    return c
  }, [board.projects])

  // Projetos visiveis (respeita o filtro de categoria).
  const visible = useMemo(
    () => (filter === 'todas' ? board.projects : board.projects.filter((p) => p.category === filter)),
    [board.projects, filter],
  )

  // Projeto em edicao (se houver).
  const editing = useMemo(
    () => board.projects.find((p) => p.id === editingId) ?? null,
    [board.projects, editingId],
  )

  // --- Mutacoes do board -----------------------------------------------------

  function moveToStage(id: string, stage: ProjectStage) {
    setBoard((b) => ({
      projects: b.projects.map((p) => (p.id === id ? { ...p, stage } : p)),
    }))
  }

  function handleDrop(stage: ProjectStage) {
    const id = dragIdRef.current
    if (id) moveToStage(id, stage)
    dragIdRef.current = null
  }

  function addProject(stage: ProjectStage) {
    const novo: ExpansionProject = {
      id: uid(),
      title: 'Novo projeto',
      category: 'produto',
      stage,
      description: '',
      impact: 'medio',
      effort: 'medio',
      createdAt: new Date().toISOString(),
    }
    setBoard((b) => ({ projects: [...b.projects, novo] }))
    setEditingId(novo.id) // abre a edicao imediatamente
  }

  function saveProject(p: ExpansionProject) {
    setBoard((b) => ({ projects: b.projects.map((x) => (x.id === p.id ? p : x)) }))
    setEditingId(null)
  }

  function deleteProject(id: string) {
    setBoard((b) => ({ projects: b.projects.filter((p) => p.id !== id) }))
    if (editingId === id) setEditingId(null)
  }

  // Cria um projeto (estagio 'ideias') a partir de uma sugestao da IA.
  function addSuggestion(s: ExpansionSuggestion) {
    const novo: ExpansionProject = {
      id: uid(),
      title: s.title,
      category: s.category,
      stage: 'ideias',
      description: s.rationale,
      impact: s.impact,
      effort: s.effort,
      createdAt: new Date().toISOString(),
    }
    setBoard((b) => ({ projects: [...b.projects, novo] }))
  }

  // --- Estados de carregamento -----------------------------------------------

  if (loading) return <LoadingBlock label="Carregando expansão…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  // --- Render ---------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        title="Expansão"
        subtitle="Novos produtos, indústria e serviços — do rascunho ao lançamento"
        right={
          <button className="btn-gold" onClick={() => addProject('ideias')}>
            + Novo projeto
          </button>
        }
      />

      {/* Filtro por categoria + contagens */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_FILTERS.map((f) => {
          const active = filter === f.key
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`chip transition ${
                active ? 'border-gold/60 bg-gold/15 text-goldsoft' : 'text-muted hover:text-cream'
              }`}
            >
              {f.label}
              <span
                className={`ml-1.5 rounded-full px-1.5 text-[11px] ${
                  active ? 'bg-gold/20 text-goldsoft' : 'bg-line/50 text-muted'
                }`}
              >
                {counts[f.key]}
              </span>
            </button>
          )
        })}
      </div>

      {/* Kanban — 5 colunas com rolagem horizontal em telas menores */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-3">
          {STAGES.map((stage) => {
            const cols = visible.filter((p) => p.stage === stage.key)
            return (
              <KanbanColumn
                key={stage.key}
                stage={stage}
                projects={cols}
                onDropProject={handleDrop}
                onAdd={addProject}
              >
                {cols.map((p) => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    onDragStart={(id) => (dragIdRef.current = id)}
                    onEdit={setEditingId}
                    onDelete={deleteProject}
                  />
                ))}
              </KanbanColumn>
            )
          })}
        </div>
      </div>

      {/* Matriz de priorizacao (usa todos os projetos, ignora filtro) */}
      <PriorityMatrix projects={board.projects} />

      {/* Consultor de IA */}
      <AiConsultant onAddSuggestion={addSuggestion} />

      {/* Barra de salvar */}
      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('expansion', board)} />

      {/* Modal de edicao */}
      {editing && (
        <EditPanel project={editing} onSave={saveProject} onCancel={() => setEditingId(null)} />
      )}
    </div>
  )
}
