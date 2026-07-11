// Utilidades de formatacao (pt-BR) usadas por todas as secoes.

export function compact(n: number): string {
  return new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function int(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(Math.round(n))
}

export function pct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`
}

// Recebe fracao 0..1 e devolve "4,2%"
export function ratioPct(r: number, digits = 1): string {
  return `${(r * 100).toFixed(digits).replace('.', ',')}%`
}

export function signed(n: number, digits = 1): string {
  const s = n.toFixed(digits)
  return n >= 0 ? `+${s}` : s
}

export function dateShort(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export function relativeTime(iso: string): string {
  const d = new Date(iso).getTime()
  const now = Date.now()
  const diff = Math.round((d - now) / 1000)
  const abs = Math.abs(diff)
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86400), 'day')
}
