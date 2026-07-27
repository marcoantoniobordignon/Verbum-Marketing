// ===========================================================================
// Persistencia do "workspace" de estrategia (avatar, nicho, oferta, SWOT, KPIs)
// em um unico JSON no disco. Simples e suficiente para uso interno single-user.
// ===========================================================================
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { getStore } from '@netlify/blobs'

// Ao empacotar como CommonJS (esbuild) import.meta.url pode ser undefined —
// por isso o try/catch. Em Lambda o path local nem é usado (vai para /tmp).
let __dirname = process.cwd()
try {
  __dirname = path.dirname(fileURLToPath(import.meta.url))
} catch {
  /* import.meta.url indisponivel no bundle CJS */
}
// Em serverless (Netlify/AWS Lambda) só /tmp é gravável; localmente usa data/.
const IS_LAMBDA = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
// DATA_DIR pode apontar para um disco persistente no host (ex.: Render Disk).
const DATA_DIR = process.env.DATA_DIR || (IS_LAMBDA ? '/tmp/verbum-data' : path.join(__dirname, '..', 'data'))
const FILE = path.join(DATA_DIR, 'workspace.json')
const BLOB_KEY = 'workspace'

// Persistencia durável via Netlify Blobs (nativo, plano free). Só existe dentro
// do runtime de Functions do Netlify; localmente cai para arquivo no disco.
// getStore é chamado de forma preguiçosa: o contexto do Blobs só fica disponível
// após connectLambda(event) no handler da function.
let _blob = null
function blob() {
  if (_blob) return _blob
  try {
    // consistency: 'strong' garante leitura-apos-escrita (read-after-write).
    // Sem isso, em serverless um GET logo apos um PUT pode ler valor antigo.
    _blob = getStore({ name: 'verbum-marketing', consistency: 'strong' })
    return _blob
  } catch {
    return null // sem contexto do Netlify (ex.: dev local) -> usa disco
  }
}

function nowISO() {
  return new Date().toISOString()
}

function mergeDefaults(raw) {
  // merge raso sobre defaults para tolerar campos novos em versoes futuras
  return { ...defaultWorkspace(), ...(raw || {}) }
}

