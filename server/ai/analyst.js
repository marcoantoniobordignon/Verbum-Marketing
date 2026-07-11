// ===========================================================================
// Analista de IA especializado em crescimento de redes sociais.
// Reune contexto (analytics + trends + benchmark) e gera uma analise acionavel
// que ADAPTA as ideias dos players de referencia para a realidade do Verbum.
//
// Com ANTHROPIC_API_KEY -> usa a Claude API (live: true).
// Sem chave -> devolve uma analise-modelo offline coerente (live: false).
// ===========================================================================

import Anthropic from '@anthropic-ai/sdk'
import { getAnalytics } from '../connectors/analytics.js'
import { getTrends } from '../connectors/trends.js'
import { getBenchmark } from '../connectors/benchmark.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

const SYSTEM = `Você é um estrategista sênior de crescimento em redes sociais, especializado no nicho católico (aprendizado e apps de fé). Você analisa métricas, tendências e concorrentes e produz recomendações ACIONÁVEIS, específicas e adaptadas à marca do cliente — nunca genéricas.

O cliente é o "Verbum": um app católico de APRENDIZADO da fé (didático, profundo e acessível). Ao se inspirar em concorrentes, sempre traduza a ideia para o posicionamento de aprendizado do Verbum, respeitando o tom católico, reverente e educativo.

Responda SOMENTE com um objeto JSON válido (sem markdown, sem cercas de código) exatamente neste formato:
{
  "summary": "2-3 frases de diagnóstico",
  "opportunities": ["3-5 oportunidades concretas"],
  "risks": ["2-3 riscos ou pontos de atenção"],
  "ideas": [
    {
      "title": "título da ideia",
      "hook": "gancho de abertura do vídeo/post",
      "format": "Reels | Carrossel | Vídeo TikTok | etc",
      "network": "instagram | tiktok | ambos",
      "inspiredBy": "player/tendência que inspirou",
      "script": ["passo 1", "passo 2", "passo 3"],
      "cta": "chamada para ação",
      "estimatedImpact": "alto | medio | baixo"
    }
  ],
  "postingPlan": [
    { "day": "Seg", "network": "instagram", "theme": "tema do dia" }
  ]
}
Gere de 4 a 6 ideias e um plano semanal (7 dias).`

function buildUserPrompt(ctx, req) {
  const { analytics, trends, benchmark } = ctx
  const us = benchmark.players.find((p) => p.isUs)
  const focus = req.focusPlayerId
    ? benchmark.players.find((p) => p.id === req.focusPlayerId)
    : null

  return `CONTEXTO DO VERBUM (dados atuais):

== Analytics ==
${analytics.accounts
  .map(
    (a) =>
      `${a.network}: ${a.followers} seguidores (${a.followersGrowthPct30d}% em 30d), engajamento ${(a.engagementRate * 100).toFixed(1)}%, alcance 30d ${a.reach30d}. Melhores horários: ${a.bestTimes.map((t) => `${t.day} ${t.hour}h`).join(', ')}.`,
  )
  .join('\n')}
Top posts recentes: ${analytics.topPosts.slice(0, 4).map((p) => `"${p.caption}" (${p.format}, ${(p.engagementRate * 100).toFixed(1)}%)`).join(' | ')}

== Google Trends (BR) — termos do nicho ==
${trends.googleTrends.map((t) => `${t.term} (índice ${t.interest}, ${t.changePct > 0 ? '+' : ''}${t.changePct}%${t.breakout ? ', BREAKOUT' : ''})`).join('; ')}

== Tendências sociais ==
${trends.socialTrends.map((s) => `[${s.network}] ${s.title} (${s.kind}, ${s.changePct > 0 ? '+' : ''}${s.changePct}%): ${s.whyItMatters}`).join('\n')}

== Players em ascensão ==
${trends.risingPlayers.map((p) => `${p.name} (${p.network}, +${p.growthPct30d}% em 30d): ${p.note}`).join('\n')}

== Benchmark ==
${benchmark.players
  .map(
    (p) =>
      `${p.name}${p.isUs ? ' (NÓS)' : ''} — IG ${p.instagramFollowers}, TikTok ${p.tiktokFollowers}, engaj ${(p.engagementRate * 100).toFixed(1)}%, cresc ${p.growthPct30d}%/30d. Pilares: ${p.contentPillars.join(', ')}. Forças: ${p.strengths.join(', ')}.`,
  )
  .join('\n')}

Nosso posicionamento: ${us?.positioning}

${focus ? `FOCO ESPECIAL: inspire-se principalmente em "${focus.name}" (${focus.positioning}). Adapte as forças dele — ${focus.strengths.join(', ')} — para o Verbum.` : ''}
${req.goal ? `OBJETIVO DO USUÁRIO: ${req.goal}` : ''}

Gere a análise de crescimento e as ideias adaptadas para o Verbum.`
}

