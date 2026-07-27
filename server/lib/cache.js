// Cache simples em disco (JSON) para respostas de conectores externos.
// Evita rehit desnecessario em APIs com rate limit (ex.: Google Trends).
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// Em serverless (Netlify/AWS Lambda) só /tmp é gravável; localmente usa .cache.
// Ao empacotar como CommonJS (esbuild) import.meta.url pode ser undefined —
// por isso o try/catch. Em Lambda o path local nem é usado (vai para /tmp).
const IS_LAMBDA = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
let __dirname = process.cwd()
try {
  __dirname = path.dirname(fileURLToPath(import.meta.url))
} catch {
  /* import.meta.url indisponivel no bundle CJS */
}
const CACHE_DIR =
  process.env.CACHE_DIR || (IS_LAMBDA ? '/tmp/verbum-cache' : path.join(__dirname, '..', '.cache'))

function ensureDir() {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true })
}

function fileFor(key) {
  return path.join(CACHE_DIR, `${key}.json`)
}

// Le do cache se ainda dentro do TTL (ms). Retorna null se ausente/expirado.
export function readCache(key, ttlMs) {
  try {
    const f = fileFor(key)
    if (!fs.existsSync(f)) return null
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (!raw || typeof raw.savedAt !== 'number') return null
    if (Date.now() - raw.savedAt > ttlMs) return null
    return raw.data
  } catch {
    return null
  }
}

export function writeCache(key, data) {
  try {
    ensureDir()
    fs.writeFileSync(fileFor(key), JSON.stringify({ savedAt: Date.now(), data }))
  } catch {
    /* cache e best-effort; ignora falhas de escrita */
  }
}

// Le o cache ignorando o TTL (usado como ultimo recurso quando a API falha).
export function readCacheStale(key) {
  try {
    const f = fileFor(key)
    if (!fs.existsSync(f)) return null
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
    return raw?.data ?? null
  } catch {
    return null
  }
}
