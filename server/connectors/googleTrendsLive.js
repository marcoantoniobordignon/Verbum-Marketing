// ===========================================================================
// Busca REAL no Google Trends (sem chave de API).
// Usa os endpoints publicos via pacote google-trends-api.
//
// Cuidados: o Google aplica rate limit (429) e responde HTML de erro. Aqui:
//   - requisicoes sequenciais e espacadas;
//   - deteccao de resposta HTML/erro (nao-JSON);
//   - timeout por requisicao;
//   - cada passo e best-effort: falha parcial degrada com elegancia.
// O cache/fallback fica por conta de trends.js.
// ===========================================================================

import googleTrends from 'google-trends-api'

const GEO = 'BR'
const REQ_DELAY_MS = 1500
const REQ_TIMEOUT_MS = 9000

// Termos-nucleo do nicho (inequivocamente religiosos p/ evitar ruido, ex.:
// "oração" tambem significa frase gramatical em pt-BR).
const ANCHOR = 'oração do dia'
const CORE_TERMS = [
  'oração do dia',
  'santo do dia',
  'evangelho do dia',
  'liturgia diária',
  'terço',
  'bíblia sagrada',
  'novena',
  'salmo 91',
]
// Sementes usadas para descobrir queries em ascensao (breakouts) do nicho.
const DISCOVERY_SEEDS = ['santo do dia', 'evangelho do dia', 'terço', 'novena']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Envolve uma chamada do google-trends-api com timeout e deteccao de HTML/429.
async function gt(method, options) {
  const call = googleTrends[method](options)
  const timeout = new Promise((_, rej) =>
    setTimeout(() => rej(new Error('timeout')), REQ_TIMEOUT_MS),
  )
  const raw = await Promise.race([call, timeout])
  if (typeof raw !== 'string' || raw.trim().startsWith('<')) {
    throw new Error('rate-limited') // Google devolveu HTML (429/erro)
  }
  return JSON.parse(raw)
}

function dateRange(days) {
  const endTime = new Date()
  const startTime = new Date()
  startTime.setDate(startTime.getDate() - days)
  return { startTime, endTime }
}