// Defaults ja preenchidos com a realidade do Verbum (o usuario edita por cima).
function defaultWorkspace() {
  return {
    avatars: [{
      name: 'Mariana, a convertida sedenta',
      photoEmoji: '🙍‍♀️',
      age: 31,
      gender: 'Feminino',
      location: 'São Paulo, SP',
      maritalStatus: 'Casada',
      occupation: 'Analista administrativa',
      income: 'R$ 4.000 – R$ 7.000/mês',
      education: 'Ensino superior completo',
      quote: 'Eu amo a minha fé, mas sinto que sei muito pouco sobre ela — e não sei por onde começar.',
      mind: [
        'Acredita que a fé católica é profunda, mas se sente intelectualmente despreparada',
        'Tem medo de passar vergonha ao ser questionada por evangélicos ou ateus',
        'Valoriza tradição, mas quer explicações que façam sentido hoje',
      ],
      eyes: [
        'Assiste Padre Paulo Ricardo, Cristo Rei, Instituto Hesed',
        'Segue perfis de apologética no Instagram e cortes no TikTok',
        'Pesquisa no Google "o que a Igreja ensina sobre..."',
      ],
      heart: [
        'Deseja uma fé sólida, adulta e inabalável',
        'Sonha em transmitir a fé com segurança para os filhos',
        'Quer sentir intimidade real com Deus, não só religiosidade',
      ],
      pains: [
        'Vergonha de não saber responder perguntas básicas sobre a fé',
        'Sensação de fé "rasa" e desorganizada',
        'Frustração com conteúdo disperso e sem trilha',
      ],
      objections: [
        '"Será que vou ter tempo/disciplina para estudar?"',
        '"Já tem tanto conteúdo grátis, por que pagar?"',
        '"Isso não é coisa só para seminarista/teólogo?"',
      ],
      behaviors: [
        'Consome conteúdo católico grátis diariamente (YouTube, Insta)',
        'Já comprou cursos/livros mas não terminou',
        'Reza, vai à missa, mas estuda de forma assistemática',
      ],
      aspirations: [
        'Tornar-se uma católica que conhece e vive a fé com profundidade',
        'Evangelizar com confiança na própria família e trabalho',
        'Ter uma trilha clara do básico ao avançado',
      ],
    }, {
      name: 'Pedro, o jovem em reconstrução',
      photoEmoji: '🧑‍💻',
      age: 24,
      gender: 'Masculino',
      location: 'Curitiba, PR',
      maritalStatus: 'Solteiro',
      occupation: 'Desenvolvedor júnior',
      income: 'R$ 3.000 – R$ 5.000/mês',
      education: 'Superior em andamento',
      quote: 'Voltei para a Igreja, mas travo quando alguém questiona minha fé com argumentos.',
      mind: [
        'Racional e cético; precisa de razões, não só sentimento',
        'Reconvertido recente, quer base sólida rápido',
        'Desconfia de conteúdo raso ou "de igreja emocional"',
      ],
      eyes: [
        'YouTube de apologética e debates (Pe. Paulo Ricardo, Daniel Gontijo)',
        'Reddit/Discord católicos e fóruns',
        'Podcasts longos e cortes no TikTok',
      ],
      heart: [
        'Quer uma fé intelectualmente honesta e defensável',
        'Deseja pertencer a uma comunidade séria',
        'Sonha em reconciliar razão e fé sem ingenuidade',
      ],
      pains: [
        'Trava em debates com ateus e protestantes',
        'Sente que sua conversão é frágil sem fundamento',
        'Excesso de conteúdo solto, sem trilha lógica',
      ],
      objections: [
        '"Isso tem base ou é só opinião piedosa?"',
        '"Tenho tempo limitado — vale o investimento?"',
        '"Já vejo muito conteúdo grátis de qualidade."',
      ],
      behaviors: [
        'Maratona vídeos de apologética e debate',
        'Anota dúvidas mas não tem trilha para resolvê-las',
        'Compra cursos por impulso quando o argumento convence',
      ],
      aspirations: [
        'Defender a fé com solidez racional',
        'Ter uma base doutrinária estruturada',
        'Virar referência de fé entre os amigos',
      ],
    }],
    niche: {
      market: 'Aprendizado cristão / formação de fé',
      niche: 'Formação católica para leigos',
      subniche: 'Católicos adultos que querem aprofundar a fé de forma estruturada (do básico ao avançado)',
      positioning: 'O app que ensina a fé católica com profundidade e didática — uma trilha clara para leigos que querem sair da fé rasa.',
      differentiators: [
        'Trilha estruturada (não conteúdo solto)',
        'Didática acessível sem perder profundidade',
        'Conteúdo fiel ao Magistério',
        'Aprendizado no ritmo do leigo ocupado',
      ],
    },
    offer: {
      name: 'Verbum Formação — Trilha Completa da Fé',
      bigPromise: 'Do "não sei explicar minha fé" a católico que conhece, vive e transmite a fé com segurança — em 12 meses.',
      mechanism: 'Trilha progressiva em 5 níveis (Fundamentos → Doutrina → Moral → Espiritualidade → Apologética) com microlições diárias.',
      deliverables: [
        'Acesso completo ao app Verbum (todas as trilhas)',
        'Microlições diárias de 10 minutos',
        'Plano de leitura bíblica guiado',
        'Trilha de apologética prática',
        'Certificados por módulo concluído',
      ],
      price: 197,
      priceAnchor: 497,
      bonuses: [
        { title: 'Guia de Confissão e Exame de Consciência', value: 47 },
        { title: 'Masterclass "Como responder às 10 objeções mais comuns"', value: 97 },
        { title: 'Comunidade de estudos no app', value: 120 },
      ],
      guarantee: 'Garantia incondicional de 7 dias — não gostou, devolvemos 100%.',
      urgency: 'Turma com bônus de comunidade fecha ao fim do mês.',
      valueEquation: {
        dreamOutcome: 9,
        perceivedLikelihood: 7,
        timeDelay: 4,
        effortSacrifice: 4,
      },
    },
    swot: {
      strengths: [
        'Didática forte e trilha estruturada',
        'Fidelidade ao Magistério (autoridade/confiança)',
        'Boa base de conteúdo de aprendizado',
        'Marca alinhada ao desejo de "fé adulta"',
      ],
      weaknesses: [
        'Marca ainda pequena vs. players consolidados',
        'Produção de vídeo menos premium que a concorrência',
        'Base de seguidores no TikTok em construção',
      ],
      opportunities: [
        'Alta demanda latente por "app católico" e "catequese online" (Google Trends em alta)',
        'Público adulto convertido carente de trilha estruturada',
        'Poucos concorrentes focados em APRENDIZADO profundo (vs. só oração)',
      ],
      threats: [
        'Concorrentes com muito capital (Hallow, FORMED)',
        'Abundância de conteúdo católico gratuito',
        'Dependência de plataformas (mudanças de algoritmo)',
      ],
    },
    kpis: {
      grossMarginPct: 85,
      months: [
        { month: '2026-02', revenue: 28000, expenses: 12000, adSpend: 6000, newCustomers: 130, avgTicket: 197, churnMonthlyPct: 6 },
        { month: '2026-03', revenue: 34500, expenses: 13500, adSpend: 7200, newCustomers: 160, avgTicket: 197, churnMonthlyPct: 5.5 },
        { month: '2026-04', revenue: 41200, expenses: 14800, adSpend: 8100, newCustomers: 185, avgTicket: 201, churnMonthlyPct: 5.2 },
        { month: '2026-05', revenue: 47800, expenses: 16200, adSpend: 9000, newCustomers: 205, avgTicket: 205, churnMonthlyPct: 5 },
        { month: '2026-06', revenue: 55600, expenses: 17500, adSpend: 9800, newCustomers: 232, avgTicket: 208, churnMonthlyPct: 4.8 },
        { month: '2026-07', revenue: 63400, expenses: 18900, adSpend: 10500, newCustomers: 256, avgTicket: 212, churnMonthlyPct: 4.6 },
      ],
    },
    expansion: {
      projects: [
        { id: 'p1', title: 'Verbum Kids — catequese gamificada', category: 'produto', stage: 'ideias', description: 'App/trilha infantil para catequese com jogos e recompensas.', impact: 'alto', effort: 'alto', createdAt: nowISO() },
        { id: 'p2', title: 'Plano Família (multiusuário)', category: 'produto', stage: 'validacao', description: 'Assinatura para até 5 membros da família estudarem juntos.', impact: 'alto', effort: 'medio', createdAt: nowISO() },
        { id: 'p3', title: 'Trilha de Apologética Avançada', category: 'produto', stage: 'desenvolvimento', description: 'Módulo premium de defesa da fé para o avatar Pedro.', impact: 'medio', effort: 'medio', createdAt: nowISO() },
        { id: 'i1', title: 'Editora Verbum — devocionais impressos', category: 'industria', stage: 'ideias', description: 'Linha de livros e devocionais físicos com a marca.', impact: 'medio', effort: 'alto', createdAt: nowISO() },
        { id: 'i2', title: 'Produtos físicos litúrgicos', category: 'industria', stage: 'ideias', description: 'Terços, agendas e materiais de estudo da fé.', impact: 'baixo', effort: 'medio', createdAt: nowISO() },
        { id: 's1', title: 'Formação para paróquias (B2B)', category: 'servico', stage: 'planejamento', description: 'Licenciamento do Verbum para dioceses e paróquias.', impact: 'alto', effort: 'medio', createdAt: nowISO() },
        { id: 's2', title: 'Certificação para catequistas', category: 'servico', stage: 'validacao', description: 'Curso + certificado reconhecido para catequistas.', impact: 'medio', effort: 'medio', createdAt: nowISO() },
        { id: 's3', title: 'Comunidade/mentoria premium', category: 'servico', stage: 'ideias', description: 'Cohorts guiadas de estudo com encontros ao vivo.', impact: 'medio', effort: 'baixo', createdAt: nowISO() },
      ],
    },
    flows: [
      {
        id: 'f1',
        name: 'Lançamento — Trilha da Fé',
        kind: 'lancamento',
        nodes: [
          { id: 'n1', type: 'trafego', label: 'Anúncio (Meta/Google)', x: 40, y: 60 },
          { id: 'n2', type: 'lp', label: 'Landing page (isca)', x: 300, y: 60 },
          { id: 'n3', type: 'lead', label: 'Captura de e-mail', x: 560, y: 60 },
          { id: 'n4', type: 'email', label: 'Sequência de nutrição', x: 560, y: 210 },
          { id: 'n5', type: 'vendas', label: 'Página de vendas', x: 300, y: 210 },
          { id: 'n6', type: 'checkout', label: 'Checkout', x: 40, y: 210 },
          { id: 'n7', type: 'upsell', label: 'Upsell (bônus)', x: 40, y: 360 },
          { id: 'n8', type: 'remarketing', label: 'Remarketing (abandonou)', x: 300, y: 360 },
        ],
        edges: [
          { id: 'e1', from: 'n1', to: 'n2' },
          { id: 'e2', from: 'n2', to: 'n3' },
          { id: 'e3', from: 'n3', to: 'n4' },
          { id: 'e4', from: 'n4', to: 'n5' },
          { id: 'e5', from: 'n5', to: 'n6', label: 'comprou' },
          { id: 'e6', from: 'n6', to: 'n7' },
          { id: 'e7', from: 'n5', to: 'n8', label: 'não comprou' },
          { id: 'e8', from: 'n8', to: 'n5' },
        ],
      },
    ],
    journey: [
      {
        id: 'j1', name: 'DESCOBRE', emoji: '👀', emotion: 0,
        summary: 'Uma tela em branco. O usuário pode nunca ter ouvido falar da sua marca. Muito menos está buscando comprá-la. Mas tem problemas latentes que o Verbum pode resolver.',
        mindset: '"Sinto que sei pouco sobre minha fé, mas nem sei que existe uma solução organizada para isso."',
        questions: ['Por que minha fé parece rasa?', 'Isso é normal?', 'Dá para aprender de verdade?'],
        touchpoints: ['Reels/TikTok no feed', 'Indicação de amigos', 'Busca sobre dúvidas de fé', 'Conteúdo do padre/paróquia'],
        actions: ['Conteúdo de topo que nomeia a dor ("fé rasa")', 'Vídeos curtos didáticos', 'SEO para dúvidas comuns'],
        goal: 'Gerar reconhecimento do problema e da marca', metric: 'Alcance / novos seguidores',
      },
      {
        id: 'j2', name: 'AVALIA', emoji: '🔍', emotion: -1,
        summary: 'O cliente busca ativamente uma solução. Pode escolher o Verbum, um concorrente, uma alternativa, ou simplesmente não fazer nada.',
        mindset: '"Será que vale a pena? Tem tanto conteúdo grátis… esse app entrega mais?"',
        questions: ['É confiável e fiel ao Magistério?', 'Vou ter tempo/disciplina?', 'Por que pagar se há conteúdo grátis?'],
        touchpoints: ['Landing page', 'Comparativos "melhor app católico"', 'Depoimentos', 'Aula/isca gratuita'],
        actions: ['Prova social e autoridade', 'Demonstrar o método (trilha)', 'Isca de valor (lead magnet)'],
        goal: 'Ser a solução escolhida', metric: 'Taxa de conversão da LP / leads',
      },
      {
        id: 'j3', name: 'COMPRA', emoji: '🛒', emotion: 1,
        summary: 'O cliente já decidiu por uma solução. Busca comprar de forma barata, simples e sem complicações. Avalia também os formatos/planos.',
        mindset: '"Quero começar agora, sem fricção. Qual plano faz sentido pra mim?"',
        questions: ['Qual plano escolher?', 'É seguro pagar aqui?', 'Tem garantia?'],
        touchpoints: ['Checkout', 'Página de vendas', 'Ofertas e bônus', 'Suporte pré-venda'],
        actions: ['Checkout simples', 'Ancoragem de preço + bônus', 'Garantia clara', 'Urgência honesta'],
        goal: 'Converter a venda com o menor atrito', metric: 'Conversão do checkout / ticket médio',
      },
      {
        id: 'j4', name: 'ACESSA', emoji: '🔑', emotion: 1,
        summary: 'O cliente já comprou e se prepara para usar pela primeira vez. Oportunidade de reforçar a promessa da marca e confirmar que ele decidiu bem.',
        mindset: '"Ótimo, comprei! Espero que valha a pena. Por onde eu começo?"',
        questions: ['Por onde começo?', 'Como aproveito ao máximo?', 'Fiz a escolha certa?'],
        touchpoints: ['E-mail de boas-vindas', 'Onboarding no app', 'Primeira trilha', 'Comunidade'],
        actions: ['Onboarding guiado (primeiro "aha")', 'Reforçar a promessa', 'Quick win na 1ª semana'],
        goal: 'Ativação: primeiro valor percebido', metric: 'Taxa de ativação / 1ª lição concluída',
      },
      {
        id: 'j5', name: 'USA', emoji: '📱', emotion: 1,
        summary: 'O uso cotidiano é a experiência mais persistente na memória do cliente. Considere ciclos de renovação e hábitos recorrentes.',
        mindset: '"Isso virou parte da minha rotina de fé — estou evoluindo."',
        questions: ['Estou progredindo?', 'O que vem depois?', 'Como manter a constância?'],
        touchpoints: ['Microlições diárias', 'Notificações/lembretes', 'Streaks e conquistas', 'Novos conteúdos'],
        actions: ['Gamificação e constância', 'Trilha progressiva', 'Marcos de progresso', 'Conteúdo novo recorrente'],
        goal: 'Retenção e formação de hábito', metric: 'Engajamento / churn mensal',
      },
      {
        id: 'j6', name: 'SUPORTE', emoji: '🛟', emotion: -1,
        summary: 'Quando o cliente enfrenta dificuldades, o suporte pode enfraquecer ou fortalecer a relação com a marca. Prevenir e preparar o cliente mitiga efeitos negativos.',
        mindset: '"Travei / tive um problema — será que resolvem rápido?"',
        questions: ['Como resolvo isso?', 'Alguém me responde?', 'Vou perder meu progresso?'],
        touchpoints: ['Central de ajuda/FAQ', 'Suporte no app', 'E-mail', 'Comunidade'],
        actions: ['FAQ e prevenção proativa', 'Resposta rápida e humana', 'Transformar problema em encantamento'],
        goal: 'Resolver e reforçar a confiança', metric: 'Tempo de resposta / CSAT',
      },
      {
        id: 'j7', name: 'FIDELIZA', emoji: '💛', emotion: 2,
        summary: 'O cliente satisfeito renova, aprofunda o uso e recomenda. Aqui você transforma clientes em promotores da marca.',
        mindset: '"O Verbum mudou minha relação com a fé — quero que meus amigos conheçam."',
        questions: ['O que estudo agora?', 'Como indico?', 'Vale renovar/subir de plano?'],
        touchpoints: ['Programa de indicação', 'Comunidade/cohorts', 'Upsell (planos/trilhas avançadas)', 'Depoimentos'],
        actions: ['Programa de indicação', 'Upsell/renovação', 'Comunidade e pertencimento', 'Coletar depoimentos'],
        goal: 'Transformar clientes em promotores', metric: 'NPS / indicações / LTV',
      },
    ],
    productLadder: {
      rungs: [
        { id: 'r1', name: 'Aula grátis: "Por onde começar na fé"', tier: 'isca', price: 0, promise: 'Um primeiro passo claro para sair da fé rasa — sem custo.', role: 'Capturar o lead e gerar reciprocidade' },
        { id: 'r2', name: 'Novena guiada / Mini-curso', tier: 'entrada', price: 27, promise: 'Uma experiência curta e transformadora que prova o método.', role: 'Primeira conversão (tripwire) e ativação' },
        { id: 'r3', name: 'Verbum Formação — Trilha Completa', tier: 'core', price: 197, promise: 'Do "não sei explicar minha fé" a católico que conhece e transmite a fé.', role: 'Produto principal — o coração da oferta' },
        { id: 'r4', name: 'Comunidade & Mentoria (cohorts)', tier: 'premium', price: 497, promise: 'Jornada guiada em grupo, encontros ao vivo e aprofundamento.', role: 'Maximizar LTV e retenção (back-end)' },
        { id: 'r5', name: 'Verbum Kids', tier: 'complementar', price: 97, promise: 'Catequese gamificada para os filhos — a fé em família.', role: 'Expandir o uso para a família (cross-sell)' },
        { id: 'r6', name: 'Devocional impresso', tier: 'complementar', price: 47, promise: 'Material físico de devoção com a marca Verbum.', role: 'Reforçar marca e presença física (cross-sell)' },
      ],
    },
    lifecycle: {
      products: [
        { id: 'lc1', name: 'Verbum Formação — Trilha Completa', stage: 'crescimento', note: 'Produto principal ganhando tração — foco em ampliar participação e reforçar a marca.' },
        { id: 'lc2', name: 'Novena guiada / Mini-curso', stage: 'maturidade', note: 'Oferta de entrada consolidada — otimizar conversão e usar como tripwire.' },
        { id: 'lc3', name: 'Aula grátis (isca)', stage: 'maturidade', note: 'Canal de captação estável — testar novos ângulos para manter o volume de leads.' },
        { id: 'lc4', name: 'Comunidade & Mentoria', stage: 'introducao', note: 'Recém-lançado — validar formato e gerar primeiros casos de sucesso.' },
        { id: 'lc5', name: 'Verbum Kids', stage: 'introducao', note: 'Em introdução — investir em consciência e experimentação com famílias.' },
      ],
      notes: {
        introducao: 'Criar consciência e gerar experimentação. Investir em divulgação; aceitar lucro baixo/negativo no começo.',
        crescimento: 'Maximizar participação de mercado: melhorar o produto, ampliar distribuição e construir marca.',
        maturidade: 'Defender participação e maximizar lucro: diferenciar, fidelizar, otimizar custos e buscar novos usos/segmentos.',
        declinio: 'Decidir: colher (reduzir custos) ou reinventar/relançar. Descontinuar o que não faz mais sentido.',
      },
    },
    marketAssumptions: {
      catholicPct: 56.7, // Censo IBGE 2022 (~56,7% católicos)
      internetPct: 84, // % com acesso à internet (PNAD Contínua TIC)
      ageTargetPct: 55, // faixa etária-alvo (adultos ~18-54)
      interestPct: 30, // % interessado em aprofundar a fé / aprender (premissa)
      payingPct: 8, // % disposto a pagar por app/curso (premissa)
      avgAnnualTicket: 197, // ticket médio anual em R$
      relatedSegments: [
        { id: 'seg1', name: 'Cristãos no Brasil (todas as denominações)', populationPct: 85, note: 'Católicos + evangélicos — mercado cristão amplo.' },
        { id: 'seg2', name: 'Jovens 18–34', populationPct: 30, note: 'Público mais digital e engajado em conteúdo de fé.' },
        { id: 'seg3', name: 'Famílias com filhos em catequese', populationPct: 12, note: 'Potencial para o Verbum Kids.' },
        { id: 'seg4', name: 'Público de EAD / cursos online', populationPct: 20, note: 'Mercado de educação online que se sobrepõe ao nicho.' },
      ],
    },
    updatedAt: nowISO(),
  }
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

// --- disco (fallback / uso local) ------------------------------------------
function readDisk() {
  try {
    if (fs.existsSync(FILE)) return mergeDefaults(JSON.parse(fs.readFileSync(FILE, 'utf8')))
  } catch (e) {
    console.warn('[store] workspace.json ilegivel:', e.message)
  }
  return null
}

function writeDisk(ws) {
  try {
    ensureDir()
    fs.writeFileSync(FILE, JSON.stringify(ws, null, 2))
  } catch (e) {
    console.warn('[store] falha ao escrever no disco:', e.message)
  }
}

// ---------------------------------------------------------------------------
// Modelo serverless-safe: SEM cache em memoria como fonte da verdade. Cada
// leitura/escrita vai direto ao Blobs (ou disco em dev). Isso evita divergencia
// entre instancias (uma instancia nao "ve" o save feito por outra) e o problema
// de leitura obsoleta apos escrita. Uso interno single-user -> custo trivial.
// ---------------------------------------------------------------------------

// Compat: existe para o servidor local (server/index.js). No-op — a leitura
// agora e preguiçosa (loadWorkspace faz o merge/seed sob demanda).
export async function initStore() {}

// Le o workspace (Blobs -> disco -> defaults), sempre mesclando defaults.
export async function getWorkspace() {
  const b = blob()
  if (b) {
    try {
      const raw = await b.get(BLOB_KEY, { type: 'json' }) // null se ausente
      if (raw) return mergeDefaults(raw)
      const def = defaultWorkspace()
      await b.setJSON(BLOB_KEY, def) // semeia na primeira vez
      return def
    } catch (e) {
      console.warn('[store] Blobs indisponivel na leitura — usando disco:', e.message)
    }
  }
  return readDisk() || defaultWorkspace()
}

// Grava o workspace inteiro (Blobs -> disco).
export async function saveWorkspace(ws) {
  const next = { ...ws, updatedAt: nowISO() }
  const b = blob()
  if (b) {
    try {
      await b.setJSON(BLOB_KEY, next)
      return next
    } catch (e) {
      console.warn('[store] falha ao salvar no Blobs — usando disco:', e.message)
    }
  }
  writeDisk(next)
  return next
}

// Atualiza uma secao especifica (read-modify-write) e persiste.
export async function updateSection(section, value) {
  const ws = await getWorkspace()
  return saveWorkspace({ ...ws, [section]: value })
}
