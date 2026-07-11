// ===========================================================================
// Conector de Assinantes.
// Gera um dataset SINTETICO deterministico e realista (PRNG semeado), com
// correlacoes plausiveis, e roda ML de verdade em cima:
//   - matriz de correlacao (Pearson)
//   - regressao logistica p/ churn (importancia de features + AUC/acuracia)
//   - regressao linear p/ LTV (R2 + pesos)
//   - segmentos de maior risco e maior valor + previsoes estrategicas
//
// PRONTO PARA DADOS REAIS: troque `buildDataset()` por um loader do seu CRM/
// banco (mesmo formato de registro) e o restante (agregacoes + ML) funciona.
// ===========================================================================

import {
  mulberry32,
  correlationMatrix,
  standardize,
  logisticRegression,
  linearRegression,
  accuracy,
  auc,
  r2,
  shuffle,
  mean,
} from '../lib/ml.js'

// --- catalogos --------------------------------------------------------------
const STATES = [
  { uf: 'SP', w: 26, cities: ['São Paulo', 'Campinas', 'Guarulhos', 'Santos'] },
  { uf: 'RJ', w: 13, cities: ['Rio de Janeiro', 'Niterói', 'Duque de Caxias'] },
  { uf: 'MG', w: 12, cities: ['Belo Horizonte', 'Uberlândia', 'Juiz de Fora'] },
  { uf: 'PR', w: 8, cities: ['Curitiba', 'Londrina', 'Maringá'] },
  { uf: 'RS', w: 7, cities: ['Porto Alegre', 'Caxias do Sul'] },
  { uf: 'BA', w: 7, cities: ['Salvador', 'Feira de Santana'] },
  { uf: 'SC', w: 5, cities: ['Florianópolis', 'Joinville'] },
  { uf: 'PE', w: 5, cities: ['Recife', 'Olinda'] },
  { uf: 'CE', w: 5, cities: ['Fortaleza', 'Juazeiro do Norte'] },
  { uf: 'GO', w: 4, cities: ['Goiânia', 'Anápolis'] },
  { uf: 'DF', w: 4, cities: ['Brasília'] },
  { uf: 'PA', w: 4, cities: ['Belém', 'Ananindeua'] },
]
const CHANNELS = [
  { name: 'Instagram', w: 26, paid: 1, ageMin: 22, ageMax: 42 },
  { name: 'TikTok', w: 20, paid: 1, ageMin: 18, ageMax: 32 },
  { name: 'YouTube', w: 16, paid: 1, ageMin: 24, ageMax: 45 },
  { name: 'Google', w: 12, paid: 1, ageMin: 28, ageMax: 52 },
  { name: 'Indicação', w: 14, paid: 0, ageMin: 25, ageMax: 55 },
  { name: 'Paróquia/Padre', w: 8, paid: 0, ageMin: 35, ageMax: 65 },
  { name: 'Podcast', w: 4, paid: 0, ageMin: 25, ageMax: 45 },
]
const GENDERS = [
  { label: 'Feminino', w: 62 },
  { label: 'Masculino', w: 37 },
  { label: 'Outro', w: 1 },
]
const PLANS = ['Mensal', 'Anual', 'Vitalício']

