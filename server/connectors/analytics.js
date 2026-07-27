// ===========================================================================
// Conector de Analytics (Instagram + TikTok).
//
// DADOS REAIS (ativam sozinhos quando os tokens existem no .env):
//   - Instagram: Meta Graph API (IG Business). Requer IG_BUSINESS_ID e
//       META_ACCESS_TOKEN (token de longa duracao). Escopos:
//       instagram_basic, instagram_manage_insights, pages_read_engagement.
//   - TikTok: TikTok Display API v2 (user/info + video/list). Requer
//       TIKTOK_ACCESS_TOKEN. Escopos: user.info.profile, user.info.stats,
//       video.list.
//
// Sem tokens -> dados-semente do nicho (live: false). Com tokens, buscamos os
// campos reais e mesclamos sobre a semente (campos que a API nao expoe — ex.:
// series historicas no TikTok — mantem a semente, documentado abaixo). Tudo
// com cache (30 min) e fallback: token invalido apenas registra aviso e cai
// para semente, sem quebrar o app.
// ===========================================================================

import { fetchJSON, withCache } from '../lib/http.js'
import { readCache, writeCache, readCacheStale } from '../lib/cache.js'

const ANALYTICS_TTL_MS = 30 * 60 * 1000 // 30 minutos

// --- helpers de serie temporal --------------------------------------------
function daysAgoISO(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

// Serie crescente com ruido leve. base -> valor final aprox.
function growthSeries(days, start, end, noise = 0.01) {
  const out = []
  for (let i = 0; i < days; i++) {
    const t = i / (days - 1)
    const trend = start + (end - start) * t
    const wobble = trend * (1 + (Math.random() - 0.5) * noise)
    out.push({ date: daysAgoISO(days - 1 - i), value: Math.round(wobble) })
  }
  return out
}

function fractionSeries(days, min, max) {
  const out = []
  for (let i = 0; i < days; i++) {
    const v = min + Math.random() * (max - min)
    out.push({ date: daysAgoISO(days - 1 - i), value: Number(v.toFixed(4)) })
  }
  return out
}

// --- dados-semente ----------------------------------------------------------
function seedInstagram() {
  const followers = 48230
  const delta = 2140
  return {
    network: 'instagram',
    handle: '@verbum.app',
    displayName: 'Verbum · Fé & Aprendizado',
    followers,
    followersDelta30d: delta,
    followersGrowthPct30d: Number(((delta / (followers - delta)) * 100).toFixed(1)),
    reach30d: 612400,
    impressions30d: 1043800,
    engagementRate: 0.058,
    avgLikes: 1840,
    avgComments: 96,
    avgShares: 210,
    postsCount30d: 22,
    followersSeries: growthSeries(30, followers - delta, followers),
    reachSeries: growthSeries(30, 16000, 24000, 0.25),
    engagementSeries: fractionSeries(30, 0.041, 0.079),
    audience: {
      genderSplit: [
        { label: 'Feminino', pct: 63 },
        { label: 'Masculino', pct: 36 },
        { label: 'Outro', pct: 1 },
      ],
      ageBrackets: [
        { bracket: '18-24', pct: 24 },
        { bracket: '25-34', pct: 38 },
        { bracket: '35-44', pct: 22 },
        { bracket: '45-54', pct: 11 },
        { bracket: '55+', pct: 5 },
      ],
      topCities: [
        { city: 'São Paulo', pct: 18 },
        { city: 'Rio de Janeiro', pct: 11 },
        { city: 'Belo Horizonte', pct: 7 },
        { city: 'Curitiba', pct: 5 },
        { city: 'Fortaleza', pct: 4 },
      ],
    },
    bestTimes: [
      { day: 'Ter', hour: 19, score: 92 },
      { day: 'Qui', hour: 12, score: 84 },
      { day: 'Dom', hour: 9, score: 88 },
      { day: 'Sáb', hour: 20, score: 79 },
    ],
  }
}

function seedTiktok() {
  const followers = 31980
  const delta = 4610
  return {
    network: 'tiktok',
    handle: '@verbum',
    displayName: 'Verbum',
    followers,
    followersDelta30d: delta,
    followersGrowthPct30d: Number(((delta / (followers - delta)) * 100).toFixed(1)),
    reach30d: 1284000,
    impressions30d: 2410000,
    engagementRate: 0.091,
    avgLikes: 5120,
    avgComments: 188,
    avgShares: 640,
    postsCount30d: 30,
    followersSeries: growthSeries(30, followers - delta, followers),
    reachSeries: growthSeries(30, 30000, 55000, 0.4),
    engagementSeries: fractionSeries(30, 0.061, 0.132),
    audience: {
      genderSplit: [
        { label: 'Feminino', pct: 58 },
        { label: 'Masculino', pct: 41 },
        { label: 'Outro', pct: 1 },
      ],
      ageBrackets: [
        { bracket: '18-24', pct: 34 },
        { bracket: '25-34', pct: 33 },
        { bracket: '35-44', pct: 18 },
        { bracket: '45-54', pct: 10 },
        { bracket: '55+', pct: 5 },
      ],
      topCities: [
        { city: 'São Paulo', pct: 16 },
        { city: 'Rio de Janeiro', pct: 10 },
        { city: 'Salvador', pct: 6 },
        { city: 'Brasília', pct: 5 },
        { city: 'Recife', pct: 4 },
      ],
    },
    bestTimes: [
      { day: 'Qua', hour: 21, score: 95 },
      { day: 'Seg', hour: 20, score: 82 },
      { day: 'Sex', hour: 18, score: 80 },
      { day: 'Dom', hour: 21, score: 90 },
    ],
  }
}

function seedTopPosts() {
  return [
    {
      id: 'ig-1', network: 'instagram', thumbnailEmoji: '🕊️',
      caption: '3 orações de São Tomás de Aquino para começar o dia com foco',
      format: 'reel', postedAt: daysAgoISO(4),
      likes: 8420, comments: 312, shares: 1240, saves: 2980, views: 142000, engagementRate: 0.094,
    },
    {
      id: 'tt-1', network: 'tiktok', thumbnailEmoji: '📖',
      caption: 'POV: você finalmente entendeu a Suma Teológica em 60s',
      format: 'video', postedAt: daysAgoISO(2),
      likes: 21400, comments: 890, shares: 3100, saves: 5600, views: 512000, engagementRate: 0.128,
    },
    {
      id: 'ig-2', network: 'instagram', thumbnailEmoji: '✝️',
      caption: 'Carrossel: o calendário litúrgico explicado para iniciantes',
      format: 'carousel', postedAt: daysAgoISO(9),
      likes: 6210, comments: 204, shares: 980, saves: 4120, views: 98000, engagementRate: 0.081,
    },
    {
      id: 'tt-2', network: 'tiktok', thumbnailEmoji: '🎵',
      caption: 'Trend do som "Ora et Labora" — rotina de estudo de um seminarista',
      format: 'video', postedAt: daysAgoISO(6),
      likes: 15800, comments: 540, shares: 2200, saves: 3300, views: 388000, engagementRate: 0.112,
    },
    {
      id: 'ig-3', network: 'instagram', thumbnailEmoji: '🌹',
      caption: 'Novena de Santa Teresinha: baixe o roteiro no app',
      format: 'reel', postedAt: daysAgoISO(14),
      likes: 4980, comments: 156, shares: 720, saves: 2600, views: 76000, engagementRate: 0.072,
    },
    {
      id: 'tt-3', network: 'tiktok', thumbnailEmoji: '⛪',
      caption: 'Respondendo: "por que os católicos rezam para os santos?"',
      format: 'video', postedAt: daysAgoISO(11),
      likes: 12300, comments: 1120, shares: 1800, saves: 2100, views: 296000, engagementRate: 0.105,
    },
  ]
}

// ===========================================================================
// INTEGRACAO REAL — INSTAGRAM (Meta Graph API)
// ===========================================================================

const IG_FORMAT = { REELS: 'reel', VIDEO: 'video', CAROUSEL_ALBUM: 'carousel', IMAGE: 'image' }
function mapIgFormat(m) {
  if (m.media_product_type === 'REELS') return 'reel'
  if (m.media_product_type === 'STORY') return 'story'
  return IG_FORMAT[m.media_type] || 'image'
}

// Deriva "melhores horarios" a partir da performance real das midias por
// dia-da-semana + hora (engajamento medio, normalizado 0..100).
function deriveBestTimes(media) {
  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  const buckets = new Map()
  for (const m of media) {
    if (!m.timestamp) continue
    const d = new Date(m.timestamp)
    const key = `${d.getDay()}-${d.getHours()}`
    const eng = (m.like_count || 0) + (m.comments_count || 0)
    const b = buckets.get(key) || { day: d.getDay(), hour: d.getHours(), sum: 0, n: 0 }
    b.sum += eng
    b.n += 1
    buckets.set(key, b)
  }
  const arr = [...buckets.values()].map((b) => ({ day: dias[b.day], hour: b.hour, avg: b.sum / b.n }))
  const max = Math.max(1, ...arr.map((a) => a.avg))
  return arr
    .map((a) => ({ day: a.day, hour: a.hour, score: Math.round((a.avg / max) * 100) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
}

async function igDemographics(base, id, auth) {
  // follower_demographics: exige metric_type=total_value e um breakdown por vez.
  async function bd(breakdown) {
    const j = await fetchJSON(
      `${base}/${id}/insights?metric=follower_demographics&period=lifetime&metric_type=total_value&breakdown=${breakdown}&${auth}`,
    )
    const results = j?.data?.[0]?.total_value?.breakdowns?.[0]?.results || []
    return results.map((r) => ({ key: r.dimension_values?.[0], value: r.value || 0 }))
  }
  function toPct(rows) {
    const total = rows.reduce((a, b) => a + b.value, 0) || 1
    return rows.map((r) => ({ key: r.key, pct: Math.round((r.value / total) * 100) }))
  }
  const audience = {}
  try {
    const g = toPct(await bd('gender'))
    const label = { F: 'Feminino', M: 'Masculino', U: 'Outro' }
    audience.genderSplit = g.map((x) => ({ label: label[x.key] || x.key, pct: x.pct }))
  } catch {}
  try {
    audience.ageBrackets = toPct(await bd('age')).map((x) => ({ bracket: x.key, pct: x.pct }))
  } catch {}
  try {
    audience.topCities = toPct(await bd('city'))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 5)
      .map((x) => ({ city: x.key, pct: x.pct }))
  } catch {}
  return Object.keys(audience).length ? audience : null
}

async function fetchInstagramReal() {
  const id = process.env.IG_BUSINESS_ID
  const token = process.env.META_ACCESS_TOKEN
  if (!id || !token) return null

  const V = process.env.META_API_VERSION || 'v21.0'
  const base = `https://graph.facebook.com/${V}`
  const auth = `access_token=${encodeURIComponent(token)}`
  const now = Math.floor(Date.now() / 1000)
  const since = now - 30 * 24 * 3600

  // 1) Conta (obrigatorio — se falhar, todo o IG cai para semente)
  const acct = await fetchJSON(`${base}/${id}?fields=username,name,followers_count,media_count&${auth}`)
  const followers = acct.followers_count || 0
  const out = {
    network: 'instagram',
    handle: acct.username ? `@${acct.username}` : '@verbum',
    displayName: acct.name || 'Verbum',
    followers,
  }

  // 2) Alcance diario (30d)
  try {
    const j = await fetchJSON(`${base}/${id}/insights?metric=reach&period=day&since=${since}&until=${now}&${auth}`)
    const vals = j?.data?.[0]?.values || []
    if (vals.length) {
      out.reachSeries = vals.map((v) => ({ date: (v.end_time || '').slice(0, 10), value: v.value || 0 }))
      out.reach30d = out.reachSeries.reduce((a, b) => a + b.value, 0)
    }
  } catch {}

  // 3) Novos seguidores por dia -> reconstroi serie cumulativa
  try {
    const j = await fetchJSON(`${base}/${id}/insights?metric=follower_count&period=day&since=${since}&until=${now}&${auth}`)
    const deltas = (j?.data?.[0]?.values || []).map((v) => ({ date: (v.end_time || '').slice(0, 10), delta: v.value || 0 }))
    if (deltas.length) {
      let running = followers
      const series = new Array(deltas.length)
      for (let i = deltas.length - 1; i >= 0; i--) {
        series[i] = { date: deltas[i].date, value: running }
        running -= deltas[i].delta
      }
      out.followersSeries = series
      out.followersDelta30d = deltas.reduce((a, b) => a + b.delta, 0)
      const start = followers - out.followersDelta30d
      out.followersGrowthPct30d = start > 0 ? Number(((out.followersDelta30d / start) * 100).toFixed(1)) : 0
    }
  } catch {}

  // 4) Midias recentes + insights por midia
  try {
    const media = await fetchJSON(
      `${base}/${id}/media?fields=id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink&limit=25&${auth}`,
    )
    const items = media?.data || []
    const posts = []
    let likes = 0, comments = 0, shares = 0, engSum = 0, n = 0
    const thumbs = { reel: '🎬', video: '🎥', carousel: '🖼️', image: '📸', story: '📱' }
    for (const m of items.slice(0, 12)) {
      let saved = 0, sh = 0, views = 0, reach = 0, inter = 0
      try {
        const ins = await fetchJSON(`${base}/${m.id}/insights?metric=reach,saved,shares,views,total_interactions&${auth}`)
        const map = Object.fromEntries((ins?.data || []).map((d) => [d.name, d.values?.[0]?.value || 0]))
        saved = map.saved || 0; sh = map.shares || 0; views = map.views || 0; reach = map.reach || 0; inter = map.total_interactions || 0
      } catch {}
      const lk = m.like_count || 0, cm = m.comments_count || 0
      const fmt = mapIgFormat(m)
      const er = followers ? (inter || lk + cm + sh + saved) / followers : 0
      likes += lk; comments += cm; shares += sh; engSum += er; n += 1
      posts.push({
        id: m.id, network: 'instagram', thumbnailEmoji: thumbs[fmt] || '📸',
        caption: (m.caption || '').slice(0, 140), format: fmt, postedAt: m.timestamp,
        likes: lk, comments: cm, shares: sh, saves: saved, views: views || reach,
        engagementRate: Number(er.toFixed(4)),
      })
    }
    if (n) {
      out.avgLikes = Math.round(likes / n)
      out.avgComments = Math.round(comments / n)
      out.avgShares = Math.round(shares / n)
      out.engagementRate = Number((engSum / n).toFixed(4))
      out.postsCount30d = items.filter((m) => m.timestamp && (Date.now() - new Date(m.timestamp)) / 86400000 <= 30).length
    }
    if (posts.length) out._topPosts = posts.sort((a, b) => b.engagementRate - a.engagementRate)
    const bt = deriveBestTimes(items)
    if (bt.length) out.bestTimes = bt
  } catch {}

  // 5) Demografia da audiencia
  try {
    const aud = await igDemographics(base, id, auth)
    if (aud) out.audience = { ...seedInstagram().audience, ...aud }
  } catch {}

  return out
}

// ===========================================================================
// INTEGRACAO REAL — INSTAGRAM via sistema Verbum-Insta (dados JA coletados)
//
// Puxa do /api/dashboard do painel de metricas (que coleta diariamente do IG e
// guarda no Supabase). Fonte PREFERIDA do Instagram: reusa o pipeline real que
// ja funciona, sem precisar de token Meta aqui. Configuravel via VERBUM_INSTA_URL.
// ===========================================================================

const VERBUM_INSTA_URL = process.env.VERBUM_INSTA_URL || 'https://verbum-insta-07182255.netlify.app'
const CUIABA_OFFSET_MS = 4 * 3600 * 1000 // America/Cuiaba = UTC-4 (horarios locais)

function mapInstaFmt(m) {
  if (m.media_product_type === 'REELS') return 'reel'
  if (m.media_product_type === 'STORY') return 'story'
  return IG_FORMAT[m.media_type] || 'image'
}

// Melhores horarios a partir dos posts reais (dia-da-semana + hora local Cuiaba,
// pontuando pelo total de interacoes, normalizado 0..100).
function deriveBestTimesInsta(media) {
  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  const buckets = new Map()
  for (const m of media) {
    if (!m.posted_at) continue
    const local = new Date(new Date(m.posted_at).getTime() - CUIABA_OFFSET_MS)
    const day = local.getUTCDay()
    const hour = local.getUTCHours()
    const eng = m.metrics?.total_interactions || 0
    const b = buckets.get(`${day}-${hour}`) || { day, hour, sum: 0, n: 0 }
    b.sum += eng
    b.n += 1
    buckets.set(`${day}-${hour}`, b)
  }
  const arr = [...buckets.values()].map((b) => ({ day: dias[b.day], hour: b.hour, avg: b.sum / b.n }))
  const max = Math.max(1, ...arr.map((a) => a.avg))
  return arr
    .map((a) => ({ day: a.day, hour: a.hour, score: Math.round((a.avg / max) * 100) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
}

// Mapeia a demografia crua do Verbum-Insta para o formato de audiencia do painel.
const GENDER_LABEL = { F: 'Feminino', M: 'Masculino', U: 'Outro' }
const AGE_ORDER = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']

function pctOf(rows) {
  const total = rows.reduce((a, r) => a + (r.value || 0), 0) || 1
  return rows.map((r) => ({ ...r, pct: Math.round(((r.value || 0) / total) * 100) }))
}

// "Cuiabá, Mato Grosso" -> "Cuiabá"; "São Paulo, São Paulo (state)" -> "São Paulo"
function cleanCity(key) {
  return String(key || '').split(',')[0].trim()
}

function mapInstaDemographics(demo) {
  if (!demo) return null
  const out = {}
  if (demo.gender?.length) {
    out.genderSplit = pctOf(demo.gender).map((r) => ({ label: GENDER_LABEL[r.key] || r.key, pct: r.pct }))
  }
  if (demo.age?.length) {
    out.ageBrackets = pctOf(demo.age)
      .map((r) => ({ bracket: r.key, pct: r.pct }))
      .sort((a, b) => AGE_ORDER.indexOf(a.bracket) - AGE_ORDER.indexOf(b.bracket))
  }
  if (demo.city?.length) {
    out.topCities = pctOf(demo.city)
      .sort((a, b) => (b.value || 0) - (a.value || 0))
      .slice(0, 5)
      .map((r) => ({ city: cleanCity(r.key), pct: r.pct }))
  }
  return Object.keys(out).length ? out : null
}

async function fetchInstagramFromInsta() {
  const base = VERBUM_INSTA_URL.replace(/\/$/, '')
  let data
  try {
    data = await fetchJSON(`${base}/api/dashboard?days=30`, { timeout: 8000 })
  } catch (e) {
    console.warn('[live] verbum-insta indisponivel:', e.message)
    return null
  }
  const acct = data?.account
  const daily = data?.accountDaily || []
  const media = data?.media || []
  if (!acct || (!daily.length && !media.length)) return null

  const followers = acct.followers_count || 0
  const out = {
    network: 'instagram',
    handle: acct.username ? `@${acct.username}` : '@verbum',
    displayName: acct.name || 'Verbum',
    followers,
    profilePicture: acct.profile_picture_url || undefined,
    source: 'verbum-insta',
  }

  // Series diarias (30d): alcance, impressoes (views) e engajamento (inter/alcance)
  if (daily.length) {
    out.reachSeries = daily.map((d) => ({ date: d.date, value: d.reach || 0 }))
    out.reach30d = daily.reduce((a, d) => a + (d.reach || 0), 0)
    out.impressions30d = daily.reduce((a, d) => a + (d.views || 0), 0)
    out.engagementSeries = daily.map((d) => ({
      date: d.date,
      value: d.reach ? Number(((d.total_interactions || 0) / d.reach).toFixed(4)) : 0,
    }))

    // Alcance por publico: seguidores x nao-seguidores (mede viralidade — o
    // forte desta conta, cujos reels alcancam muito nao-seguidor).
    out.reachByAudienceSeries = daily.map((d) => ({
      date: d.date,
      followers: d.reach_followers || 0,
      nonFollowers: d.reach_non_followers || 0,
    }))
    out.reachFollowers30d = daily.reduce((a, d) => a + (d.reach_followers || 0), 0)
    out.reachNonFollowers30d = daily.reduce((a, d) => a + (d.reach_non_followers || 0), 0)
    const reachSplit = out.reachFollowers30d + out.reachNonFollowers30d
    out.viralReachPct = reachSplit ? Number((out.reachNonFollowers30d / reachSplit).toFixed(4)) : 0

    // Novos seguidores por dia (delta) — mostra quais dias impulsionaram o crescimento.
    out.newFollowersSeries = daily.map((d) => ({ date: d.date, value: d.follower_count_delta || 0 }))

    // Seguidores: reconstroi serie cumulativa a partir dos deltas diarios,
    // ancorando no total atual (followers_count).
    let running = followers
    const series = new Array(daily.length)
    for (let i = daily.length - 1; i >= 0; i--) {
      series[i] = { date: daily[i].date, value: running }
      running -= daily[i].follower_count_delta || 0
    }
    out.followersSeries = series
    out.followersDelta30d = daily.reduce((a, d) => a + (d.follower_count_delta || 0), 0)
    const start = followers - out.followersDelta30d
    out.followersGrowthPct30d = start > 0 ? Number(((out.followersDelta30d / start) * 100).toFixed(1)) : 0

    const totInter = daily.reduce((a, d) => a + (d.total_interactions || 0), 0)
    out.engagementRate = out.reach30d ? Number((totInter / out.reach30d).toFixed(4)) : 0
  }

  // Posts reais + metricas por post
  const thumbs = { reel: '🎬', video: '🎥', carousel: '🖼️', image: '📸', story: '📱' }
  const posts = []
  let likes = 0, comments = 0, shares = 0, n = 0
  for (const m of media) {
    const mm = m.metrics || {}
    const fmt = mapInstaFmt(m)
    const inter = mm.total_interactions || (mm.likes || 0) + (mm.comments || 0) + (mm.shares || 0) + (mm.saves || 0)
    const denom = mm.views || mm.reach || 0
    const er = denom ? inter / denom : 0
    if (m.metrics) {
      likes += mm.likes || 0
      comments += mm.comments || 0
      shares += mm.shares || 0
      n += 1
    }
    posts.push({
      id: m.id,
      network: 'instagram',
      thumbnailEmoji: thumbs[fmt] || '📸',
      thumbnailUrl: m.thumbnail_url || m.media_url || undefined,
      permalink: m.permalink || undefined,
      caption: (m.caption || '').replace(/\s+/g, ' ').trim().slice(0, 140),
      format: fmt,
      postedAt: m.posted_at,
      likes: mm.likes || 0,
      comments: mm.comments || 0,
      shares: mm.shares || 0,
      saves: mm.saves || 0,
      views: mm.views || mm.reach || 0,
      engagementRate: Number(er.toFixed(4)),
    })
  }
  if (n) {
    out.avgLikes = Math.round(likes / n)
    out.avgComments = Math.round(comments / n)
    out.avgShares = Math.round(shares / n)
  }
  out.postsCount30d = media.filter(
    (m) => m.posted_at && (Date.now() - new Date(m.posted_at)) / 86400000 <= 30,
  ).length
  if (posts.length) out._topPosts = posts.sort((a, b) => b.engagementRate - a.engagementRate)

  const bt = deriveBestTimesInsta(media)
  if (bt.length) out.bestTimes = bt

  // Demografia real (quando o Verbum-Insta ja coletou). Mescla sobre a semente
  // para nao deixar nenhum bloco vazio, e marca a audiencia como real.
  const demoAudience = mapInstaDemographics(data?.demographics)
  if (demoAudience) {
    out.audience = { ...seedInstagram().audience, ...demoAudience }
    out.audienceReal = true
  }

  return out
}

// Fonte de Instagram: prioriza os dados ja coletados pelo Verbum-Insta; se
// indisponivel, tenta a Meta Graph API direto (quando houver token).
async function fetchInstagram() {
  return (await fetchInstagramFromInsta()) || (await fetchInstagramReal())
}

// ===========================================================================
// INTEGRACAO REAL — TIKTOK (Display API v2)
// Observacao: a Display API expoe perfil e videos, mas NAO series historicas
// de seguidores/alcance — esses campos mantem a semente (documentado).
// ===========================================================================

async function fetchTiktokReal() {
  const token = process.env.TIKTOK_ACCESS_TOKEN
  if (!token) return null

  const headers = { Authorization: `Bearer ${token}` }

  // 1) Perfil (obrigatorio)
  const uf = 'display_name,follower_count,following_count,likes_count,video_count,username'
  const user = await fetchJSON(`https://open.tiktokapis.com/v2/user/info/?fields=${uf}`, { headers })
  const u = user?.data?.user || {}
  const followers = u.follower_count || 0
  const out = {
    network: 'tiktok',
    handle: u.username ? `@${u.username}` : '@verbum',
    displayName: u.display_name || 'Verbum',
    followers,
  }

  // 2) Videos + stats
  try {
    const vf = 'id,title,like_count,comment_count,share_count,view_count,create_time'
    const vids = await fetchJSON(`https://open.tiktokapis.com/v2/video/list/?fields=${vf}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ max_count: 20 }),
    })
    const list = vids?.data?.videos || []
    const posts = []
    let likes = 0, comments = 0, shares = 0, engSum = 0, n = 0
    for (const v of list) {
      const lk = v.like_count || 0, cm = v.comment_count || 0, sh = v.share_count || 0, vw = v.view_count || 0
      const er = vw ? (lk + cm + sh) / vw : followers ? (lk + cm + sh) / followers : 0
      likes += lk; comments += cm; shares += sh; engSum += er; n += 1
      posts.push({
        id: v.id, network: 'tiktok', thumbnailEmoji: '🎵',
        caption: (v.title || '').slice(0, 140), format: 'video',
        postedAt: new Date((v.create_time || 0) * 1000).toISOString(),
        likes: lk, comments: cm, shares: sh, saves: 0, views: vw,
        engagementRate: Number(er.toFixed(4)),
      })
    }
    if (n) {
      out.avgLikes = Math.round(likes / n)
      out.avgComments = Math.round(comments / n)
      out.avgShares = Math.round(shares / n)
      out.engagementRate = Number((engSum / n).toFixed(4))
      out.postsCount30d = list.filter((v) => (Date.now() - (v.create_time || 0) * 1000) / 86400000 <= 30).length
    }
    if (posts.length) out._topPosts = posts.sort((a, b) => b.engagementRate - a.engagementRate)
  } catch {}

  return out
}

// --- montagem final ---------------------------------------------------------

// Mescla dados reais (parciais) sobre a semente e separa os top posts.
function mergeAccount(seed, real) {
  if (!real) return { account: seed, posts: null }
  const { _topPosts, ...fields } = real
  return { account: { ...seed, ...fields }, posts: _topPosts || null }
}

export async function getAnalytics() {
  const igLive = await withCache(readCache, writeCache, readCacheStale, 'ig-analytics', ANALYTICS_TTL_MS, fetchInstagram)
  const ttLive = await withCache(readCache, writeCache, readCacheStale, 'tt-analytics', ANALYTICS_TTL_MS, fetchTiktokReal)
  const live = Boolean(igLive || ttLive)

  const ig = mergeAccount(seedInstagram(), igLive)

  const accounts = [ig.account]
  const topPosts = [...(ig.posts || [])]

  // TikTok so entra quando houver dados REAIS (sem token -> fora do painel por
  // enquanto, para nao misturar dado-semente com o Instagram real).
  if (ttLive) {
    const tt = mergeAccount(seedTiktok(), ttLive)
    accounts.push(tt.account)
    topPosts.push(...(tt.posts || []))
  }

  return {
    updatedAt: new Date().toISOString(),
    live,
    accounts,
    topPosts: topPosts.length ? topPosts.sort((a, b) => b.engagementRate - a.engagementRate) : seedTopPosts(),
  }
}
