// ===========================================================================
// Esteira & Ecossistema de Produtos (aba de Expansão) do dashboard do Verbum.
//
// Duas peças-destaque, alimentadas pelos mesmos dados (workspace.productLadder):
//  1. ESTEIRA (value ladder): uma escada que sobe da esquerda para a direita —
//     Isca (grátis) → Entrada → Principal → Premium. Cada degrau mais alto e
//     mais à direita entrega mais e custa mais. Abaixo, faixa de complementares
//     (cross-sell) e um painel de leitura automática (✓/⚠) gerado dos dados.
//  2. ECOSSISTEMA (mapa SVG): o núcleo (core) em destaque, o fluxo de ascensão
//     em sequência com setas e os complementares como satélites ligados ao core.
//
// Editor de produtos ao final; SaveBar persiste em workspace.productLadder.
// ===========================================================================
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LadderRung, LadderTier } from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { Card, ErrorBlock, LoadingBlock, Pill, SectionHeader } from '../../components/ui'
import { NumberField, SaveBar, TextField, FieldLabel } from '../../components/editable'

// ----- Cores (espelham os tokens Tailwind, para uso no SVG) ----------------
const GOLD = '#d4af37'
const GOLDSOFT = '#e8cf7d'
const ROYAL = '#5b3d8c'
const SAGE = '#6b8f71'
const ROSE = '#c96b7f'
const WINE = '#7c2d4a'
const MUTED = '#a99fbc'
const LINE = '#3a2f4f'
const CREAM = '#f5efe1'

// ----- Metadados de tier ----------------------------------------------------
// Ordem/valor na escada principal: isca=0 → entrada=1 → core=2 → premium=3.
// 'complementar' fica FORA da escada (reforça o núcleo, não sobe o ticket).
type PillTone = 'default' | 'gold' | 'sage' | 'rose' | 'royal'

interface TierMeta {
  order: number
  label: string // rótulo curto para badge
  hex: string // cor para o SVG e realces
  pill: PillTone // tom do Pill
  emoji: string
}

const TIER_META: Record<LadderTier, TierMeta> = {
  isca: { order: 0, label: 'Isca (grátis)', hex: SAGE, pill: 'sage', emoji: '🎣' },
  entrada: { order: 1, label: 'Entrada', hex: ROYAL, pill: 'royal', emoji: '🎟️' },
  core: { order: 2, label: 'Principal', hex: GOLD, pill: 'gold', emoji: '👑' },
  premium: { order: 3, label: 'Premium / Back-end', hex: WINE, pill: 'rose', emoji: '💎' },
  complementar: { order: 99, label: 'Complementar', hex: MUTED, pill: 'default', emoji: '🧩' },
}

// Ordem das opções no seletor de tier do editor.
const TIER_OPTIONS: LadderTier[] = ['isca', 'entrada', 'core', 'premium', 'complementar']

// ----- Auxiliares gerais ----------------------------------------------------

// Gera um id sem depender de libs externas.
function newId(): string {
  return crypto.randomUUID?.() ?? String(Date.now() + Math.random())
}

// Compara rascunho x persistido para calcular "dirty".
function isDirty<T>(draft: T, saved: T | undefined): boolean {
  return JSON.stringify(draft) !== JSON.stringify(saved)
}

// Dinheiro em Real (pt-BR).
const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function brl(n: number): string {
  return brlFmt.format(Number.isFinite(n) ? n : 0)
}
// Rótulo de preço do degrau ("Grátis" quando 0).
function priceLabel(n: number): string {
  return n <= 0 ? 'Grátis' : brl(n)
}

// Degrau em branco (modelo) para o "+ Adicionar produto".
function blankRung(): LadderRung {
  return { id: newId(), name: '', tier: 'entrada', price: 0, promise: '', role: '' }
}

// Ordena a escada principal (exclui complementares): por tier e, dentro do
// mesmo tier, por preço crescente.
function sortLadder(rungs: LadderRung[]): LadderRung[] {
  return rungs
    .filter((r) => r.tier !== 'complementar')
    .sort((a, b) => TIER_META[a.tier].order - TIER_META[b.tier].order || a.price - b.price)
}