// --- amostragem ponderada ---------------------------------------------------
function pick(rnd, items, wKey = 'w') {
  const total = items.reduce((a, b) => a + (b[wKey] ?? 1), 0)
  let x = rnd() * total
  for (const it of items) {
    x -= it[wKey] ?? 1
    if (x <= 0) return it
  }
  return items[items.length - 1]
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function faithBucket(y) {
  if (y < 1) return 'Recém-converso (<1 ano)'
  if (y < 3) return '1–3 anos'
  if (y < 10) return '3–10 anos'
  return '10+ anos (longa data)'
}
function ageBucket(a) {
  if (a < 25) return '18–24'
  if (a < 35) return '25–34'
  if (a < 45) return '35–44'
  if (a < 55) return '45–54'
  return '55+'
}

// --- geracao do dataset (troque por loader do CRM p/ dados reais) -----------
function buildDataset(n = 1600) {
  const rnd = mulberry32(20260707)
  const subs = []
  for (let i = 0; i < n; i++) {
    const ch = pick(rnd, CHANNELS)
    const age = Math.round(clamp(ch.ageMin + rnd() * (ch.ageMax - ch.ageMin) + (rnd() - 0.5) * 6, 16, 78))
    const gender = pick(rnd, GENDERS).label
    // estado civil por idade
    const married = rnd() < clamp((age - 20) / 45, 0.05, 0.8)
    let marital
    if (married) marital = rnd() < 0.15 ? 'União estável' : 'Casado(a)'
    else if (age > 55 && rnd() < 0.25) marital = 'Viúvo(a)'
    else if (age > 30 && rnd() < 0.15) marital = 'Divorciado(a)'
    else marital = 'Solteiro(a)'
    // tempo de fe correlacionado com idade
    const faithYears = clamp(rnd() * Math.max(1, age - 15) * (0.3 + rnd() * 0.7), 0, age - 14)
    // plano: anual/vitalicio mais provavel p/ mais velhos e fe mais longa
    const annualProp = clamp(0.2 + (age - 25) * 0.008 + faithYears * 0.015, 0.1, 0.75)
    const planRoll = rnd()
    const plan = planRoll < annualProp * 0.15 ? 'Vitalício' : planRoll < annualProp ? 'Anual' : 'Mensal'
    const isAnnual = plan === 'Anual' || plan === 'Vitalício' ? 1 : 0
    // engajamento (0..100)
    const engagement = Math.round(
      clamp(30 + isAnnual * 18 + faithYears * 1.4 + (age - 25) * 0.4 + (rnd() - 0.5) * 40, 2, 100),
    )
    const st = pick(rnd, STATES)
    const city = st.cities[Math.floor(rnd() * st.cities.length)]
    const tenureMonths = Math.round(clamp(1 + rnd() * (isAnnual ? 22 : 14), 1, 24))
    // churn: logistica de fatores (mais jovem, pago, mensal, pouco engajado, fe recente)
    const zChurn =
      -2.3 +
      ch.paid * 1.0 +
      (1 - isAnnual) * 1.3 +
      (30 - age) * 0.045 +
      (50 - engagement) * 0.045 +
      (faithYears < 1 ? 0.9 : 0) +
      (rnd() - 0.5) * 0.6
    const churned = 1 / (1 + Math.exp(-zChurn)) > rnd() ? 1 : 0
    // LTV: plano + engajamento + fe + tenure; churn reduz
    const planBase = plan === 'Vitalício' ? 900 : plan === 'Anual' ? 560 : 197
    const ltv = Math.round(
      clamp(
        planBase + engagement * 5 + faithYears * 9 + tenureMonths * 6 - churned * 220 + (rnd() - 0.5) * 160,
        60,
        2600,
      ),
    )
    subs.push({
      age, gender, marital, faithYears, faithBucket: faithBucket(faithYears),
      ageBucket: ageBucket(age), channel: ch.name, paid: ch.paid, plan, isAnnual,
      engagement, uf: st.uf, city, tenureMonths, churned, ltv,
    })
  }
  return subs
}

// --- agregacoes p/ graficos -------------------------------------------------
function distribution(subs, keyFn, { top = 0 } = {}) {
  const groups = new Map()
  for (const s of subs) {
    const k = keyFn(s)
    const g = groups.get(k) || { label: k, value: 0, churn: 0, ltv: 0 }
    g.value += 1
    g.churn += s.churned
    g.ltv += s.ltv
    groups.set(k, g)
  }
  const total = subs.length || 1
  let arr = [...groups.values()].map((g) => ({
    label: g.label,
    value: g.value,
    pct: Number(((g.value / total) * 100).toFixed(1)),
    churnRate: Number(((g.churn / g.value) * 100).toFixed(1)),
    avgLtv: Math.round(g.ltv / g.value),
  }))
  arr.sort((a, b) => b.value - a.value)
  if (top && arr.length > top) {
    const head = arr.slice(0, top)
    const rest = arr.slice(top)
    const restVal = rest.reduce((a, b) => a + b.value, 0)
    head.push({
      label: 'Outros',
      value: restVal,
      pct: Number(((restVal / total) * 100).toFixed(1)),
      churnRate: Number(((rest.reduce((a, b) => a + b.churnRate * b.value, 0) / restVal) || 0).toFixed(1)),
      avgLtv: Math.round(rest.reduce((a, b) => a + b.avgLtv * b.value, 0) / restVal || 0),
    })
    arr = head
  }
  return arr
}

// Ordena buckets em ordem natural (nao por frequencia).
function ordered(dist, order) {
  return [...dist].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label))
}

