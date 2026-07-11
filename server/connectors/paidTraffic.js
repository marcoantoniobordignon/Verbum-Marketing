// ===========================================================================
// Conector de Trafego Pago (Meta Ads + Google Ads).
//
// DADOS REAIS (ativam com os tokens no .env; token invalido cai p/ seed):
//   - Meta Ads: Marketing API /act_{id}/insights (level=campaign, last_30d).
//       Requer META_AD_ACCOUNT_ID e META_ADS_TOKEN (ou reusa META_ACCESS_TOKEN
//       com escopo ads_read).
//   - Google Ads: Google Ads API (GAQL searchStream). Requer
//       GOOGLE_ADS_CUSTOMER_ID, GOOGLE_ADS_DEVELOPER_TOKEN e
//       GOOGLE_ADS_ACCESS_TOKEN (token OAuth do usuario).
//
// O break-even ROAS sai da margem bruta do workspace (kpis.grossMarginPct):
//   breakEvenRoas = 1 / margem. Abaixo disso, a midia paga da prejuizo.
// ===========================================================================

import { fetchJSON, withCache } from '../lib/http.js'
import { readCache, writeCache, readCacheStale } from '../lib/cache.js'
import { getWorkspace } from '../lib/store.js'

const PAID_TTL_MS = 30 * 60 * 1000 // 30 min

// --- helpers ---------------------------------------------------------------
const div = (a, b) => (b ? a / b : 0)
const r2 = (n) => Math.round(n * 100) / 100

// Constroi PaidMetrics a partir dos numeros-base.
function metrics({ spend, impressions, reach, clicks, conversions, revenue, frequency }) {
  return {
    spend: Math.round(spend),
    impressions: Math.round(impressions),
    reach: Math.round(reach),
    clicks: Math.round(clicks),
    ctr: r2(div(clicks, impressions) * 100),
    cpc: r2(div(spend, clicks)),
    cpm: r2(div(spend, impressions) * 1000),
    conversions: Math.round(conversions),
    costPerConversion: r2(div(spend, conversions)),
    conversionRate: r2(div(conversions, clicks) * 100),
    revenue: Math.round(revenue),
    roas: r2(div(revenue, spend)),
    frequency: r2(frequency || div(impressions, reach)),
  }
}

// Soma uma lista de PaidMetrics recomputando as taxas (blended/MER).
function aggregate(list) {
  const base = list.reduce(
    (a, m) => ({
      spend: a.spend + m.spend,
      impressions: a.impressions + m.impressions,
      reach: a.reach + m.reach,
      clicks: a.clicks + m.clicks,
      conversions: a.conversions + m.conversions,
      revenue: a.revenue + m.revenue,
    }),
    { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0, revenue: 0 },
  )
  return metrics(base)
}

