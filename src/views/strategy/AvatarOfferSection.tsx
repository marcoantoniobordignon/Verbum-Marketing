// ===========================================================================
// Secao "Avatar & Oferta" (aba de estrategia).
// Peca central: um MANEQUIM em SVG (silhueta humana de corpo inteiro) com
// callouts conectando partes do corpo as zonas do avatar. Suporta DOIS
// avatares (personas) com seletor em abas e geracao por IA. Abaixo, blocos de
// Nicho/Subnicho e o Construtor de Oferta com Equacao de Valor (Hormozi).
// Cada bloco persiste sua propria secao via SaveBar.
// ===========================================================================
import { useEffect, useMemo, useState } from 'react'
import type {
  Avatar,
  NicheDef,
  Offer,
  OfferBonus,
} from '../../types'
import { useWorkspace } from '../../lib/workspace'
import { api } from '../../lib/api'
import {
  Bar,
  Card,
  ErrorBlock,
  LoadingBlock,
  Pill,
  SectionHeader,
} from '../../components/ui'
import {
  EditableList,
  FieldLabel,
  NumberField,
  SaveBar,
  TextField,
} from '../../components/editable'
import { int } from '../../lib/format'

// ----- Cor (espelha tokens Tailwind) ---------------------------------------
const GOLD = '#d4af37'
const ROYAL = '#5b3d8c'
const ROSE = '#c96b7f'
const SAGE = '#6b8f71'

// Formata numero em reais (pt-BR, sem casas).
function brl(n: number): string {
  return `R$ ${int(n)}`
}

// Compara rascunho x persistido para calcular "dirty".
function isDirty<T>(draft: T, saved: T | undefined): boolean {
  return JSON.stringify(draft) !== JSON.stringify(saved)
}

// Avatar em branco (modelo) para o "+ Adicionar 2º avatar".
function blankAvatar(): Avatar {
  return {
    name: 'Avatar 2',
    photoEmoji: '🙂',
    age: 30,
    gender: '',
    location: '',
    maritalStatus: '',
    occupation: '',
    income: '',
    education: '',
    quote: '',
    mind: [],
    eyes: [],
    heart: [],
    pains: [],
    objections: [],
    behaviors: [],
    aspirations: [],
  }
}

// ===========================================================================
// Definicao das zonas do manequim (corpo -> campo do Avatar)
// ===========================================================================
type ZoneKey = 'mind' | 'eyes' | 'heart' | 'pains' | 'behaviors' | 'aspirations'

interface ZoneDef {
  key: ZoneKey
  label: string
  hint: string
  tone: 'gold' | 'royal' | 'rose' | 'sage'
  // Coordenadas do hotspot no viewBox do SVG (0..200 x 0..440).
  hotspot: { x: number; y: number }
}

const ZONES: ZoneDef[] = [
  { key: 'mind', label: 'Mente', hint: 'crenças e visão de mundo', tone: 'royal', hotspot: { x: 100, y: 40 } },
  { key: 'eyes', label: 'Olhos & ouvidos', hint: 'onde busca info, quem segue', tone: 'gold', hotspot: { x: 123, y: 52 } },
  { key: 'heart', label: 'Coração', hint: 'desejos profundos, sonhos', tone: 'rose', hotspot: { x: 100, y: 150 } },
  { key: 'pains', label: 'Dores', hint: 'medos e frustrações', tone: 'rose', hotspot: { x: 100, y: 205 } },
  { key: 'behaviors', label: 'Mãos', hint: 'hábitos, o que já faz', tone: 'sage', hotspot: { x: 40, y: 230 } },
  { key: 'aspirations', label: 'Pés', hint: 'para onde quer ir', tone: 'sage', hotspot: { x: 100, y: 415 } },
]

const TONE_HEX: Record<ZoneDef['tone'], string> = {
  gold: GOLD,
  royal: ROYAL,
  rose: ROSE,
  sage: SAGE,
}

