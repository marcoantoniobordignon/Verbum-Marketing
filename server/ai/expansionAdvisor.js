// ===========================================================================
// Consultor de expansao por IA.
// Tem acesso a TODOS os dados do Verbum (workspace: avatares, nicho, oferta,
// SWOT, KPIs, projetos atuais) + sinais reais de mercado (Google Trends etc.)
// e sugere novas frentes: PRODUTOS, INDUSTRIA e SERVICOS.
// Claude + fallback offline.
// ===========================================================================

import Anthropic from '@anthropic-ai/sdk'
import { getWorkspace } from '../lib/store.js'
import { getMarketSignals } from '../connectors/marketSignals.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

const SYSTEM = `Você é um consultor de estratégia e novos negócios especializado em expansão de empresas de educação/apps no nicho católico. A partir dos dados internos do cliente (avatares, nicho, oferta, SWOT, KPIs e projetos já em andamento) e de sinais reais de mercado, proponha novas frentes de expansão realistas e coerentes com a marca.

Classifique cada sugestão em uma de três categorias:
- "produto": novos produtos/apps/trilhas digitais.
- "industria": produtos físicos / produção / editorial.
- "servico": serviços, B2B, formação, comunidade, licenciamento.

Responda SOMENTE com JSON válido (sem markdown):
{
  "summary": "2-3 frases sobre a direção de expansão recomendada",
  "suggestions": [
    { "title": "...", "category": "produto|industria|servico", "rationale": "por que casa com o Verbum", "marketSignal": "dado de mercado que sustenta", "impact": "alto|medio|baixo", "effort": "alto|medio|baixo", "firstStep": "primeiro passo prático" }
  ]
}
Gere de 6 a 9 sugestões, com pelo menos 2 de cada categoria. Priorize ideias com alavancagem sobre os ativos atuais (base, marca, conteúdo). Não repita projetos que já existem no board (serão informados).`

function buildPrompt(ws, signals) {
  const projetos = (ws.expansion?.projects || []).map((p) => `${p.title} (${p.category}/${p.stage})`).join('; ')
  const sig = signals.signals
    .map((s) => `[${s.label} — ${s.status}] ${s.items.slice(0, 5).map((i) => i.text).join('; ')}`)
    .join('\n')
  const avatars = (ws.avatars || []).map((a) => `${a.name} (${a.age}): ${a.pains?.[0] || ''}`).join(' | ')

  return `EMPRESA: Verbum — ${ws.niche.positioning}
Mercado: ${ws.niche.market} > ${ws.niche.niche} > ${ws.niche.subniche}
Avatares: ${avatars}
Oferta atual: ${ws.offer.name} — ${ws.offer.bigPromise} (preço R$${ws.offer.price})
KPIs: faturamento recente R$${ws.kpis?.months?.at(-1)?.revenue ?? '—'}/mês, margem bruta ${ws.kpis?.grossMarginPct ?? '—'}%
Forças (SWOT): ${(ws.swot?.strengths || []).join('; ')}
Oportunidades (SWOT): ${(ws.swot?.opportunities || []).join('; ')}

PROJETOS DE EXPANSÃO JÁ NO BOARD (não repita): ${projetos || 'nenhum'}

SINAIS DE MERCADO:
${sig}

Sugira novas frentes de expansão (produtos, indústria e serviços) para o Verbum.`
}

