// ===========================================================================
// Pesquisador de mercado por IA — descobre necessidades/desejos REPRIMIDOS,
// tendencias LATENTES (sutis, que a maioria nao percebe) e estima o nivel de
// CONSCIENCIA dos leads (Eugene Schwartz) para antecipar o mercado.
//
// Cruza: workspace (avatar/nicho/oferta) + sinais reais (Google Trends/Reddit).
// Com ANTHROPIC_API_KEY -> Claude (live: true). Sem chave -> analise offline.
// ===========================================================================

import Anthropic from '@anthropic-ai/sdk'
import { getWorkspace } from '../lib/store.js'
import { getMarketSignals } from '../connectors/marketSignals.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

const SYSTEM = `Você é um estrategista de marketing de resposta direta e pesquisa de mercado, no nível de Eugene Schwartz e Alex Hormozi, especializado no mercado de aprendizado cristão/católico no Brasil.

Sua função é ANTECIPAR o mercado: descobrir necessidades e desejos REPRIMIDOS (o que o público sente mas não verbaliza claramente), TENDÊNCIAS LATENTES (sinais sutis que a maioria dos concorrentes ainda não percebeu) e mapear o NÍVEL DE CONSCIÊNCIA dos leads (inconsciente, consciente do problema, consciente da solução, consciente do produto, o mais consciente).

Baseie-se nos SINAIS REAIS fornecidos (Google Trends, Reddit, etc.) e no avatar/oferta do cliente. Seja específico, perspicaz e não-óbvio — o valor está em enxergar o que os outros não enxergam.

Responda SOMENTE com JSON válido (sem markdown), exatamente neste formato:
{
  "summary": "2-3 frases com a leitura estratégica central",
  "repressedNeeds": [
    { "need": "...", "evidence": "sinal que revela isso", "intensity": "alta|media|baixa", "sources": ["Google Trends","Reddit"], "opportunity": "como o Verbum atende" }
  ],
  "latentTrends": [
    { "trend": "...", "signal": "o sinal sutil", "whyMissed": "por que a maioria não percebe", "horizon": "agora|3-6 meses|6-12 meses", "action": "como se antecipar" }
  ],
  "awareness": {
    "unaware": 0, "problemAware": 0, "solutionAware": 0, "productAware": 0, "mostAware": 0,
    "insight": "leitura da distribuição e o que priorizar",
    "contentByLevel": [ { "level": "Inconsciente", "angle": "ângulo de conteúdo p/ esse nível" } ]
  }
}
Regras: 4-6 repressedNeeds; 3-5 latentTrends; os 5 campos de awareness devem somar 100; contentByLevel deve ter os 5 níveis.`

function buildPrompt(ws, signals) {
  const sig = signals.signals
    .map(
      (s) =>
        `[${s.label} — ${s.status}] ${s.items.map((i) => `"${i.text}"${i.metric ? ` (${i.metric})` : ''}`).join('; ')}`,
    )
    .join('\n')

  const avatars = ws.avatars || []
  const avatarBlock = avatars
    .map(
      (a, i) =>
        `AVATAR ${i + 1} (${a.name}, ${a.age}):
- Frase: "${a.quote}"
- Dores: ${a.pains.join('; ')}
- Desejos: ${a.heart.join('; ')}
- Objeções: ${a.objections.join('; ')}
- Onde consome conteúdo: ${a.eyes.join('; ')}`,
    )
    .join('\n\n')

  return `CLIENTE: Verbum — ${ws.niche.positioning}
Mercado: ${ws.niche.market} > ${ws.niche.niche} > ${ws.niche.subniche}

${avatarBlock}

OFERTA: ${ws.offer.name} — ${ws.offer.bigPromise}

SINAIS REAIS DO MERCADO:
${sig}

Com base nisso, faça a pesquisa de necessidades/desejos reprimidos, tendências latentes e a distribuição do nível de consciência dos leads do Verbum.`
}

