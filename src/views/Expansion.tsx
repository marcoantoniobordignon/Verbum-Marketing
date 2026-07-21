import { useState } from 'react'
import { WorkspaceProvider } from '../lib/workspace'
import ExpansionBoard from './expansion/ExpansionBoard'
import AnsoffMatrix from './expansion/AnsoffMatrix'
import ExpansionRoadmap from './expansion/ExpansionRoadmap'
import RevenueSimulator from './expansion/RevenueSimulator'
import ProductLadder from './expansion/ProductLadder'
import ProductLifecycle from './expansion/ProductLifecycle'

type SubTab = 'kanban' | 'esteira' | 'ciclo' | 'ansoff' | 'roadmap' | 'simulador'

const SUBTABS: { id: SubTab; label: string; icon: string }[] = [
  { id: 'kanban', label: 'Kanban', icon: '🗂️' },
  { id: 'esteira', label: 'Esteira & Ecossistema', icon: '🪜' },
  { id: 'ciclo', label: 'Ciclo de Vida', icon: '🔄' },
  { id: 'ansoff', label: 'Matriz Ansoff', icon: '🧭' },
  { id: 'roadmap', label: 'Roadmap', icon: '🛣️' },
  { id: 'simulador', label: 'Simulador de Receita', icon: '🧮' },
]

export default function Expansion() {
  const [sub, setSub] = useState<SubTab>('kanban')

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

        {sub === 'kanban' && <ExpansionBoard />}
        {sub === 'esteira' && <ProductLadder />}
        {sub === 'ciclo' && <ProductLifecycle />}
        {sub === 'ansoff' && <AnsoffMatrix />}
        {sub === 'roadmap' && <ExpansionRoadmap />}
        {sub === 'simulador' && <RevenueSimulator />}
      </div>
    </WorkspaceProvider>
  )
}
