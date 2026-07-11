// Matriz de Ansoff — posiciona as frentes de expansao do Verbum nos quatro
// quadrantes de crescimento (por risco) com drag-and-drop HTML5 nativo.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ExpansionBoard as ExpansionBoardT,
  ExpansionProject,
  AnsoffQuadrant,
  ProjectCategory,
} from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { Card, SectionHeader, Pill, LoadingBlock, ErrorBlock } from '../../components/ui'
import { SaveBar } from '../../components/editable'

// ---------------------------------------------------------------------------
// Auxiliares — metadados de categoria e dos quadrantes
// ---------------------------------------------------------------------------

type PillTone = 'default' | 'gold' | 'sage' | 'rose' | 'royal'

// Cor de cada categoria (produto=royal, industria=gold, servico=sage).
const CATEGORY: Record<ProjectCategory, { label: string; tone: PillTone; emoji: string }> = {
  produto: { label: 'Produto', tone: 'royal', emoji: '📦' },
  industria: { label: 'Indústria', tone: 'gold', emoji: '🏭' },
  servico: { label: 'Serviço', tone: 'sage', emoji: '🛎️' },
}

// Nivel de risco -> tom (baixo=sage, medio=gold/royal, alto=rose).
type RiskTone = 'sage' | 'gold' | 'royal' | 'rose'

// Metadados de cada quadrante: nome, descricao, risco e classes de cor.
interface QuadMeta {
  key: AnsoffQuadrant
  name: string
  desc: string
  risk: string // rotulo do selo de risco
  riskTone: PillTone // tom do Pill de risco
  border: string // classe de borda/tom do Card
  overBorder: string // realce no onDragOver
}

// Ordem de render: linha 1 = produtos atuais, linha 2 = novos produtos.
const QUADRANTS: QuadMeta[] = [
  {
    key: 'penetracao',
    name: 'Penetração de mercado',
    desc: 'Vender mais do que já temos para quem já é do nicho.',
    risk: 'risco baixo',
    riskTone: 'sage',
    border: 'border-sage/40 bg-sage/5',
    overBorder: 'border-sage bg-sage/15 shadow-glow',
  },
  {
    key: 'desenvolvimento-mercado',
    name: 'Desenvolvimento de Mercado',
    desc: 'Levar o que temos a novos públicos/segmentos.',
    risk: 'risco médio',
    riskTone: 'royal',
    border: 'border-royal/50 bg-royal/10',
    overBorder: 'border-royal bg-royal/20 shadow-glow',
  },
  {
    key: 'desenvolvimento-produto',
    name: 'Desenvolvimento de Produto',
    desc: 'Novos produtos para a base atual.',
    risk: 'risco médio',
    riskTone: 'gold',
    border: 'border-gold/40 bg-gold/5',
    overBorder: 'border-gold bg-gold/15 shadow-glow',
  },
  {
    key: 'diversificacao',
    name: 'Diversificação',
    desc: 'Novos produtos para novos mercados.',
    risk: 'risco alto',
    riskTone: 'rose',
    border: 'border-rose/40 bg-rose/5',
    overBorder: 'border-rose bg-rose/15 shadow-glow',
  },
]

// Quadrante padrao por categoria quando project.ansoff estiver ausente.
const AUTO_QUADRANT: Record<ProjectCategory, AnsoffQuadrant> = {
  produto: 'desenvolvimento-produto',
  servico: 'desenvolvimento-mercado',
  industria: 'diversificacao',
}

// Resolve o quadrante efetivo do projeto (explicito > auto por categoria).
function quadrantOf(p: ExpansionProject): AnsoffQuadrant {
  return p.ansoff ?? AUTO_QUADRANT[p.category]
}

// Clone raso do board (projetos sao objetos planos).
function cloneBoard(b: ExpansionBoardT): ExpansionBoardT {
  return { projects: b.projects.map((p) => ({ ...p })) }
}

// ---------------------------------------------------------------------------
// Mini-card de projeto (arrastavel)
// ---------------------------------------------------------------------------