// --- Analise offline (fallback sem chave) ----------------------------------
function offlineAnalysis(ctx, req) {
  const { benchmark } = ctx
  const focus = req.focusPlayerId
    ? benchmark.players.find((p) => p.id === req.focusPlayerId)
    : benchmark.players.find((p) => p.id === 'hallow')

  return {
    generatedAt: new Date().toISOString(),
    live: false,
    summary:
      'O Verbum cresce acima da média do setor (12,4%/30d) com engajamento saudável, puxado pelo TikTok. O gargalo é volume/consistência de Reels no Instagram e aproveitamento das trends de áudio — onde players como Hallow e criadores de apologética abrem vantagem. Há espaço claro para dobrar em conteúdo de "aprendizado didático", que é o diferencial da marca.',
    opportunities: [
      'Transformar termos em BREAKOUT do Google Trends ("app católico" +41%, "catequese online" +33%, "terço online" +27%) em séries de conteúdo recorrentes.',
      'Adotar o formato "explique como se eu tivesse 5 anos" para simplificar teologia — alto potencial didático e de salvamento.',
      'Surfar o som "Ora et Labora" (+64%) com rotinas de estudo/oração, reforçando o pilar de aprendizado.',
      'Aumentar cadência de Reels no Instagram para 4-5/semana, replicando os ganchos que já performam no TikTok.',
      'Criar uma série de carrosséis "guia visual" (calendário litúrgico, sacramentos) — lidera salvamentos e leva ao app.',
    ],
    risks: [
      'Dependência do TikTok para alcance: diversificar para reduzir risco de plataforma.',
      'Produção premium dos concorrentes (Hallow) pode ofuscar — competir por profundidade didática, não por orçamento.',
      'Consistência: quedas de cadência derrubam o alcance orgânico rapidamente.',
    ],
    ideas: [
      {
        title: 'Suma em 60 segundos',
        hook: 'Você já tentou ler a Suma Teológica e travou na primeira página?',
        format: 'Vídeo TikTok / Reels',
        network: 'ambos',
        inspiredBy: `${focus?.name || 'Hallow'} + formato "explique como se eu tivesse 5 anos"`,
        script: [
          'Gancho: mostre o livro gigante e a cara de assustado',
          'Explique 1 conceito (ex: as 5 vias) em linguagem simples com analogia do dia a dia',
          'Feche conectando com o app: "no Verbum tem a trilha completa"',
        ],
        cta: 'Baixe o Verbum e comece a trilha de Tomás de Aquino',
        estimatedImpact: 'alto',
      },
      {
        title: 'Calendário litúrgico: guia visual',
        hook: 'Roxo, verde, vermelho: você sabe o que cada cor da missa significa?',
        format: 'Carrossel',
        network: 'instagram',
        inspiredBy: 'Instituto Hesed (carrosséis densos e salváveis)',
        script: [
          'Capa com pergunta visual e as cores litúrgicas',
          'Slides explicando cada tempo litúrgico com exemplos',
          'Último slide: CTA para a trilha "Ano Litúrgico" no app',
        ],
        cta: 'Salve este guia e aprofunde no Verbum',
        estimatedImpact: 'alto',
      },
      {
        title: 'Rotina de estudo de um seminarista',
        hook: 'POV: 5h da manhã, começa a rotina "Ora et Labora"',
        format: 'Vídeo TikTok',
        network: 'tiktok',
        inspiredBy: 'Som "Ora et Labora" (+64%) + nicho study+fé',
        script: [
          'Time-lapse estético da rotina (oração, leitura, estudo)',
          'Sobreposição de texto com os hábitos-chave',
          'Conecte com o app como ferramenta de estudo',
        ],
        cta: 'Monte sua rotina de estudo da fé com o Verbum',
        estimatedImpact: 'medio',
      },
      {
        title: '1 versículo, 1 reflexão',
        hook: 'O versículo de hoje pode mudar o seu dia',
        format: 'Reels 15s',
        network: 'instagram',
        inspiredBy: 'Bíblia Ave Maria (consistência diária)',
        script: [
          'Versículo em tela cheia com áudio calmo',
          'Reflexão de 2 frases aplicada à vida real',
          'CTA suave para o plano de leitura no app',
        ],
        cta: 'Continue a leitura no Verbum',
        estimatedImpact: 'medio',
      },
      {
        title: 'Respondendo dúvidas sobre a fé',
        hook: '"Por que os católicos rezam para os santos?" — vamos responder',
        format: 'Vídeo TikTok',
        network: 'ambos',
        inspiredBy: 'Criadores de apologética em ascensão',
        script: [
          'Leia a dúvida real dos comentários',
          'Responda com clareza, fonte e tom acolhedor',
          'Convide a aprofundar na trilha de apologética do app',
        ],
        cta: 'Mande sua dúvida — respondemos na próxima',
        estimatedImpact: 'alto',
      },
    ],
    postingPlan: [
      { day: 'Seg', network: 'instagram', theme: '1 versículo, 1 reflexão (Reels)' },
      { day: 'Ter', network: 'tiktok', theme: 'Suma em 60s / apologética' },
      { day: 'Qua', network: 'instagram', theme: 'Carrossel guia visual' },
      { day: 'Qui', network: 'tiktok', theme: 'Rotina de estudo (trend de áudio)' },
      { day: 'Sex', network: 'instagram', theme: 'Vida dos santos (Reels)' },
      { day: 'Sáb', network: 'tiktok', theme: 'Respondendo dúvidas da fé' },
      { day: 'Dom', network: 'instagram', theme: 'Liturgia/Evangelho do dia' },
    ],
  }
}

function safeParse(text) {
  // Remove cercas de codigo se o modelo incluir por engano.
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('Resposta da IA sem JSON')
  return JSON.parse(cleaned.slice(start, end + 1))
}

export async function runAnalysis(req = {}) {
  const [analytics, trends, benchmark] = await Promise.all([
    getAnalytics(),
    getTrends(),
    getBenchmark(),
  ])
  const ctx = { analytics, trends, benchmark }

  if (!process.env.ANTHROPIC_API_KEY) {
    return offlineAnalysis(ctx, req)
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM,
      messages: [{ role: 'user', content: buildUserPrompt(ctx, req) }],
    })
    const text = msg.content.find((c) => c.type === 'text')?.text || ''
    const parsed = safeParse(text)
    return { generatedAt: new Date().toISOString(), live: true, ...parsed }
  } catch (e) {
    console.error('[ai] falha na Claude API, usando fallback offline:', e.message)
    const fallback = offlineAnalysis(ctx, req)
    fallback.summary = `(Falha ao chamar a IA ao vivo — exibindo análise offline.) ${fallback.summary}`
    return fallback
  }
}
