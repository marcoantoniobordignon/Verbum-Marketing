// Kit de campos editaveis reutilizado pelas secoes de estrategia (aba 2).
import React, { useState } from 'react'
import type { SaveStatus } from '../lib/workspace'

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="mb-1 block text-xs uppercase tracking-wider text-muted">{children}</label>
}

const inputBase =
  'w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-cream outline-none transition focus:border-gold/60'

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  textarea,
  rows = 3,
}: {
  label?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  textarea?: boolean
  rows?: number
}) {
  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      {textarea ? (
        <textarea
          className={inputBase}
          value={value}
          rows={rows}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={inputBase}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  prefix,
  step = 1,
}: {
  label?: string
  value: number
  onChange: (v: number) => void
  suffix?: string
  prefix?: string
  step?: number
}) {
  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className="flex items-center gap-1.5 rounded-lg border border-line bg-ink/60 px-3 py-2 focus-within:border-gold/60">
        {prefix && <span className="text-sm text-muted">{prefix}</span>}
        <input
          type="number"
          step={step}
          className="w-full bg-transparent text-sm text-cream outline-none"
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        />
        {suffix && <span className="text-sm text-muted">{suffix}</span>}
      </div>
    </div>
  )
}

// Lista editavel de strings: adicionar, editar e remover itens.
export function EditableList({
  label,
  items,
  onChange,
  placeholder = 'Adicionar item…',
  tone = 'default',
}: {
  label?: string
  items: string[]
  onChange: (items: string[]) => void
  placeholder?: string
  tone?: 'default' | 'sage' | 'rose' | 'gold' | 'royal'
}) {
  const [draft, setDraft] = useState('')

  const bullet: Record<string, string> = {
    default: 'text-gold',
    sage: 'text-sage',
    rose: 'text-rose',
    gold: 'text-gold',
    royal: 'text-royal',
  }

  const add = () => {
    const v = draft.trim()
    if (!v) return
    onChange([...items, v])
    setDraft('')
  }

  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      <ul className="space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="group flex items-start gap-2 rounded-lg border border-line bg-ink/40 px-3 py-1.5">
            <span className={`mt-0.5 ${bullet[tone]}`}>•</span>
            <input
              className="w-full bg-transparent text-sm text-cream outline-none"
              value={it}
              onChange={(e) => {
                const next = [...items]
                next[i] = e.target.value
                onChange(next)
              }}
            />
            <button
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="text-muted opacity-0 transition hover:text-rose group-hover:opacity-100"
              title="Remover"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input
          className={inputBase}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button onClick={add} className="btn-ghost whitespace-nowrap px-3">
          + Add
        </button>
      </div>
    </div>
  )
}

// Barra de salvar com feedback de status.
export function SaveBar({
  status,
  onSave,
  dirty,
  hint,
}: {
  status: SaveStatus
  onSave: () => void
  dirty: boolean
  hint?: string
}) {
  const label =
    status === 'saving' ? 'Salvando…' : status === 'saved' ? 'Salvo ✓' : status === 'error' ? 'Erro ao salvar' : 'Salvar alterações'
  return (
    <div className="sticky bottom-4 z-10 mt-6 flex items-center justify-between gap-4 rounded-xl border border-line bg-panel2/95 px-4 py-3 shadow-glow backdrop-blur">
      <span className="text-xs text-muted">
        {hint ?? (dirty ? 'Você tem alterações não salvas.' : 'Tudo salvo.')}
      </span>
      <button
        onClick={onSave}
        disabled={status === 'saving' || (!dirty && status !== 'error')}
        className={`btn-gold ${status === 'saved' ? 'bg-sage' : ''}`}
      >
        {label}
      </button>
    </div>
  )
}