// Media dos ultimos `n` pontos para a serie do indice `idx`.
function tailAvg(rows, idx, n) {
  const slice = rows.slice(-n)
  const vals = slice.map((r) => r.value[idx]).filter((v) => typeof v === 'number')
  if (!vals.length) return 0
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

async function interestBatch(keywords) {
  const { startTime, endTime } = dateRange(90)
  const j = await gt('interestOverTime', { keyword: keywords, startTime, endTime, geo: GEO })
  const rows = j?.default?.timelineData || []
  return keywords.map((kw, i) => ({
    kw,
    last30: tailAvg(rows, i, 30),
    prev30: tailAvg(rows.slice(0, -30), i, 30),
  }))
}

// --- limpeza de queries em ascensao ----------------------------------------
const NOISE = [
  'subordinada', 'coordenada', 'adverbial', 'substantiva', 'adjetiva',
  'sujeito', 'predicado', 'conjunção', 'conjuncao', 'sintática', 'sintatica',
]
const MONTHS = 'jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro'

function isDateLike(q) {
  return (
    new RegExp(`\\b\\d{1,2}\\s*(de\\s+)?(${MONTHS})`, 'i').test(q) ||
    /\b\d{1,2}\/\d{1,2}/.test(q) ||
    /\b(19|20)\d{2}\b/.test(q) ||
    /\b\d{1,2}\/\d{2}\b/.test(q)
  )
}

function cleanQuery(q) {
  const s = q.trim().toLowerCase()
  if (s.length < 4) return null
  if (isDateLike(s)) return null
  if (NOISE.some((n) => s.includes(n))) return null
  return s
}

function parseGrowth(formattedValue) {
  if (!formattedValue) return { pct: 0, breakout: false }
  if (/breakout/i.test(formattedValue)) return { pct: 900, breakout: true }
  const m = formattedValue.replace(/[.,]/g, '').match(/(\d+)\s*%/)
  return { pct: m ? Number(m[1]) : 0, breakout: false }
}

async function relatedFor(term) {
  const { startTime, endTime } = dateRange(90)
  const j = await gt('relatedQueries', { keyword: term, geo: GEO, startTime, endTime })
  const lists = j?.default?.rankedList || []
  const top = (lists[0]?.rankedKeyword || []).slice(0, 6).map((k) => k.query)
  const rising = (lists[1]?.rankedKeyword || []).map((k) => ({
    query: k.query,
    ...parseGrowth(k.formattedValue),
  }))
  return { top, rising }
}

// ---------------------------------------------------------------------------
// Monta a lista de TrendTerm[] com dados 100% reais do Google Trends.
// Lanca erro se o passo essencial (ranking de interesse) falhar.
// ---------------------------------------------------------------------------
export async function fetchGoogleTrends() {
  // 1) Ranking de interesse em 2 lotes que compartilham a ancora (indice 0).
  const batchA = [ANCHOR, ...CORE_TERMS.filter((t) => t !== ANCHOR).slice(0, 4)]
  const batchB = [ANCHOR, ...CORE_TERMS.filter((t) => t !== ANCHOR).slice(4)]

  const resA = await interestBatch(batchA)
  await sleep(REQ_DELAY_MS)
  const resB = await interestBatch(batchB)

  // Reescala o lote B para a escala do lote A usando a ancora.
  const anchorA = resA.find((r) => r.kw === ANCHOR)?.last30 || 0
  const anchorB = resB.find((r) => r.kw === ANCHOR)?.last30 || 0
  const factor = anchorB > 0 ? anchorA / anchorB : 1

  const merged = new Map()
  for (const r of resA) merged.set(r.kw, { last30: r.last30, prev30: r.prev30 })
  for (const r of resB) {
    if (r.kw === ANCHOR) continue
    merged.set(r.kw, { last30: r.last30 * factor, prev30: r.prev30 * factor })
  }

  const maxVal = Math.max(...[...merged.values()].map((v) => v.last30), 1)

  // 2) Related + rising para as sementes de descoberta (best-effort cada).
  const relatedMap = new Map()
  const risingPool = []
  for (const seed of DISCOVERY_SEEDS) {
    await sleep(REQ_DELAY_MS)
    try {
      const { top, rising } = await relatedFor(seed)
      relatedMap.set(seed, top)
      for (const r of rising) {
        const c = cleanQuery(r.query)
        if (c) risingPool.push({ query: c, pct: r.pct, breakout: r.breakout })
      }
    } catch {
      /* semente sem related; segue */
    }
  }

  // 3) Monta os TrendTerm dos termos-nucleo (interesse/variacao reais).
  const coreTerms = CORE_TERMS.map((kw) => {
    const m = merged.get(kw) || { last30: 0, prev30: 0 }
    const interest = Math.round((m.last30 / maxVal) * 100)
    const changePct =
      m.prev30 > 0 ? Number((((m.last30 - m.prev30) / m.prev30) * 100).toFixed(1)) : 0
    // breakout se aparecer forte crescimento ou bater com a pool de rising.
    const inRising = risingPool.find((r) => r.query.includes(kw) || kw.includes(r.query))
    return {
      term: kw,
      interest,
      changePct,
      breakout: changePct >= 80 || Boolean(inRising?.breakout),
      relatedQueries: relatedMap.get(kw) || [],
    }
  })

  // 4) Descobertos: queries em ascensao que NAO sao termos-nucleo.
  const seen = new Set(CORE_TERMS)
  const discovered = []
  risingPool
    .sort((a, b) => (b.breakout ? 1 : 0) - (a.breakout ? 1 : 0) || b.pct - a.pct)
    .forEach((r) => {
      if (discovered.length >= 4) return
      if (seen.has(r.query)) return
      if (coreTerms.some((c) => c.term.includes(r.query) || r.query.includes(c.term))) return
      seen.add(r.query)
      discovered.push({
        term: r.query,
        interest: 0, // preenchido a seguir (best-effort)
        changePct: r.breakout ? 0 : r.pct,
        breakout: r.breakout,
        relatedQueries: [],
      })
    })

  // 5) Interesse real dos descobertos via 1 lote com a ancora (best-effort).
  if (discovered.length) {
    await sleep(REQ_DELAY_MS)
    try {
      const res = await interestBatch([ANCHOR, ...discovered.map((d) => d.term)])
      const anchorD = res.find((r) => r.kw === ANCHOR)?.last30 || 0
      const f = anchorD > 0 ? anchorA / anchorD : 1
      for (const d of discovered) {
        const hit = res.find((r) => r.kw === d.term)
        if (hit) {
          d.interest = Math.round(((hit.last30 * f) / maxVal) * 100)
          if (!d.breakout && hit.prev30 > 0) {
            d.changePct = Number((((hit.last30 - hit.prev30) / hit.prev30) * 100).toFixed(1))
          }
        }
      }
    } catch {
      /* mantem interest 0 nos descobertos */
    }
  }

  const all = [...coreTerms, ...discovered]
    .filter((t) => t.interest > 0 || t.breakout)
    .sort((a, b) => b.interest - a.interest)

  if (!all.length) throw new Error('sem dados uteis do Google Trends')
  return all
}
