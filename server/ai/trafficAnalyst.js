// ===========================================================================
// Analista de trafego pago por IA.
// Le os dados de midia (Meta+Google) + break-even ROAS e gera diagnostico e
// recomendacoes acionaveis (escalar, pausar, corrigir). Claude + fallback.
// ===========================================================================

import Anthropic from '@anthropic-ai/sdk'
import { getPaidTraffic } from '../connectors/paidTraffic.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

const SYSTEM = `Você é um gestor de tráfego pago sênior (media buyer) especializado em Meta Ads e Google Ads para infoprodutos/apps. Analisa métricas e dá recomendações OBJETIVAS e acionáveis, no padrão dos melhores cientistas de marketing: decisões guiadas por ROAS vs break-even, CPA, CTR, frequência (fadiga), taxa de conversão e eficiência por funil.

Responda SOMENTE com JSON válido (sem markdown), exatamente neste formato:
{
  "summary": "2-3 frases com a leitura central da conta",
  "wins": ["o que está funcionando (2-4)"],
  "issues": ["o que está ruim/arriscado (2-4)"],
  "scaleReady": ["campanhas/criativos prontos para escalar, com o porquê (1-3)"],
  "pauseOrFix": ["o que pausar ou corrigir já (1-3)"],
  "recommendations": [
    { "title": "...", "rationale": "por que", "action": "o que fazer", "impact": "alto|medio|baixo" }
  ]
}
Regras: 4-6 recomendações priorizadas por impacto. Cite campanhas/criativos pelo nome. Compare sempre ROAS ao break-even informado.`

function fmtMetrics(m) {
  return `gasto R$${m.spend} | ROAS ${m.roas}x | CPA R$${m.costPerConversion} | CTR ${m.ctr}% | conv ${m.conversions} | CPC R$${m.cpc} | freq ${m.frequency}`
}

function buildPrompt(p) {
  return `CONTA DE TRÁFEGO — break-even ROAS = ${p.breakEvenRoas}x (margem ${p.grossMarginPct}%). Acima disso dá lucro.

TOTAIS (blended): ${fmtMetrics(p.totals)}

POR PLATAFORMA:
${p.platforms.map((pl) => `- ${pl.platform.toUpperCase()} [${pl.status}]: ${fmtMetrics(pl.metrics)}`).join('\n')}

CAMPANHAS:
${p.campaigns.map((c) => `- "${c.name}" (${c.platform}, ${c.stage}, ${c.status}): ${fmtMetrics(c.metrics)}`).join('\n')}

CRIATIVOS:
${p.creatives.map((c) => `- "${c.name}" (${c.platform}, ${c.format}): gasto R$${c.spend}, CTR ${c.ctr}%, ROAS ${c.roas}x, freq ${c.frequency}, fadiga ${c.fatigue}`).join('\n')}

FUNIL: ${p.funnel.map((f) => `${f.label} ${f.value}`).join(' → ')}

Faça a análise e as recomendações de otimização e escala.`
}

function offlineAnalysis(p) {
  const be = p.breakEvenRoas
  const winners = p.campaigns.filter((c) => c.metrics.roas >= be * 2.5).sort((a, b) => b.metrics.roas - a.metrics.roas)
  const losers = p.campaigns.filter((c) => c.metrics.roas < be && c.status === 'ativa')
  const fatigued = p.creatives.filter((c) => c.fatigue !== 'ok')

  return {
    generatedAt: new Date().toISOString(),
    live: false,
    summary: `A conta opera com ROAS blended de ${p.totals.roas}x, bem acima do break-even (${be}x) — há lucro e espaço para escalar. O Google Search puxa a eficiência (intenção de compra), enquanto parte do topo de funil da Meta está abaixo do break-even e drena verba.`,
    wins: [
      `ROAS blended ${p.totals.roas}x vs break-even ${be}x — mídia lucrativa no agregado.`,
      winners[0] ? `"${winners[0].name}" performa muito acima da média (ROAS ${winners[0].metrics.roas}x).` : 'Campanhas de fundo de funil convertendo bem.',
      'Search de marca/genérico com CPA baixo e alta taxa de conversão.',
    ],
    issues: [
      losers[0] ? `"${losers[0].name}" está abaixo do break-even (ROAS ${losers[0].metrics.roas}x) e consome verba.` : 'Topo de funil com ROAS baixo — normal, mas monitorar.',
      fatigued[0] ? `Criativo "${fatigued[0].name}" com frequência ${fatigued[0].frequency} (fadiga) e CTR caindo.` : 'Frequência subindo em alguns criativos.',
      'Dependência do Search para rentabilidade — diversificar aquisição.',
    ],
    scaleReady: winners.slice(0, 2).map((c) => `"${c.name}" — ROAS ${c.metrics.roas}x, aumente o orçamento em 20-30%/semana mantendo o CPA.`),
    pauseOrFix: [
      ...losers.slice(0, 1).map((c) => `Pausar/reestruturar "${c.name}" (ROAS ${c.metrics.roas}x < break-even).`),
      ...fatigued.slice(0, 1).map((c) => `Renovar o criativo "${c.name}" (fadiga: freq ${c.frequency}).`),
    ],
    recommendations: [
      { title: 'Escalar os vencedores com incrementos de 20%', rationale: 'Campanhas de fundo com ROAS muito acima do break-even têm espaço para mais verba sem quebrar a entrega.', action: 'Suba orçamento 20-30%/semana em "ADV+ | Conversão" e no Search de marca, observando CPA.', impact: 'alto' },
      { title: 'Cortar o que está abaixo do break-even', rationale: 'Verba em campanhas com ROAS < break-even reduz o lucro total.', action: 'Pause ou reestruture o topo de funil de menor ROAS e realoque para os vencedores.', impact: 'alto' },
      { title: 'Renovar criativos em fadiga', rationale: 'Frequência ≥ 3-4 derruba CTR e sobe CPM.', action: 'Produza 2-3 variações novas dos criativos saturados e ative teste A/B.', impact: 'medio' },
      { title: 'Fortalecer o meio de funil (retargeting)', rationale: 'Leads gerados no topo precisam de retargeting para converter com CPA baixo.', action: 'Crie campanha de retargeting de visitantes da LP e engajados com oferta + prova.', impact: 'medio' },
      { title: 'Melhorar a taxa clique→LP', rationale: 'Há perda relevante entre clique e visita à LP.', action: 'Otimize velocidade e mensagem da landing page; alinhe headline ao criativo.', impact: 'medio' },
    ],
  }
}

function safeParse(text) {
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  const s = cleaned.indexOf('{')
  const e = cleaned.lastIndexOf('}')
  if (s === -1 || e === -1) throw new Error('Resposta sem JSON')
  return JSON.parse(cleaned.slice(s, e + 1))
}

export async function analyzeTraffic() {
  const paid = await getPaidTraffic()

  if (!process.env.ANTHROPIC_API_KEY) {
    return offlineAnalysis(paid)
  }
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM,
      messages: [{ role: 'user', content: buildPrompt(paid) }],
    })
    const text = msg.content.find((c) => c.type === 'text')?.text || ''
    return { generatedAt: new Date().toISOString(), live: true, ...safeParse(text) }
  } catch (e) {
    console.error('[traffic] falha na Claude API, usando offline:', e.message)
    const r = offlineAnalysis(paid)
    r.summary = `(IA ao vivo indisponível — análise offline.) ${r.summary}`
    return r
  }
}
