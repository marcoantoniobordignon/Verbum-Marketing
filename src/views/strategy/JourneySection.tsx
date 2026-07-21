// ===========================================================================
// Secao "Jornada do Cliente" (aba de estrategia) do dashboard do Verbum.
// Peca central: um MAPA em SVG feito a mao, com as fases dispostas ao longo de
// uma linha curva suave (Descobre -> Avalia -> Compra -> ... -> Fideliza). A
// altura (Y) de cada no reflete a EMOCAO do cliente naquela fase, de modo que a
// propria curva vira a "curva de emocao". Abaixo, um card editavel por fase
// (resumo, mindset, perguntas, pontos de contato, acoes, objetivo, metrica e
// seletor de emocao que reflete no mapa em tempo real). Persiste workspace.journey.
// ===========================================================================
import { useEffect, useMemo, useRef, useState } from 'react'
import type { JourneyStage, JourneyEmotion } from '../../types'
import { useWorkspace } from '../../lib/workspace'
import {
  Card,
  ErrorBlock,
  LoadingBlock,
  Pill,
  SectionHeader,
} from '../../components/ui'
import { EditableList, SaveBar, TextField, FieldLabel } from '../../components/editable'

// ----- Cores (espelham os tokens Tailwind, para uso no SVG) ----------------
const GOLD = '#d4af37'
const GOLDSOFT = '#e8cf7d'
const ROYAL = '#5b3d8c'
const SAGE = '#6b8f71'
const ROSE = '#c96b7f'
const MUTED = '#a99fbc'
const LINE = '#3a2f4f'
const CREAM = '#f5efe1'

// ----- Auxiliares gerais ----------------------------------------------------

// Compara rascunho x persistido para calcular "dirty".
function isDirty<T>(draft: T, saved: T | undefined): boolean {
  return JSON.stringify(draft) !== JSON.stringify(saved)
}

// Gera um id sem depender de libs externas.
function newId(): string {
  return crypto.randomUUID?.() ?? String(Date.now() + Math.random())
}

// Fase em branco (modelo) para o "+ Adicionar fase".
function blankStage(): JourneyStage {
  return {
    id: newId(),
    name: 'NOVA FASE',
    emoji: '✨',
    summary: '',
    mindset: '',
    questions: [],
    touchpoints: [],
    actions: [],
    goal: '',
    metric: '',
    emotion: 0,
  }
}

// ----- Interpolacao de cor (hex) -------------------------------------------

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}
function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}
// Interpola linearmente entre dois hex (t de 0 a 1).
function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t)
}
// Cor do no conforme a emocao: rosa (-2) -> ouro (0) -> verde (+2).
function emotionColor(emotion: JourneyEmotion): string {
  const t = (emotion + 2) / 4 // 0..1
  return t < 0.5 ? mix(ROSE, GOLD, t / 0.5) : mix(GOLD, SAGE, (t - 0.5) / 0.5)
}

// ----- Geometria do mapa ----------------------------------------------------

const VB_W = 960
const VB_H = 300
const M_LEFT = 58 // espaco p/ rotulos do eixo Y
const M_RIGHT = 40
const EMO_TOP = 48 // y da emocao +2 (mais alto = mais feliz)
const EMO_BOTTOM = 196 // y da emocao -2 (mais baixo = mais triste)
const AREA_BASE = 220 // base da area translucida sob a curva

// Y a partir da emocao (mapeia -2..+2 -> EMO_BOTTOM..EMO_TOP).
function yForEmotion(emotion: JourneyEmotion): number {
  const t = (emotion + 2) / 4 // 0..1
  return EMO_BOTTOM - t * (EMO_BOTTOM - EMO_TOP)
}

// X distribuido igualmente ao longo do eixo (1 no = centralizado).
function xForIndex(i: number, n: number): number {
  const usable = VB_W - M_LEFT - M_RIGHT
  if (n <= 1) return M_LEFT + usable / 2
  return M_LEFT + (usable * i) / (n - 1)
}

