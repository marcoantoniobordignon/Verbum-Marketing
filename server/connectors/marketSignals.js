// ===========================================================================
// Sinais de mercado para a pesquisa de necessidades/desejos reprimidos.
// Agrega multiplas fontes; cada uma reporta seu proprio status honesto.
//
//   - google-trends: REAL (reusa o conector de trends -> rising/breakout).
//   - reddit:        REAL best-effort (endpoint publico .json, sem chave).
//   - youtube:       requer YOUTUBE_API_KEY (Data API v3, comments/search).
//   - blogs:         placeholder curado (RSS/scraping fica p/ etapa futura).
//
// Tudo com timeout e fallback: fonte que falha vira 'seed' com aviso.
// ===========================================================================

import { getTrends } from './trends.js'
import { fetchJSON } from '../lib/http.js'
import { readCache, writeCache } from '../lib/cache.js'

const REDDIT_TIMEOUT_MS = 7000
const YT_TTL_MS = 6 * 60 * 60 * 1000 // cache de 6h p/ economizar quota da API

async function googleTrendsSignal() {
  try {
    const t = await getTrends()
    const rising = t.googleTrends
      .filter((x) => x.breakout || x.changePct >= 15)
      .slice(0, 8)
      .map((x) => ({
        text: x.term,
        metric: `${x.breakout ? 'BREAKOUT' : `+${x.changePct}%`} · interesse ${x.interest}`,
      }))
    return {
      source: 'google-trends',
      label: 'Google Trends (BR)',
      status: t.sources.googleTrends,
      note:
        t.sources.googleTrends === 'live'
          ? 'Buscas do nicho em ascensão — demanda latente real.'
          : 'Rate limit no Google — sinais curados temporariamente.',
      items: rising.length ? rising : t.googleTrends.slice(0, 6).map((x) => ({ text: x.term, metric: `interesse ${x.interest}` })),
    }
  } catch (e) {
    return {
      source: 'google-trends',
      label: 'Google Trends (BR)',
      status: 'seed',
      note: 'Falha ao consultar o Google Trends.',
      items: [],
    }
  }
}

// Reddit publico: /r/<sub>/search.json — sem chave. Best-effort.
async function redditSignal() {
  const subs = ['catholicism', 'Catholic', 'ConvertToCatholicism']
  const queries = ['learn faith', 'how to explain', 'apologetics help', 'where to start']
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REDDIT_TIMEOUT_MS)
  try {
    const items = []
    for (const sub of subs) {
      const q = encodeURIComponent(queries[items.length % queries.length])
      const url = `https://www.reddit.com/r/${sub}/search.json?q=${q}&restrict_sr=1&sort=top&t=month&limit=6`
      const res = await fetch(url, {
        headers: { 'User-Agent': 'verbum-marketing/0.1 (research)' },
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`reddit ${res.status}`)
      const json = await res.json()
      const posts = json?.data?.children || []
      for (const p of posts.slice(0, 4)) {
        const d = p.data
        if (!d?.title) continue
        items.push({
          text: d.title,
          metric: `r/${sub} · ${d.num_comments || 0} coment.`,
          url: `https://www.reddit.com${d.permalink}`,
        })
      }
      if (items.length >= 10) break
    }
    clearTimeout(timer)
    if (!items.length) throw new Error('sem resultados')
    return {
      source: 'reddit',
      label: 'Reddit — comunidades católicas',
      status: 'live',
      note: 'Dúvidas e desejos reais expressos por conversos e leigos (dados públicos).',
      items: items.slice(0, 10),
    }
  } catch (e) {
    clearTimeout(timer)
    return {
      source: 'reddit',
      label: 'Reddit — comunidades católicas',
      status: 'seed',
      note: 'Endpoint indisponível deste ambiente — exemplos ilustrativos. Funciona em IP residencial.',
      items: [
        { text: '"How do I explain the Real Presence to a Protestant friend?"', metric: 'tema recorrente' },
        { text: '"Best structured way to actually learn the faith as an adult convert?"', metric: 'tema recorrente' },
        { text: '"I feel my faith is shallow — where do I start?"', metric: 'tema recorrente' },
      ],
    }
  }
}

// Detecta comentarios que revelam dor/desejo/intencao (mais estrategicos).
const YT_INTENT = /queria|gostaria|como (faço|posso|começar|estudar|aprend)|onde (começar|estudar|aprend)|não sei|nao sei|dúvida|duvida|aprender|curso|me ajud|difícil|dificil|medo|vergonha|por onde|recome|explica/i

function ytStub(note) {
  return {
    source: 'youtube',
    label: 'Comentários — canais católicos (YouTube)',
    status: 'key-required',
    note,
    items: [
      { text: '(exemplo) "Queria um curso que ensinasse tudo isso em ordem"', metric: 'desejo por trilha' },
      { text: '(exemplo) "Não sei defender minha fé quando me perguntam"', metric: 'dor de apologética' },
      { text: '(exemplo) "Comecei vários cursos e nunca terminei"', metric: 'dor de constância' },
    ],
  }
}

