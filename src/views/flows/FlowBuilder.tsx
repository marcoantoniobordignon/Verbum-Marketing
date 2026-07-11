// ===========================================================================
// Funis & Fluxos — construtor visual (organograma de estrategias).
// Editor de nos + setas em SVG puro: arrasta nos, conecta pela alca, edita
// no painel lateral e persiste em workspace.flows. Sem libs externas.
// ===========================================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useWorkspace } from '../../lib/workspace'
import type { Flow, FlowEdge, FlowKind, FlowNode, FlowNodeType } from '../../types'
import { Card, SectionHeader, Pill, LoadingBlock, ErrorBlock } from '../../components/ui'
import { TextField, SaveBar } from '../../components/editable'

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

// Gera id sem dependencias externas.
function uid(): string {
  const fromCrypto = typeof crypto !== 'undefined' ? crypto.randomUUID?.() : undefined
  return fromCrypto ?? String(Date.now() + Math.random())
}

// Dimensoes fixas do cartao de no (usadas nos calculos das setas).
const NODE_W = 176
const NODE_H = 68

// ---------------------------------------------------------------------------
// Mapa tipo -> {emoji, label, cor}. As cores sao os hex da paleta liturgica
// (SVG e destaques dinamicos precisam de valor concreto, nao classe Tailwind).
// ---------------------------------------------------------------------------

interface TypeMeta {
  emoji: string
  label: string
  color: string
}

const TYPE_META: Record<FlowNodeType, TypeMeta> = {
  trafego: { emoji: '📣', label: 'Tráfego', color: '#5b3d8c' }, // royal
  lp: { emoji: '📄', label: 'Landing Page', color: '#d4af37' }, // gold
  lead: { emoji: '🎯', label: 'Captura de Lead', color: '#6b8f71' }, // sage
  email: { emoji: '✉️', label: 'E-mail', color: '#7c2d4a' }, // wine
  vendas: { emoji: '🛍️', label: 'Página de Vendas', color: '#d4af37' }, // gold
  checkout: { emoji: '💳', label: 'Checkout', color: '#6b8f71' }, // sage
  upsell: { emoji: '⬆️', label: 'Upsell', color: '#e8cf7d' }, // goldsoft
  remarketing: { emoji: '🔁', label: 'Remarketing', color: '#c96b7f' }, // rose
  conteudo: { emoji: '📚', label: 'Conteúdo', color: '#5b3d8c' }, // royal
  decisao: { emoji: '🔀', label: 'Decisão', color: '#d4af37' }, // gold
  obrigado: { emoji: '🙏', label: 'Obrigado', color: '#6b8f71' }, // sage
  custom: { emoji: '✨', label: 'Personalizado', color: '#a99fbc' }, // muted
}

const TYPE_ORDER: FlowNodeType[] = [
  'trafego',
  'conteudo',
  'lp',
  'lead',
  'email',
  'vendas',
  'checkout',
  'upsell',
  'remarketing',
  'decisao',
  'obrigado',
  'custom',
]

const KIND_META: Record<FlowKind, { label: string; emoji: string }> = {
  funil: { label: 'Funil', emoji: '🫙' },
  lancamento: { label: 'Lançamento', emoji: '🚀' },
  remarketing: { label: 'Remarketing', emoji: '🔁' },
  outro: { label: 'Outro', emoji: '✦' },
}
const KINDS: FlowKind[] = ['funil', 'lancamento', 'remarketing', 'outro']

// ---------------------------------------------------------------------------
// Templates prontos: preenchem o fluxo ativo com nos/edges em grade de ~240px.
// ---------------------------------------------------------------------------

const GX = 240 // espacamento horizontal
const GY = 150 // espacamento vertical

// Helper para montar template: cria nos e liga em cadeia (por indice).
function makeTemplate(
  specs: { type: FlowNodeType; label?: string; col: number; row: number }[],
  links: { from: number; to: number; label?: string }[],
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const nodes: FlowNode[] = specs.map((s) => ({
    id: uid(),
    type: s.type,
    label: s.label ?? TYPE_META[s.type].label,
    x: 40 + s.col * GX,
    y: 40 + s.row * GY,
  }))
  const edges: FlowEdge[] = links.map((l) => ({
    id: uid(),
    from: nodes[l.from].id,
    to: nodes[l.to].id,
    label: l.label,
  }))
  return { nodes, edges }
}

type TemplateBuilder = () => { nodes: FlowNode[]; edges: FlowEdge[] }

