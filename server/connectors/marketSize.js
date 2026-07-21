// ===========================================================================
// Conector de Tamanho de Mercado — dados REAIS do IBGE (sem chave).
// Busca a populacao estimada por UF (agregado 6579, variavel 9324), soma para
// o total do Brasil e agrupa por regiao. Serve de âncora real para o cálculo
// de TAM/SAM/SOM (o funil de premissas é aplicado no cliente).
//
// Cache de 24h (populacao muda devagar) + fallback para numeros-semente.
// ===========================================================================

import { fetchJSON, withCache } from '../lib/http.js'
import { readCache, writeCache, readCacheStale } from '../lib/cache.js'

const MARKET_TTL_MS = 24 * 60 * 60 * 1000 // 24h

// Regiao a partir do 1o digito do codigo da UF (padrao IBGE).
const REGION_BY_FIRST = { '1': 'Norte', '2': 'Nordeste', '3': 'Sudeste', '4': 'Sul', '5': 'Centro-Oeste' }

const REFERENCES = [
  { label: 'População do Brasil', value: 'IBGE — estimativa por UF (agregado 6579)', source: 'IBGE', url: 'https://servicodados.ibge.gov.br/api/docs/agregados' },
  { label: 'Católicos no Brasil', value: '≈ 56,7% (Censo Demográfico 2022)', source: 'IBGE Censo 2022', url: 'https://www.ibge.gov.br/' },
  { label: 'Acesso à internet', value: '≈ 84% dos domicílios/indivíduos', source: 'IBGE PNAD Contínua TIC', url: 'https://www.ibge.gov.br/' },
]

async function fetchIbge() {
  const url =
    'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N3[all]'
  const j = await fetchJSON(url, { timeout: 9000 })
  const series = j?.[0]?.resultados?.[0]?.series || []
  if (!series.length) throw new Error('IBGE sem séries')

  const byState = []
  const regionMap = new Map()
  let year = ''
  let total = 0

  for (const s of series) {
    const id = String(s.localidade?.id || '')
    const name = s.localidade?.nome || id
    const periodo = Object.keys(s.serie || {})[0]
    year = periodo || year
    const pop = parseInt(s.serie?.[periodo] || '0', 10) || 0
    total += pop
    byState.push({ uf: id, name, population: pop })
    const region = REGION_BY_FIRST[id[0]] || 'Outras'
    regionMap.set(region, (regionMap.get(region) || 0) + pop)
  }

  const byRegion = [...regionMap.entries()]
    .map(([region, population]) => ({
      region,
      population,
      pct: total ? Number(((population / total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.population - a.population)

  byState.sort((a, b) => b.population - a.population)

  return {
    source: 'IBGE',
    live: true,
    note: `População real por UF (IBGE, ${year}). Percentuais de religião/internet são de referência (Censo/PNAD) e editáveis nas premissas.`,
    populationYear: year,
    brazilPopulation: total,
    byRegion,
    byState,
    references: REFERENCES,
  }
}

// Fallback estatico (usado se o IBGE falhar). Numeros aproximados 2024/2025.
function seedMarket() {
  const byRegion = [
    { region: 'Sudeste', population: 89000000, pct: 41.8 },
    { region: 'Nordeste', population: 54600000, pct: 25.6 },
    { region: 'Sul', population: 30400000, pct: 14.3 },
    { region: 'Norte', population: 18400000, pct: 8.6 },
    { region: 'Centro-Oeste', population: 16800000, pct: 7.9 },
  ]
  return {
    source: 'seed',
    live: false,
    note: 'IBGE indisponível — números de referência aproximados. Recarregue para tentar os dados reais.',
    populationYear: '≈2024',
    brazilPopulation: byRegion.reduce((a, b) => a + b.population, 0),
    byRegion,
    byState: [],
    references: REFERENCES,
  }
}

export async function getMarketSize() {
  const cached = readCache('market-size', MARKET_TTL_MS)
  if (cached) return { updatedAt: new Date().toISOString(), ...cached }

  try {
    const data = await fetchIbge()
    writeCache('market-size', data)
    return { updatedAt: new Date().toISOString(), ...data }
  } catch (e) {
    console.warn('[market] IBGE indisponível:', e.message)
    const stale = readCacheStale('market-size')
    if (stale) return { updatedAt: new Date().toISOString(), ...stale }
    return { updatedAt: new Date().toISOString(), ...seedMarket() }
  }
}
