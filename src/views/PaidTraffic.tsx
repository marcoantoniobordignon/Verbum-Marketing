import { useState } from 'react'
import { useFetch } from '../lib/useFetch'
import { api } from '../lib/api'
import { LoadingBlock, ErrorBlock } from '../components/ui'
import OverviewSection from './paid/OverviewSection'
import CampaignsSection from './paid/CampaignsSection'
import FunnelCreativesSection from './paid/FunnelCreativesSection'
import AiTrafficSection from './paid/AiTrafficSection'

type SubTab = 'overview' | 'campanhas' | 'funil' | 'ia'

const SUBTABS: { id: SubTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Visão Geral', icon: '🎯' },
  { id: 'campanhas', label: 'Campanhas', icon: '📋' },
  { id: 'funil', label: 'Funil & Criativos', icon: '🔻' },
  { id: 'ia', label: 'Análise por IA', icon: '✨' },
]

export default function PaidTraffic() {
  const [sub, setSub] = useState<SubTab>('overview')
  const { data, loading, error, reload } = useFetch(() => api.paidTraffic(), [])

  return (
    <div className="fade-in">
      <div className="mb-8 flex flex-wrap items-center gap-2">
        {SUBTABS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSub(s.id)}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
              sub === s.id
                ? 'border-gold/50 bg-gold/10 text-goldsoft'
                : 'border-line bg-panel text-muted hover:text-cream'
            }`}
          >
            <span>{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>

      {loading && <LoadingBlock label="Carregando tráfego pago…" />}
      {error && <ErrorBlock error={error} onRetry={reload} />}
      {data && (
        <>
          {sub === 'overview' && <OverviewSection data={data} />}
          {sub === 'campanhas' && <CampaignsSection data={data} />}
          {sub === 'funil' && <FunnelCreativesSection data={data} />}
          {sub === 'ia' && <AiTrafficSection data={data} />}
        </>
      )}
    </div>
  )
}