function MiniCard({
  project,
  onDragStart,
}: {
  project: ExpansionProject
  onDragStart: (id: string) => void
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
      className="group cursor-grab rounded-lg border border-line bg-panel2 p-2.5 transition hover:border-gold/40 active:cursor-grabbing"
    >
      <h4 className="font-serif text-sm font-semibold leading-tight text-cream">{project.title}</h4>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Pill tone={cat.tone}>
          <span>{cat.emoji}</span>
          {cat.label}
        </Pill>
        <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted">
          impacto: {project.impact}
        </span>
        <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-muted">
          esforço: {project.effort}
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Quadrante (Card colorido + alvo de drop)
// ---------------------------------------------------------------------------

function QuadrantCell({
  meta,
  projects,
  onDropProject,
  onDragStart,
}: {
  meta: QuadMeta
  projects: ExpansionProject[]
  onDropProject: (quadrant: AnsoffQuadrant) => void
  onDragStart: (id: string) => void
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
        onDropProject(meta.key)
      }}
      className={`flex min-h-[180px] flex-col rounded-xl border p-4 transition ${
        over ? meta.overBorder : meta.border
      }`}
    >
      {/* Cabecalho do quadrante */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-base font-semibold leading-tight text-cream">{meta.name}</h3>
          <p className="mt-1 text-xs leading-relaxed text-cream/70">{meta.desc}</p>
        </div>
        <Pill tone={meta.riskTone}>{meta.risk}</Pill>
      </div>

      {/* Projetos posicionados neste quadrante */}
      <div className="mt-3 flex flex-1 flex-col gap-2">
        {projects.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line/60 px-2 py-4 text-center text-[11px] text-muted">
            Arraste uma frente para cá
          </div>
        ) : (
          projects.map((p) => <MiniCard key={p.id} project={p} onDragStart={onDragStart} />)
        )}
      </div>

      <div className="mt-3 border-t border-line/40 pt-2 text-[11px] text-muted">
        {projects.length} {projects.length === 1 ? 'frente' : 'frentes'}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Leitura estrategica — frases automaticas a partir da distribuicao
// ---------------------------------------------------------------------------

function readStrategy(byQuadrant: Record<AnsoffQuadrant, number>, total: number): string[] {
  if (total === 0) return ['Nenhuma frente posicionada ainda — adicione projetos na Expansão para vê-los aqui.']

  const msgs: string[] = []
  const pen = byQuadrant.penetracao
  const div = byQuadrant.diversificacao
  const devMercado = byQuadrant['desenvolvimento-mercado']
  const devProduto = byQuadrant['desenvolvimento-produto']
  const novosMercados = devMercado + div // frentes que miram publicos novos

  // Carteira arriscada: muita diversificacao.
  if (div / total >= 0.4) {
    msgs.push('Carteira arriscada: muita diversificação (novos produtos × novos mercados). Equilibre com penetração para sustentar o caixa.')
  }
  // Tudo em penetracao: pouca aposta em novos mercados.
  else if (pen === total) {
    msgs.push('Tudo concentrado em penetração: seguro no curto prazo, mas com pouca aposta em novos mercados ou produtos para crescer.')
  }
  // Nenhuma frente rumo a mercados novos.
  else if (novosMercados === 0) {
    msgs.push('Nenhuma frente rumo a mercados novos: você fortalece o que já tem, mas limita o teto de crescimento.')
  }
  // Distribuicao equilibrada.
  else if (pen > 0 && (devProduto > 0 || devMercado > 0) && div > 0) {
    msgs.push('Carteira equilibrada entre risco e crescimento: base segura em penetração e apostas escalonadas nos demais quadrantes.')
  }

  // Frase complementar sobre o eixo dominante.
  const entries: [AnsoffQuadrant, number][] = [
    ['penetracao', pen],
    ['desenvolvimento-produto', devProduto],
    ['desenvolvimento-mercado', devMercado],
    ['diversificacao', div],
  ]
  const top = entries.reduce((a, b) => (b[1] > a[1] ? b : a))
  const topName = QUADRANTS.find((q) => q.key === top[0])!.name
  if (top[1] > 0) {
    msgs.push(`Foco atual em ${topName} (${top[1]} de ${total} frentes).`)
  }

  return msgs.slice(0, 2)
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function AnsoffMatrix() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [board, setBoard] = useState<ExpansionBoardT>({ projects: [] })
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

  // Agrupa projetos por quadrante efetivo.
  const grouped = useMemo(() => {
    const g: Record<AnsoffQuadrant, ExpansionProject[]> = {
      penetracao: [],
      'desenvolvimento-produto': [],
      'desenvolvimento-mercado': [],
      diversificacao: [],
    }
    for (const p of board.projects) g[quadrantOf(p)].push(p)
    return g
  }, [board.projects])

  // Contagem por quadrante (para a leitura estrategica).
  const counts = useMemo(() => {
    const c: Record<AnsoffQuadrant, number> = {
      penetracao: grouped.penetracao.length,
      'desenvolvimento-produto': grouped['desenvolvimento-produto'].length,
      'desenvolvimento-mercado': grouped['desenvolvimento-mercado'].length,
      diversificacao: grouped.diversificacao.length,
    }
    return c
  }, [grouped])

  const strategy = useMemo(() => readStrategy(counts, board.projects.length), [counts, board.projects.length])

  // --- Mutacoes --------------------------------------------------------------

  // Ao soltar num quadrante, fixa project.ansoff naquele quadrante.
  function handleDrop(quadrant: AnsoffQuadrant) {
    const id = dragIdRef.current
    if (id) {
      setBoard((b) => ({
        projects: b.projects.map((p) => (p.id === id ? { ...p, ansoff: quadrant } : p)),
      }))
    }
    dragIdRef.current = null
  }

  // --- Estados de carregamento -----------------------------------------------

  if (loading) return <LoadingBlock label="Carregando matriz…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  // --- Render ---------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        title="Matriz Ansoff"
        subtitle="Estratégias de crescimento: onde cada frente de expansão se encaixa e seu nível de risco"
      />

      {/* Matriz 2x2 com eixos rotulados */}
      <div className="flex flex-col gap-3 md:flex-row">
        {/* Eixo vertical — Produtos/Ofertas */}
        <div className="hidden shrink-0 flex-col items-center justify-center md:flex">
          <span className="whitespace-nowrap text-[11px] uppercase tracking-wider text-muted [writing-mode:vertical-rl] [transform:rotate(180deg)]">
            Produtos / Ofertas · Atuais → Novos
          </span>
        </div>

        <div className="flex-1">
          {/* Rotulo do eixo horizontal — Mercados */}
          <div className="mb-2 grid grid-cols-1 gap-3 text-[11px] uppercase tracking-wider text-muted md:grid-cols-2">
            <span className="text-center">Mercados atuais</span>
            <span className="hidden text-center md:block">Novos mercados</span>
          </div>

          {/* Grade dos quadrantes: 2x2 no desktop, 1 coluna no mobile */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {QUADRANTS.map((meta) => (
              <QuadrantCell
                key={meta.key}
                meta={meta}
                projects={grouped[meta.key]}
                onDropProject={handleDrop}
                onDragStart={(id) => (dragIdRef.current = id)}
              />
            ))}
          </div>

          <div className="mt-2 text-center text-[11px] uppercase tracking-wider text-muted">
            Eixo horizontal: Mercados — atuais (esquerda) → novos (direita)
          </div>
        </div>
      </div>

      {/* Leitura estrategica */}
      <Card className="card-pad flex flex-col gap-4">
        <div>
          <h3 className="font-serif text-lg font-semibold text-cream">Leitura estratégica</h3>
          <p className="mt-1 text-sm text-muted">
            Como sua carteira de expansão se distribui entre risco e crescimento.
          </p>
        </div>

        {/* Contagem por quadrante */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {QUADRANTS.map((q) => (
            <div key={q.key} className={`rounded-lg border p-3 ${q.border}`}>
              <div className="font-serif text-2xl font-semibold text-cream">{counts[q.key]}</div>
              <div className="mt-0.5 text-[11px] leading-tight text-cream/70">{q.name}</div>
            </div>
          ))}
        </div>

        {/* Frases automaticas */}
        <ul className="flex flex-col gap-2">
          {strategy.map((s, i) => (
            <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-cream/85">
              <span className="mt-0.5 text-gold">›</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Barra de salvar */}
      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('expansion', board)} />
    </div>
  )
}
