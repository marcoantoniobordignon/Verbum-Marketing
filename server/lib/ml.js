// ===========================================================================
// Machine learning em JS puro (sem dependencias):
//   - PRNG deterministico (mulberry32) para dados reproduziveis
//   - padronizacao (z-score)
//   - correlacao de Pearson
//   - regressao logistica (churn) via gradiente descendente
//   - regressao linear (LTV) via gradiente descendente
//   - metricas: acuracia, AUC (Mann-Whitney), R2
// ===========================================================================

// PRNG deterministico.
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function mean(arr) {
  if (!arr.length) return 0
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

export function std(arr, m = mean(arr)) {
  if (arr.length < 2) return 1
  const v = arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length
  return Math.sqrt(v) || 1
}

// Correlacao de Pearson entre dois vetores.
export function pearson(x, y) {
  const n = Math.min(x.length, y.length)
  if (n < 2) return 0
  const mx = mean(x), my = mean(y)
  let num = 0, dx = 0, dy = 0
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx, b = y[i] - my
    num += a * b
    dx += a * a
    dy += b * b
  }
  const den = Math.sqrt(dx * dy)
  return den === 0 ? 0 : Math.max(-1, Math.min(1, num / den))
}

// Matriz de correlacao entre colunas nomeadas. cols: { label: number[] }
export function correlationMatrix(cols) {
  const labels = Object.keys(cols)
  const matrix = labels.map((a) => labels.map((b) => Number(pearson(cols[a], cols[b]).toFixed(2))))
  return { labels, matrix }
}

// Padroniza uma matriz X (linhas = amostras). Retorna { Xs, means, stds }.
export function standardize(X) {
  const d = X[0]?.length || 0
  const means = Array(d).fill(0)
  const stds = Array(d).fill(1)
  for (let j = 0; j < d; j++) {
    const col = X.map((r) => r[j])
    means[j] = mean(col)
    stds[j] = std(col, means[j])
  }
  const Xs = X.map((r) => r.map((v, j) => (v - means[j]) / stds[j]))
  return { Xs, means, stds }
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z))

// Regressao logistica (gradiente descendente com L2).
export function logisticRegression(X, y, { lr = 0.3, epochs = 400, l2 = 0.002 } = {}) {
  const n = X.length, d = X[0].length
  const w = Array(d).fill(0)
  let b = 0
  for (let e = 0; e < epochs; e++) {
    const gw = Array(d).fill(0)
    let gb = 0
    for (let i = 0; i < n; i++) {
      let z = b
      for (let j = 0; j < d; j++) z += w[j] * X[i][j]
      const err = sigmoid(z) - y[i]
      for (let j = 0; j < d; j++) gw[j] += err * X[i][j]
      gb += err
    }
    for (let j = 0; j < d; j++) w[j] -= lr * (gw[j] / n + l2 * w[j])
    b -= lr * (gb / n)
  }
  return { w, b, predict: (row) => sigmoid(b + row.reduce((s, v, j) => s + w[j] * v, 0)) }
}

// Regressao linear (gradiente descendente) — trabalha em escala padronizada de y.
export function linearRegression(X, y, { lr = 0.05, epochs = 600, l2 = 0.001 } = {}) {
  const n = X.length, d = X[0].length
  const my = mean(y), sy = std(y, my)
  const yn = y.map((v) => (v - my) / sy)
  const w = Array(d).fill(0)
  let b = 0
  for (let e = 0; e < epochs; e++) {
    const gw = Array(d).fill(0)
    let gb = 0
    for (let i = 0; i < n; i++) {
      let pred = b
      for (let j = 0; j < d; j++) pred += w[j] * X[i][j]
      const err = pred - yn[i]
      for (let j = 0; j < d; j++) gw[j] += err * X[i][j]
      gb += err
    }
    for (let j = 0; j < d; j++) w[j] -= lr * (gw[j] / n + l2 * w[j])
    b -= lr * (gb / n)
  }
  const predict = (row) => (b + row.reduce((s, v, j) => s + w[j] * v, 0)) * sy + my
  return { w, b, my, sy, predict }
}

export function accuracy(preds, y, thr = 0.5) {
  let ok = 0
  for (let i = 0; i < y.length; i++) if ((preds[i] >= thr ? 1 : 0) === y[i]) ok++
  return y.length ? ok / y.length : 0
}

// AUC (Mann-Whitney U).
export function auc(scores, y) {
  const pos = [], neg = []
  scores.forEach((s, i) => (y[i] ? pos.push(s) : neg.push(s)))
  if (!pos.length || !neg.length) return 0.5
  let count = 0
  for (const p of pos) for (const q of neg) count += p > q ? 1 : p === q ? 0.5 : 0
  return count / (pos.length * neg.length)
}

export function r2(preds, y) {
  const my = mean(y)
  let ssRes = 0, ssTot = 0
  for (let i = 0; i < y.length; i++) {
    ssRes += (y[i] - preds[i]) ** 2
    ssTot += (y[i] - my) ** 2
  }
  return ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot)
}

// Embaralha deterministicamente (Fisher-Yates com PRNG dado).
export function shuffle(arr, rnd) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
