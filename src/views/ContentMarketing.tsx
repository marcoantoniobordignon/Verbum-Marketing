import { useState } from 'react'
import AnalyticsSection from './content/AnalyticsSection'
import TrendsSection from './content/TrendsSection'
import BenchmarkSection from './content/BenchmarkSection'
import AIAnalystSection from './content/AIAnalystSection'

type SubTab = 'analytics' | 'trends' | 'benchmark' | 'ia'

const SUBTABS: { id: SubTab; label: string; icon: string }[] = [
  { id: 'analytics', label: 'Analytics', icon: '📊' },
  { id: 'trends', label: 'Trends', icon: '📈' },
  { id: 'benchmark', label: 'Benchmark', icon: '⚖️' },
  { id: 'ia', label: 'Análise por IA', icon: '✨' },
]

export default function ContentMarketing() {
  const [sub, setSub] = useState<SubTab>('analytics')

  return (
    <div className="fade-in">
      {/* Sub-navegacao interna da aba de conteudo */}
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

      {sub === 'analytics' && <AnalyticsSection />}
      {sub === 'trends' && <TrendsSection />}
      {sub === 'benchmark' && <BenchmarkSection />}
      {sub === 'ia' && <AIAnalystSection />}
    </div>
  )
}
