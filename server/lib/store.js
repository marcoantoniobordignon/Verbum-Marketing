// ===========================================================================
// Persistencia do "workspace" de estrategia (avatar, nicho, oferta, SWOT, KPIs)
// em um unico JSON no disco. Simples e suficiente para uso interno single-user.
// ===========================================================================
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// DATA_DIR pode apontar para um disco persistente no host (ex.: Render Disk).
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data')
const FILE = path.join(DATA_DIR, 'workspace.json')

function nowISO() {
  return new Date().toISOString()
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
    updatedAt: nowISO(),
  }
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export function getWorkspace() {
  try {
    if (fs.existsSync(FILE)) {
      const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'))
      // merge raso sobre defaults para tolerar campos novos em versoes futuras
      const base = defaultWorkspace()
      return { ...base, ...raw }
    }
  } catch (e) {
    console.warn('[store] workspace.json ilegivel, usando defaults:', e.message)
  }
  const seed = defaultWorkspace()
  saveWorkspace(seed)
  return seed
}

export function saveWorkspace(ws) {
  ensureDir()
  const toSave = { ...ws, updatedAt: nowISO() }
  fs.writeFileSync(FILE, JSON.stringify(toSave, null, 2))
  return toSave
}

// Atualiza uma secao especifica e persiste.
export function updateSection(section, value) {
  const ws = getWorkspace()
  ws[section] = value
  return saveWorkspace(ws)
}