// ===========================================================================
// SVG do manequim (silhueta humana de corpo inteiro, gradiente roxo->dourado)
// ===========================================================================
function Mannequin({
  activeZone,
  onZone,
}: {
  activeZone: ZoneKey | null
  onZone: (z: ZoneKey | null) => void
}) {
  return (
    <svg
      viewBox="0 0 200 440"
      className="mx-auto h-[440px] w-auto max-w-full drop-shadow-[0_0_24px_rgba(91,61,140,0.35)]"
      role="img"
      aria-label="Manequim do avatar com zonas destacadas"
    >
      <defs>
        {/* Gradiente do corpo: roxo real -> dourado */}
        <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={ROYAL} stopOpacity="0.9" />
          <stop offset="55%" stopColor="#3a2f4f" stopOpacity="0.85" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0.7" />
        </linearGradient>
        <radialGradient id="haloGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={GOLD} stopOpacity="0.55" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      {/* Aura de fundo */}
      <ellipse cx="100" cy="220" rx="78" ry="210" fill="url(#haloGrad)" opacity="0.4" />

      {/* --- Silhueta humana (um unico path de corpo inteiro) --- */}
      <g stroke="#3a2f4f" strokeWidth="1.4">
        {/* Cabeca */}
        <circle cx="100" cy="42" r="24" fill="url(#bodyGrad)" />
        {/* Pescoco */}
        <rect x="92" y="63" width="16" height="14" rx="6" fill="url(#bodyGrad)" />
        {/* Tronco */}
        <path
          d="M78 78 Q100 70 122 78 L128 120 Q130 165 120 210 L118 250 Q100 258 82 250 L80 210 Q70 165 72 120 Z"
          fill="url(#bodyGrad)"
        />
        {/* Braco esquerdo */}
        <path d="M78 82 Q58 92 50 130 L42 200 Q40 224 44 236 L54 234 Q52 214 56 196 L66 132 Q72 100 80 92 Z" fill="url(#bodyGrad)" />
        {/* Braco direito */}
        <path d="M122 82 Q142 92 150 130 L158 200 Q160 224 156 236 L146 234 Q148 214 144 196 L134 132 Q128 100 120 92 Z" fill="url(#bodyGrad)" />
        {/* Perna esquerda */}
        <path d="M84 250 Q80 320 84 380 L86 410 L98 410 L98 380 Q100 320 100 258 Z" fill="url(#bodyGrad)" />
        {/* Perna direita */}
        <path d="M116 250 Q120 320 116 380 L114 410 L102 410 L102 380 Q100 320 100 258 Z" fill="url(#bodyGrad)" />
        {/* Pes */}
        <path d="M85 410 L99 410 L99 424 Q92 428 82 424 Q80 416 85 410 Z" fill="url(#bodyGrad)" />
        <path d="M115 410 L101 410 L101 424 Q108 428 118 424 Q120 416 115 410 Z" fill="url(#bodyGrad)" />
      </g>

      {/* Linha central sutil (elegancia) */}
      <line x1="100" y1="80" x2="100" y2="248" stroke={GOLD} strokeWidth="0.5" opacity="0.35" />

      {/* --- Hotspots dourados por zona --- */}
      {ZONES.map((z) => {
        const active = activeZone === z.key
        const hex = TONE_HEX[z.tone]
        return (
          <g
            key={z.key}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => onZone(z.key)}
            onMouseLeave={() => onZone(null)}
          >
            {active && (
              <circle cx={z.hotspot.x} cy={z.hotspot.y} r="14" fill={hex} opacity="0.25" filter="url(#soft)" />
            )}
            <circle
              cx={z.hotspot.x}
              cy={z.hotspot.y}
              r={active ? 6 : 4}
              fill={active ? hex : GOLD}
              stroke="#f4efe6"
              strokeWidth={active ? 1.4 : 0.8}
              opacity={active ? 1 : 0.85}
              style={{ transition: 'r 0.15s ease' }}
            />
          </g>
        )
      })}
    </svg>
  )
}

