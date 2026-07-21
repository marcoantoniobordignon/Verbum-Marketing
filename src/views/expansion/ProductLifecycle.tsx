// Ciclo de Vida do Produto (PLC): Introducao -> Crescimento -> Maturidade -> Declinio.
// A peca central e a curva de vendas ao longo do tempo (SVG a mao). O usuario
// posiciona cada produto no seu estagio via drag-and-drop nativo entre colunas
// estilo kanban, e a curva replota os pontos em tempo real.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Lifecycle, LifecycleProduct, PLCStage } from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { Card, SectionHeader, Pill, LoadingBlock, ErrorBlock } from '../../components/ui'
import { TextField, SaveBar } from '../../components/editable'

// ---------------------------------------------------------------------------
// Auxiliares gerais
// ---------------------------------------------------------------------------

// Id unico sem libs externas.
function uid(): string {
  return crypto.randomUUID?.() ?? String(Date.now() + Math.random())
}

// Clone profundo o suficiente do Lifecycle (produtos e notas sao planos).
function cloneLc(lc: Lifecycle): Lifecycle {
  return {
    products: lc.products.map((p) => ({ ...p })),
    notes: { ...lc.notes },
  }
}

type PillTone = 'default' | 'gold' | 'sage' | 'rose' | 'royal'

// Metadados de cada estagio: ordem, cor (token + hex p/ SVG), caracteristicas
// de referencia (conteudo educativo estatico) e a faixa horizontal no grafico
// onde os pontos daquele estagio sao plotados.
interface StageMeta {
  key: PLCStage
  order: number
  label: string
  hex: string // cor para o SVG
  tone: PillTone // cor para os Pills da UI
  focus: string // foco estrategico da fase
  traits: string[] // caracteristicas mostradas nos cards
  bandStart: number // x inicial da faixa no grafico (coord. do viewBox)
  bandEnd: number // x final da faixa
  plotStart: number // x util para distribuir produtos (evita as bordas)
  plotEnd: number
}

// Geometria base do grafico (coordenadas do viewBox).
const VB_W = 960
const VB_H = 420
const PLOT_L = 52 // margem esquerda (eixo Y)
const PLOT_R = 24 // margem direita
const PLOT_TOP = 44 // topo util (rotulos das faixas ficam acima)
const BASE_Y = 372 // linha de base (vendas zero)
const BAND_W = (VB_W - PLOT_L - PLOT_R) / 4 // largura de cada faixa

// Constroi a faixa de um estagio a partir do seu indice.
function band(i: number): { bandStart: number; bandEnd: number; plotStart: number; plotEnd: number } {
  const bandStart = PLOT_L + i * BAND_W
  const bandEnd = bandStart + BAND_W
  const pad = BAND_W * 0.16 // respiro nas bordas para nao encostar nas divisoes
  return { bandStart, bandEnd, plotStart: bandStart + pad, plotEnd: bandEnd - pad }
}

const STAGES: StageMeta[] = [
  {
    key: 'introducao',
    order: 0,
    label: 'Introdução',
    hex: '#5b3d8c', // royal
    tone: 'royal',
    focus: 'Gerar consciência e experimentação.',
    traits: [
      'Vendas baixas',
      'Lucro baixo/negativo',
      'Clientes inovadores',
      'Concorrência baixa',
    ],
    ...band(0),
  },
  {
    key: 'crescimento',
    order: 1,
    label: 'Crescimento',
    hex: '#6b8f71', // sage
    tone: 'sage',
    focus: 'Maximizar participação de mercado.',
    traits: [
      'Vendas em alta rápida',
      'Lucro crescente',
      'Adotantes iniciais',
      'Concorrência aumentando',
    ],
    ...band(1),
  },
  {
    key: 'maturidade',
    order: 2,
    label: 'Maturidade',
    hex: '#d4af37', // gold
    tone: 'gold',
    focus: 'Defender participação e maximizar lucro.',
    traits: [
      'Vendas no pico/estáveis',
      'Lucro alto sob pressão',
      'Mercado saturado',
      'Concorrência intensa',
    ],
    ...band(2),
  },
  {
    key: 'declinio',
    order: 3,
    label: 'Declínio',
    hex: '#c96b7f', // rose
    tone: 'rose',
    focus: 'Colher (reduzir custos) ou reinventar/relançar.',
    traits: [
      'Vendas caindo',
      'Lucro em queda',
      'Retardatários',
      'Concorrência saindo',
    ],
    ...band(3),
  },
]

