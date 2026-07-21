// Cliente da API. Todas as chamadas passam pelo proxy /api -> servidor Express.
import type {
  AnalyticsPayload,
  TrendsPayload,
  BenchmarkPayload,
  AIAnalysis,
  AIAnalysisRequest,
  Workspace,
  WorkspaceSection,
  MarketSignalsPayload,
  MarketResearch,
  Avatar,
  AvatarGenRequest,
  PaidTrafficPayload,
  TrafficAnalysis,
  ExpansionIdeas,
  SubscribersPayload,
  MarketSizePayload,
} from '../types'

// Base do backend. Em dev/local fica vazia (usa o proxy /api do Vite).
// Em producao, defina VITE_API_BASE com a URL do backend (ex.: Render) OU
// deixe vazia e use um proxy /api no host (netlify.toml / vercel.json).
const API_BASE = import.meta.env.VITE_API_BASE ?? ''

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`)
  if (!res.ok) throw new Error(`Falha ao carregar ${path} (${res.status})`)
  return res.json() as Promise<T>
}

async function send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Falha ao enviar ${path} (${res.status})`)
  return res.json() as Promise<T>
}

export const api = {
  // Aba 1 — conteudo
  analytics: () => get<AnalyticsPayload>('/analytics'),
  trends: () => get<TrendsPayload>('/trends'),
  benchmark: () => get<BenchmarkPayload>('/benchmark'),
  analyze: (req: AIAnalysisRequest) => send<AIAnalysis>('POST', '/ai/analyze', req),

  // Aba 2 — marketing tradicional
  getWorkspace: () => get<Workspace>('/workspace'),
  saveSection: <K extends WorkspaceSection>(section: K, value: Workspace[K]) =>
    send<Workspace>('PUT', '/workspace', { section, value }),
  marketSignals: () => get<MarketSignalsPayload>('/market/signals'),
  research: () => send<MarketResearch>('POST', '/ai/research', {}),

  // Aba 3 — trafego pago
  paidTraffic: () => get<PaidTrafficPayload>('/paid-traffic'),
  analyzeTraffic: () => send<TrafficAnalysis>('POST', '/ai/traffic', {}),
  generateAvatar: (req: AvatarGenRequest) => send<Avatar>('POST', '/ai/avatar', req),

  // Expansao
  suggestExpansion: () => send<ExpansionIdeas>('POST', '/ai/expansion', {}),

  // Assinantes (demografia + ML)
  subscribers: () => get<SubscribersPayload>('/subscribers'),

  // Tamanho de mercado (TAM/SAM/SOM, IBGE real)
  marketSize: () => get<MarketSizePayload>('/market/size'),
}
