// ===========================================================================
// Conector de Trends.
//
// Google Trends: DADOS REAIS (sem chave) via googleTrendsLive.js, com cache em
//   disco (12h) e fallback para dados-semente quando o Google aplica rate
//   limit. Termos-semente do nicho: "oração do dia", "santo do dia", "liturgia
//   diária", "terço", "evangelho do dia", etc.
//
// Tendencias sociais (IG/TikTok) e players em ascensao: CURADOS por enquanto —
//   dependem de APIs com credenciais (Meta Graph, TikTok) ou de social listening
//   pago; nao ha fonte keyless confiavel. Ficam para a etapa das chaves.
// ===========================================================================

import { fetchGoogleTrends } from './googleTrendsLive.js'
import { readCache, writeCache, readCacheStale } from '../lib/cache.js'

const TRENDS_TTL_MS = 12 * 60 * 60 * 1000 // 12 horas

function seedGoogleTrends() {
  return [
    { term: 'oração do dia', interest: 100, changePct: 12, breakout: false,
      relatedQueries: ['oração da manhã', 'oração poderosa', 'oração da noite'] },
    { term: 'santo do dia', interest: 88, changePct: 9, breakout: false,
      relatedQueries: ['qual o santo do dia', 'santo do dia de hoje', 'canção nova santo do dia'] },
    { term: 'evangelho do dia', interest: 79, changePct: 14, breakout: false,
      relatedQueries: ['evangelho do dia de hoje', 'evangelho do dia padre gustavo'] },
    { term: 'liturgia diária', interest: 76, changePct: 18, breakout: false,
      relatedQueries: ['leitura do dia', 'liturgia diária 2026'] },
    { term: 'app católico', interest: 64, changePct: 41, breakout: true,
      relatedQueries: ['melhor app católico', 'app de oração', 'app bíblia católica'] },
    { term: 'terço online', interest: 58, changePct: 27, breakout: true,
      relatedQueries: ['como rezar o terço', 'terço da misericórdia', 'terço ao vivo'] },
    { term: 'catequese online', interest: 44, changePct: 33, breakout: true,
      relatedQueries: ['curso de catequese', 'catecismo explicado', 'catequese para adultos'] },
    { term: 'salmo 91', interest: 39, changePct: 22, breakout: false,
      relatedQueries: ['salmo 91 oração', 'salmo 91 na íntegra'] },
  ]
}

function seedSocialTrends() {
  return [
    { network: 'tiktok', title: '#CatholicTok', kind: 'hashtag', volume: '4.8B views', changePct: 22,
      whyItMatters: 'Hub global de conteúdo católico jovem; formatos de storytelling e apologética rendem alcance orgânico alto.' },
    { network: 'tiktok', title: 'Som "Ora et Labora" (lo-fi)', kind: 'sound', volume: '182K vídeos', changePct: 64,
      whyItMatters: 'Áudio em alta para rotinas de estudo e oração — casa com o posicionamento de aprendizado do Verbum.' },
    { network: 'tiktok', title: '"Explique como se eu tivesse 5 anos"', kind: 'format', volume: '1.1M vídeos', changePct: 31,
      whyItMatters: 'Formato didático perfeito para simplificar teologia, dogmas e história da Igreja.' },
    { network: 'instagram', title: '#FéERotina', kind: 'hashtag', volume: '512K posts', changePct: 19,
      whyItMatters: 'Público busca integrar espiritualidade ao dia a dia; carrosséis de hábitos performam bem.' },
    { network: 'instagram', title: 'Reels de "1 versículo, 1 reflexão"', kind: 'format', volume: '—', changePct: 27,
      whyItMatters: 'Micro-conteúdo de 15s com alta taxa de salvamento; ideal para topo de funil e retenção.' },
    { network: 'instagram', title: 'Carrossel "guia visual"', kind: 'format', volume: '—', changePct: 14,
      whyItMatters: 'Carrosséis explicativos lideram salvamentos — reforçam autoridade e levam ao app.' },
  ]
}

function seedRisingPlayers() {
  return [
    { name: 'Hallow', handle: '@hallowapp', network: 'tiktok', followers: 421000, growthPct30d: 14.2,
      category: 'app-catolico', note: 'App de oração nº1 dos EUA; investe pesado em criadores e trends de áudio.' },
    { name: 'Padre Patrick Fialho', handle: '@pepatrickfialho', network: 'instagram', followers: 1280000, growthPct30d: 8.7,
      category: 'criador', note: 'Apologética acessível e cortes curtos; forte em salvamentos e compartilhamentos.' },
    { name: 'Bíblia Ave Maria', handle: '@bibliaavemaria', network: 'instagram', followers: 96000, growthPct30d: 21.5,
      category: 'aprendizado', note: 'Versículo do dia + planos de leitura; crescimento via consistência diária.' },
    { name: 'Instituto Hesed', handle: '@institutohesed', network: 'instagram', followers: 340000, growthPct30d: 11.9,
      category: 'aprendizado', note: 'Formação e cursos; usa carrosséis densos e lives de estudo.' },
    { name: 'Catholic Study (creator)', handle: '@thecatholicstudy', network: 'tiktok', followers: 158000, growthPct30d: 38.4,
      category: 'criador', note: 'Nicho "study + fé": rotinas de estudo com estética; ascensão explosiva em 30d.' },
  ]
}

// Busca o Google Trends real com cache. Retorna { data, live }.
async function getGoogleTrendsCached() {
  const cached = readCache('googleTrends', TRENDS_TTL_MS)
  if (cached) return { data: cached, live: true }

  try {
    const data = await fetchGoogleTrends()
    writeCache('googleTrends', data)
    return { data, live: true }
  } catch (e) {
    console.warn('[trends] Google Trends indisponível (', e.message, ') — usando cache/semente')
    // ultimo recurso: cache expirado se existir; senao, semente.
    const stale = readCacheStale('googleTrends')
    if (stale) return { data: stale, live: true }
    return { data: seedGoogleTrends(), live: false }
  }
}

export async function getTrends() {
  const gt = await getGoogleTrendsCached()

  return {
    updatedAt: new Date().toISOString(),
    live: gt.live,
    region: 'BR',
    sources: {
      googleTrends: gt.live ? 'live' : 'seed',
      socialTrends: 'seed',
      risingPlayers: 'seed',
    },
    note: gt.live
      ? 'Google Trends ao vivo (BR). Tendências sociais e players em ascensão são curados (dependem de API do Instagram/TikTok).'
      : 'Google Trends temporariamente indisponível (rate limit) — exibindo termos curados. Tente recarregar em alguns minutos.',
    googleTrends: gt.data,
    socialTrends: seedSocialTrends(),
    risingPlayers: seedRisingPlayers(),
  }
}
