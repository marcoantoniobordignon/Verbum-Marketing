// App Express (apenas rotas /api). Sem app.listen e sem servir dist/ — isso
// permite reusar o mesmo app tanto no servidor local (server/index.js) quanto
// na Netlify Function (netlify/functions/api.js).
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

import { getAnalytics } from './connectors/analytics.js'
import { getTrends } from './connectors/trends.js'
import { getBenchmark } from './connectors/benchmark.js'
import { runAnalysis } from './ai/analyst.js'
import { getWorkspace, saveWorkspace, updateSection } from './lib/store.js'
import { getMarketSignals } from './connectors/marketSignals.js'
import { runResearch } from './ai/researcher.js'
import { getPaidTraffic } from './connectors/paidTraffic.js'
import { generateAvatar } from './ai/avatarGen.js'
import { analyzeTraffic } from './ai/trafficAnalyst.js'
import { suggestExpansion } from './ai/expansionAdvisor.js'
import { getSubscribers } from './connectors/subscribers.js'
import { getMarketSize } from './connectors/marketSize.js'

dotenv.config()

export const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

// Log simples
app.use((req, _res, next) => {
  console.log(`[api] ${req.method} ${req.url}`)
  next()
})

app.get('/api/health', (_req, res) => {
  const env = process.env
  res.json({
    ok: true,
    integrations: {
      claude: Boolean(env.ANTHROPIC_API_KEY),
      instagram: Boolean(env.IG_BUSINESS_ID && env.META_ACCESS_TOKEN),
      tiktok: Boolean(env.TIKTOK_ACCESS_TOKEN),
      youtube: Boolean(env.YOUTUBE_API_KEY),
      googleTrends: true, // sempre ativo (sem chave)
      metaAds: Boolean(env.META_AD_ACCOUNT_ID && (env.META_ADS_TOKEN || env.META_ACCESS_TOKEN)),
      googleAds: Boolean(env.GOOGLE_ADS_CUSTOMER_ID && env.GOOGLE_ADS_DEVELOPER_TOKEN && env.GOOGLE_ADS_ACCESS_TOKEN),
    },
  })
})

app.get('/api/analytics', async (_req, res) => {
  try {
    res.json(await getAnalytics())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.get('/api/trends', async (_req, res) => {
  try {
    res.json(await getTrends())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.get('/api/benchmark', async (_req, res) => {
  try {
    res.json(await getBenchmark())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.post('/api/ai/analyze', async (req, res) => {
  try {
    res.json(await runAnalysis(req.body || {}))
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// ----- Marketing tradicional (aba 2) --------------------------------------

// Workspace persistido (avatar, nicho, oferta, SWOT, KPIs)
app.get('/api/workspace', async (_req, res) => {
  try {
    res.json(await getWorkspace())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// PUT workspace inteiro OU uma secao: body { section?, value } ou workspace completo
app.put('/api/workspace', async (req, res) => {
  try {
    const { section, value } = req.body || {}
    if (section && value !== undefined) {
      res.json(await updateSection(section, value))
    } else {
      res.json(await saveWorkspace(req.body))
    }
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.get('/api/subscribers', async (_req, res) => {
  try {
    res.json(await getSubscribers())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.get('/api/market/size', async (_req, res) => {
  try {
    res.json(await getMarketSize())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.get('/api/market/signals', async (_req, res) => {
  try {
    res.json(await getMarketSignals())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.post('/api/ai/research', async (_req, res) => {
  try {
    res.json(await runResearch())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// ----- Trafego pago (aba 3) -----------------------------------------------

app.get('/api/paid-traffic', async (_req, res) => {
  try {
    res.json(await getPaidTraffic())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

app.post('/api/ai/traffic', async (_req, res) => {
  try {
    res.json(await analyzeTraffic())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// Geracao de avatar por IA (aba Avatar)
app.post('/api/ai/avatar', async (req, res) => {
  try {
    res.json(await generateAvatar(req.body || {}))
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// Sugestoes de expansao por IA (aba Expansao)
app.post('/api/ai/expansion', async (_req, res) => {
  try {
    res.json(await suggestExpansion())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})
