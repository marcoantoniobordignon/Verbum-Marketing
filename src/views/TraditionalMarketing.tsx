import { useState } from 'react'
import { WorkspaceProvider } from '../lib/workspace'
import AvatarOfferSection from './strategy/AvatarOfferSection'
import ProactiveStrategiesSection from './strategy/ProactiveStrategiesSection'
import SwotBenchmarkSection from './strategy/SwotBenchmarkSection'
import KpisSection from './strategy/KpisSection'
import SubscribersSection from './strategy/SubscribersSection'
import JourneySection from './strategy/JourneySection'
import MarketSizeSection from './strategy/MarketSizeSection'

type SubTab = 'avatar' | 'estrategias' | 'jornada' | 'mercado' | 'swot' | 'kpis' | 'assinantes'

const SUBTABS: { id: SubTab; label: string; icon: string }[] = [
  { id: 'avatar', label: 'Avatar & Oferta', icon: '🧍' },
  { id: 'estrategias', label: 'Estratégias Proativas', icon: '🎯' },
  { id: 'jornada', label: 'Jornada do Cliente', icon: '🧭' },
  { id: 'mercado', label: 'Tamanho de Mercado', icon: '🌐' },
  { id: 'swot', label: 'SWOT & Benchmark', icon: '🗺️' },
  { id: 'kpis', label: 'KPIs', icon: '📊' },
  { id: 'assinantes', label: 'Assinantes', icon: '👥' },
]

export default function TraditionalMarketing() {
  const [sub, setSub] = useState<SubTab>('avatar')

  return (
    <WorkspaceProvider>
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

        {sub === 'avatar' && <AvatarOfferSection />}
        {sub === 'estrategias' && <ProactiveStrategiesSection />}
        {sub === 'jornada' && <JourneySection />}
        {sub === 'mercado' && <MarketSizeSection />}
        {sub === 'swot' && <SwotBenchmarkSection />}
        {sub === 'kpis' && <KpisSection />}
        {sub === 'assinantes' && <SubscribersSection />}
      </div>
    </WorkspaceProvider>
  )
}
