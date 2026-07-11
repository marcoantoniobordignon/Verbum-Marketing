import { useState } from 'react'
import { useFetch } from '../../lib/useFetch'
import { api } from '../../lib/api'
import { LoadingBlock, ErrorBlock, SectionHeader, Pill } from '../../components/ui'
import { relativeTime } from '../../lib/format'
import DemographicsPanel from './subscribers/DemographicsPanel'
import MLPanel from './subscribers/MLPanel'

type View = 'perfil' | 'ml'

export default function SubscribersSection() {
  const [view, setView] = useState<View>('perfil')
  const { data, loading, error, reload } = useFetch(() => api.subscribers(), [])

  if (loading) return <LoadingBlock label="Carregando base de assinantes…" />
  if (error) return <ErrorBlock error={error} onRetry={reload} />
  if (!data) return <ErrorBlock error="Sem dados de assinantes." onRetry={reload} />

  return (
    <div className="fade-in space-y-6">
      <SectionHeader
        icon="👥"
        title="Assinantes"
        subtitle={`${data.total.toLocaleString('pt-BR')} assinantes · atualizado ${relativeTime(data.updatedAt)}`}
        right={
          data.source === 'synthetic' ? (
            <Pill tone="gold">base de demonstração</Pill>
          ) : (
            <Pill tone="sage">● dados reais</Pill>
          )
        }
      />

      {/* Sub-navegacao interna */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setView('perfil')}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
            view === 'perfil'
              ? 'border-gold/50 bg-gold/10 text-goldsoft'
              : 'border-line bg-panel text-muted hover:text-cream'
          }`}
        >
          📊 Perfil dos Assinantes
        </button>
        <button
          onClick={() => setView('ml')}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
            view === 'ml'
              ? 'border-gold/50 bg-gold/10 text-goldsoft'
              : 'border-line bg-panel text-muted hover:text-cream'
          }`}
        >
          🤖 Machine Learning
        </button>
      </div>

      {view === 'perfil' ? <DemographicsPanel data={data} /> : <MLPanel data={data} />}
    </div>
  )
}