// ===========================================================================
// LEITURA AUTOMÁTICA DA ESTEIRA (✓/⚠/ℹ a partir dos dados reais)
// ===========================================================================
type ReadKind = 'ok' | 'warn' | 'info'
interface Reading {
  kind: ReadKind
  text: string
}

function buildReadings(rungs: LadderRung[], ladder: LadderRung[]): Reading[] {
  const out: Reading[] = []

  // 1. Tem isca (grátis)?
  const isca = rungs.find((r) => r.tier === 'isca')
  if (!isca) {
    out.push({ kind: 'warn', text: 'Não há isca — falta um degrau de entrada sem risco para capturar leads.' })
  } else if (isca.price === 0) {
    out.push({ kind: 'ok', text: `Tem isca gratuita: “${isca.name || 'sem nome'}” — porta de entrada sem risco.` })
  } else {
    out.push({
      kind: 'warn',
      text: `Existe uma isca (“${isca.name || 'sem nome'}”), mas ela custa ${brl(isca.price)}. A isca clássica é grátis.`,
    })
  }

  // 2. Tem produto de entrada (tripwire)?
  const entrada = rungs.find((r) => r.tier === 'entrada')
  out.push(
    entrada
      ? { kind: 'ok', text: `Tem produto de entrada (tripwire): “${entrada.name || 'sem nome'}” a ${priceLabel(entrada.price)} — converte lead em cliente.` }
      : { kind: 'warn', text: 'Sem produto de entrada (tripwire) — pular da isca direto ao principal costuma ser um salto grande demais.' },
  )

  // 3. Tem núcleo (core)?
  const core = rungs.find((r) => r.tier === 'core')
  out.push(
    core
      ? { kind: 'ok', text: `Núcleo definido: “${core.name || 'sem nome'}” (${priceLabel(core.price)}) — o coração do ecossistema.` }
      : { kind: 'warn', text: 'Sem produto principal (core) — defina o núcleo que ancora a esteira.' },
  )

  // 4. Os preços sobem de forma coerente (isca < entrada < core < premium)?
  if (ladder.length < 2) {
    out.push({ kind: 'info', text: 'Poucos degraus na escada para avaliar a progressão de preços.' })
  } else {
    let monotonic = true
    for (let i = 0; i < ladder.length - 1; i++) {
      if (ladder[i + 1].price <= ladder[i].price) monotonic = false
    }
    out.push(
      monotonic
        ? { kind: 'ok', text: 'Os preços sobem de forma coerente ao longo da escada (cada degrau custa mais que o anterior).' }
        : { kind: 'warn', text: 'Os preços não sobem de forma monótona — há um degrau que custa igual ou menos que o degrau abaixo dele.' },
    )
  }

  // 5. Maior salto de preço entre degraus.
  if (ladder.length >= 2) {
    let maxJump = -Infinity
    let from = ladder[0]
    let to = ladder[1]
    for (let i = 0; i < ladder.length - 1; i++) {
      const jump = ladder[i + 1].price - ladder[i].price
      if (jump > maxJump) {
        maxJump = jump
        from = ladder[i]
        to = ladder[i + 1]
      }
    }
    out.push({
      kind: 'info',
      text: `Maior salto: de “${from.name || 'sem nome'}” para “${to.name || 'sem nome'}” (+${brl(Math.max(0, maxJump))}). ${
        maxJump > (to.price || 1) * 0.7 ? 'Um degrau intermediário pode suavizar a subida.' : 'Progressão suave entre os degraus.'
      }`,
    })
  }

  return out
}

function ReadingIcon({ kind }: { kind: ReadKind }) {
  if (kind === 'ok') return <span className="text-sage">✓</span>
  if (kind === 'warn') return <span className="text-rose">⚠</span>
  return <span className="text-muted">ℹ</span>
}

