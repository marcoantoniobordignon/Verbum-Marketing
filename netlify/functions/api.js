// Netlify Function que serve todo o backend Express (rotas /api).
// O netlify.toml redireciona /api/* para cá. Persistencia durável = Netlify
// Blobs (ver server/lib/store.js).
import serverless from 'serverless-http'
import { connectLambda } from '@netlify/blobs'

import { app } from '../../server/app.js'
import { initStore } from '../../server/lib/store.js'

const wrapped = serverless(app)

export const handler = async (event, context) => {
  // Liga o contexto do Netlify Blobs a esta invocacao (necessario para
  // functions no formato Lambda). Fora do runtime do Netlify (ex.: teste local)
  // o contexto nao existe — nesse caso o store cai para disco. Depois carrega
  // o workspace na memoria.
  try {
    connectLambda(event)
  } catch {
    /* sem contexto de Blobs -> store usa disco (fallback) */
  }
  await initStore()
  // O redirect do netlify.toml reescreve o path para /.netlify/functions/api/*.
  // Restaura o path original (ex.: /api/health) a partir do rawUrl para que as
  // rotas do Express (montadas em /api/...) casem corretamente.
  try {
    event.path = new URL(event.rawUrl).pathname
  } catch {
    /* mantem event.path se rawUrl faltar */
  }
  return wrapped(event, context)
}