function offlineResearch(ws) {
  return {
    generatedAt: new Date().toISOString(),
    live: false,
    summary:
      'O mercado de aprendizado católico esconde uma demanda reprimida por ESTRUTURA: o público adulto convertido consome muito conteúdo grátis e disperso, mas anseia por uma trilha clara do básico ao avançado. A maioria dos concorrentes vende "oração/devoção"; poucos percebem a fome latente por "aprender a fé de forma organizada e sem vergonha". Quem ocupar o território de "formação estruturada para leigos" se antecipa.',
    repressedNeeds: [
      { need: 'Uma trilha estruturada (não conteúdo solto)', evidence: 'Buscas por "por onde começar" e "curso de catequese" + relatos de "comecei e não terminei"', intensity: 'alta', sources: ['Google Trends', 'Reddit', 'YouTube'], opportunity: 'Posicionar o Verbum como a trilha do básico ao avançado, com progresso visível.' },
      { need: 'Segurança para defender a fé sem passar vergonha', evidence: 'Dúvidas recorrentes de apologética ("como explicar...") em comentários e fóruns', intensity: 'alta', sources: ['Reddit', 'YouTube'], opportunity: 'Trilha de apologética prática com respostas prontas às objeções mais comuns.' },
      { need: 'Aprender no ritmo de quem tem pouco tempo', evidence: 'Frustração com cursos longos abandonados', intensity: 'media', sources: ['YouTube'], opportunity: 'Microlições diárias de 10 min com constância gamificada.' },
      { need: 'Sair da "fé rasa" para uma fé adulta', evidence: 'Relatos de vergonha por "saber pouco sobre a própria fé"', intensity: 'alta', sources: ['Reddit'], opportunity: 'Grande promessa de transformação: de fé rasa a fé sólida em 12 meses.' },
      { need: 'Transmitir a fé aos filhos com confiança', evidence: 'Preocupação de pais/mães convertidos', intensity: 'media', sources: ['YouTube', 'blogs'], opportunity: 'Módulo "transmitir a fé em família".' },
    ],
    latentTrends: [
      { trend: 'Convergência "study culture" + fé', signal: 'Som "Ora et Labora" e estética de rotina de estudo em alta no TikTok', whyMissed: 'Concorrentes tratam fé como devoção, não como aprendizado/estudo', horizon: 'agora', action: 'Produzir conteúdo de "rotina de estudo da fé" antes que vire saturado.' },
      { trend: 'Busca por "app católico" crescendo forte', signal: 'Termo em breakout no Google Trends', whyMissed: 'Mercado ainda associa fé a conteúdo grátis, não a produto/app pago', horizon: '3-6 meses', action: 'Reforçar SEO/ASO para "app católico" e "aprender a fé".' },
      { trend: 'Apologética acessível para leigos', signal: 'Criadores de apologética em ascensão + dúvidas recorrentes', whyMissed: 'Percebida como nicho "de intelectual", não para o leigo comum', horizon: 'agora', action: 'Democratizar apologética com linguagem simples.' },
      { trend: 'Demanda por comunidade guiada', signal: 'Pedidos de "com quem estudar" em fóruns', whyMissed: 'Foco dos players é conteúdo individual, não jornada em grupo', horizon: '6-12 meses', action: 'Camada de comunidade/cohorts no app.' },
    ],
    awareness: {
      unaware: 15,
      problemAware: 35,
      solutionAware: 30,
      productAware: 15,
      mostAware: 5,
      insight:
        'A maior massa está "consciente do problema" (fé rasa) e "consciente da solução" (sabe que precisa estudar), mas ainda não conhece o Verbum. O gargalo é conversão de solução-aware → produto-aware: falta prova e mecanismo único claro. Priorize conteúdo que nomeie a dor e apresente a trilha como O caminho.',
      contentByLevel: [
        { level: 'Inconsciente', angle: 'Provocar: "Você acha que conhece sua fé? Responda estas 3 perguntas."' },
        { level: 'Consciente do problema', angle: 'Nomear a dor: "Por que tantos católicos têm fé rasa (e como sair disso)".' },
        { level: 'Consciente da solução', angle: 'Mostrar o método: "A trilha do básico ao avançado que faltava".' },
        { level: 'Consciente do produto', angle: 'Prova + diferencial: depoimentos e o mecanismo único do Verbum.' },
        { level: 'O mais consciente', angle: 'Oferta direta: bônus e garantia com urgência.' },
      ],
    },
    sourcesUsed: [],
  }
}

function safeParse(text) {
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  const s = cleaned.indexOf('{')
  const e = cleaned.lastIndexOf('}')
  if (s === -1 || e === -1) throw new Error('Resposta sem JSON')
  return JSON.parse(cleaned.slice(s, e + 1))
}

export async function runResearch() {
  const [ws, signals] = await Promise.all([
    Promise.resolve(getWorkspace()),
    getMarketSignals(),
  ])
  const sourcesUsed = signals.signals.map((s) => ({ name: s.label, status: s.status, note: s.note }))

  if (!process.env.ANTHROPIC_API_KEY) {
    const r = offlineResearch(ws)
    r.sourcesUsed = sourcesUsed
    return r
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 3500,
      system: SYSTEM,
      messages: [{ role: 'user', content: buildPrompt(ws, signals) }],
    })
    const text = msg.content.find((c) => c.type === 'text')?.text || ''
    const parsed = safeParse(text)
    return { generatedAt: new Date().toISOString(), live: true, ...parsed, sourcesUsed }
  } catch (e) {
    console.error('[research] falha na Claude API, usando offline:', e.message)
    const r = offlineResearch(ws)
    r.summary = `(IA ao vivo indisponível — análise offline.) ${r.summary}`
    r.sourcesUsed = sourcesUsed
    return r
  }
}