// ---------------------------------------------------------------------------
// Curva de vendas (amostras) — interpolacao para posicionar pontos sobre ela
// ---------------------------------------------------------------------------

// Pontos-amostra da curva de vendas em forma de sino/S: sobe devagar (introducao),
// forte (crescimento), atinge o pico e estabiliza (maturidade), cai (declinio).
const SALES_SAMPLES: { x: number; y: number }[] = [
  { x: PLOT_L, y: 352 },
  { x: 160, y: 340 },
  { x: 272, y: 320 },
  { x: 380, y: 246 },
  { x: 470, y: 138 },
  { x: 560, y: 84 },
  { x: 632, y: 80 }, // pico (maturidade)
  { x: 705, y: 92 },
  { x: 820, y: 172 },
  { x: VB_W - PLOT_R, y: 262 },
]

// y das vendas para um x qualquer (interpolacao linear entre amostras).
function salesY(x: number): number {
  const s = SALES_SAMPLES
  if (x <= s[0].x) return s[0].y
  if (x >= s[s.length - 1].x) return s[s.length - 1].y
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i]
    const b = s[i + 1]
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / (b.x - a.x)
      return a.y + (b.y - a.y) * t
    }
  }
  return BASE_Y
}

// Path suave (Catmull-Rom -> Bezier) a partir das amostras.
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return ''
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  return d
}

// Curva de lucro (tracejada): comeca negativa, cruza o zero no crescimento,
// pico na maturidade (abaixo das vendas) e cai no declinio.
const PROFIT_ZERO_Y = 300 // referencia visual de "lucro = 0"
const PROFIT_SAMPLES: { x: number; y: number }[] = [
  { x: PLOT_L, y: 360 },
  { x: 200, y: 350 },
  { x: 300, y: 332 },
  { x: 380, y: 300 }, // cruza o zero no crescimento
  { x: 470, y: 236 },
  { x: 590, y: 172 },
  { x: 660, y: 168 }, // pico de lucro (maturidade)
  { x: 740, y: 196 },
  { x: 840, y: 256 },
  { x: VB_W - PLOT_R, y: 286 },
]

const SALES_PATH = smoothPath(SALES_SAMPLES)
const PROFIT_PATH = smoothPath(PROFIT_SAMPLES)
// Area sob a curva de vendas (preenchimento sutil).
const SALES_AREA =
  SALES_PATH +
  ` L ${(VB_W - PLOT_R).toFixed(1)},${BASE_Y} L ${PLOT_L.toFixed(1)},${BASE_Y} Z`

// Distribui produtos de um estagio horizontalmente na faixa (sem sobrepor).
function productX(meta: StageMeta, index: number, total: number): number {
  if (total <= 1) return (meta.plotStart + meta.plotEnd) / 2
  const t = (index + 1) / (total + 1)
  return meta.plotStart + (meta.plotEnd - meta.plotStart) * t
}

// ---------------------------------------------------------------------------
// Grafico — a curva do ciclo de vida
// ---------------------------------------------------------------------------