// --- segmentos --------------------------------------------------------------
function segmentsBy(subs, keyFn, dimension) {
  const d = distribution(subs, keyFn)
  return d
    .filter((g) => g.value >= subs.length * 0.03)
    .map((g) => ({ name: g.label, dimension, size: g.value, churnRate: g.churnRate, avgLtv: g.avgLtv }))
}

// ===========================================================================
function runML(subs) {
  // Features numericas p/ o modelo de churn.
  const featLabels = ['Idade', 'Tempo de fé', 'Engajamento', 'Plano anual', 'Aquisição paga', 'Gênero masc.', 'Casado(a)']
  const toRow = (s) => [
    s.age,
    s.faithYears,
    s.engagement,
    s.isAnnual,
    s.paid,
    s.gender === 'Masculino' ? 1 : 0,
    s.marital === 'Casado(a)' || s.marital === 'União estável' ? 1 : 0,
  ]
  const X = subs.map(toRow)
  const yChurn = subs.map((s) => s.churned)

  const { Xs } = standardize(X)
  const rnd = mulberry32(7)
  const idx = shuffle(Xs.map((_, i) => i), rnd)
  const cut = Math.floor(idx.length * 0.8)
  const tr = idx.slice(0, cut), te = idx.slice(cut)

  // Churn (logistica)
  const model = logisticRegression(tr.map((i) => Xs[i]), tr.map((i) => yChurn[i]))
  const teScores = te.map((i) => model.predict(Xs[i]))
  const churnWeights = featLabels
    .map((f, j) => ({ feature: f, weight: Number(model.w[j].toFixed(3)), direction: model.w[j] >= 0 ? 'aumenta' : 'reduz' }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))

  // LTV (linear) — features sem gênero/casado (menos relevantes); inclui tenure
  const ltvLabels = ['Idade', 'Tempo de fé', 'Engajamento', 'Plano anual', 'Aquisição paga', 'Meses de assinatura']
  const toRowL = (s) => [s.age, s.faithYears, s.engagement, s.isAnnual, s.paid, s.tenureMonths]
  const XL = subs.map(toRowL)
  const yLtv = subs.map((s) => s.ltv)
  const { Xs: XLs } = standardize(XL)
  const lm = linearRegression(tr.map((i) => XLs[i]), tr.map((i) => yLtv[i]))
  const ltvPreds = te.map((i) => lm.predict(XLs[i]))
  const ltvWeights = ltvLabels
    .map((f, j) => ({ feature: f, weight: Number(lm.w[j].toFixed(3)), direction: lm.w[j] >= 0 ? 'aumenta' : 'reduz' }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))

  // Correlacoes
  const cols = {
    Idade: subs.map((s) => s.age),
    'Tempo de fé': subs.map((s) => s.faithYears),
    Engajamento: subs.map((s) => s.engagement),
    'Plano anual': subs.map((s) => s.isAnnual),
    'Aquisição paga': subs.map((s) => s.paid),
    Cancelou: subs.map((s) => s.churned),
    LTV: subs.map((s) => s.ltv),
  }

  // Segmentos
  const bySeg = [
    ...segmentsBy(subs, (s) => s.channel, 'Como conheceu'),
    ...segmentsBy(subs, (s) => s.faithBucket, 'Tempo de fé'),
    ...segmentsBy(subs, (s) => s.plan, 'Plano'),
  ]
  const topRiskSegments = [...bySeg].sort((a, b) => b.churnRate - a.churnRate).slice(0, 4)
  const topValueSegments = [...bySeg].sort((a, b) => b.avgLtv - a.avgLtv).slice(0, 4)

  // Previsoes estrategicas a partir dos numeros reais do modelo/segmentos
  const wByName = Object.fromEntries(churnWeights.map((w) => [w.feature, w.weight]))
  const lByName = Object.fromEntries(ltvWeights.map((w) => [w.feature, w.weight]))
  const monthly = distribution(subs, (s) => s.plan).find((d) => d.label === 'Mensal')
  const annual = distribution(subs, (s) => s.plan).find((d) => d.label === 'Anual')
  const predictions = [
    {
      title: 'Engajamento é a maior alavanca de retenção',
      detail: `No modelo de churn, "Engajamento" tem peso ${wByName['Engajamento']} (${wByName['Engajamento'] < 0 ? 'reduz' : 'aumenta'} o cancelamento). Ativar o assinantee no app nas primeiras semanas é o que mais protege a base.`,
      confidence: 'alta',
      metric: `peso ${wByName['Engajamento']}`,
    },
    {
      title: 'Migrar mensais para anual reduz o churn',
      detail: `Plano anual pesa ${wByName['Plano anual']} no churn. Mensal tem ${monthly?.churnRate ?? '—'}% de cancelamento vs ${annual?.churnRate ?? '—'}% no anual — uma campanha de upgrade tende a elevar o LTV.`,
      confidence: 'alta',
      metric: `${monthly?.churnRate ?? '—'}% → ${annual?.churnRate ?? '—'}%`,
    },
    {
      title: 'Tráfego pago cancela mais que orgânico',
      detail: `"Aquisição paga" pesa ${wByName['Aquisição paga']} no churn. Assinantes de indicação/paróquia retêm melhor — reforce onboarding e prova social para quem vem de mídia paga.`,
      confidence: 'media',
      metric: `peso ${wByName['Aquisição paga']}`,
    },
    {
      title: 'Vivência da fé prevê maior LTV',
      detail: `No modelo de LTV, "Tempo de fé" pesa ${lByName['Tempo de fé']} e "Engajamento" ${lByName['Engajamento']}. Recém-conversos têm LTV menor hoje, mas alto potencial se bem ativados — vale trilha de onboarding específica.`,
      confidence: 'media',
      metric: `R² ${Number(r2(ltvPreds, te.map((i) => yLtv[i])).toFixed(2))}`,
    },
    {
      title: `Modelo de churn com AUC ${Number(auc(teScores, te.map((i) => yChurn[i])).toFixed(2))}`,
      detail: `O modelo separa bem quem cancela de quem fica (holdout de ${te.length} assinantes). Use o score para priorizar ações de retenção nos segmentos de maior risco.`,
      confidence: 'alta',
      metric: `acurácia ${Number(accuracy(teScores, te.map((i) => yChurn[i])).toFixed(2))}`,
    },
  ]

  return {
    trainedOn: subs.length,
    correlations: correlationMatrix(cols),
    churnModel: {
      accuracy: Number(accuracy(teScores, te.map((i) => yChurn[i])).toFixed(3)),
      auc: Number(auc(teScores, te.map((i) => yChurn[i])).toFixed(3)),
      weights: churnWeights,
      topRiskSegments,
    },
    ltvModel: {
      r2: Number(r2(ltvPreds, te.map((i) => yLtv[i])).toFixed(3)),
      weights: ltvWeights,
      topValueSegments,
    },
    predictions,
  }
}

