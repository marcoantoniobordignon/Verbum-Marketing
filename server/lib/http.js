// Helper de HTTP para os conectores de API externa.
// - timeout via AbortController
// - deteccao de resposta nao-JSON
// - mensagem de erro util a partir do corpo (Meta/TikTok/YouTube retornam
//   { error: {...} } com detalhes)
export async function fetchJSON(url, { method = 'GET', headers = {}, body, timeout = 9000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(url, { method, headers, body, signal: controller.signal })
    const text = await res.text()
    let json
    try {
      json = text ? JSON.parse(text) : {}
    } catch {
      throw new Error(`resposta nao-JSON (HTTP ${res.status})`)
    }
    if (!res.ok) {
      const err = json?.error
      const msg =
        (err && (err.message || err.error_description || err.description)) ||
        (typeof err === 'string' ? err : null) ||
        res.statusText
      throw new Error(`HTTP ${res.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`)
    }
    return json
  } finally {
    clearTimeout(timer)
  }
}

// Envolve um fetcher "ao vivo" com cache: usa cache fresco se houver, senao
// busca; em caso de falha, cai para cache expirado (stale) e por fim null.
export async function withCache(readCache, writeCache, readCacheStale, key, ttlMs, fetcher) {
  const fresh = readCache(key, ttlMs)
  if (fresh) return fresh
  try {
    const data = await fetcher()
    if (data) writeCache(key, data)
    return data
  } catch (e) {
    console.warn(`[live] ${key} falhou: ${e.message} — tentando cache/seed`)
    return readCacheStale(key)
  }
}