// Constroi um path suave (Catmull-Rom -> Bezier cubica) pelos pontos.
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`
  }
  return d
}

// ===========================================================================
// MAPA DA JORNADA (SVG)
// ===========================================================================
function JourneyMap({
  stages,
  activeId,
  onSelect,
}: {
  stages: JourneyStage[]
  activeId: string | null
  onSelect: (id: string) => void
}) {
  const nodes = useMemo(
    () =>
      stages.map((s, i) => ({
        stage: s,
        x: xForIndex(i, stages.length),
        y: yForEmotion(s.emotion),
        color: emotionColor(s.emotion),
      })),
    [stages],
  )

  const linePath = useMemo(() => smoothPath(nodes.map((n) => ({ x: n.x, y: n.y }))), [nodes])
  const areaPath = useMemo(() => {
    if (nodes.length === 0) return ''
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    return `${linePath} L ${last.x} ${AREA_BASE} L ${first.x} ${AREA_BASE} Z`
  }, [linePath, nodes])

  return (
    <Card className="card-pad fade-in">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-cream">Mapa da jornada</h3>
        <Pill tone="gold">altura da linha = emoção do cliente na fase</Pill>
      </div>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        width="100%"
        role="img"
        aria-label="Mapa da jornada do cliente com curva de emoção"
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          {/* Gradiente da area sob a curva (ouro -> transparente). */}
          <linearGradient id="jm-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD} stopOpacity="0.28" />
            <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
          </linearGradient>
          {/* Brilho suave da linha. */}
          <linearGradient id="jm-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={ROYAL} />
            <stop offset="50%" stopColor={GOLD} />
            <stop offset="100%" stopColor={SAGE} />
          </linearGradient>
          <filter id="jm-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Faixa/linhas de referencia horizontais sutis. */}
        {[EMO_TOP, (EMO_TOP + EMO_BOTTOM) / 2, EMO_BOTTOM].map((gy, i) => (
          <line
            key={i}
            x1={M_LEFT}
            y1={gy}
            x2={VB_W - M_RIGHT}
            y2={gy}
            stroke={LINE}
            strokeWidth={1}
            strokeDasharray="2 6"
            opacity={0.5}
          />
        ))}

        {/* Rotulos do eixo Y: feliz no topo, triste na base. */}
        <text x={26} y={EMO_TOP + 6} fontSize={20} textAnchor="middle">🙂</text>
        <text x={26} y={EMO_BOTTOM + 6} fontSize={20} textAnchor="middle">😟</text>
        <text
          x={26}
          y={(EMO_TOP + EMO_BOTTOM) / 2}
          fontSize={9}
          fill={MUTED}
          textAnchor="middle"
          transform={`rotate(-90 26 ${(EMO_TOP + EMO_BOTTOM) / 2})`}
        >
          EMOÇÃO
        </text>

        {/* Area translucida sob a curva (profundidade). */}
        {areaPath && <path d={areaPath} fill="url(#jm-area)" />}

        {/* Linha curva da jornada (a "curva de emocao"). */}
        {linePath && (
          <>
            <path d={linePath} fill="none" stroke={GOLD} strokeWidth={6} opacity={0.18} filter="url(#jm-glow)" />
            <path
              d={linePath}
              fill="none"
              stroke="url(#jm-line)"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </>
        )}

        {/* Nos: um por fase. */}
        {nodes.map(({ stage, x, y, color }, i) => {
          const active = stage.id === activeId
          const r = active ? 17 : 13
          return (
            <g
              key={stage.id}
              onClick={() => onSelect(stage.id)}
              style={{ cursor: 'pointer' }}
              tabIndex={0}
              role="button"
              aria-label={`Fase ${i + 1}: ${stage.name}`}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(stage.id)}
            >
              {/* Guia vertical ate a base (leve). */}
              <line x1={x} y1={y} x2={x} y2={AREA_BASE} stroke={LINE} strokeWidth={1} opacity={0.4} />

              {/* Anel de destaque da fase ativa. */}
              {active && (
                <circle cx={x} cy={y} r={r + 7} fill="none" stroke={GOLDSOFT} strokeWidth={2} opacity={0.7} filter="url(#jm-glow)" />
              )}

              {/* Circulo do no (cor grada pela emocao). */}
              <circle cx={x} cy={y} r={r} fill={color} stroke={active ? GOLDSOFT : '#1a1526'} strokeWidth={active ? 2.5 : 2} />
              {/* Emoji dentro do no. */}
              <text x={x} y={y + 5} fontSize={active ? 16 : 13} textAnchor="middle">
                {stage.emoji}
              </text>

              {/* Nome da fase (uppercase, pequeno) abaixo. */}
              <text
                x={x}
                y={AREA_BASE + 24}
                fontSize={11}
                fontWeight={active ? 700 : 500}
                fill={active ? CREAM : MUTED}
                textAnchor="middle"
                style={{ letterSpacing: '0.06em', textTransform: 'uppercase' }}
              >
                {(stage.name || `Fase ${i + 1}`).slice(0, 16)}
              </text>
              {/* Numero da fase. */}
              <text x={x} y={AREA_BASE + 40} fontSize={9} fill={MUTED} textAnchor="middle">
                {i + 1}/{stages.length}
              </text>
            </g>
          )
        })}
      </svg>
    </Card>
  )
}

// ===========================================================================
// SELETOR DE EMOCAO (-2..+2)
// ===========================================================================
const EMOTION_OPTIONS: { value: JourneyEmotion; emoji: string; label: string }[] = [
  { value: -2, emoji: '😞', label: 'Muito negativa' },
  { value: -1, emoji: '😕', label: 'Negativa' },
  { value: 0, emoji: '😐', label: 'Neutra' },
  { value: 1, emoji: '🙂', label: 'Positiva' },
  { value: 2, emoji: '😄', label: 'Muito positiva' },
]

function EmotionPicker({
  value,
  onChange,
}: {
  value: JourneyEmotion
  onChange: (v: JourneyEmotion) => void
}) {
  return (
    <div>
      <FieldLabel>Emoção do cliente</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {EMOTION_OPTIONS.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              title={opt.label}
              onClick={() => onChange(opt.value)}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border text-lg transition ${
                active
                  ? 'border-gold bg-gold/15 shadow-glow'
                  : 'border-line bg-ink/40 opacity-70 hover:opacity-100'
              }`}
              style={active ? { borderColor: emotionColor(opt.value) } : undefined}
            >
              {opt.emoji}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ===========================================================================
