import { useState } from 'react'
import ContentMarketing from './views/ContentMarketing'
import TraditionalMarketing from './views/TraditionalMarketing'
import PaidTraffic from './views/PaidTraffic'
import Expansion from './views/Expansion'
import Flows from './views/Flows'

type Tab = 'conteudo' | 'campanhas' | 'trafego' | 'expansao' | 'fluxos'

export default function App() {
  const [tab, setTab] = useState<Tab>('conteudo')

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <img src="/verbum.svg" alt="Verbum" className="h-9 w-9 rounded-xl" />
            <div>
              <div className="font-serif text-xl font-semibold leading-none text-cream">
                Verbum <span className="text-gold">·</span> Marketing
              </div>
              <div className="text-xs text-muted">Aprendizado e app católico</div>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-2xl border border-line bg-panel p-1">
            <TabButton active={tab === 'conteudo'} onClick={() => setTab('conteudo')}>
              Marketing de Conteúdo
            </TabButton>
            <TabButton active={tab === 'campanhas'} onClick={() => setTab('campanhas')}>
              Campanhas & Estratégia
            </TabButton>
            <TabButton active={tab === 'trafego'} onClick={() => setTab('trafego')}>
              Tráfego Pago
            </TabButton>
            <TabButton active={tab === 'expansao'} onClick={() => setTab('expansao')}>
              Expansão
            </TabButton>
            <TabButton active={tab === 'fluxos'} onClick={() => setTab('fluxos')}>
              Funis & Fluxos
            </TabButton>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {tab === 'conteudo' && <ContentMarketing />}
        {tab === 'campanhas' && <TraditionalMarketing />}
        {tab === 'trafego' && <PaidTraffic />}
        {tab === 'expansao' && <Expansion />}
        {tab === 'fluxos' && <Flows />}
      </main>

      <footer className="mx-auto max-w-[1400px] px-6 pb-10 pt-4 text-center text-xs text-muted">
        Verbum · Painel de Marketing — dados de conectores (troque as chaves no <code>.env</code> para dados ao vivo)
      </footer>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
        active ? 'bg-gold-fade text-ink shadow-soft' : 'text-muted hover:text-cream'
      }`}
    >
      {children}
    </button>
  )
}