function LifecycleChart({ products }: { products: LifecycleProduct[] }) {
  // Agrupa produtos por estagio, preservando a ordem para o espalhamento.
  const byStage = useMemo(() => {
    const map: Record<PLCStage, LifecycleProduct[]> = {
      introducao: [],
      crescimento: [],
      maturidade: [],
      declinio: [],
    }
    for (const p of products) map[p.stage].push(p)
    return map
  }, [products])

  return (
    <Card className="card-pad">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-lg font-semibold text-cream">Curva do ciclo de vida</h3>
        {/* Legenda */}
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <svg width="26" height="8" aria-hidden>
              <line x1="0" y1="4" x2="26" y2="4" stroke="#d4af37" strokeWidth="2.5" />
            </svg>
            vendas
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="26" height="8" aria-hidden>
              <line
                x1="0"
                y1="4"
                x2="26"
                y2="4"
                stroke="#6b8f71"
                strokeWidth="2.5"
                strokeDasharray="5 3"
              />
            </svg>
            lucro
          </span>
        </div>
      </div>

      {/* Rolagem horizontal em telas estreitas para nao espremer a curva */}
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          width="100%"
          className="min-w-[640px]"
          role="img"
          aria-label="Curva de vendas ao longo do tempo por estágio do ciclo de vida"
        >
          {/* Faixas por estagio (fundo translucido + rotulo no topo) */}
          {STAGES.map((s) => (
            <g key={s.key}>
              <rect
                x={s.bandStart}
                y={PLOT_TOP - 20}
                width={BAND_W}
                height={BASE_Y - (PLOT_TOP - 20)}
                fill={s.hex}
                fillOpacity={0.08}
              />
              {s.order > 0 && (
                <line
                  x1={s.bandStart}
                  y1={PLOT_TOP - 20}
                  x2={s.bandStart}
                  y2={BASE_Y}
                  stroke="#3a2f4f"
                  strokeWidth={1}
                  strokeDasharray="3 4"
                />
              )}
              <text
                x={s.bandStart + BAND_W / 2}
                y={PLOT_TOP - 26}
                textAnchor="middle"
                fontSize="13"
                fontWeight="600"
                fill={s.hex}
              >
                {s.label}
              </text>
            </g>
          ))}

          {/* Eixos */}
          <line x1={PLOT_L} y1={PLOT_TOP - 20} x2={PLOT_L} y2={BASE_Y} stroke="#3a2f4f" strokeWidth={1.5} />
          <line
            x1={PLOT_L}
            y1={BASE_Y}
            x2={VB_W - PLOT_R}
            y2={BASE_Y}
            stroke="#3a2f4f"
            strokeWidth={1.5}
          />
          {/* Linha de referencia do lucro zero */}
          <line
            x1={PLOT_L}
            y1={PROFIT_ZERO_Y}
            x2={VB_W - PLOT_R}
            y2={PROFIT_ZERO_Y}
            stroke="#6b8f71"
            strokeOpacity={0.35}
            strokeWidth={1}
            strokeDasharray="2 5"
          />
          <text x={PLOT_L + 6} y={PROFIT_ZERO_Y - 4} fontSize="9.5" fill="#6b8f71" fillOpacity={0.8}>
            lucro = 0
          </text>

          {/* Rotulos dos eixos */}
          <text
            x={16}
            y={(PLOT_TOP + BASE_Y) / 2}
            fontSize="11"
            fill="#a99fbc"
            textAnchor="middle"
            transform={`rotate(-90 16 ${(PLOT_TOP + BASE_Y) / 2})`}
          >
            Vendas →
          </text>
          <text x={VB_W - PLOT_R} y={BASE_Y + 26} fontSize="11" fill="#a99fbc" textAnchor="end">
            Tempo →
          </text>

          {/* Area sob a curva de vendas */}
          <path d={SALES_AREA} fill="#d4af37" fillOpacity={0.06} />

          {/* Curva de lucro (tracejada) */}
          <path d={PROFIT_PATH} fill="none" stroke="#6b8f71" strokeWidth={2} strokeDasharray="6 4" />

          {/* Curva de vendas (peca central) */}
          <path d={SALES_PATH} fill="none" stroke="#d4af37" strokeWidth={3} strokeLinecap="round" />

          {/* Marcador do pico (maturidade) */}
          <g>
            <line x1={632} y1={80} x2={632} y2={PLOT_TOP - 20} stroke="#d4af37" strokeOpacity={0.4} strokeDasharray="3 3" />
            <text x={632} y={PLOT_TOP - 8} textAnchor="middle" fontSize="10" fill="#e8cf7d">
              ▲ pico
            </text>
          </g>
          {/* Anotacao da queda (declinio) */}
          <text x={870} y={228} textAnchor="middle" fontSize="10" fill="#c96b7f">
            ▼ queda
          </text>

          {/* Pontos dos produtos, plotados sobre a curva na faixa do seu estagio */}
          {STAGES.map((s) => {
            const list = byStage[s.key]
            return list.map((p, i) => {
              const cx = productX(s, i, list.length)
              const cy = salesY(cx)
              // Alterna o rotulo acima/abaixo para reduzir colisoes.
              const above = i % 2 === 0
              const ly = above ? cy - 12 : cy + 18
              const name = p.name.length > 16 ? p.name.slice(0, 15) + '…' : p.name
              return (
                <g key={p.id}>
                  <circle cx={cx} cy={cy} r={6} fill={s.hex} stroke="#f5efe1" strokeWidth={1.5} />
                  <text
                    x={cx}
                    y={ly}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#f5efe1"
                  >
                    {name}
                  </text>
                </g>
              )
            })
          })}
        </svg>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Mini-card de produto (arrastavel) — nome e nota editaveis inline
// ---------------------------------------------------------------------------

function ProductCard({
  product,
  hex,
  onDragStart,
  onRename,
  onNote,
  onRemove,
}: {
  product: LifecycleProduct
  hex: string
  onDragStart: (id: string) => void
  onRename: (id: string, name: string) => void
  onNote: (id: string, note: string) => void
  onRemove: (id: string) => void
}) {
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', product.id)
        e.dataTransfer.effectAllowed = 'move'
        onDragStart(product.id)
      }}
      className="group cursor-grab rounded-lg border border-line bg-panel2 p-2.5 transition hover:border-gold/40 active:cursor-grabbing"
      style={{ borderLeft: `3px solid ${hex}` }}
    >
      <div className="flex items-start gap-2">
        <input
          className="w-full bg-transparent text-sm font-semibold text-cream outline-none placeholder:text-muted"
          value={product.name}
          placeholder="Nome do produto"
          onChange={(e) => onRename(product.id, e.target.value)}
          // Nao inicia arraste ao clicar no campo.
          onDragStart={(e) => e.preventDefault()}
          draggable={false}
        />
        <button
          onClick={() => onRemove(product.id)}
          className="shrink-0 text-xs text-muted opacity-0 transition hover:text-rose group-hover:opacity-100"
          title="Remover produto"
        >
          ✕
        </button>
      </div>
      <input
        className="mt-1.5 w-full rounded-md border border-line/60 bg-ink/40 px-2 py-1 text-[11px] text-cream/85 outline-none transition focus:border-gold/50 placeholder:text-muted"
        value={product.note}
        placeholder="observação/estratégia…"
        onChange={(e) => onNote(product.id, e.target.value)}
        onDragStart={(e) => e.preventDefault()}
        draggable={false}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Coluna do estagio (alvo de drop)
// ---------------------------------------------------------------------------

function StageColumn({
  meta,
  products,
  note,
  onDropHere,
  onAdd,
  onNoteChange,
  children,
}: {
  meta: StageMeta
  products: LifecycleProduct[]
  note: string
  onDropHere: (stage: PLCStage) => void
  onAdd: (stage: PLCStage) => void
  onNoteChange: (stage: PLCStage, v: string) => void
  children: React.ReactNode
}) {
  const [over, setOver] = useState(false)

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault() // habilita o drop
        e.dataTransfer.dropEffect = 'move'
        if (!over) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        onDropHere(meta.key)
      }}
      className={`flex flex-col rounded-xl border bg-panel/60 transition ${
        over ? 'shadow-glow' : ''
      }`}
      style={{
        borderColor: over ? meta.hex : '#3a2f4f',
        backgroundColor: over ? `${meta.hex}12` : undefined,
      }}
    >
      {/* Cabecalho colorido do estagio */}
      <div
        className="flex items-center justify-between gap-2 rounded-t-xl border-b border-line/60 px-3 py-2.5"
        style={{ background: `${meta.hex}1f` }}
      >
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.hex }} />
          <span className="text-sm font-semibold text-cream">{meta.label}</span>
          <span className="rounded-full bg-line/50 px-2 py-0.5 text-[11px] text-muted">
            {products.length}
          </span>
        </div>
        <button
          onClick={() => onAdd(meta.key)}
          className="text-sm text-muted transition hover:text-goldsoft"
          title="Novo produto neste estágio"
        >
          + produto
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-2.5">
        {/* Caracteristicas de referencia */}
        <div className="flex flex-wrap gap-1">
          {meta.traits.map((t) => (
            <span
              key={t}
              className="rounded-full border px-2 py-0.5 text-[10px] text-cream/80"
              style={{ borderColor: `${meta.hex}55`, background: `${meta.hex}12` }}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="rounded-md border border-line/50 bg-ink/30 px-2 py-1.5 text-[11px] leading-relaxed text-muted">
          <span className="font-semibold text-cream/85">Foco:</span> {meta.focus}
        </div>

        {/* Produtos deste estagio */}
        <div className="flex min-h-[64px] flex-col gap-2">
          {children}
          {products.length === 0 && (
            <p className="px-2 py-4 text-center text-[11px] text-muted">
              Arraste um produto ou clique em “+ produto”.
            </p>
          )}
        </div>

        {/* Estrategia da fase */}
        <div className="mt-auto">
          <TextField
            label="Sua estratégia para esta fase"
            value={note}
            onChange={(v) => onNoteChange(meta.key, v)}
            placeholder="Como agir nesta fase…"
            textarea
            rows={3}
          />
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Leitura rapida (rodape) — frases automaticas a partir das contagens
// ---------------------------------------------------------------------------

function quickRead(counts: Record<PLCStage, number>): string[] {
  const total = counts.introducao + counts.crescimento + counts.maturidade + counts.declinio
  if (total === 0) return ['Adicione seus produtos e posicione cada um na curva do ciclo de vida.']

  const out: string[] = []
  const frac = (n: number) => n / total

  // Concentracao em maturidade -> risco de estagnacao.
  if (counts.maturidade >= 2 && frac(counts.maturidade) >= 0.4) {
    out.push(
      'Carteira concentrada em maturidade — priorize inovação e novos produtos para não estagnar quando as vendas caírem.',
    )
  }
  // Muitos em introducao -> atencao ao caixa.
  if (counts.introducao >= 2) {
    out.push(
      'Vários produtos em introdução — atenção ao caixa, pois o lucro ainda é baixo ou negativo nesta fase.',
    )
  }
  // Crescimento em destaque -> escalar.
  if (counts.crescimento >= 2 && frac(counts.crescimento) >= 0.4) {
    out.push(
      'Boa fase de crescimento — invista agora para maximizar a participação de mercado enquanto a demanda sobe.',
    )
  }
  // Declinio presente -> decidir.
  if (counts.declinio >= 1) {
    out.push(
      counts.declinio >= 2
        ? 'Muitos produtos em declínio — decida rápido entre colher (cortar custos) ou reinventar/relançar.'
        : 'Há produto em declínio — decida entre colher (reduzir custos) ou reinventar/relançar.',
    )
  }

  // Fallback: destaca o estagio predominante.
  if (out.length === 0) {
    const top = STAGES.reduce((a, b) => (counts[b.key] > counts[a.key] ? b : a))
    out.push(`Carteira concentrada em ${top.label.toLowerCase()} — ${top.focus.toLowerCase()}`)
  }

  return out.slice(0, 2)
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function ProductLifecycle() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [lc, setLc] = useState<Lifecycle>({
    products: [],
    notes: { introducao: '', crescimento: '', maturidade: '', declinio: '' },
  })
  const dragIdRef = useRef<string | null>(null)

  // Clona o lifecycle do workspace ao carregar/atualizar.
  useEffect(() => {
    if (workspace) setLc(cloneLc(workspace.lifecycle))
  }, [workspace])

  // dirty = diferenca com o estado persistido.
  const dirty = useMemo(() => {
    if (!workspace) return false
    return JSON.stringify(lc) !== JSON.stringify(workspace.lifecycle)
  }, [lc, workspace])

  // Contagem por estagio.
  const counts = useMemo(() => {
    const c: Record<PLCStage, number> = {
      introducao: 0,
      crescimento: 0,
      maturidade: 0,
      declinio: 0,
    }
    for (const p of lc.products) c[p.stage]++
    return c
  }, [lc.products])

  const sentences = useMemo(() => quickRead(counts), [counts])

  // --- Mutacoes --------------------------------------------------------------

  function moveToStage(id: string, stage: PLCStage) {
    setLc((s) => ({
      ...s,
      products: s.products.map((p) => (p.id === id ? { ...p, stage } : p)),
    }))
  }

  function handleDrop(stage: PLCStage) {
    const id = dragIdRef.current
    if (id) moveToStage(id, stage)
    dragIdRef.current = null
  }

  function addProduct(stage: PLCStage) {
    const novo: LifecycleProduct = { id: uid(), name: 'Novo produto', stage, note: '' }
    setLc((s) => ({ ...s, products: [...s.products, novo] }))
  }

  function renameProduct(id: string, name: string) {
    setLc((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, name } : p)) }))
  }

  function noteProduct(id: string, note: string) {
    setLc((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, note } : p)) }))
  }

  function removeProduct(id: string) {
    setLc((s) => ({ ...s, products: s.products.filter((p) => p.id !== id) }))
  }

  function setStageNote(stage: PLCStage, v: string) {
    setLc((s) => ({ ...s, notes: { ...s.notes, [stage]: v } }))
  }

  // --- Estados de carregamento -----------------------------------------------

  if (loading) return <LoadingBlock label="Carregando ciclo de vida…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  // --- Render ---------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 fade-in">
      <SectionHeader
        title="Ciclo de Vida do Produto"
        subtitle="Onde cada produto está na curva — da introdução ao declínio — e o que fazer em cada fase"
        right={
          <button className="btn-gold" onClick={() => addProduct('introducao')}>
            + Produto
          </button>
        }
      />

      {/* Curva do ciclo de vida (peca central) */}
      <LifecycleChart products={lc.products} />

      {/* Quadro por estagio (4 colunas -> 1/2 no mobile) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((meta) => {
          const list = lc.products.filter((p) => p.stage === meta.key)
          return (
            <StageColumn
              key={meta.key}
              meta={meta}
              products={list}
              note={lc.notes[meta.key]}
              onDropHere={handleDrop}
              onAdd={addProduct}
              onNoteChange={setStageNote}
            >
              {list.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  hex={meta.hex}
                  onDragStart={(id) => (dragIdRef.current = id)}
                  onRename={renameProduct}
                  onNote={noteProduct}
                  onRemove={removeProduct}
                />
              ))}
            </StageColumn>
          )
        })}
      </div>

      {/* Leitura rapida */}
      <Card className="card-pad flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-serif text-lg font-semibold text-cream">Leitura rápida</h3>
          <div className="flex flex-wrap gap-1.5">
            {STAGES.map((s) => (
              <Pill key={s.key} tone={s.tone}>
                {s.label}: {counts[s.key]}
              </Pill>
            ))}
          </div>
        </div>
        <ul className="flex flex-col gap-2">
          {sentences.map((t, i) => (
            <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-cream/90">
              <span className="mt-0.5 text-gold">◆</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Barra de salvar */}
      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('lifecycle', lc)} />
    </div>
  )
}