function daysAgoISO(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

// ===========================================================================
// SEED — campanhas realistas do nicho catolico (aprendizado)
// ===========================================================================

function seedCampaigns() {
  const raw = [
    // Meta — funil completo
    { id: 'm1', name: 'ADV+ | Conversão | Trilha da Fé', platform: 'meta', objective: 'Conversões', stage: 'fundo', status: 'ativa',
      base: { spend: 2600, impressions: 210000, reach: 96000, clicks: 3990, conversions: 118, revenue: 24200 } },
    { id: 'm2', name: 'Reels | Apologética | Retargeting', platform: 'meta', objective: 'Conversões', stage: 'fundo', status: 'ativa',
      base: { spend: 1450, impressions: 98000, reach: 41000, clicks: 2350, conversions: 74, revenue: 15600 } },
    { id: 'm3', name: 'Vídeo | Dor "fé rasa" | Topo', platform: 'meta', objective: 'Tráfego', stage: 'topo', status: 'ativa',
      base: { spend: 1600, impressions: 540000, reach: 320000, clicks: 6100, conversions: 22, revenue: 4400 } },
    { id: 'm4', name: 'Carrossel | Lead Magnet | Novena', platform: 'meta', objective: 'Geração de cadastros', stage: 'meio', status: 'ativa',
      base: { spend: 900, impressions: 132000, reach: 78000, clicks: 2680, conversions: 41, revenue: 6100 } },
    { id: 'm5', name: 'Vídeo | Testemunho | Topo', platform: 'meta', objective: 'Reconhecimento', stage: 'topo', status: 'pausada',
      base: { spend: 700, impressions: 260000, reach: 190000, clicks: 1900, conversions: 6, revenue: 900 } },
    // Google — search + pmax
    { id: 'g1', name: 'Search | "app católico" | Marca+Genérico', platform: 'google', objective: 'Pesquisa', stage: 'fundo', status: 'ativa',
      base: { spend: 1500, impressions: 42000, reach: 38000, clicks: 2600, conversions: 96, revenue: 20400 } },
    { id: 'g2', name: 'Search | "aprender a fé" | Genérico', platform: 'google', objective: 'Pesquisa', stage: 'meio', status: 'ativa',
      base: { spend: 1100, impressions: 58000, reach: 51000, clicks: 2100, conversions: 47, revenue: 9200 } },
    { id: 'g3', name: 'Performance Max | Prospecção', platform: 'google', objective: 'Máximo desempenho', stage: 'topo', status: 'ativa',
      base: { spend: 900, impressions: 380000, reach: 240000, clicks: 3400, conversions: 19, revenue: 3600 } },
  ]
  return raw.map((c) => ({
    id: c.id,
    name: c.name,
    platform: c.platform,
    objective: c.objective,
    stage: c.stage,
    status: c.status,
    metrics: metrics(c.base),
  }))
}

function seedSeries() {
  // 30 dias com leve tendencia e ruido; ROAS/CPA derivados.
  const out = []
  for (let i = 29; i >= 0; i--) {
    const t = (29 - i) / 29
    const spend = 300 + 120 * t + (Math.random() - 0.5) * 90
    const roas = 4.6 + 1.6 * t + (Math.random() - 0.5) * 0.9
    const revenue = spend * roas
    const conversions = Math.max(1, Math.round(spend / 90 + (Math.random() - 0.5) * 3))
    out.push({
      date: daysAgoISO(i),
      spend: Math.round(spend),
      revenue: Math.round(revenue),
      roas: r2(roas),
      conversions,
      cpa: r2(div(spend, conversions)),
    })
  }
  return out
}

function seedCreatives() {
  const raw = [
    { id: 'c1', name: 'Reel "Suma em 60s"', platform: 'meta', format: 'Reel', thumbnailEmoji: '🎬', spend: 1900, impressions: 320000, ctr: 2.6, hookRate: 41, roas: 6.2, frequency: 2.1 },
    { id: 'c2', name: 'Vídeo "Fé rasa?"', platform: 'meta', format: 'Vídeo', thumbnailEmoji: '🎥', spend: 1600, impressions: 540000, ctr: 1.1, hookRate: 28, roas: 2.7, frequency: 3.8 },
    { id: 'c3', name: 'Carrossel "Guia litúrgico"', platform: 'meta', format: 'Carrossel', thumbnailEmoji: '🖼️', spend: 900, impressions: 132000, ctr: 2.0, hookRate: 0, roas: 6.8, frequency: 1.7 },
    { id: 'c4', name: 'Search RSA "app católico"', platform: 'google', format: 'Search', thumbnailEmoji: '🔎', spend: 1500, impressions: 42000, ctr: 6.2, hookRate: 0, roas: 13.6, frequency: 1.1 },
    { id: 'c5', name: 'Testemunho "Voltei à fé"', platform: 'meta', format: 'Vídeo', thumbnailEmoji: '🕊️', spend: 700, impressions: 260000, ctr: 0.7, hookRate: 19, roas: 1.3, frequency: 4.9 },
    { id: 'c6', name: 'PMax asset "Prospecção"', platform: 'google', format: 'PMax', thumbnailEmoji: '⚡', spend: 900, impressions: 380000, ctr: 0.9, hookRate: 0, roas: 4.0, frequency: 1.6 },
  ]
  return raw.map((c) => ({
    ...c,
    fatigue: c.frequency >= 4 ? 'saturado' : c.frequency >= 3 ? 'atencao' : 'ok',
  }))
}

// Funil de conversao a partir dos totais (com taxas de referencia do nicho).
function buildFunnel(totals) {
  const lpViews = Math.round(totals.clicks * 0.72) // ~28% de perda no clique->LP
  const leads = Math.round(lpViews * 0.34)
  return [
    { label: 'Impressões', value: totals.impressions },
    { label: 'Cliques', value: totals.clicks },
    { label: 'Visitas à LP', value: lpViews },
    { label: 'Leads', value: leads },
    { label: 'Compras', value: totals.conversions },
  ]
}

// ===========================================================================
// INTEGRACAO REAL — META ADS (Marketing API)
// ===========================================================================

function parseMetaAction(actions, keys) {
  if (!Array.isArray(actions)) return 0
  return actions
    .filter((a) => keys.includes(a.action_type))
    .reduce((s, a) => s + Number(a.value || 0), 0)
}

const META_STAGE = (objective = '') => {
  const o = objective.toUpperCase()
  if (o.includes('CONVERS') || o.includes('SALES') || o.includes('LEAD')) return 'fundo'
  if (o.includes('TRAFFIC') || o.includes('ENGAGE')) return 'meio'
  return 'topo'
}

async function fetchMetaReal() {
  const acct = process.env.META_AD_ACCOUNT_ID
  const token = process.env.META_ADS_TOKEN || process.env.META_ACCESS_TOKEN
  if (!acct || !token) return null

  const V = process.env.META_API_VERSION || 'v21.0'
  const id = acct.startsWith('act_') ? acct : `act_${acct}`
  const fields =
    'campaign_id,campaign_name,objective,spend,impressions,reach,clicks,ctr,cpc,cpm,frequency,actions,action_values'
  const url = `https://graph.facebook.com/${V}/${id}/insights?level=campaign&date_preset=last_30d&fields=${fields}&limit=100&access_token=${encodeURIComponent(token)}`

  const j = await fetchJSON(url)
  const rows = j?.data || []
  return rows.map((r, i) => {
    const spend = Number(r.spend || 0)
    const impressions = Number(r.impressions || 0)
    const reach = Number(r.reach || 0)
    const clicks = Number(r.clicks || 0)
    const conversions = parseMetaAction(r.actions, [
      'offsite_conversion.fb_pixel_purchase',
      'purchase',
      'omni_purchase',
      'lead',
    ])
    const revenue = parseMetaAction(r.action_values, [
      'offsite_conversion.fb_pixel_purchase',
      'purchase',
      'omni_purchase',
    ])
    return {
      id: r.campaign_id || `meta-${i}`,
      name: r.campaign_name || 'Campanha Meta',
      platform: 'meta',
      objective: r.objective || 'Conversões',
      stage: META_STAGE(r.objective),
      status: 'ativa',
      metrics: metrics({ spend, impressions, reach, clicks, conversions, revenue, frequency: Number(r.frequency || 0) }),
    }
  })
}

// ===========================================================================
// INTEGRACAO REAL — GOOGLE ADS (GAQL searchStream)
// ===========================================================================

async function fetchGoogleReal() {
  const customer = process.env.GOOGLE_ADS_CUSTOMER_ID
  const devToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN
  const accessToken = process.env.GOOGLE_ADS_ACCESS_TOKEN
  if (!customer || !devToken || !accessToken) return null

  const cid = customer.replace(/-/g, '')
  const query =
    'SELECT campaign.id, campaign.name, campaign.advertising_channel_type, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value FROM campaign WHERE segments.date DURING LAST_30_DAYS AND campaign.status = "ENABLED"'
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'developer-token': devToken,
    'Content-Type': 'application/json',
  }
  if (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID) {
    headers['login-customer-id'] = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID.replace(/-/g, '')
  }
  const url = `https://googleads.googleapis.com/v17/customers/${cid}/googleAds:searchStream`
  const res = await fetchJSON(url, { method: 'POST', headers, body: JSON.stringify({ query }) })

  // searchStream devolve um array de batches com results.
  const batches = Array.isArray(res) ? res : [res]
  const out = []
  for (const b of batches) {
    for (const row of b?.results || []) {
      const spend = Number(row.metrics?.costMicros || 0) / 1e6
      const channel = row.campaign?.advertisingChannelType || 'SEARCH'
      out.push({
        id: String(row.campaign?.id || `g-${out.length}`),
        name: row.campaign?.name || 'Campanha Google',
        platform: 'google',
        objective: channel === 'SEARCH' ? 'Pesquisa' : channel === 'PERFORMANCE_MAX' ? 'Máximo desempenho' : channel,
        stage: channel === 'SEARCH' ? 'fundo' : 'topo',
        status: 'ativa',
        metrics: metrics({
          spend,
          impressions: Number(row.metrics?.impressions || 0),
          reach: Number(row.metrics?.impressions || 0),
          clicks: Number(row.metrics?.clicks || 0),
          conversions: Number(row.metrics?.conversions || 0),
          revenue: Number(row.metrics?.conversionsValue || 0),
        }),
      })
    }
  }
  return out
}

