// ===========================================================================
// Gerador de avatar (persona) por IA.
// Usa o nicho/oferta do workspace + uma dica opcional do usuario para propor
// um avatar completo. Com ANTHROPIC_API_KEY -> Claude; sem -> template offline.
// ===========================================================================

import Anthropic from '@anthropic-ai/sdk'
import { getWorkspace } from '../lib/store.js'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

const SYSTEM = `Você é um estrategista de marketing especializado em pesquisa de persona/avatar no mercado de aprendizado católico. Crie UM avatar (cliente ideal) realista, específico e acionável para o "Verbum" (app católico de aprendizado da fé).

Responda SOMENTE com JSON válido (sem markdown), exatamente neste formato:
{
  "name": "Nome, apelido curto",
  "photoEmoji": "um emoji de rosto/pessoa",
  "age": 30,
  "gender": "Feminino|Masculino",
  "location": "Cidade, UF",
  "maritalStatus": "...",
  "occupation": "...",
  "income": "faixa em R$",
  "education": "...",
  "quote": "frase em 1ª pessoa que resume a dor central do avatar",
  "mind": ["crenças, visão de mundo (2-3)"],
  "eyes": ["onde busca informação, quem segue, canais (2-3)"],
  "heart": ["desejos profundos, sonhos (2-3)"],
  "pains": ["dores, medos, frustrações (2-3)"],
  "objections": ["o que trava a compra (2-3)"],
  "behaviors": ["hábitos, o que já faz/compra (2-3)"],
  "aspirations": ["transformação desejada, para onde quer ir (2-3)"]
}
Seja específico ao nicho católico e diferente de personas óbvias. Português do Brasil.`

function offlineAvatar(hint) {
  return {
    name: 'Helena, a mãe que quer transmitir a fé',
    photoEmoji: '👩‍👧',
    age: 38,
    gender: 'Feminino',
    location: 'Belo Horizonte, MG',
    maritalStatus: 'Casada',
    occupation: 'Professora',
    income: 'R$ 5.000 – R$ 8.000/mês',
    education: 'Pós-graduação',
    quote: 'Quero formar meus filhos na fé, mas eu mesma tenho dúvidas que não sei responder.',
    mind: [
      'Fé é herança preciosa que precisa ser bem transmitida',
      'Sente responsabilidade pela formação espiritual da família',
      'Valoriza conteúdo confiável e fiel ao Magistério',
    ],
    eyes: [
      'Grupos de mães católicas no WhatsApp e Instagram',
      'Canais de formação familiar e catequese',
      'Blogs católicos e podcasts no trajeto',
    ],
    heart: [
      'Deseja uma família enraizada na fé',
      'Quer segurança para responder às perguntas dos filhos',
      'Sonha em viver a fé de forma coerente e profunda',
    ],
    pains: [
      'Insegurança ao explicar a fé para os filhos',
      'Falta de tempo para estudar com método',
      'Culpa por "saber menos do que gostaria"',
    ],
    objections: [
      '"Vou conseguir encaixar isso na rotina?"',
      '"É confiável e fiel à Igreja?"',
      '"Já tento aprender pelo YouTube de graça."',
    ],
    behaviors: [
      'Consome conteúdo católico em momentos livres',
      'Leva os filhos à catequese mas quer ir além',
      'Compra livros que nem sempre termina',
    ],
    aspirations: [
      'Ser a referência de fé dentro de casa',
      'Ter um método para formar a família na fé',
      'Aprofundar a própria fé com constância',
    ],
    _hint: hint || null,
  }
}

function safeParse(text) {
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  const s = cleaned.indexOf('{')
  const e = cleaned.lastIndexOf('}')
  if (s === -1 || e === -1) throw new Error('Resposta sem JSON')
  return JSON.parse(cleaned.slice(s, e + 1))
}

export async function generateAvatar(req = {}) {
  const ws = getWorkspace()
  const existing = (ws.avatars || []).map((a) => a.name).join(', ')

  if (!process.env.ANTHROPIC_API_KEY) {
    return offlineAvatar(req.hint)
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const prompt = `NICHO: ${ws.niche.market} > ${ws.niche.niche} > ${ws.niche.subniche}
POSICIONAMENTO: ${ws.niche.positioning}
OFERTA: ${ws.offer.name} — ${ws.offer.bigPromise}
AVATARES JÁ EXISTENTES (crie um DIFERENTE destes): ${existing || 'nenhum'}
${req.hint ? `DICA DO USUÁRIO: ${req.hint}` : ''}

Gere um avatar novo e distinto para o Verbum.`
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    })
    const text = msg.content.find((c) => c.type === 'text')?.text || ''
    return safeParse(text)
  } catch (e) {
    console.error('[avatarGen] falha na Claude API, usando template offline:', e.message)
    return offlineAvatar(req.hint)
  }
}