const TEMPLATES: { key: string; label: string; emoji: string; build: TemplateBuilder }[] = [
  {
    key: 'funil',
    label: 'Funil de vendas',
    emoji: '🫙',
    build: () =>
      makeTemplate(
        [
          { type: 'trafego', label: 'Anúncio', col: 0, row: 0 },
          { type: 'lp', label: 'Landing Page', col: 1, row: 0 },
          { type: 'lead', label: 'Captura de Lead', col: 2, row: 0 },
          { type: 'vendas', label: 'Página de Vendas', col: 3, row: 0 },
          { type: 'checkout', label: 'Checkout', col: 4, row: 0 },
          { type: 'upsell', label: 'Upsell', col: 5, row: 0 },
          { type: 'obrigado', label: 'Obrigado', col: 5, row: 1 },
        ],
        [
          { from: 0, to: 1 },
          { from: 1, to: 2 },
          { from: 2, to: 3 },
          { from: 3, to: 4, label: 'comprou' },
          { from: 4, to: 5, label: 'oferta extra' },
          { from: 5, to: 6 },
        ],
      ),
  },
  {
    key: 'lancamento',
    label: 'Lançamento',
    emoji: '🚀',
    build: () =>
      makeTemplate(
        [
          { type: 'trafego', label: 'Tráfego', col: 0, row: 0 },
          { type: 'lead', label: 'Inscrição na lista', col: 1, row: 0 },
          { type: 'conteudo', label: 'Aula 1', col: 2, row: 0 },
          { type: 'conteudo', label: 'Aula 2', col: 3, row: 0 },
          { type: 'conteudo', label: 'Aula 3', col: 4, row: 0 },
          { type: 'email', label: 'E-mails de aquecimento', col: 2, row: 1 },
          { type: 'vendas', label: 'Abertura de Carrinho', col: 5, row: 0 },
          { type: 'checkout', label: 'Checkout', col: 6, row: 0 },
        ],
        [
          { from: 0, to: 1 },
          { from: 1, to: 2 },
          { from: 2, to: 3 },
          { from: 3, to: 4 },
          { from: 1, to: 5, label: 'nutrição' },
          { from: 4, to: 6, label: 'carrinho aberto' },
          { from: 6, to: 7, label: 'comprou' },
        ],
      ),
  },
  {
    key: 'remarketing',
    label: 'Remarketing',
    emoji: '🔁',
    build: () =>
      makeTemplate(
        [
          { type: 'trafego', label: 'Visitante', col: 0, row: 0 },
          { type: 'decisao', label: 'Comprou?', col: 1, row: 0 },
          { type: 'checkout', label: 'Cliente', col: 2, row: 0 },
          { type: 'remarketing', label: 'Retargeting Ads', col: 2, row: 1 },
          { type: 'email', label: 'E-mail de recuperação', col: 3, row: 1 },
          { type: 'vendas', label: 'Oferta de volta', col: 4, row: 1 },
        ],
        [
          { from: 0, to: 1 },
          { from: 1, to: 2, label: 'sim' },
          { from: 1, to: 3, label: 'não' },
          { from: 3, to: 4 },
          { from: 4, to: 5 },
          { from: 5, to: 2, label: 'converteu' },
        ],
      ),
  },
]

// ---------------------------------------------------------------------------
// Geometria das setas: calcula pontos de saida/entrada e a curva bezier.
// ---------------------------------------------------------------------------

interface EdgeGeom {
  sx: number
  sy: number
  tx: number
  ty: number
  path: string
  mx: number // ponto medio (para o label)
  my: number
}

function edgeGeometry(from: FlowNode, to: FlowNode): EdgeGeom {
  // Saida pela borda direita do no de origem; entrada pela esquerda do destino.
  const sx = from.x + NODE_W
  const sy = from.y + NODE_H / 2
  const tx = to.x
  const ty = to.y + NODE_H / 2
  // Controle horizontal proporcional a distancia (curva suave estilo fluxo).
  const dx = Math.max(40, Math.abs(tx - sx) * 0.5)
  const c1x = sx + dx
  const c2x = tx - dx
  const path = `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ty}, ${tx} ${ty}`
  // Ponto medio aproximado da bezier (t = 0.5).
  const mx = (sx + 3 * c1x + 3 * c2x + tx) / 8
  const my = (sy + 3 * sy + 3 * ty + ty) / 8
  return { sx, sy, tx, ty, path, mx, my }
}

// ---------------------------------------------------------------------------
// Visão Funil: interpolação de cor e ordenação linear dos nós.
// ---------------------------------------------------------------------------

// Interpola dois hex (#rrggbb) por t∈[0,1]. Usado no degradê gold→sage.
function hexLerp(a: string, b: string, t: number): string {
  const pa = a.replace('#', '')
  const pb = b.replace('#', '')
  const ar = parseInt(pa.slice(0, 2), 16)
  const ag = parseInt(pa.slice(2, 4), 16)
  const ab = parseInt(pa.slice(4, 6), 16)
  const br = parseInt(pb.slice(0, 2), 16)
  const bg = parseInt(pb.slice(2, 4), 16)
  const bb = parseInt(pb.slice(4, 6), 16)
  const k = Math.max(0, Math.min(1, t))
  const r = Math.round(ar + (br - ar) * k)
  const g = Math.round(ag + (bg - ag) * k)
  const bl = Math.round(ab + (bb - ab) * k)
  const hx = (n: number) => n.toString(16).padStart(2, '0')
  return `#${hx(r)}${hx(g)}${hx(bl)}`
}

interface FunnelChainItem {
  node: FlowNode
  // Rótulo da aresta que leva a ESTE nó (vindo do anterior na cadeia).
  inLabel?: string
}

interface FunnelBranch {
  node: FlowNode
  // Rótulo da aresta que origina esta ramificação.
  edgeLabel?: string
}

interface FunnelOrder {
  chain: FunnelChainItem[]
  branches: FunnelBranch[]
}