// YouTube Data API v3 (so precisa de API key). Estrategia:
//   - se YOUTUBE_CHANNEL_IDS estiver setado, busca videos recentes desses canais;
//   - senao, busca por consulta do nicho (YOUTUBE_QUERY ou default);
//   - extrai comentarios em alta e filtra os que revelam dor/desejo.
async function youtubeSignal() {
  const key = process.env.YOUTUBE_API_KEY
  if (!key) {
    return ytStub('Adicione YOUTUBE_API_KEY no .env para extrair e analisar comentários reais de canais católicos (Pe. Paulo Ricardo, Cristo Rei, Hesed, etc.).')
  }

  const cached = readCache('youtube-signal', YT_TTL_MS)
  if (cached) return cached

  try {
    const yt = 'https://www.googleapis.com/youtube/v3'
    const channelIds = (process.env.YOUTUBE_CHANNEL_IDS || '').split(',').map((s) => s.trim()).filter(Boolean)
    const query = process.env.YOUTUBE_QUERY || 'aprender fé católica formação'

    // 1) Descobre videos-alvo (por canal, ou por busca do nicho)
    const videoIds = []
    if (channelIds.length) {
      for (const ch of channelIds.slice(0, 3)) {
        const s = await fetchJSON(`${yt}/search?key=${key}&channelId=${ch}&part=snippet&order=date&type=video&maxResults=3&relevanceLanguage=pt`)
        for (const it of s.items || []) if (it.id?.videoId) videoIds.push(it.id.videoId)
      }
    } else {
      const s = await fetchJSON(`${yt}/search?key=${key}&q=${encodeURIComponent(query)}&part=snippet&order=relevance&type=video&maxResults=6&relevanceLanguage=pt&regionCode=BR`)
      for (const it of s.items || []) if (it.id?.videoId) videoIds.push(it.id.videoId)
    }

    // 2) Comentarios em alta de cada video
    const intent = []
    const fallback = []
    for (const vId of videoIds.slice(0, 6)) {
      let c
      try {
        c = await fetchJSON(`${yt}/commentThreads?key=${key}&videoId=${vId}&part=snippet&order=relevance&maxResults=15&textFormat=plainText`)
      } catch {
        continue // comentarios desativados nesse video
      }
      for (const th of c.items || []) {
        const sn = th.snippet?.topLevelComment?.snippet
        if (!sn?.textOriginal) continue
        const item = {
          text: sn.textOriginal.replace(/\s+/g, ' ').trim().slice(0, 220),
          metric: `❤️ ${sn.likeCount || 0}`,
          url: `https://www.youtube.com/watch?v=${vId}`,
        }
        if (YT_INTENT.test(item.text)) intent.push(item)
        else fallback.push(item)
      }
    }

    // Prioriza comentarios com intencao; completa com os mais curtidos.
    const seen = new Set()
    const items = [...intent, ...fallback]
      .filter((i) => (seen.has(i.text) ? false : seen.add(i.text)))
      .slice(0, 12)

    const result = {
      source: 'youtube',
      label: 'Comentários — canais católicos (YouTube)',
      status: 'live',
      note: items.length
        ? 'Comentários reais extraídos e filtrados por dor/desejo via YouTube Data API.'
        : 'Conectado ao YouTube, mas sem comentários relevantes no período.',
      items: items.length ? items : [{ text: 'Sem comentários relevantes encontrados agora.', metric: '—' }],
    }
    writeCache('youtube-signal', result)
    return result
  } catch (e) {
    console.warn('[youtube] falha na Data API:', e.message)
    return ytStub(`Falha ao consultar a YouTube Data API (${e.message}). Verifique YOUTUBE_API_KEY e a quota.`)
  }
}

// Blogs / mecanismos de busca: curado por enquanto.
function blogsSignal() {
  return {
    source: 'blogs',
    label: 'Blogs & buscas do nicho',
    status: 'seed',
    note: 'Sinais curados de blogs católicos e long-tail de busca. Integração de RSS/SERP na próxima etapa.',
    items: [
      { text: 'Buscas long-tail: "o que a Igreja ensina sobre..."', metric: 'intenção informacional alta' },
      { text: 'Guias "por onde começar a estudar a fé católica"', metric: 'demanda por trilha' },
      { text: 'Comparativos "melhor app católico"', metric: 'intenção de compra' },
    ],
  }
}

export async function getMarketSignals() {
  const [gt, reddit, youtube] = await Promise.all([
    googleTrendsSignal(),
    redditSignal(),
    youtubeSignal(),
  ])
  return {
    updatedAt: new Date().toISOString(),
    signals: [gt, reddit, youtube, blogsSignal()],
  }
}