// ===========================================================================
// MONTAGEM FINAL
// ===========================================================================

export async function getPaidTraffic() {
  const metaConfigured = Boolean(process.env.META_AD_ACCOUNT_ID && (process.env.META_ADS_TOKEN || process.env.META_ACCESS_TOKEN))
  const googleConfigured = Boolean(
    process.env.GOOGLE_ADS_CUSTOMER_ID && process.env.GOOGLE_ADS_DEVELOPER_TOKEN && process.env.GOOGLE_ADS_ACCESS_TOKEN,
  )

  const metaLive = metaConfigured
    ? await withCache(readCache, writeCache, readCacheStale, 'meta-ads', PAID_TTL_MS, fetchMetaReal)
    : null
  const googleLive = googleConfigured
    ? await withCache(readCache, writeCache, readCacheStale, 'google-ads', PAID_TTL_MS, fetchGoogleReal)
    : null

  const seeds = seedCampaigns()
  const metaCampaigns = metaLive && metaLive.length ? metaLive : seeds.filter((c) => c.platform === 'meta')
  const googleCampaigns = googleLive && googleLive.length ? googleLive : seeds.filter((c) => c.platform === 'google')
  const campaigns = [...metaCampaigns, ...googleCampaigns]

  const metaStatus = metaLive ? 'live' : metaConfigured ? 'seed' : 'key-required'
  const googleStatus = googleLive ? 'live' : googleConfigured ? 'seed' : 'key-required'

  const platforms = [
    {
      platform: 'meta',
      status: metaStatus,
      note:
        metaStatus === 'live'
          ? 'Dados reais da Meta Marketing API (últimos 30 dias).'
          : metaStatus === 'seed'
            ? 'Token configurado, mas a API falhou — exibindo exemplo. Verifique escopo ads_read e o ID da conta.'
            : 'Adicione META_AD_ACCOUNT_ID + META_ADS_TOKEN no .env para dados reais.',
      metrics: aggregate(metaCampaigns.map((c) => c.metrics)),
    },
    {
      platform: 'google',
      status: googleStatus,
      note:
        googleStatus === 'live'
          ? 'Dados reais da Google Ads API (últimos 30 dias).'
          : googleStatus === 'seed'
            ? 'Credenciais configuradas, mas a API falhou — exibindo exemplo.'
            : 'Adicione GOOGLE_ADS_CUSTOMER_ID + DEVELOPER_TOKEN + ACCESS_TOKEN no .env para dados reais.',
      metrics: aggregate(googleCampaigns.map((c) => c.metrics)),
    },
  ]

  const totals = aggregate(campaigns.map((c) => c.metrics))

  // break-even ROAS a partir da margem bruta do workspace.
  let grossMarginPct = 85
  try {
    grossMarginPct = getWorkspace().kpis?.grossMarginPct ?? 85
  } catch {}
  const breakEvenRoas = r2(div(1, grossMarginPct / 100))

  return {
    updatedAt: new Date().toISOString(),
    live: Boolean(metaLive || googleLive),
    sources: { meta: metaStatus, google: googleStatus },
    grossMarginPct,
    breakEvenRoas,
    totals,
    platforms,
    campaigns,
    series: seedSeries(), // serie diaria: seed (as APIs dao por dia, mas mantemos leve)
    funnel: buildFunnel(totals),
    creatives: seedCreatives(),
  }
}