// Deriva a cadeia principal do funil seguindo sempre a 1ª aresta de saída,
// a partir do primeiro nó de entrada (sem arestas chegando). O restante vira
// ramificação (com o rótulo da aresta que o origina, quando houver).
function buildFunnelOrder(nodes: FlowNode[], edges: FlowEdge[]): FunnelOrder {
  if (nodes.length === 0) return { chain: [], branches: [] }

  const byId = new Map<string, FlowNode>()
  nodes.forEach((n) => byId.set(n.id, n))

  // Índice de origem -> arestas de saída, na ordem original (menor índice 1º).
  const outByFrom = new Map<string, FlowEdge[]>()
  edges.forEach((e) => {
    const arr = outByFrom.get(e.from) ?? []
    arr.push(e)
    outByFrom.set(e.from, arr)
  })

  const hasIncoming = new Set(edges.map((e) => e.to))
  // Nó(s) de entrada: sem arestas chegando. Fallback: primeiro nó da lista.
  const entries = nodes.filter((n) => !hasIncoming.has(n.id))
  const start = entries[0] ?? nodes[0]

  const chain: FunnelChainItem[] = []
  const visited = new Set<string>()
  let current: FlowNode | undefined = start
  let inLabel: string | undefined = undefined
  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    chain.push({ node: current, inLabel })
    // Segue a primeira aresta de saída para um nó ainda não visitado.
    const outs = outByFrom.get(current.id) ?? []
    const next = outs.find((e) => byId.has(e.to) && !visited.has(e.to))
    if (!next) break
    inLabel = next.label
    current = byId.get(next.to)
  }

  // Ramificações: nós fora da cadeia. Tenta achar a aresta que os origina.
  const branches: FunnelBranch[] = nodes
    .filter((n) => !visited.has(n.id))
    .map((n) => {
      const edge = edges.find((e) => e.to === n.id)
      return { node: n, edgeLabel: edge?.label }
    })

  return { chain, branches }
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------