// CARD EDITAVEL DE UMA FASE
// ===========================================================================
function StageCard({
  stage,
  index,
  total,
  active,
  cardRef,
  onSelect,
  onPatch,
  onMove,
  onRemove,
}: {
  stage: JourneyStage
  index: number
  total: number
  active: boolean
  cardRef: (el: HTMLDivElement | null) => void
  onSelect: () => void
  onPatch: (patch: Partial<JourneyStage>) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
}) {
  return (
    <div ref={cardRef}>
      <Card
        className={`card-pad fade-in ${active ? 'border-gold shadow-glow' : ''}`}
      >
        {/* Cabecalho: emoji + nome + indice + acoes */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSelect}
            title="Selecionar fase no mapa"
            className="text-2xl leading-none"
          >
            {stage.emoji}
          </button>
          <div className="min-w-[180px] flex-1">
            <TextField
              value={stage.name}
              onChange={(v) => onPatch({ name: v.toUpperCase() })}
              placeholder="NOME DA FASE"
            />
          </div>
          <Pill tone={active ? 'gold' : 'default'}>Fase {index + 1}/{total}</Pill>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn-ghost px-2"
              disabled={index === 0}
              onClick={() => onMove(-1)}
              title="Mover para a esquerda"
            >
              ◀
            </button>
            <button
              type="button"
              className="btn-ghost px-2"
              disabled={index === total - 1}
              onClick={() => onMove(1)}
              title="Mover para a direita"
            >
              ▶
            </button>
            {total > 1 && (
              <button
                type="button"
                className="btn-ghost px-2 hover:text-rose"
                onClick={onRemove}
                title="Remover fase"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Emoji + Emocao lado a lado */}
        <div className="mb-4 grid gap-4 sm:grid-cols-[120px,1fr]">
          <TextField
            label="Emoji"
            value={stage.emoji}
            onChange={(v) => onPatch({ emoji: v })}
            placeholder="🙂"
          />
          <EmotionPicker value={stage.emotion} onChange={(v) => onPatch({ emotion: v })} />
        </div>

        {/* Resumo */}
        <div className="mb-4">
          <TextField
            label="Resumo da fase"
            value={stage.summary}
            onChange={(v) => onPatch({ summary: v })}
            textarea
            rows={2}
            placeholder="O que acontece nesta fase…"
          />
        </div>

        {/* Mindset — destaque serif/italico */}
        <div className="mb-4">
          <TextField
            label="O que o cliente pensa/sente"
            value={stage.mindset}
            onChange={(v) => onPatch({ mindset: v })}
            textarea
            rows={2}
            placeholder="“Será que isso é pra mim?”…"
          />
          {stage.mindset.trim() && (
            <p className="mt-2 border-l-2 border-gold/50 pl-3 font-serif text-sm italic text-goldsoft">
              “{stage.mindset}”
            </p>
          )}
        </div>

        {/* Listas: perguntas, pontos de contato, acoes */}
        <div className="grid gap-4 md:grid-cols-3">
          <EditableList
            label="Perguntas & objeções"
            items={stage.questions}
            onChange={(items) => onPatch({ questions: items })}
            tone="default"
            placeholder="Dúvida ou objeção…"
          />
          <EditableList
            label="Pontos de contato / canais"
            items={stage.touchpoints}
            onChange={(items) => onPatch({ touchpoints: items })}
            tone="royal"
            placeholder="Canal ou toque…"
          />
          <EditableList
            label="Nossas ações / conteúdo"
            items={stage.actions}
            onChange={(items) => onPatch({ actions: items })}
            tone="sage"
            placeholder="Ação ou conteúdo…"
          />
        </div>

        {/* Objetivo + Metrica lado a lado */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField
            label="Objetivo da fase"
            value={stage.goal}
            onChange={(v) => onPatch({ goal: v })}
            placeholder="O que queremos que aconteça…"
          />
          <TextField
            label="Métrica / KPI"
            value={stage.metric}
            onChange={(v) => onPatch({ metric: v })}
            placeholder="Indicador que mede a fase…"
          />
        </div>
      </Card>
    </div>
  )
}

// ===========================================================================
// SECAO PRINCIPAL
// ===========================================================================
export default function JourneySection() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [stages, setStages] = useState<JourneyStage[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)

  // Refs dos cards para rolar ate a fase selecionada.
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({})

  // Clona o estado persistido para edicao local.
  useEffect(() => {
    if (!workspace) return
    const clone = workspace.journey.map((s) => ({
      ...s,
      questions: [...s.questions],
      touchpoints: [...s.touchpoints],
      actions: [...s.actions],
    }))
    setStages(clone)
    setActiveId((prev) => (prev && clone.some((s) => s.id === prev) ? prev : clone[0]?.id ?? null))
  }, [workspace])

  const dirty = useMemo(() => isDirty(stages, workspace?.journey), [stages, workspace])

  if (loading) return <LoadingBlock label="Carregando jornada…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  // Aplica um patch parcial a uma fase pelo id.
  const patchStage = (id: string, patch: Partial<JourneyStage>) => {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  // Reordena uma fase (dir -1 = esquerda, +1 = direita).
  const moveStage = (id: string, dir: -1 | 1) => {
    setStages((prev) => {
      const i = prev.findIndex((s) => s.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  // Remove uma fase (nunca zera a lista).
  const removeStage = (id: string) => {
    setStages((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((s) => s.id !== id)
      if (activeId === id) setActiveId(next[0]?.id ?? null)
      return next
    })
  }

  // Seleciona uma fase e rola o card ate a viewport.
  const selectStage = (id: string) => {
    setActiveId(id)
    requestAnimationFrame(() => {
      cardRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  // Adiciona uma nova fase em branco no fim e foca nela.
  const addStage = () => {
    const s = blankStage()
    setStages((prev) => [...prev, s])
    selectStage(s.id)
  }

  return (
    <div className="fade-in space-y-6">
      <SectionHeader
        title="Jornada do Cliente"
        subtitle="Da descoberta ao uso cotidiano e à fidelização — detalhe cada fase"
        right={
          <button type="button" className="btn-gold" onClick={addStage}>
            + Adicionar fase
          </button>
        }
      />

      {/* Mapa (peca central) */}
      <JourneyMap stages={stages} activeId={activeId} onSelect={selectStage} />

      {/* Cards por fase, na ordem */}
      <div className="space-y-5">
        {stages.map((stage, i) => (
          <StageCard
            key={stage.id}
            stage={stage}
            index={i}
            total={stages.length}
            active={stage.id === activeId}
            cardRef={(el) => (cardRefs.current[stage.id] = el)}
            onSelect={() => selectStage(stage.id)}
            onPatch={(patch) => patchStage(stage.id, patch)}
            onMove={(dir) => moveStage(stage.id, dir)}
            onRemove={() => removeStage(stage.id)}
          />
        ))}
      </div>

      {/* Acao geral secundaria */}
      <div className="flex justify-center">
        <button type="button" className="btn-ghost" onClick={addStage}>
          + Adicionar fase
        </button>
      </div>

      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('journey', stages)} />
    </div>
  )
}
