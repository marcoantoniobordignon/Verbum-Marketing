import { useState } from 'react'
import ContentMarketing from './views/ContentMarketing'
import TraditionalMarketing from './views/TraditionalMarketing'
import PaidTraffic from './views/PaidTraffic'
import Expansion from './views/Expansion'
import Flows from './views/Flows'

type Tab = 'conteudo' | 'campanhas' | 'trafego' | 'expansao' | 'fluxos'

const TAB_LABEL: Record<Tab, string> = {
  conteudo: 'Marketing de Conteúdo',
  campanhas: 'Campanhas & Estratégia',
  trafego: 'Tráfego Pago',
  expansao: 'Expansão',
  fluxos: 'Funis & Fluxos',
}

export default function App() {
  const [tab, setTab] = useState<Tab>('conteudo')

  // Exporta a aba atual como PDF (via impressão do navegador). O CSS de
  // impressão (index.css) deixa tudo claro e legível — ótimo para colar no
  // Claude e pensar estratégia. O title vira o nome sugerido do arquivo.
  function exportPdf() {
    const prev = document.title
    document.title = `Verbum Marketing — ${TAB_LABEL[tab]}`
    window.print()
    setTimeout(() => (document.title = prev), 500)
  }

  const generatedAt = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Top bar */}
      <header className="no-print sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur">
        <div className="mx-auto max-w-[1400px] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/verbum.svg"
                alt="Verbum"
                className="h-8 w-8 shrink-0 rounded-xl sm:h-9 sm:w-9"
              />
              <div className="min-w-0">
                <div className="truncate font-serif text-base font-semibold leading-none text-cream sm:text-xl">
                  Verbum <span className="text-gold">·</span> Marketing
                </div>
                <div className="hidden text-xs text-muted sm:block">
                  Aprendizado e app católico
                </div>
              </div>
            </div>

            <button
              onClick={exportPdf}
              className="btn-ghost inline-flex shrink-0 items-center gap-2"
              title="Exportar esta aba como PDF"
            >
              <span aria-hidden>⬇︎</span>
              <span className="hidden sm:inline">Exportar </span>PDF
            </button>
          </div>

          {/* Nav — rola horizontalmente no mobile */}
          <nav className="mt-3 flex items-center gap-1 overflow-x-auto rounded-2xl border border-line bg-panel p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
              <TabButton key={t} active={tab === t} onClick={() => setTab(t)}>
                {TAB_LABEL[t]}
              </TabButton>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
        {/* Cabeçalho só de impressão (relatório) */}
        <div className="print-title">
          <h1>Verbum · Marketing — {TAB_LABEL[tab]}</h1>
          <p>Relatório gerado em {generatedAt}</p>
        </div>

        {tab === 'conteudo' && <ContentMarketing />}
        {tab === 'campanhas' && <TraditionalMarketing />}
        {tab === 'trafego' && <PaidTraffic />}
        {tab === 'expansao' && <Expansion />}
        {tab === 'fluxos' && <Flows />}
      </main>

      <footer className="no-print mx-auto max-w-[1400px] px-4 pb-10 pt-4 text-center text-xs text-muted sm:px-6">
        Verbum · Painel de Marketing — dados de conectores (troque as chaves no{' '}
        <code>.env</code> para dados ao vivo)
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
      className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition sm:px-4 ${
        active ? 'bg-gold-fade text-ink shadow-soft' : 'text-muted hover:text-cream'
      }`}
    >
      {children}
    </button>
  )
}