export default function FlowBuilder() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [flows, setFlows] = useState<Flow[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  // Modo de visualização: 'editor' (canvas editável) ou 'funil' (leitura).
  const [view, setView] = useState<'editor' | 'funil'>('editor')
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  // No de origem quando estamos "ligando" (modo conexao por clique — fallback).
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  // Posicao do cursor durante o arraste de conexao (para desenhar a linha-guia).
  const [pendingPos, setPendingPos] = useState<{ x: number; y: number } | null>(null)

  const canvasRef = useRef<HTMLDivElement | null>(null)
  // Guarda o estado do drag atual (ref para nao re-renderizar por movimento).
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null)
  // Estado do arraste de conexao (origem + se houve movimento de fato).
  const connectDragRef = useRef<{ fromId: string; moved: boolean } | null>(null)

  // Clona os flows do workspace ao carregar/atualizar.
  useEffect(() => {
    if (workspace) {
      const cloned = structuredClone(workspace.flows)
      setFlows(cloned)
      setActiveId((prev) => prev ?? cloned[0]?.id ?? null)
    }
  }, [workspace])

  const dirty = useMemo(() => {
    if (!workspace) return false
    return JSON.stringify(flows) !== JSON.stringify(workspace.flows)
  }, [flows, workspace])

  const active = useMemo(
    () => flows.find((f) => f.id === activeId) ?? null,
    [flows, activeId],
  )

  // Mapa id->no para lookup rapido das arestas.
  const nodeMap = useMemo(() => {
    const m = new Map<string, FlowNode>()
    active?.nodes.forEach((n) => m.set(n.id, n))
    return m
  }, [active])

  // Ordenação linear do funil (cadeia + ramificações), memoizada.
  const funnel = useMemo(
    () => buildFunnelOrder(active?.nodes ?? [], active?.edges ?? []),
    [active],
  )

  const selNode = active?.nodes.find((n) => n.id === selectedNode) ?? null

  // ----- Mutadores do fluxo ativo -----------------------------------------

  const patchActive = useCallback(
    (patch: (f: Flow) => Flow) => {
      setFlows((prev) => prev.map((f) => (f.id === activeId ? patch(f) : f)))
    },
    [activeId],
  )

  const updateNode = useCallback(
    (id: string, patch: Partial<FlowNode>) => {
      patchActive((f) => ({
        ...f,
        nodes: f.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }))
    },
    [patchActive],
  )

  const removeNode = useCallback(
    (id: string) => {
      patchActive((f) => ({
        ...f,
        nodes: f.nodes.filter((n) => n.id !== id),
        edges: f.edges.filter((e) => e.from !== id && e.to !== id),
      }))
      setSelectedNode((s) => (s === id ? null : s))
      setConnectFrom((c) => (c === id ? null : c))
    },
    [patchActive],
  )

  const addNode = useCallback(
    (type: FlowNodeType) => {
      const id = uid()
      patchActive((f) => {
        // Posiciona em cascata para nao empilhar exatamente no mesmo ponto.
        const count = f.nodes.length
        const node: FlowNode = {
          id,
          type,
          label: TYPE_META[type].label,
          x: 40 + (count % 6) * 40,
          y: 40 + (count % 6) * 40,
        }
        return { ...f, nodes: [...f.nodes, node] }
      })
      setSelectedNode(id)
      setConnectFrom(null)
    },
    [patchActive],
  )

  const addEdge = useCallback(
    (from: string, to: string) => {
      if (from === to) return // evita auto-loop
      patchActive((f) => {
        const exists = f.edges.some((e) => e.from === from && e.to === to)
        if (exists) return f // evita duplicata
        return { ...f, edges: [...f.edges, { id: uid(), from, to }] }
      })
    },
    [patchActive],
  )

  const removeEdge = useCallback(
    (id: string) => {
      patchActive((f) => ({ ...f, edges: f.edges.filter((e) => e.id !== id) }))
    },
    [patchActive],
  )

  const updateEdge = useCallback(
    (id: string, patch: Partial<FlowEdge>) => {
      patchActive((f) => ({
        ...f,
        edges: f.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }))
    },
    [patchActive],
  )

  // ----- Gestao de fluxos --------------------------------------------------

  const createFlow = useCallback(() => {
    const name = window.prompt('Nome do novo fluxo:', 'Novo fluxo')
    if (name == null) return
    const kindInput = window
      .prompt('Tipo (funil / lancamento / remarketing / outro):', 'funil')
      ?.trim()
      .toLowerCase()
    const kind: FlowKind = (KINDS as string[]).includes(kindInput ?? '')
      ? (kindInput as FlowKind)
      : 'funil'
    const flow: Flow = { id: uid(), name: name.trim() || 'Novo fluxo', kind, nodes: [], edges: [] }
    setFlows((prev) => [...prev, flow])
    setActiveId(flow.id)
    setSelectedNode(null)
    setConnectFrom(null)
  }, [])

  const deleteFlow = useCallback(() => {
    if (!active) return
    if (!window.confirm(`Excluir o fluxo "${active.name}"? Esta ação não pode ser desfeita.`)) return
    setFlows((prev) => {
      const next = prev.filter((f) => f.id !== active.id)
      setActiveId(next[0]?.id ?? null)
      return next
    })
    setSelectedNode(null)
    setConnectFrom(null)
  }, [active])

  const applyTemplate = useCallback(
    (build: TemplateBuilder) => {
      if (!active) return
      if (
        active.nodes.length > 0 &&
        !window.confirm('Isto substitui os nós atuais deste fluxo pelo modelo. Continuar?')
      )
        return
      const { nodes, edges } = build()
      patchActive((f) => ({ ...f, nodes, edges }))
      setSelectedNode(null)
      setConnectFrom(null)
    },
    [active, patchActive],
  )

  // ----- Drag dos nos (listeners de window durante o arrasto) --------------

  const onNodeMouseDown = useCallback(
    (e: React.MouseEvent, node: FlowNode) => {
      // Nao inicia drag ao clicar em botoes/alcas (eles chamam stopPropagation).
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      // Ponto do mouse relativo ao conteudo do canvas (considerando scroll).
      const px = e.clientX - rect.left + canvas.scrollLeft
      const py = e.clientY - rect.top + canvas.scrollTop
      dragRef.current = { id: node.id, offsetX: px - node.x, offsetY: py - node.y }
      setSelectedNode(node.id)

      const onMove = (ev: MouseEvent) => {
        const d = dragRef.current
        const c = canvasRef.current
        if (!d || !c) return
        const r = c.getBoundingClientRect()
        const mx = ev.clientX - r.left + c.scrollLeft
        const my = ev.clientY - r.top + c.scrollTop
        const nx = Math.max(0, mx - d.offsetX)
        const ny = Math.max(0, my - d.offsetY)
        updateNode(d.id, { x: nx, y: ny }) // atualiza so o no arrastado
      }
      const onUp = () => {
        dragRef.current = null
        window.removeEventListener('mousemove', onMove)
        window.removeEventListener('mouseup', onUp)
      }
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onUp)
    },
    [updateNode],
  )

  // Clique num no: seleciona ou, se em modo conexao, cria a aresta.
  const onNodeClick = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation()
      if (connectFrom && connectFrom !== id) {
        addEdge(connectFrom, id)
        setConnectFrom(null)
        setSelectedNode(id)
        return
      }
      setSelectedNode(id)
    },
    [connectFrom, addEdge],
  )

  // Alca de saida: arraste ate outro no para conectar (segurando o mouse).
  // Um clique simples (sem arrastar) ativa o modo conexao como fallback.
  const onHandleMouseDown = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation()
      e.preventDefault()
      const canvas = canvasRef.current
      if (!canvas) return
      connectDragRef.current = { fromId: id, moved: false }
      setSelectedNode(id)

      const onMove = (ev: MouseEvent) => {
        const c = canvasRef.current
        const cd = connectDragRef.current
        if (!c || !cd) return
        cd.moved = true
        const r = c.getBoundingClientRect()
        setPendingPos({
          x: ev.clientX - r.left + c.scrollLeft,
          y: ev.clientY - r.top + c.scrollTop,
        })
      }
      const onUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMove)
        window.removeEventListener('mouseup', onUp)
        const cd = connectDragRef.current
        connectDragRef.current = null
        setPendingPos(null)
        const c = canvasRef.current
        if (!cd || !c) return
        if (cd.moved) {
          // Solta sobre um no de destino? faz o hit-test pelas caixas.
          const r = c.getBoundingClientRect()
          const x = ev.clientX - r.left + c.scrollLeft
          const y = ev.clientY - r.top + c.scrollTop
          const target = active?.nodes.find(
            (n) => x >= n.x && x <= n.x + NODE_W && y >= n.y && y <= n.y + NODE_H,
          )
          if (target && target.id !== cd.fromId) {
            addEdge(cd.fromId, target.id)
            setSelectedNode(target.id)
          }
          setConnectFrom(null)
        } else {
          // Clique simples na alca: liga/desliga o modo conexao (fallback).
          setConnectFrom((prev) => (prev === cd.fromId ? null : cd.fromId))
        }
      }
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onUp)
    },
    [active, addEdge],
  )

  // ----- Estados de carregamento -------------------------------------------

  if (loading || !workspace) return <LoadingBlock label="Carregando fluxos…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />

  // Tamanho do conteudo do canvas: cresce para caber os nos mais distantes.
  const contentW = Math.max(
    1200,
    ...(active?.nodes.map((n) => n.x + NODE_W + 80) ?? [0]),
  )
  const contentH = Math.max(
    520,
    ...(active?.nodes.map((n) => n.y + NODE_H + 80) ?? [0]),
  )

  return (
    <div className="fade-in space-y-6">
      {/* 1. Cabecalho */}
      <SectionHeader
        icon="🗺️"
        title="Funis & Fluxos"
        subtitle="Monte funis de venda, lançamentos e remarketing de forma visual"
        right={
          active ? (
            <Pill tone="gold">
              {KIND_META[active.kind].emoji} {KIND_META[active.kind].label}
            </Pill>
          ) : undefined
        }
      />

      {/* 2. Barra de fluxos: selecao, criar, renomear, kind, excluir */}
      <Card className="card-pad space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {flows.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                setActiveId(f.id)
                setSelectedNode(null)
                setConnectFrom(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
                f.id === activeId
                  ? 'border-gold/60 bg-gold/10 text-goldsoft'
                  : 'border-line bg-panel text-muted hover:border-gold/40 hover:text-cream'
              }`}
            >
              <span>{KIND_META[f.kind].emoji}</span>
              {f.name}
            </button>
          ))}
          <button onClick={createFlow} className="btn-ghost whitespace-nowrap px-3 py-1.5 text-sm">
            + Novo fluxo
          </button>
        </div>

        {active ? (
          <div className="flex flex-wrap items-end gap-3 border-t border-line/60 pt-4">
            <div className="min-w-[220px] flex-1">
              <TextField
                label="Nome do fluxo"
                value={active.name}
                onChange={(v) => patchActive((f) => ({ ...f, name: v }))}
                placeholder="Ex.: Funil do e-book"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-muted">Tipo</label>
              <select
                value={active.kind}
                onChange={(e) => patchActive((f) => ({ ...f, kind: e.target.value as FlowKind }))}
                className="rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60"
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_META[k].emoji} {KIND_META[k].label}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={deleteFlow}
              className="btn-ghost whitespace-nowrap border-rose/40 text-rose hover:text-rose"
            >
              🗑 Excluir fluxo
            </button>
          </div>
        ) : (
          <p className="border-t border-line/60 pt-4 text-sm text-muted">
            Nenhum fluxo ainda. Crie um com “+ Novo fluxo” para começar.
          </p>
        )}

        {/* Templates prontos */}
        {active && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line/60 pt-4">
            <span className="text-xs uppercase tracking-wider text-muted">Modelos:</span>
            {TEMPLATES.map((t) => (
              <button
                key={t.key}
                onClick={() => applyTemplate(t.build)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-cream transition hover:border-gold/50 hover:text-goldsoft"
              >
                <span>{t.emoji}</span>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </Card>

      {active && (
        <>
          {/* Toggle de visão: Editor ↔ Funil */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-lg border border-line">
              <button
                onClick={() => setView('editor')}
                className={`px-3 py-1.5 text-sm transition ${
                  view === 'editor'
                    ? 'bg-gold/15 text-goldsoft'
                    : 'bg-panel text-muted hover:text-cream'
                }`}
              >
                ✏️ Editor
              </button>
              <button
                onClick={() => setView('funil')}
                className={`border-l border-line px-3 py-1.5 text-sm transition ${
                  view === 'funil'
                    ? 'bg-gold/15 text-goldsoft'
                    : 'bg-panel text-muted hover:text-cream'
                }`}
              >
                🔻 Funil
              </button>
            </div>
          </div>

          {view === 'editor' && (
            <>
          {/* 3. Paleta de nos + legenda */}
          <Card className="card-pad space-y-3">
            <div className="flex flex-wrap gap-2">
              {TYPE_ORDER.map((t) => {
                const m = TYPE_META[t]
                return (
                  <button
                    key={t}
                    onClick={() => addNode(t)}
                    title={`Adicionar: ${m.label}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink/40 px-2.5 py-1.5 text-xs text-cream transition hover:border-gold/50"
                    style={{ borderLeft: `3px solid ${m.color}` }}
                  >
                    <span>{m.emoji}</span>
                    {m.label}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-muted">
              Arraste os nós para posicionar · <span className="text-goldsoft">arraste da alça ● (direita) até outro nó para conectar</span> · passe o mouse sobre um nó e clique em <span className="text-rose">✕</span> para excluí-lo · selecione um nó para editar no painel ao lado.
            </p>
          </Card>

          {/* 4. Canvas + painel lateral */}
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            {/* Canvas */}
            <Card className="overflow-hidden p-0">
              <div
                ref={canvasRef}
                onClick={() => {
                  // Clicar no vazio: limpa selecao / cancela conexao.
                  setSelectedNode(null)
                  setConnectFrom(null)
                }}
                className="relative overflow-auto"
                style={{
                  height: 560,
                  backgroundColor: '#1a1523',
                  // Grade sutil quadriculada na cor "line".
                  backgroundImage:
                    'linear-gradient(#3a2f4f 1px, transparent 1px), linear-gradient(90deg, #3a2f4f 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              >
                <div className="relative" style={{ width: contentW, height: contentH }}>
                  {/* Camada de setas (atras dos nos). */}
                  <svg
                    className="absolute inset-0"
                    width={contentW}
                    height={contentH}
                    style={{ pointerEvents: 'none' }}
                  >
                    <defs>
                      <marker
                        id="fb-arrow"
                        markerWidth="10"
                        markerHeight="10"
                        refX="8"
                        refY="3"
                        orient="auto"
                        markerUnits="strokeWidth"
                      >
                        <path d="M0,0 L8,3 L0,6 Z" fill="#a99fbc" />
                      </marker>
                      <marker
                        id="fb-arrow-gold"
                        markerWidth="10"
                        markerHeight="10"
                        refX="8"
                        refY="3"
                        orient="auto"
                        markerUnits="strokeWidth"
                      >
                        <path d="M0,0 L8,3 L0,6 Z" fill="#d4af37" />
                      </marker>
                    </defs>
                    {active.edges.map((edge) => {
                      const from = nodeMap.get(edge.from)
                      const to = nodeMap.get(edge.to)
                      if (!from || !to) return null
                      const g = edgeGeometry(from, to)
                      return (
                        <g key={edge.id}>
                          <path
                            d={g.path}
                            fill="none"
                            stroke="#a99fbc"
                            strokeWidth={2}
                            markerEnd="url(#fb-arrow)"
                          />
                          {/* Alvo invisivel mais grosso para facilitar o hover/clique. */}
                          <path
                            d={g.path}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={14}
                            style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              removeEdge(edge.id)
                            }}
                          >
                            <title>Clique para remover a conexão</title>
                          </path>
                          {/* Label da aresta (editavel via painel; aqui so exibe). */}
                          {edge.label && (
                            <g style={{ pointerEvents: 'none' }}>
                              <rect
                                x={g.mx - edge.label.length * 3.4 - 6}
                                y={g.my - 10}
                                width={edge.label.length * 6.8 + 12}
                                height={20}
                                rx={6}
                                fill="#241d31"
                                stroke="#3a2f4f"
                              />
                              <text
                                x={g.mx}
                                y={g.my + 4}
                                textAnchor="middle"
                                fontSize={11}
                                fill="#f5efe1"
                              >
                                {edge.label}
                              </text>
                            </g>
                          )}
                        </g>
                      )
                    })}

                    {/* Linha-guia durante o arraste de conexao. */}
                    {pendingPos && connectDragRef.current && (() => {
                      const from = nodeMap.get(connectDragRef.current.fromId)
                      if (!from) return null
                      const sx = from.x + NODE_W
                      const sy = from.y + NODE_H / 2
                      return (
                        <path
                          d={`M ${sx} ${sy} L ${pendingPos.x} ${pendingPos.y}`}
                          fill="none"
                          stroke="#d4af37"
                          strokeWidth={2}
                          strokeDasharray="6 4"
                          markerEnd="url(#fb-arrow-gold)"
                        />
                      )
                    })()}
                  </svg>

                  {/* Nos */}
                  {active.nodes.map((node) => {
                    const m = TYPE_META[node.type]
                    const isSel = node.id === selectedNode
                    const isConn = node.id === connectFrom
                    return (
                      <div
                        key={node.id}
                        onMouseDown={(e) => onNodeMouseDown(e, node)}
                        onClick={(e) => onNodeClick(e, node.id)}
                        className="group absolute select-none rounded-xl border bg-panel2 shadow-soft transition-shadow"
                        style={{
                          left: node.x,
                          top: node.y,
                          width: NODE_W,
                          minHeight: NODE_H,
                          cursor: 'grab',
                          borderColor: isSel ? '#d4af37' : isConn ? m.color : '#3a2f4f',
                          borderLeft: `4px solid ${m.color}`,
                          boxShadow: isSel
                            ? '0 0 0 2px rgba(212,175,55,0.5), 0 8px 30px rgba(0,0,0,0.35)'
                            : undefined,
                        }}
                      >
                        <div className="flex items-start gap-2 px-3 py-2.5">
                          <span className="text-lg leading-none">{m.emoji}</span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-cream">
                              {node.label || m.label}
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-muted">
                              {m.label}
                            </div>
                          </div>
                        </div>

                        {/* Botao excluir no (aparece no hover ou quando selecionado). */}
                        <button
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            removeNode(node.id)
                          }}
                          title="Excluir nó"
                          className={`absolute -right-2 -top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-panel text-[10px] leading-none text-muted transition hover:border-rose hover:bg-rose hover:text-cream ${
                            isSel ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          ✕
                        </button>

                        {/* Alca de entrada (visual, lado esquerdo). */}
                        <span
                          className="absolute h-2.5 w-2.5 rounded-full border border-ink"
                          style={{
                            left: -5,
                            top: NODE_H / 2 - 5,
                            backgroundColor: '#a99fbc',
                          }}
                        />
                        {/* Alca de saida: arraste ate outro no para conectar. */}
                        <button
                          onMouseDown={(e) => onHandleMouseDown(e, node.id)}
                          title="Arraste até outro nó para conectar"
                          className="absolute h-4 w-4 rounded-full border-2 transition hover:scale-125"
                          style={{
                            right: -8,
                            top: NODE_H / 2 - 8,
                            borderColor: '#1a1523',
                            backgroundColor: isConn ? '#d4af37' : m.color,
                            cursor: 'crosshair',
                          }}
                        />
                      </div>
                    )
                  })}

                  {active.nodes.length === 0 && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <p className="text-sm text-muted">
                        Adicione nós pela paleta acima ou aplique um modelo.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* Painel lateral: edicao do no selecionado */}
            <div className="space-y-4">
              {connectFrom && (
                <div className="rounded-xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs text-goldsoft">
                  🔗 Modo conexão ativo — clique no nó de destino. (clique no vazio para cancelar)
                </div>
              )}

              {selNode ? (
                <Card className="card-pad space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-lg text-cream">Editar nó</h3>
                    <button
                      onClick={() => removeNode(selNode.id)}
                      className="text-xs text-muted transition hover:text-rose"
                      title="Excluir nó"
                    >
                      🗑 Excluir
                    </button>
                  </div>

                  <TextField
                    label="Rótulo"
                    value={selNode.label}
                    onChange={(v) => updateNode(selNode.id, { label: v })}
                    placeholder="Nome do nó"
                  />

                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                      Tipo
                    </label>
                    <select
                      value={selNode.type}
                      onChange={(e) =>
                        updateNode(selNode.id, { type: e.target.value as FlowNodeType })
                      }
                      className="w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60"
                    >
                      {TYPE_ORDER.map((t) => (
                        <option key={t} value={t}>
                          {TYPE_META[t].emoji} {TYPE_META[t].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <TextField
                    label="Anotação (opcional)"
                    value={selNode.note ?? ''}
                    onChange={(v) => updateNode(selNode.id, { note: v || undefined })}
                    placeholder="Detalhes deste passo…"
                    textarea
                    rows={2}
                  />

                  <button
                    onClick={() => setConnectFrom(selNode.id)}
                    className="btn-ghost w-full text-sm"
                  >
                    🔗 Conectar a partir deste nó
                  </button>

                  {/* Conexoes que saem deste no (com remover). */}
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                      Conexões de saída
                    </label>
                    {active.edges.filter((e) => e.from === selNode.id).length === 0 ? (
                      <p className="text-xs text-muted">Nenhuma conexão saindo deste nó.</p>
                    ) : (
                      <ul className="space-y-2">
                        {active.edges
                          .filter((e) => e.from === selNode.id)
                          .map((e) => {
                            const to = nodeMap.get(e.to)
                            return (
                              <li
                                key={e.id}
                                className="rounded-lg border border-line bg-ink/40 px-2.5 py-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs text-cream">
                                    → {to?.label ?? '?'}
                                  </span>
                                  <button
                                    onClick={() => removeEdge(e.id)}
                                    className="text-muted transition hover:text-rose"
                                    title="Remover conexão"
                                  >
                                    ✕
                                  </button>
                                </div>
                                <input
                                  className="mt-1.5 w-full rounded-md border border-line bg-transparent px-2 py-1 text-xs text-cream outline-none focus:border-gold/60"
                                  value={e.label ?? ''}
                                  placeholder="Rótulo (ex.: comprou)"
                                  onChange={(ev) =>
                                    updateEdge(e.id, { label: ev.target.value || undefined })
                                  }
                                />
                              </li>
                            )
                          })}
                      </ul>
                    )}
                  </div>
                </Card>
              ) : (
                <Card className="card-pad text-sm text-muted">
                  Selecione um nó no canvas para editar seu rótulo, tipo e conexões. Ou adicione um
                  novo nó pela paleta.
                </Card>
              )}

              {/* Resumo rapido do fluxo ativo */}
              <Card className="card-pad text-xs text-muted">
                <div className="flex items-center justify-between">
                  <span>Nós</span>
                  <span className="text-cream">{active.nodes.length}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span>Conexões</span>
                  <span className="text-cream">{active.edges.length}</span>
                </div>
              </Card>
            </div>
          </div>
            </>
          )}

          {view === 'funil' && <FunnelView flow={active} funnel={funnel} />}
        </>
      )}

      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('flows', flows)} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Visão Funil (somente leitura) — trapézios afunilando com degradê gold→sage,
// no mesmo estilo do funil da aba de Tráfego Pago.
// ---------------------------------------------------------------------------

const GOLD = '#d4af37'
const SAGE = '#6b8f71'

function FunnelView({ flow, funnel }: { flow: Flow; funnel: FunnelOrder }) {
  const { chain, branches } = funnel

  // Cabeçalho comum a todos os estados.
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h3 className="font-serif text-xl text-cream">{flow.name}</h3>
        <Pill tone="gold">
          {KIND_META[flow.kind].emoji} {KIND_META[flow.kind].label}
        </Pill>
      </div>
      <p className="text-xs text-muted">
        Visão de funil (somente leitura) — edite no modo Editor.
      </p>
    </div>
  )

  if (chain.length === 0) {
    return (
      <Card className="card-pad space-y-4">
        {header}
        <p className="rounded-xl border border-line/60 bg-ink/40 px-4 py-6 text-center text-sm text-muted">
          Este fluxo ainda não tem nós. Adicione nós no modo Editor para visualizar o funil.
        </p>
      </Card>
    )
  }

  // --- Geometria do funil (SVG trapezoidal) --------------------------------
  const n = chain.length
  const maxW = 620 // largura do topo
  const minW = 180 // largura da base
  const bandH = 74 // altura de cada banda
  const gap = 26 // vão entre bandas (onde vão os conectores/rótulos)
  const cx = 350 // centro horizontal
  const padTop = 12

  // Largura da banda i (topo). base da banda i = topo da banda i+1.
  const widthAt = (i: number) => (n === 1 ? maxW : maxW - (maxW - minW) * (i / (n - 1)))
  const topW = (i: number) => widthAt(i)
  const botW = (i: number) => (i + 1 < n ? widthAt(i + 1) : Math.max(minW * 0.55, minW - 60))

  const bandTopY = (i: number) => padTop + i * (bandH + gap)
  const svgH = padTop + n * bandH + (n - 1) * gap + padTop
  const svgW = 700

  return (
    <Card className="card-pad space-y-4">
      {header}

      <div className="rounded-xl bg-ink/40 p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} width="100%" role="img">
          <defs>
            {chain.map((_, i) => {
              // Cor da banda: interpola gold→sage ao longo da cadeia.
              const t0 = n === 1 ? 0 : i / (n - 1)
              const base = hexLerp(GOLD, SAGE, t0)
              const light = hexLerp('#ffffff', base, 0.55) // topo mais claro
              return (
                <linearGradient key={i} id={`fn-grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={light} />
                  <stop offset="100%" stopColor={base} />
                </linearGradient>
              )
            })}
          </defs>

          {chain.map((item, i) => {
            const tw = topW(i)
            const bw = botW(i)
            const ty = bandTopY(i)
            const by = ty + bandH
            const tl = cx - tw / 2
            const tr = cx + tw / 2
            const bl = cx - bw / 2
            const br = cx + bw / 2
            const meta = TYPE_META[item.node.type]

            return (
              <g key={item.node.id}>
                {/* Trapézio da banda */}
                <path
                  d={`M ${tl} ${ty} L ${tr} ${ty} L ${br} ${by} L ${bl} ${by} Z`}
                  fill={`url(#fn-grad-${i})`}
                  stroke="#241d31"
                  strokeWidth={1}
                />
                {/* Emoji + rótulo do nó (texto escuro) */}
                <text
                  x={cx - tw / 2 + 20}
                  y={ty + bandH / 2 - 4}
                  fontSize={22}
                  dominantBaseline="middle"
                >
                  {meta.emoji}
                </text>
                <text
                  x={cx - tw / 2 + 50}
                  y={ty + bandH / 2 - 6}
                  fontSize={15}
                  fontWeight={600}
                  fill="#1a1523"
                  dominantBaseline="middle"
                >
                  {item.node.label || meta.label}
                </text>
                <text
                  x={cx - tw / 2 + 50}
                  y={ty + bandH / 2 + 13}
                  fontSize={10}
                  fill="#1a1523"
                  opacity={0.7}
                  dominantBaseline="middle"
                  style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}
                >
                  {meta.label}
                </text>

                {/* Conector tracejado ligando a base desta banda ao topo da próxima */}
                {i + 1 < n && (
                  <>
                    <line
                      x1={bl}
                      y1={by}
                      x2={cx - topW(i + 1) / 2}
                      y2={bandTopY(i + 1)}
                      stroke="#3a2f4f"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                    <line
                      x1={br}
                      y1={by}
                      x2={cx + topW(i + 1) / 2}
                      y2={bandTopY(i + 1)}
                      stroke="#3a2f4f"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                    {/* Rótulo da aresta entre as bandas, se houver */}
                    {chain[i + 1].inLabel && (
                      <text
                        x={cx}
                        y={by + gap / 2 + 3}
                        textAnchor="middle"
                        fontSize={11}
                        fill="#a99fbc"
                      >
                        {chain[i + 1].inLabel}
                      </text>
                    )}
                  </>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      {/* Ramificações / outros caminhos */}
      {branches.length > 0 && (
        <div className="space-y-2 border-t border-line/60 pt-4">
          <span className="text-xs uppercase tracking-wider text-muted">
            Outros caminhos / ramificações
          </span>
          <div className="flex flex-wrap gap-2">
            {branches.map((b) => {
              const meta = TYPE_META[b.node.type]
              return (
                <div
                  key={b.node.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink/40 px-3 py-2 text-sm"
                  style={{ borderLeft: `3px solid ${meta.color}` }}
                >
                  <span>{meta.emoji}</span>
                  <span className="text-cream">{b.node.label || meta.label}</span>
                  {b.edgeLabel && (
                    <span className="rounded-full bg-panel px-2 py-0.5 text-[10px] text-goldsoft">
                      {b.edgeLabel}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}