// ===========================================================================
// Cartao de zona editavel (EditableList) — realca o hotspot ao focar/hover
// ===========================================================================
function ZoneCard({
  zone,
  items,
  onChange,
  active,
  onActivate,
}: {
  zone: ZoneDef
  items: string[]
  onChange: (v: string[]) => void
  active: boolean
  onActivate: (z: ZoneKey | null) => void
}) {
  return (
    <div
      onMouseEnter={() => onActivate(zone.key)}
      onMouseLeave={() => onActivate(null)}
      onFocus={() => onActivate(zone.key)}
      className={`card card-pad transition ${
        active ? 'border-gold/60 shadow-glow' : ''
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-serif text-sm font-semibold text-cream">{zone.label}</span>
        <Pill tone={zone.tone}>{zone.hint}</Pill>
      </div>
      <EditableList items={items} onChange={onChange} tone={zone.tone} />
    </div>
  )
}

// ===========================================================================
// Seletor de avatares (abas) + acoes (adicionar / gerar por IA / remover)
// ===========================================================================
function AvatarSwitcher({
  avatars,
  activeIdx,
  onSelect,
  onAdd,
  onRemove,
  onGenerate,
  generating,
  genError,
}: {
  avatars: Avatar[]
  activeIdx: number
  onSelect: (i: number) => void
  onAdd: () => void
  onRemove: (i: number) => void
  onGenerate: (hint: string) => void
  generating: boolean
  genError: string | null
}) {
  const [showHint, setShowHint] = useState(false)
  const [hint, setHint] = useState('')
  const hasTwo = avatars.length >= 2

  // Texto do botao de IA deixa claro o destino do avatar gerado.
  const genLabel = generating
    ? 'Gerando avatar…'
    : hasTwo
      ? 'Gerar (substituir avatar ativo) ✨'
      : 'Gerar 2º avatar por IA ✨'

  const submitGen = () => {
    onGenerate(hint.trim())
    setHint('')
    setShowHint(false)
  }

  return (
    <div className="mb-5 rounded-2xl border border-line bg-panel2 p-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Abas dos avatares */}
        {avatars.map((av, i) => {
          const active = i === activeIdx
          return (
            <button
              key={i}
              onClick={() => onSelect(i)}
              className={`group inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                active
                  ? 'border-gold/60 bg-gold/10 text-cream shadow-glow'
                  : 'border-line bg-ink/40 text-muted hover:border-gold/40 hover:text-cream'
              }`}
            >
              <span className="text-lg leading-none">{av.photoEmoji || '🙂'}</span>
              <span className="text-left leading-tight">
                <span className="block text-[10px] uppercase tracking-wider text-muted">
                  Avatar {i + 1}
                </span>
                <span className="block max-w-[10rem] truncate font-serif">
                  {av.name || 'Sem nome'}
                </span>
              </span>
              {/* Remover o 2º avatar (nunca permite remover se so houver 1) */}
              {avatars.length > 1 && (
                <span
                  role="button"
                  tabIndex={0}
                  title="Remover avatar"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(i)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation()
                      onRemove(i)
                    }
                  }}
                  className="ml-1 text-muted opacity-0 transition hover:text-rose group-hover:opacity-100"
                >
                  ✕
                </span>
              )}
            </button>
          )
        })}

        {/* Adicionar 2º avatar em branco (so quando ha 1) */}
        {!hasTwo && (
          <button
            onClick={onAdd}
            disabled={generating}
            className="btn-ghost rounded-xl px-3 py-2"
          >
            + Adicionar 2º avatar
          </button>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowHint((s) => !s)}
            disabled={generating}
            className="btn-gold"
          >
            {genLabel}
          </button>
        </div>
      </div>

      {/* Input opcional de "dica" para a geracao por IA */}
      {showHint && (
        <div className="fade-in mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            className="w-full flex-1 rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold/60"
            value={hint}
            placeholder='Dica opcional (ex.: "um pai de família mais velho")'
            onChange={(e) => setHint(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitGen()}
            autoFocus
          />
          <div className="flex gap-2">
            <button onClick={submitGen} disabled={generating} className="btn-gold whitespace-nowrap">
              {generating ? 'Gerando…' : 'Gerar ✨'}
            </button>
            <button
              onClick={() => {
                setShowHint(false)
                setHint('')
              }}
              className="btn-ghost"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {generating && (
        <p className="mt-2 text-xs text-muted">A IA está montando a persona… isso pode levar alguns segundos.</p>
      )}
      {genError && <p className="mt-2 text-xs text-rose">{genError}</p>}
    </div>
  )
}

// ===========================================================================
// Bloco 1 — Avatares (seletor + identidade + manequim + zonas do avatar ativo)
// ===========================================================================
function AvatarBlock({
  saved,
  save,
  status,
}: {
  saved: Avatar[]
  save: (v: Avatar[]) => Promise<boolean>
  status: ReturnType<typeof useWorkspace>['saveStatus']
}) {
  const [draft, setDraft] = useState<Avatar[]>(saved)
  const [activeIdx, setActiveIdx] = useState(0)
  const [activeZone, setActiveZone] = useState<ZoneKey | null>(null)
  const [generating, setGenerating] = useState(false)
  const [genError, setGenError] = useState<string | null>(null)

  // Sincroniza o rascunho quando o workspace muda (carrega/salva).
  useEffect(() => setDraft(saved), [saved])

  // Garante um indice ativo valido apos remocoes/recargas.
  useEffect(() => {
    if (activeIdx > draft.length - 1) setActiveIdx(Math.max(0, draft.length - 1))
  }, [draft.length, activeIdx])

  const dirty = isDirty(draft, saved)
  const active = draft[activeIdx] ?? draft[0]

  // Atualiza um campo do avatar ATIVO.
  const set = <K extends keyof Avatar>(k: K, v: Avatar[K]) =>
    setDraft((list) => list.map((a, i) => (i === activeIdx ? { ...a, [k]: v } : a)))

  // Adiciona um 2º avatar em branco e foca nele.
  const addAvatar = () => {
    setDraft((list) => {
      if (list.length >= 2) return list
      const next = [...list, blankAvatar()]
      setActiveIdx(next.length - 1)
      return next
    })
  }

  // Remove um avatar (nunca deixa a lista vazia).
  const removeAvatar = (i: number) => {
    setDraft((list) => {
      if (list.length <= 1) return list
      const next = list.filter((_, j) => j !== i)
      setActiveIdx((cur) => Math.min(cur, next.length - 1))
      return next
    })
  }

  // Gera avatar por IA. Se houver 1, adiciona como 2º e seleciona;
  // se ja houver 2, substitui o ativo.
  const generate = async (hint: string) => {
    setGenerating(true)
    setGenError(null)
    try {
      const generated = await api.generateAvatar(hint ? { hint } : {})
      setDraft((list) => {
        if (list.length >= 2) {
          setActiveIdx((cur) => cur) // mantem o ativo
          return list.map((a, i) => (i === activeIdx ? generated : a))
        }
        const next = [...list, generated]
        setActiveIdx(next.length - 1)
        return next
      })
    } catch (e) {
      setGenError(e instanceof Error ? e.message : 'Falha ao gerar avatar por IA.')
    } finally {
      setGenerating(false)
    }
  }

  if (!active) return null

  return (
    <Card className="card-pad">
      <SectionHeader
        icon={<span>🧍</span>}
        title="O Avatar"
        subtitle="Um manequim do seu cliente ideal — cada parte do corpo revela uma dimensão. Trabalhe com até dois avatares."
      />

      {/* Seletor de avatares + acoes de IA */}
      <AvatarSwitcher
        avatars={draft}
        activeIdx={activeIdx}
        onSelect={setActiveIdx}
        onAdd={addAvatar}
        onRemove={removeAvatar}
        onGenerate={generate}
        generating={generating}
        genError={genError}
      />

      {/* Cartao de identidade (do avatar ativo) */}
      <div className="mb-6 grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-panel2 px-6 py-4">
          <div className="text-6xl leading-none">{active.photoEmoji || '🙂'}</div>
          <input
            className="mt-2 w-40 rounded-lg border border-line bg-ink/60 px-2 py-1 text-center font-serif text-lg text-cream outline-none focus:border-gold/60"
            value={active.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Nome da persona"
          />
          <input
            className="mt-1 w-40 rounded-lg border border-transparent bg-transparent px-2 py-1 text-center text-xs text-muted outline-none focus:border-line"
            value={active.photoEmoji}
            onChange={(e) => set('photoEmoji', e.target.value)}
            placeholder="Emoji"
          />
        </div>

        <div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <NumberField label="Idade" value={active.age} onChange={(v) => set('age', v)} suffix="anos" />
            <TextField label="Gênero" value={active.gender} onChange={(v) => set('gender', v)} />
            <TextField label="Local" value={active.location} onChange={(v) => set('location', v)} />
            <TextField label="Estado civil" value={active.maritalStatus} onChange={(v) => set('maritalStatus', v)} />
            <TextField label="Profissão" value={active.occupation} onChange={(v) => set('occupation', v)} />
            <TextField label="Renda" value={active.income} onChange={(v) => set('income', v)} />
            <TextField label="Escolaridade" value={active.education} onChange={(v) => set('education', v)} />
          </div>
          {/* Quote em destaque */}
          <div className="mt-3 rounded-xl border-l-2 border-gold bg-gold/5 px-4 py-3">
            <FieldLabel>Frase que resume o avatar</FieldLabel>
            <textarea
              rows={2}
              className="w-full resize-none bg-transparent font-serif text-lg italic text-cream outline-none"
              value={active.quote}
              onChange={(e) => set('quote', e.target.value)}
              placeholder="“…”"
            />
          </div>
        </div>
      </div>

      {/* Manequim + zonas: manequim ao centro, zonas em volta em telas largas */}
      <div className="grid gap-5 lg:grid-cols-[1fr_auto_1fr] lg:items-start">
        {/* Coluna esquerda (mente, olhos, coração) */}
        <div className="space-y-4">
          <ZoneCard zone={ZONES[0]} items={active.mind} onChange={(v) => set('mind', v)} active={activeZone === 'mind'} onActivate={setActiveZone} />
          <ZoneCard zone={ZONES[1]} items={active.eyes} onChange={(v) => set('eyes', v)} active={activeZone === 'eyes'} onActivate={setActiveZone} />
          <ZoneCard zone={ZONES[2]} items={active.heart} onChange={(v) => set('heart', v)} active={activeZone === 'heart'} onActivate={setActiveZone} />
        </div>

        {/* Manequim ao centro */}
        <div className="order-first flex flex-col items-center lg:order-none lg:sticky lg:top-4">
          <Mannequin activeZone={activeZone} onZone={setActiveZone} />
          <p className="mt-2 max-w-[220px] text-center text-xs text-muted">
            Passe o mouse por uma zona para destacá-la no corpo.
          </p>
        </div>

        {/* Coluna direita (dores, mãos, pés) */}
        <div className="space-y-4">
          <ZoneCard zone={ZONES[3]} items={active.pains} onChange={(v) => set('pains', v)} active={activeZone === 'pains'} onActivate={setActiveZone} />
          <ZoneCard zone={ZONES[4]} items={active.behaviors} onChange={(v) => set('behaviors', v)} active={activeZone === 'behaviors'} onActivate={setActiveZone} />
          <ZoneCard zone={ZONES[5]} items={active.aspirations} onChange={(v) => set('aspirations', v)} active={activeZone === 'aspirations'} onActivate={setActiveZone} />
        </div>
      </div>

      {/* Objecoes: bloco lateral destacado — "o que trava a compra" */}
      <div className="mt-5">
        <Card className="card-pad border-rose/40">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-rose">⛔</span>
            <span className="font-serif text-sm font-semibold text-cream">Objeções — o que trava a compra</span>
          </div>
          <EditableList items={active.objections} onChange={(v) => set('objections', v)} tone="rose" />
        </Card>
      </div>

      <SaveBar
        status={status}
        dirty={dirty}
        onSave={() => save(draft)}
        hint={dirty ? `Avatares com alterações não salvas (${draft.length}).` : `Avatares salvos (${draft.length}).`}
      />
    </Card>
  )
}

// ===========================================================================
// Bloco 2 — Nicho & Subnicho
// ===========================================================================
function NicheBlock({
  saved,
  save,
  status,
}: {
  saved: NicheDef
  save: (v: NicheDef) => Promise<boolean>
  status: ReturnType<typeof useWorkspace>['saveStatus']
}) {
  const [draft, setDraft] = useState<NicheDef>(saved)
  useEffect(() => setDraft(saved), [saved])
  const dirty = isDirty(draft, saved)
  const set = <K extends keyof NicheDef>(k: K, v: NicheDef[K]) => setDraft((d) => ({ ...d, [k]: v }))

  return (
    <Card className="card-pad">
      <SectionHeader icon={<span>🎯</span>} title="Nicho & Subnicho" subtitle="Do mercado macro até o recorte onde você é insubstituível." />

      {/* Hierarquia visual: Mercado -> Nicho -> Subnicho */}
      <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-lg border border-line bg-panel2 px-3 py-1.5 text-muted">{draft.market || 'Mercado'}</span>
        <span className="text-gold">→</span>
        <span className="rounded-lg border border-royal/50 bg-royal/15 px-3 py-1.5 text-cream">{draft.niche || 'Nicho'}</span>
        <span className="text-gold">→</span>
        <span className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 text-goldsoft">{draft.subniche || 'Subnicho'}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField label="Mercado" value={draft.market} onChange={(v) => set('market', v)} />
        <TextField label="Nicho" value={draft.niche} onChange={(v) => set('niche', v)} />
        <TextField label="Subnicho" value={draft.subniche} onChange={(v) => set('subniche', v)} />
        <TextField label="Posicionamento" value={draft.positioning} onChange={(v) => set('positioning', v)} />
      </div>

      <div className="mt-4">
        <EditableList label="Diferenciais" items={draft.differentiators} onChange={(v) => set('differentiators', v)} tone="gold" />
      </div>

      <SaveBar status={status} dirty={dirty} onSave={() => save(draft)} hint={dirty ? 'Nicho com alterações não salvas.' : 'Nicho salvo.'} />
    </Card>
  )
}

// ===========================================================================
// Mini-tabela editavel de bonus
// ===========================================================================
function BonusTable({
  bonuses,
  onChange,
}: {
  bonuses: OfferBonus[]
  onChange: (b: OfferBonus[]) => void
}) {
  const total = useMemo(() => bonuses.reduce((s, b) => s + (b.value || 0), 0), [bonuses])

  const update = (i: number, patch: Partial<OfferBonus>) =>
    onChange(bonuses.map((b, j) => (j === i ? { ...b, ...patch } : b)))
  const remove = (i: number) => onChange(bonuses.filter((_, j) => j !== i))
  const add = () => onChange([...bonuses, { title: '', value: 0 }])

  return (
    <div>
      <FieldLabel>Bônus</FieldLabel>
      <div className="space-y-2">
        {bonuses.map((b, i) => (
          <div key={i} className="group flex items-center gap-2 rounded-lg border border-line bg-ink/40 px-3 py-1.5">
            <span className="text-gold">🎁</span>
            <input
              className="flex-1 bg-transparent text-sm text-cream outline-none"
              value={b.title}
              placeholder="Título do bônus"
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <span className="text-xs text-muted">R$</span>
            <input
              type="number"
              className="w-24 bg-transparent text-right text-sm text-cream outline-none"
              value={Number.isFinite(b.value) ? b.value : 0}
              onChange={(e) => update(i, { value: parseFloat(e.target.value) || 0 })}
            />
            <button
              onClick={() => remove(i)}
              className="text-muted opacity-0 transition hover:text-rose group-hover:opacity-100"
              title="Remover"
            >
              ✕
            </button>
          </div>
        ))}
        {bonuses.length === 0 && <p className="text-xs text-muted">Nenhum bônus ainda.</p>}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button onClick={add} className="btn-ghost px-3">+ Bônus</button>
        <span className="text-sm text-muted">
          Total em bônus: <strong className="text-goldsoft">{brl(total)}</strong>
        </span>
      </div>
    </div>
  )
}

// ===========================================================================
// Fator da Equacao de Valor (slider range 0..10)
// ===========================================================================
function ValueFactor({
  label,
  hint,
  value,
  onChange,
  invert = false,
}: {
  label: string
  hint: string
  value: number
  onChange: (v: number) => void
  invert?: boolean // true = menor é melhor
}) {
  return (
    <div className="rounded-lg border border-line bg-ink/40 px-3 py-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-cream">{label}</span>
        <span className={`font-serif text-lg ${invert ? 'text-rose' : 'text-sage'}`}>{value}</span>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        step={1}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className="mt-1 w-full accent-gold"
      />
      <p className="text-[11px] text-muted">{hint}{invert ? ' (menor = melhor)' : ' (maior = melhor)'}</p>
    </div>
  )
}

// ===========================================================================
// Bloco 3 — Construtor de Oferta + Equacao de Valor (Hormozi)
// ===========================================================================
function OfferBlock({
  saved,
  save,
  status,
}: {
  saved: Offer
  save: (v: Offer) => Promise<boolean>
  status: ReturnType<typeof useWorkspace>['saveStatus']
}) {
  const [draft, setDraft] = useState<Offer>(saved)
  useEffect(() => setDraft(saved), [saved])
  const dirty = isDirty(draft, saved)
  const set = <K extends keyof Offer>(k: K, v: Offer[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const setVE = <K extends keyof Offer['valueEquation']>(k: K, v: number) =>
    setDraft((d) => ({ ...d, valueEquation: { ...d.valueEquation, [k]: v } }))

  const bonusTotal = useMemo(() => draft.bonuses.reduce((s, b) => s + (b.value || 0), 0), [draft.bonuses])
  const deliveredValue = bonusTotal + draft.price // valor entregue (bônus + produto)

  // Indice de valor (Hormozi): (Sonho x Percepcao) / (Tempo + Esforco + 1)
  const ve = draft.valueEquation
  const rawIndex = (ve.dreamOutcome * ve.perceivedLikelihood) / (ve.timeDelay + ve.effortSacrifice + 1)
  // Maximo teorico: (10*10)/(0+0+1) = 100 -> normaliza para 0..100.
  const valueIndex = Math.round(Math.min(100, (rawIndex / 100) * 100))

  return (
    <Card className="card-pad">
      <SectionHeader icon={<span>🎁</span>} title="Construtor de Oferta" subtitle="Uma oferta tão boa que parece burrice recusar." />

      <div className="grid gap-4 md:grid-cols-2">
        <TextField label="Nome da oferta" value={draft.name} onChange={(v) => set('name', v)} />
        <TextField label="Garantia" value={draft.guarantee} onChange={(v) => set('guarantee', v)} />
        <div className="md:col-span-2">
          <TextField label="Grande promessa" textarea value={draft.bigPromise} onChange={(v) => set('bigPromise', v)} />
        </div>
        <div className="md:col-span-2">
          <TextField label="Mecanismo único" textarea value={draft.mechanism} onChange={(v) => set('mechanism', v)} />
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <EditableList label="Entregáveis" items={draft.deliverables} onChange={(v) => set('deliverables', v)} tone="royal" />
        <div className="space-y-3">
          <TextField label="Urgência / escassez" value={draft.urgency} onChange={(v) => set('urgency', v)} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Preço" prefix="R$" value={draft.price} onChange={(v) => set('price', v)} />
            <NumberField label="Âncora (de)" prefix="R$" value={draft.priceAnchor} onChange={(v) => set('priceAnchor', v)} />
          </div>
        </div>
      </div>

      {/* Bonus */}
      <div className="mt-4">
        <BonusTable bonuses={draft.bonuses} onChange={(v) => set('bonuses', v)} />
      </div>

      {/* Resumo visual da oferta: âncora riscada -> preço; valor entregue vs cobrado */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gold/40 bg-gold/5 px-4 py-4 text-center">
          <div className="text-xs uppercase tracking-wider text-muted">Preço</div>
          <div className="mt-1 flex items-baseline justify-center gap-2">
            {draft.priceAnchor > 0 && (
              <span className="text-lg text-muted line-through">{brl(draft.priceAnchor)}</span>
            )}
            <span className="font-serif text-3xl font-semibold text-goldsoft">{brl(draft.price)}</span>
          </div>
        </div>
        <div className="rounded-xl border border-sage/40 bg-sage/5 px-4 py-4 text-center">
          <div className="text-xs uppercase tracking-wider text-muted">Valor entregue (bônus + produto)</div>
          <div className="mt-1 font-serif text-3xl font-semibold text-sage">{brl(deliveredValue)}</div>
          <div className="mt-1 text-xs text-muted">
            Cobrando apenas <strong className="text-cream">{brl(draft.price)}</strong>
          </div>
        </div>
      </div>

      {/* Equacao de Valor (Hormozi) */}
      <div className="mt-6 rounded-2xl border border-line bg-panel2 p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-gold">⚖️</span>
          <span className="font-serif text-base font-semibold text-cream">Equação de Valor (Hormozi)</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ValueFactor label="Resultado dos sonhos" hint="quão desejável é o resultado" value={ve.dreamOutcome} onChange={(v) => setVE('dreamOutcome', v)} />
          <ValueFactor label="Percepção de sucesso" hint="quanto acreditam que vai funcionar" value={ve.perceivedLikelihood} onChange={(v) => setVE('perceivedLikelihood', v)} />
          <ValueFactor label="Tempo até o resultado" hint="quanto demora" value={ve.timeDelay} onChange={(v) => setVE('timeDelay', v)} invert />
          <ValueFactor label="Esforço & sacrifício" hint="quanto custa em esforço" value={ve.effortSacrifice} onChange={(v) => setVE('effortSacrifice', v)} invert />
        </div>

        {/* Indice de valor */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm text-muted">Índice de Valor</span>
            <span className="font-serif text-2xl font-semibold text-goldsoft">{valueIndex}<span className="text-sm text-muted">/100</span></span>
          </div>
          <Bar value={valueIndex} tone="gold" />
          <p className="mt-1 text-xs text-muted">Quanto maior, mais irresistível é a oferta.</p>
        </div>
      </div>

      <SaveBar status={status} dirty={dirty} onSave={() => save(draft)} hint={dirty ? 'Oferta com alterações não salvas.' : 'Oferta salva.'} />
    </Card>
  )
}

// ===========================================================================
// Secao principal (default export)
// ===========================================================================
export default function AvatarOfferSection() {
  const { workspace, loading, error, reload, saveStatus, save } = useWorkspace()

  if (loading) return <LoadingBlock label="Carregando estratégia…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!workspace) return <LoadingBlock label="Carregando estratégia…" />

  return (
    <div className="fade-in space-y-6">
      <SectionHeader
        title="Avatar & Oferta"
        subtitle="Defina para quem você fala e o que você oferece."
      />

      <AvatarBlock saved={workspace.avatars} save={(v) => save('avatars', v)} status={saveStatus} />
      <NicheBlock saved={workspace.niche} save={(v) => save('niche', v)} status={saveStatus} />
      <OfferBlock saved={workspace.offer} save={(v) => save('offer', v)} status={saveStatus} />
    </div>
  )
}