export async function getSubscribers() {
  const subs = buildDataset()
  const total = subs.length
  const churned = subs.filter((s) => s.churned).length

  return {
    updatedAt: new Date().toISOString(),
    source: 'synthetic',
    note: 'Base sintética realista (1.600 assinantes) para demonstração e ML. Conecte seu CRM/banco em buildDataset() para dados reais.',
    total,
    active: total - churned,
    churned,
    avgLtv: Math.round(mean(subs.map((s) => s.ltv))),
    avgAgeYears: Number(mean(subs.map((s) => s.age)).toFixed(1)),
    overallChurnRate: Number(((churned / total) * 100).toFixed(1)),
    avgFaithYears: Number(mean(subs.map((s) => s.faithYears)).toFixed(1)),
    byState: distribution(subs, (s) => s.uf, { top: 10 }),
    byCity: distribution(subs, (s) => `${s.city}/${s.uf}`, { top: 10 }),
    byAge: ordered(distribution(subs, (s) => s.ageBucket), ['18–24', '25–34', '35–44', '45–54', '55+']),
    byGender: distribution(subs, (s) => s.gender),
    byMaritalStatus: distribution(subs, (s) => s.marital),
    byFaithDuration: ordered(distribution(subs, (s) => s.faithBucket), [
      'Recém-converso (<1 ano)', '1–3 anos', '3–10 anos', '10+ anos (longa data)',
    ]),
    byAcquisition: distribution(subs, (s) => s.channel),
    byPlan: ordered(distribution(subs, (s) => s.plan), ['Mensal', 'Anual', 'Vitalício']),
    ml: runML(subs),
  }
}