function offline(ws) {
  return {
    generatedAt: new Date().toISOString(),
    live: false,
    summary:
      'A expansão de maior alavancagem parte dos ativos atuais do Verbum (marca de aprendizado, base engajada e conteúdo): aprofundar verticais digitais (kids, família, apologética), monetizar a autoridade em serviços B2B (paróquias, certificação) e testar produtos físicos de baixo risco (editorial). Priorize o digital e o B2B, que têm alta margem e demanda latente comprovada (buscas por "app católico" e "catequese online" em alta).',
    suggestions: [
      { title: 'Verbum Kids — catequese gamificada', category: 'produto', rationale: 'Estende a trilha para o público infantil, alavancando o conteúdo e a confiança dos pais (avatar Helena/Mariana).', marketSignal: 'Alta busca por "catequese online" e conteúdo infantil católico.', impact: 'alto', effort: 'alto', firstStep: 'Validar com uma trilha-piloto de 5 lições e pesquisa com pais.' },
      { title: 'Plano Família multiusuário', category: 'produto', rationale: 'Aumenta ticket e LTV permitindo a família toda estudar; reduz CAC por conta compartilhada.', marketSignal: 'Tendência "Fé & rotina" e desejo de transmitir a fé em família.', impact: 'alto', effort: 'medio', firstStep: 'Criar tier de assinatura para até 5 membros e testar preço.' },
      { title: 'Trilha de Apologética Avançada', category: 'produto', rationale: 'Atende o avatar Pedro (racional/converso) com módulo premium de defesa da fé.', marketSignal: 'Criadores de apologética em ascensão e dúvidas recorrentes.', impact: 'medio', effort: 'medio', firstStep: 'Mapear as 20 objeções mais buscadas e roteirizar o módulo.' },
      { title: 'Formação para paróquias (B2B)', category: 'servico', rationale: 'Licencia o Verbum para dioceses/paróquias — receita recorrente de alto valor e baixo CAC.', marketSignal: 'Demanda institucional por formação estruturada.', impact: 'alto', effort: 'medio', firstStep: 'Montar oferta B2B e piloto com 2-3 paróquias parceiras.' },
      { title: 'Certificação para catequistas', category: 'servico', rationale: 'Transforma autoridade em certificação paga reconhecida; alto valor percebido.', marketSignal: 'Busca por "curso de catequese" e formação de catequistas.', impact: 'medio', effort: 'medio', firstStep: 'Definir currículo e parceria para reconhecimento eclesial.' },
      { title: 'Comunidade/mentoria premium (cohorts)', category: 'servico', rationale: 'Camada de comunidade guiada aumenta retenção e cria upsell de alta margem.', marketSignal: 'Pedidos por "com quem estudar" e jornada em grupo.', impact: 'medio', effort: 'baixo', firstStep: 'Rodar 1 cohort beta paga de 6 semanas.' },
      { title: 'Editora Verbum — devocionais impressos', category: 'industria', rationale: 'Produto físico de marca que reforça autoridade e vira brinde/upsell.', marketSignal: 'Público católico valoriza materiais físicos de devoção.', impact: 'medio', effort: 'alto', firstStep: 'Testar 1 devocional print-on-demand antes de estoque.' },
      { title: 'Kit litúrgico de estudo (físico)', category: 'industria', rationale: 'Terço + agenda litúrgica + guia impresso como bônus físico da assinatura.', marketSignal: 'Trend de "rotina de estudo/oração" e materiais físicos.', impact: 'baixo', effort: 'medio', firstStep: 'Cotar fornecedores e validar como bônus de plano anual.' },
    ],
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

export async function suggestExpansion() {
  const [ws, signals] = await Promise.all([Promise.resolve(getWorkspace()), getMarketSignals()])
  const sourcesUsed = signals.signals.map((s) => ({ name: s.label, status: s.status, note: s.note }))

  if (!process.env.ANTHROPIC_API_KEY) {
    const r = offline(ws)
    r.sourcesUsed = sourcesUsed
    return r
  }
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 3000,
      system: SYSTEM,
      messages: [{ role: 'user', content: buildPrompt(ws, signals) }],
    })
    const text = msg.content.find((c) => c.type === 'text')?.text || ''
    return { generatedAt: new Date().toISOString(), live: true, ...safeParse(text), sourcesUsed }
  } catch (e) {
    console.error('[expansion] falha na Claude API, usando offline:', e.message)
    const r = offline(ws)
    r.summary = `(IA ao vivo indisponível — análise offline.) ${r.summary}`
    r.sourcesUsed = sourcesUsed
    return r
  }
}
