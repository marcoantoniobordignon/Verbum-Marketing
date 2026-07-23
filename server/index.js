import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { getAnalytics } from './connectors/analytics.js'
import { getTrends } from './connectors/trends.js'
import { getBenchmark } from './connectors/benchmark.js'
import { runAnalysis } from './ai/analyst.js'
import { getWorkspace, saveWorkspace, updateSection, initStore } from './lib/store.js'
import { getMarketSignals } from './connectors/marketSignals.js'
import { runResearch } from './ai/researcher.js'
import { getPaidTraffic } from './connectors/paidTraffic.js'
import { generateAvatar } from './ai/avatarGen.js'
import { analyzeTraffic } from './ai/trafficAnalyst.js'
import { suggestExpansion } from './ai/expansionAdvisor.js'
import { getSubscribers } from './connectors/subscribers.js'
import { getMarketSize } from './connectors/marketSize.js'

dotenv.config()

const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Porta:
//  - Producao (Render/Railway/etc.): usa a PORT injetada pelo host.
//  - Dev/local: usa API_PORT (padrao 8787) e IGNORA PORT — assim nao colide
//    com a 5173 do Vite quando ambos sobem juntos sob o mesmo ambiente.
const isProd = process.env.NODE_ENV === 'production'
const PORT = process.env.API_PORT || (isProd ? process.env.PORT : undefined) || 8787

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
app.get('/api/workspace', (_req, res) => {
  try {
    res.json(getWorkspace())
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: String(e?.message || e) })
  }
})

// PUT workspace inteiro OU uma secao: body { section?, value } ou workspace completo
app.put('/api/workspace', (req, res) => {
  try {
    const { section, value } = req.body || {}
    if (section && value !== undefined) {
      res.json(updateSection(section, value))
    } else {
      res.json(saveWorkspace(req.body))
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

// Em producao, se existir a build do frontend (dist/), serve-a pelo mesmo
// servidor — permite subir TUDO num unico servico (ex.: Render). Em dev nao
// existe dist/ e o Vite serve o frontend na 5173.
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  // SPA fallback: qualquer rota que nao seja /api devolve o index.html.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(distDir, 'index.html'))
  })
  console.log('  Frontend: servindo dist/ (deploy em servico unico) ✓')
}

// Carrega os dados persistidos (Redis/disco) antes de aceitar requisicoes.
await initStore()

app.listen(PORT, () => {
  console.log(`\n  Verbum Marketing API  ->  http://localhost:${PORT}`)
  console.log(`  IA: ${process.env.ANTHROPIC_API_KEY ? 'Claude API configurada ✓' : 'sem chave (modo offline)'}\n`)
})
