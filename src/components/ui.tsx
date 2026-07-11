// Kit de UI compartilhado por todas as secoes do sistema.
import React from 'react'
import { signed } from '../lib/format'

export function Card({
  children,
  className = '',
  elevated = false,
}: {
  children: React.ReactNode
  className?: string
  elevated?: boolean
}) {
  return (
    <div
      className={`card ${elevated ? 'bg-panel2' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

export function SectionHeader({
  icon,
  title,
  subtitle,
  right,
}: {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  right?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="section-title">
          {icon && <span className="text-gold">{icon}</span>}
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

// Variacao com cor + seta. positive = verde, negative = rosa/vinho.
export function Delta({
  value,
  suffix = '%',
  invert = false,
}: {
  value: number
  suffix?: string
  invert?: boolean
}) {
  const good = invert ? value < 0 : value >= 0
  return (
    <span
      className={`inline-flex items-center gap-1 text-sm font-semibold ${
        good ? 'text-sage' : 'text-rose'
      }`}
    >
      <span>{value >= 0 ? '▲' : '▼'}</span>
      {signed(value)}
      {suffix}
    </span>
  )
}

export function Stat({
  label,
  value,
  delta,
  hint,
}: {
  label: string
  value: React.ReactNode
  delta?: number
  hint?: string
}) {
  return (
    <div className="card card-pad">
      <div className="stat-label">{label}</div>
      <div className="mt-2 flex items-baseline gap-2">
        <div className="font-serif text-3xl font-semibold text-cream">{value}</div>
        {delta !== undefined && <Delta value={delta} />}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  )
}

export function Pill({
  children,
  tone = 'default',
}: {
  children: React.ReactNode
  tone?: 'default' | 'gold' | 'sage' | 'rose' | 'royal'
}) {
  const tones: Record<string, string> = {
    default: 'border-line bg-panel text-muted',
    gold: 'border-gold/40 bg-gold/10 text-goldsoft',
    sage: 'border-sage/40 bg-sage/10 text-sage',
    rose: 'border-rose/40 bg-rose/10 text-rose',
    royal: 'border-royal/50 bg-royal/15 text-cream',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-line/40 ${className}`} />
}

export function LoadingBlock({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card card-pad">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-8 w-32" />
          <Skeleton className="mt-4 h-20 w-full" />
        </div>
      ))}
      <div className="col-span-full text-center text-sm text-muted">{label}</div>
    </div>
  )
}

export function ErrorBlock({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="card card-pad border-rose/40">
      <div className="text-sm text-rose">Ocorreu um erro: {error}</div>
      {onRetry && (
        <button className="btn-ghost mt-3" onClick={onRetry}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}

export function NetworkBadge({ network }: { network: 'instagram' | 'tiktok' | 'ambos' }) {
  const map = {
    instagram: { label: 'Instagram', emoji: '📸', tone: 'rose' as const },
    tiktok: { label: 'TikTok', emoji: '🎵', tone: 'royal' as const },
    ambos: { label: 'Ambos', emoji: '✦', tone: 'gold' as const },
  }
  const m = map[network]
  return (
    <Pill tone={m.tone}>
      <span>{m.emoji}</span>
      {m.label}
    </Pill>
  )
}

// Barra de progresso simples (0..100 ou fracao com max custom).
export function Bar({ value, max = 100, tone = 'gold' }: { value: number; max?: number; tone?: string }) {
  const toneMap: Record<string, string> = {
    gold: 'bg-gold-fade',
    sage: 'bg-sage',
    royal: 'bg-royal',
    rose: 'bg-rose',
  }
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line/50">
      <div
        className={`h-full rounded-full ${toneMap[tone] ?? toneMap.gold}`}
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  )
}