// ===========================================================================
// 2. ESTEIRA — escada ascendente (blocos CSS em degraus que sobem →)
// ===========================================================================
function LadderStairs({ ladder, complementares }: { ladder: LadderRung[]; complementares: LadderRung[] }) {
  // Cada degrau é levantado (marginBottom crescente) para formar a subida.
  const RISE = 52 // px de elevação por degrau

  return (
    <Card className="card-pad fade-in">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-cream">Esteira de produtos</h3>
        <Pill tone="gold">↑ cada degrau entrega mais e custa mais</Pill>
      </div>

      {/* A escada em si — rola horizontalmente em telas estreitas. */}
      {ladder.length === 0 ? (
        <p className="text-sm text-muted">Nenhum produto na escada principal. Adicione produtos de tier isca, entrada, principal ou premium abaixo.</p>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-max items-end gap-4 border-b border-line/60 px-1 pt-6">
            {ladder.map((r, i) => {
              const meta = TIER_META[r.tier]
              const prev = i > 0 ? ladder[i - 1] : null
              const jump = prev ? r.price - prev.price : 0
              return (
                <div
                  key={r.id}
                  className="flex flex-col items-center"
                  style={{ marginBottom: i * RISE }}
                >
                  {/* Indicação de subida do ticket (a partir do 2º degrau). */}
                  {prev && (
                    <div className="mb-2 text-center text-[11px] font-semibold leading-tight text-goldsoft">
                      <div>↑ sobe o ticket</div>
                      <div className="text-muted">{jump > 0 ? `+${brl(jump)}` : brl(jump)}</div>
                    </div>
                  )}

                  {/* Bloco do degrau — colorido pelo tier. */}
                  <div
                    className="w-56 shrink-0 rounded-xl border p-4 shadow-glow"
                    style={{
                      borderColor: `${meta.hex}66`,
                      background: `linear-gradient(160deg, ${meta.hex}26, ${meta.hex}0d)`,
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <Pill tone={meta.pill}>
                        <span>{meta.emoji}</span>
                        {meta.label}
                      </Pill>
                      <span className="text-xs text-muted">{i + 1}º</span>
                    </div>

                    <div className="font-serif text-lg font-semibold text-cream">
                      {r.name || <span className="text-muted">Sem nome</span>}
                    </div>

                    <div
                      className="mt-1 font-serif text-2xl font-bold"
                      style={{ color: r.price <= 0 ? SAGE : meta.hex === WINE ? GOLDSOFT : meta.hex }}
                    >
                      {priceLabel(r.price)}
                    </div>

                    {r.promise && <p className="mt-2 text-xs leading-relaxed text-cream/80">{r.promise}</p>}

                    {r.role && (
                      <div className="mt-3 border-t border-line/50 pt-2 text-[11px] uppercase tracking-wide text-muted">
                        {r.role}
                      </div>
                    )}
                  </div>

                  {/* "Piso" do degrau — reforça a leitura de escada. */}
                  <div
                    className="mt-1 h-1.5 w-56 rounded-full"
                    style={{ background: `${meta.hex}59` }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Faixa de complementares (cross-sell que orbita o núcleo). */}
      <div className="mt-8">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-lg">🧩</span>
          <h4 className="font-serif text-base text-cream">Produtos complementares</h4>
          <span className="text-xs text-muted">— reforçam o núcleo (cross-sell), não sobem o ticket</span>
        </div>
        {complementares.length === 0 ? (
          <p className="text-sm text-muted">Nenhum produto complementar. Marque um produto como “Complementar” no editor para vê-lo aqui.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {complementares.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-line bg-ink/40 p-4"
                style={{ borderLeft: `3px solid ${MUTED}` }}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-serif text-base text-cream">{r.name || 'Sem nome'}</span>
                  <span className="text-sm font-semibold text-muted">{priceLabel(r.price)}</span>
                </div>
                {r.promise && <p className="text-xs leading-relaxed text-cream/75">{r.promise}</p>}
                {r.role && <div className="mt-2 text-[11px] uppercase tracking-wide text-muted">{r.role}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

// ===========================================================================
// 3. ECOSSISTEMA — mapa (SVG): núcleo ao centro, fluxo de ascensão em
// sequência com setas e complementares como satélites ligados ao core.
// ===========================================================================
const VB_W = 960
const VB_H = 440
const FLOW_Y = 150 // linha do fluxo de ascensão
const SAT_Y = 340 // linha dos satélites (complementares)

function EcosystemMap({ ladder, complementares }: { ladder: LadderRung[]; complementares: LadderRung[] }) {
  // Posições X do fluxo de ascensão, distribuídas uniformemente.
  const flow = useMemo(() => {
    const n = ladder.length
    const left = 120
    const right = VB_W - 120
    return ladder.map((r, i) => {
      const x = n <= 1 ? VB_W / 2 : left + ((right - left) * i) / (n - 1)
      return { rung: r, x, y: FLOW_Y, meta: TIER_META[r.tier] }
    })
  }, [ladder])

  // Núcleo: primeiro core; se não houver, o ponto central do fluxo.
  const coreNode = flow.find((f) => f.rung.tier === 'core') ?? null
  const coreX = coreNode ? coreNode.x : VB_W / 2
  const coreY = coreNode ? coreNode.y : FLOW_Y

  // Posições X dos satélites complementares.
  const sats = useMemo(() => {
    const n = complementares.length
    const left = 160
    const right = VB_W - 160
    return complementares.map((r, i) => {
      const x = n <= 1 ? VB_W / 2 : left + ((right - left) * i) / (n - 1)
      return { rung: r, x, y: SAT_Y }
    })
  }, [complementares])

  const nothing = flow.length === 0 && sats.length === 0

  return (
    <Card className="card-pad fade-in">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-cream">Ecossistema de produtos</h3>
        <Pill tone="royal">◆ mapa de conexões</Pill>
      </div>

      {nothing ? (
        <p className="text-sm text-muted">Adicione produtos para desenhar o mapa do ecossistema.</p>
      ) : (
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          width="100%"
          role="img"
          aria-label="Mapa do ecossistema de produtos: fluxo de ascensão e complementares"
          style={{ display: 'block', overflow: 'visible' }}
        >
          <defs>
            <marker id="pl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={GOLDSOFT} />
            </marker>
            <filter id="pl-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Rótulos das duas faixas. */}
          <text x={24} y={FLOW_Y - 66} fontSize={11} fill={MUTED} style={{ letterSpacing: '0.08em' }}>
            FLUXO DE ASCENSÃO →
          </text>
          <text x={24} y={SAT_Y + 66} fontSize={11} fill={MUTED} style={{ letterSpacing: '0.08em' }}>
            COMPLEMENTARES (CROSS-SELL)
          </text>

          {/* Setas do fluxo de ascensão (degrau → degrau). */}
          {flow.map((f, i) => {
            if (i === flow.length - 1) return null
            const next = flow[i + 1]
            const x1 = f.x + 42
            const x2 = next.x - 42
            return (
              <line
                key={`edge-${f.rung.id}`}
                x1={x1}
                y1={FLOW_Y}
                x2={x2}
                y2={FLOW_Y}
                stroke={GOLDSOFT}
                strokeWidth={2}
                markerEnd="url(#pl-arrow)"
                opacity={0.85}
              />
            )
          })}

          {/* Linhas dos complementares ao núcleo (dashed, rotuladas). */}
          {sats.map((s) => {
            const mx = (s.x + coreX) / 2
            const my = (s.y + coreY) / 2
            return (
              <g key={`link-${s.rung.id}`}>
                <line
                  x1={s.x}
                  y1={s.y - 30}
                  x2={coreX}
                  y2={coreY + 34}
                  stroke={MUTED}
                  strokeWidth={1.5}
                  strokeDasharray="4 5"
                  opacity={0.7}
                />
                <text x={mx} y={my} fontSize={10} fill={MUTED} textAnchor="middle" style={{ letterSpacing: '0.04em' }}>
                  complementa
                </text>
              </g>
            )
          })}

          {/* Nós do fluxo de ascensão. */}
          {flow.map((f) => {
            const isCore = f.rung.tier === 'core'
            const r = isCore ? 40 : 30
            return (
              <g key={`node-${f.rung.id}`}>
                {isCore && <circle cx={f.x} cy={f.y} r={r + 8} fill="none" stroke={GOLD} strokeWidth={2} opacity={0.6} filter="url(#pl-glow)" />}
                <circle
                  cx={f.x}
                  cy={f.y}
                  r={r}
                  fill={`${f.meta.hex}2e`}
                  stroke={f.meta.hex}
                  strokeWidth={isCore ? 3 : 2}
                />
                <text x={f.x} y={f.y + (isCore ? 8 : 6)} fontSize={isCore ? 26 : 20} textAnchor="middle">
                  {f.meta.emoji}
                </text>
                {/* Nome + preço abaixo. */}
                <text x={f.x} y={f.y + r + 20} fontSize={12} fontWeight={isCore ? 700 : 500} fill={isCore ? CREAM : MUTED} textAnchor="middle">
                  {(f.rung.name || 'Sem nome').slice(0, 20)}
                </text>
                <text x={f.x} y={f.y + r + 36} fontSize={11} fill={f.meta.hex} textAnchor="middle">
                  {priceLabel(f.rung.price)}
                </text>
              </g>
            )
          })}

          {/* Nós satélites (complementares). */}
          {sats.map((s) => (
            <g key={`sat-${s.rung.id}`}>
              <circle cx={s.x} cy={s.y} r={26} fill={`${MUTED}24`} stroke={MUTED} strokeWidth={2} />
              <text x={s.x} y={s.y + 6} fontSize={18} textAnchor="middle">
                {TIER_META.complementar.emoji}
              </text>
              <text x={s.x} y={s.y + 44} fontSize={12} fill={MUTED} textAnchor="middle">
                {(s.rung.name || 'Sem nome').slice(0, 20)}
              </text>
              <text x={s.x} y={s.y + 60} fontSize={11} fill={MUTED} textAnchor="middle">
                {priceLabel(s.rung.price)}
              </text>
            </g>
          ))}
        </svg>
      )}

      {/* Legenda curta. */}
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line/60 pt-4 text-xs text-muted">
        <span>
          <span className="text-goldsoft">→</span> Fluxo de ascensão: o cliente sobe da isca até o premium, deixando mais valor a cada degrau.
        </span>
        <span>
          <span className="text-muted">- -</span> Complementares: orbitam o núcleo e ampliam o LTV via cross-sell, sem subir o ticket.
        </span>
      </div>
    </Card>
  )
}

// ===========================================================================
// 4. EDITOR — um card por produto (rung)
// ===========================================================================
function RungEditor({
  rung,
  index,
  canRemove,
  inputRef,
  onPatch,
  onRemove,
}: {
  rung: LadderRung
  index: number
  canRemove: boolean
  inputRef: (el: HTMLInputElement | null) => void
  onPatch: (patch: Partial<LadderRung>) => void
  onRemove: () => void
}) {
  const meta = TIER_META[rung.tier]
  return (
    <div className="card card-pad fade-in" style={{ borderLeft: `3px solid ${meta.hex}` }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">{meta.emoji}</span>
          <span className="text-xs uppercase tracking-wider text-muted">Produto {index + 1}</span>
        </div>
        {canRemove && (
          <button type="button" className="btn-ghost px-2 hover:text-rose" onClick={onRemove} title="Remover produto">
            ✕
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_180px_160px]">
        {/* Nome (com ref para foco ao adicionar). */}
        <div>
          <FieldLabel>Nome do produto</FieldLabel>
          <input
            ref={inputRef}
            className="w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60"
            value={rung.name}
            placeholder="Ex.: eBook, Mentoria, Assinatura…"
            onChange={(e) => onPatch({ name: e.target.value })}
          />
        </div>

        {/* Seletor de tier. */}
        <div>
          <FieldLabel>Tier na esteira</FieldLabel>
          <select
            className="w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60"
            value={rung.tier}
            onChange={(e) => onPatch({ tier: e.target.value as LadderTier })}
          >
            {TIER_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {TIER_META[t].emoji} {TIER_META[t].label}
              </option>
            ))}
          </select>
        </div>

        {/* Preço. */}
        <NumberField
          label="Preço"
          prefix="R$"
          step={10}
          value={rung.price}
          onChange={(v) => onPatch({ price: Math.max(0, v) })}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextField
          label="Promessa (o que entrega)"
          value={rung.promise}
          onChange={(v) => onPatch({ promise: v })}
          textarea
          rows={2}
          placeholder="O resultado que este produto entrega ao cliente…"
        />
        <TextField
          label="Papel na esteira / ecossistema"
          value={rung.role}
          onChange={(v) => onPatch({ role: v })}
          textarea
          rows={2}
          placeholder="Ex.: capturar lead, tripwire, maximizar LTV…"
        />
      </div>
    </div>
  )
}

// ===========================================================================
// SEÇÃO PRINCIPAL
// ===========================================================================
export default function ProductLadder() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  const [rungs, setRungs] = useState<LadderRung[]>([])
  // Refs dos inputs de nome para focar ao adicionar um produto.
  const nameRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [focusId, setFocusId] = useState<string | null>(null)

  // Clona o estado persistido para edição local.
  useEffect(() => {
    if (!workspace) return
    setRungs(workspace.productLadder.rungs.map((r) => ({ ...r })))
  }, [workspace])

  // Foca o input recém-criado quando marcado.
  useEffect(() => {
    if (!focusId) return
    nameRefs.current[focusId]?.focus()
    setFocusId(null)
  }, [focusId, rungs])

  const dirty = useMemo(() => isDirty(rungs, workspace?.productLadder.rungs), [rungs, workspace])
  const ladder = useMemo(() => sortLadder(rungs), [rungs])
  const complementares = useMemo(() => rungs.filter((r) => r.tier === 'complementar'), [rungs])
  const readings = useMemo(() => buildReadings(rungs, ladder), [rungs, ladder])

  if (loading) return <LoadingBlock label="Carregando esteira de produtos…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <ErrorBlock error="Workspace indisponível." onRetry={reload} />

  // Aplica um patch parcial a um produto pelo id.
  const patchRung = (id: string, patch: Partial<LadderRung>) => {
    setRungs((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  // Remove um produto (nunca zera a lista).
  const removeRung = (id: string) => {
    setRungs((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)))
  }

  // Adiciona um produto novo (tier entrada, price 0) e foca o nome.
  const addRung = () => {
    const r = blankRung()
    setRungs((prev) => [...prev, r])
    setFocusId(r.id)
  }

  return (
    <div className="fade-in space-y-8">
      {/* 1. Cabeçalho */}
      <SectionHeader
        icon="🪜"
        title="Esteira & Ecossistema"
        subtitle="A escada de valor e como seus produtos se conectam"
        right={
          <button type="button" className="btn-gold" onClick={addRung}>
            + Adicionar produto
          </button>
        }
      />

      {/* 2. Esteira de produtos (escada ascendente + complementares) */}
      <LadderStairs ladder={ladder} complementares={complementares} />

      {/* Leitura automática da esteira */}
      <Card className="card-pad">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-gold">✨</span>
          <h3 className="font-serif text-lg text-cream">Leitura da esteira</h3>
        </div>
        <ul className="space-y-2">
          {readings.map((rd, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-cream/90">
              <span className="mt-0.5 shrink-0 font-semibold">
                <ReadingIcon kind={rd.kind} />
              </span>
              <span>{rd.text}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* 3. Ecossistema de produtos (mapa SVG) */}
      <EcosystemMap ladder={ladder} complementares={complementares} />

      {/* 4. Editor dos produtos */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="section-title">Editar produtos</h3>
          <span className="text-xs text-muted">{rungs.length} produto(s)</span>
        </div>
        {rungs.map((rung, i) => (
          <RungEditor
            key={rung.id}
            rung={rung}
            index={i}
            canRemove={rungs.length > 1}
            inputRef={(el) => (nameRefs.current[rung.id] = el)}
            onPatch={(patch) => patchRung(rung.id, patch)}
            onRemove={() => removeRung(rung.id)}
          />
        ))}
      </div>

      <div className="flex justify-center">
        <button type="button" className="btn-ghost" onClick={addRung}>
          + Adicionar produto
        </button>
      </div>

      <SaveBar status={saveStatus} dirty={dirty} onSave={() => save('productLadder', { rungs })} />
    </div>
  )
}
