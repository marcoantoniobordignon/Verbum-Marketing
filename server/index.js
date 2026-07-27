// Entrada do servidor LOCAL / servico unico (ex.: Render).
// Na Netlify o backend roda como Function (ver netlify/functions/api.js) e este
// arquivo nao e usado.
import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { app } from './app.js'
import { initStore } from './lib/store.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Porta:
//  - Producao (Render/Railway/etc.): usa a PORT injetada pelo host.
//  - Dev/local: usa API_PORT (padrao 8787) e IGNORA PORT — assim nao colide
//    com a 5173 do Vite quando ambos sobem juntos sob o mesmo ambiente.
const isProd = process.env.NODE_ENV === 'production'
const PORT = process.env.API_PORT || (isProd ? process.env.PORT : undefined) || 8787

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

// Carrega os dados persistidos (Blobs/disco) antes de aceitar requisicoes.
await initStore()

app.listen(PORT, () => {
  console.log(`\n  Verbum Marketing API  ->  http://localhost:${PORT}`)
  console.log(`  IA: ${process.env.ANTHROPIC_API_KEY ? 'Claude API configurada ✓' : 'sem chave (modo offline)'}\n`)
})
