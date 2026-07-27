// ===========================================================================
// Tipos compartilhados do sistema de marketing do Verbum.
// Contrato unico usado pelo frontend e espelhado pelos conectores do servidor.
// ===========================================================================

export type Network = 'instagram' | 'tiktok'

// ----- Analytics -----------------------------------------------------------

export interface MetricPoint {
  date: string // ISO YYYY-MM-DD
  value: number
}

export interface AccountAnalytics {
  network: Network
  handle: string
  displayName: string
  followers: number
  followersDelta30d: number // variacao absoluta nos ultimos 30 dias
  followersGrowthPct30d: number
  reach30d: number
  impressions30d: number
  engagementRate: number // 0..1
  avgLikes: number
  avgComments: number
  avgShares: number
  postsCount30d: number
  followersSeries: MetricPoint[] // serie temporal de seguidores
  reachSeries: MetricPoint[]
  engagementSeries: MetricPoint[] // taxa de engajamento por dia (0..1)
  audience: {
    genderSplit: { label: string; pct: number }[]
    ageBrackets: { bracket: string; pct: number }[]
    topCities: { city: string; pct: number }[]
  }
  audienceReal?: boolean // true quando a demografia vem do IG (não é seed)
  bestTimes: { day: string; hour: number; score: number }[] // 0..100
  // --- campos extras quando a fonte e o Verbum-Insta (dados reais do IG) ---
  source?: string // 'verbum-insta' quando veio do sistema de metricas
  profilePicture?: string // avatar da conta (CDN)
  // Alcance separado por publico: seguidores x nao-seguidores (viralidade)
  reachByAudienceSeries?: { date: string; followers: number; nonFollowers: number }[]
  reachFollowers30d?: number
  reachNonFollowers30d?: number
  viralReachPct?: number // fracao 0..1 do alcance vindo de nao-seguidores
  newFollowersSeries?: MetricPoint[] // novos seguidores por dia (delta)
}

export interface TopPost {
  id: string
  network: Network
  thumbnailEmoji: string // placeholder visual enquanto sem CDN
  thumbnailUrl?: string // capa real (quando vem do CDN, ex.: Verbum-Insta)
  permalink?: string // link para o post original
  caption: string
  format: 'reel' | 'carousel' | 'image' | 'video' | 'story'
  postedAt: string // ISO
  likes: number
  comments: number
  shares: number
  saves: number
  views: number
  engagementRate: number // 0..1
}

export interface AnalyticsPayload {
  updatedAt: string
  live: boolean // true quando veio de API real; false = dados-semente
  accounts: AccountAnalytics[]
  topPosts: TopPost[]
}

// ----- Trends --------------------------------------------------------------

export interface TrendTerm {
  term: string
  interest: number // 0..100 (indice Google Trends)
  changePct: number // variacao vs periodo anterior
  breakout: boolean // crescimento explosivo
  relatedQueries: string[]
}

export interface SocialTrend {
  network: Network
  title: string // hashtag, som ou formato em alta
  kind: 'hashtag' | 'sound' | 'format' | 'topic'
  volume: string // ex: "1.2M posts"
  changePct: number
  whyItMatters: string
}

export interface RisingPlayer {
  name: string
  handle: string
  network: Network
  followers: number
  growthPct30d: number
  category: 'aprendizado' | 'app-catolico' | 'criador' | 'paroquia' | 'outro'
  note: string
}

export type SourceStatus = 'live' | 'seed'

export interface TrendsPayload {
  updatedAt: string
  live: boolean // conveniencia: true se o Google Trends veio ao vivo
  region: string
  // status por fonte: 'live' = dado real; 'seed' = curado (sem API keyless viavel)
  sources: {
    googleTrends: SourceStatus
    socialTrends: SourceStatus
    risingPlayers: SourceStatus
  }
  note?: string
  googleTrends: TrendTerm[]
  socialTrends: SocialTrend[]
  risingPlayers: RisingPlayer[]
}

// ----- Benchmark -----------------------------------------------------------

export interface BenchmarkPlayer {
  id: string
  name: string
  category: 'aprendizado' | 'app-catolico'
  isUs: boolean // true = Verbum
  logoEmoji: string
  instagramFollowers: number
  tiktokFollowers: number
  engagementRate: number // 0..1
  postingFrequencyWeek: number
  growthPct30d: number
  contentPillars: string[]
  formats: { format: string; sharePct: number }[]
  strengths: string[]
  positioning: string
}

export interface BenchmarkPayload {
  updatedAt: string
  players: BenchmarkPlayer[]
}

// ----- Analise por IA ------------------------------------------------------

export interface AIAnalysisRequest {
  focusPlayerId?: string // player do benchmark para inspirar
  goal?: string // objetivo livre do usuario
}

export interface ContentIdea {
  title: string
  hook: string // primeira frase/gancho
  format: string
  network: Network | 'ambos'
  inspiredBy: string
  script: string[] // roteiro em passos
  cta: string
  estimatedImpact: 'alto' | 'medio' | 'baixo'
}

export interface AIAnalysis {
  generatedAt: string
  live: boolean // true = veio da Claude API; false = analise-modelo offline
  summary: string
  opportunities: string[]
  risks: string[]
  ideas: ContentIdea[]
  postingPlan: { day: string; network: Network; theme: string }[]
}

// ===========================================================================
// ABA 2 — MARKETING TRADICIONAL (Campanhas & Estrategia)
// ===========================================================================

// ----- Avatar / Persona (manequim) -----------------------------------------

export interface Avatar {
  name: string // nome ficticio da persona
  photoEmoji: string
  age: number
  gender: string
  location: string
  maritalStatus: string
  occupation: string
  income: string // faixa de renda
  education: string
  quote: string // frase que resume o avatar
  // Zonas do manequim (cada uma vira um calloutt no corpo)
  mind: string[] // cabeca: crencas, visao de mundo, pensamentos
  eyes: string[] // olhos/ouvidos: onde busca info, quem segue, canais que consome
  heart: string[] // coracao: desejos profundos, sonhos, valores
  pains: string[] // viscera: dores, medos, frustracoes
  objections: string[] // o que impede de comprar
  behaviors: string[] // maos: habitos, o que ja faz/compra
  aspirations: string[] // pes: transformacao desejada, para onde quer ir
}

export interface NicheDef {
  market: string // mercado macro (ex: Aprendizado cristao)
  niche: string // nicho
  subniche: string // subnicho
  positioning: string
  differentiators: string[]
}

export interface OfferBonus {
  title: string
  value: number
}

export interface Offer {
  name: string
  bigPromise: string // grande promessa / resultado dos sonhos
  mechanism: string // mecanismo unico
  deliverables: string[]
  price: number
  priceAnchor: number // valor "de" (ancoragem)
  bonuses: OfferBonus[]
  guarantee: string
  urgency: string
  // Equacao de valor (Alex Hormozi): (Sonho x Percepcao) / (Tempo x Esforco)
  valueEquation: {
    dreamOutcome: number // 0..10
    perceivedLikelihood: number // 0..10
    timeDelay: number // 0..10 (menor = melhor)
    effortSacrifice: number // 0..10 (menor = melhor)
  }
}

// ----- SWOT ----------------------------------------------------------------

export interface Swot {
  strengths: string[]
  weaknesses: string[]
  opportunities: string[]
  threats: string[]
}

// ----- KPIs ----------------------------------------------------------------

export interface KpiMonth {
  month: string // "2026-07"
  revenue: number // faturamento bruto
  expenses: number // despesa total (operacional, sem ads)
  adSpend: number // investimento em marketing/ads
  newCustomers: number // novos clientes no mes
  avgTicket: number // ticket medio
  churnMonthlyPct: number // churn mensal em % (para LTV)
}

export interface KpiState {
  grossMarginPct: number // margem bruta (%) usada no LTV
  months: KpiMonth[]
}

// ----- Workspace persistido -------------------------------------------------

export interface Workspace {
  avatars: Avatar[] // 1 ou 2 avatares (personas)
  niche: NicheDef
  offer: Offer
  swot: Swot
  kpis: KpiState
  expansion: ExpansionBoard // kanban de projetos futuros
  flows: Flow[] // fluxos visuais (funis, lancamentos, remarketing)
  journey: JourneyStage[] // jornada do cliente (descoberta -> fidelizacao)
  productLadder: ProductLadder // esteira + ecossistema de produtos
  lifecycle: Lifecycle // ciclo de vida do produto (PLC)
  marketAssumptions: MarketAssumptions // premissas do TAM/SAM/SOM
  updatedAt: string
}

export type WorkspaceSection =
  | 'avatars'
  | 'niche'
  | 'offer'
  | 'swot'
  | 'kpis'
  | 'expansion'
  | 'flows'
  | 'journey'
  | 'productLadder'
  | 'lifecycle'
  | 'marketAssumptions'

// ----- Tamanho de mercado (TAM / SAM / SOM) ---------------------------------

// Premissas editaveis do funil de mercado (o usuario ajusta e recalcula).
export interface RelatedSegment {
  id: string
  name: string
  populationPct: number // % da populacao brasileira que representa
  note: string
}

export interface MarketAssumptions {
  catholicPct: number // % de católicos no Brasil (censo)
  internetPct: number // % com acesso à internet/smartphone
  ageTargetPct: number // % na faixa etária-alvo
  interestPct: number // % interessado em aprofundar a fé/aprender
  payingPct: number // % disposto a pagar por app/curso
  avgAnnualTicket: number // ticket médio anual (R$)
  relatedSegments: RelatedSegment[]
}

// Dados REAIS de populacao (IBGE) que ancoram o calculo.
export interface RegionPop {
  region: string
  population: number
  pct: number
}
export interface StatePop {
  uf: string
  name: string
  population: number
}
export interface MarketReference {
  label: string
  value: string
  source: string
  url?: string
}

export interface MarketSizePayload {
  updatedAt: string
  source: 'IBGE' | 'seed'
  live: boolean // true = populacao real do IBGE
  note: string
  populationYear: string
  brazilPopulation: number // real (soma das UFs do IBGE)
  byRegion: RegionPop[]
  byState: StatePop[]
  references: MarketReference[]
}

// ----- Ciclo de vida do produto (PLC) ---------------------------------------

export type PLCStage = 'introducao' | 'crescimento' | 'maturidade' | 'declinio'

export interface LifecycleProduct {
  id: string
  name: string
  stage: PLCStage
  note: string // observacao/estrategia para esse produto
}

export interface Lifecycle {
  products: LifecycleProduct[]
  // anotacoes de estrategia do usuario por estagio
  notes: {
    introducao: string
    crescimento: string
    maturidade: string
    declinio: string
  }
}

// ----- Esteira e ecossistema de produtos ------------------------------------

// Degrau da esteira. 'complementar' fica fora da escada de valor principal
// (produto que reforça o núcleo, não sobe o ticket).
export type LadderTier = 'isca' | 'entrada' | 'core' | 'premium' | 'complementar'

export interface LadderRung {
  id: string
  name: string
  tier: LadderTier
  price: number // 0 = grátis (isca)
  promise: string // o que entrega ao cliente
  role: string // papel na esteira/ecossistema (ex.: capturar lead, maximizar LTV)
}

export interface ProductLadder {
  rungs: LadderRung[]
}

// ----- Jornada do cliente ---------------------------------------------------

// Emocao do cliente na fase, -2 (muito negativa) a +2 (muito positiva).
export type JourneyEmotion = -2 | -1 | 0 | 1 | 2

export interface JourneyStage {
  id: string
  name: string // ex.: DESCOBRE, AVALIA, COMPRA...
  emoji: string
  summary: string // o que acontece nesta fase (visao geral)
  mindset: string // o que o cliente pensa/sente
  questions: string[] // perguntas/objecoes do cliente nesta fase
  touchpoints: string[] // pontos de contato / canais
  actions: string[] // nossas acoes / conteudo para esta fase
  goal: string // objetivo da fase
  metric: string // KPI/indicador da fase
  emotion: JourneyEmotion // ponto da curva de emocao
}

// ----- Pesquisa de mercado (IA + sinais reais) ------------------------------

export type SignalSource = 'google-trends' | 'reddit' | 'youtube' | 'blogs' | 'social'

export interface MarketSignal {
  source: SignalSource
  label: string // nome amigavel da fonte
  status: SourceStatus | 'key-required'
  note: string
  items: { text: string; metric?: string; url?: string }[]
}

export interface MarketSignalsPayload {
  updatedAt: string
  signals: MarketSignal[]
}

export interface RepressedNeed {
  need: string
  evidence: string // sinal observado
  intensity: 'alta' | 'media' | 'baixa'
  sources: string[]
  opportunity: string // como o Verbum pode atender
}

export interface LatentTrend {
  trend: string
  signal: string // o sinal sutil observado
  whyMissed: string // por que a maioria ainda nao percebe
  horizon: 'agora' | '3-6 meses' | '6-12 meses'
  action: string // como se antecipar
}

// Niveis de consciencia (Eugene Schwartz): distribuicao estimada dos leads
export interface AwarenessDistribution {
  unaware: number // % inconsciente (nao sabe que tem o problema)
  problemAware: number // consciente do problema
  solutionAware: number // consciente da solucao
  productAware: number // consciente do produto
  mostAware: number // mais consciente (pronto p/ comprar)
  insight: string
  contentByLevel: { level: string; angle: string }[]
}

export interface MarketResearch {
  generatedAt: string
  live: boolean // true = Claude API; false = analise offline
  summary: string
  repressedNeeds: RepressedNeed[]
  latentTrends: LatentTrend[]
  awareness: AwarenessDistribution
  sourcesUsed: { name: string; status: SourceStatus | 'key-required'; note: string }[]
}

// ----- Geracao de avatar por IA --------------------------------------------

export interface AvatarGenRequest {
  hint?: string // instrucao livre do usuario (ex.: "um pai de familia mais velho")
}

// ===========================================================================
// ABA 3 — TRAFEGO PAGO (Meta Ads + Google Ads)
// ===========================================================================

export type AdPlatform = 'meta' | 'google'
export type FunnelStage = 'topo' | 'meio' | 'fundo' // TOFU / MOFU / BOFU
export type AdStatus = 'ativa' | 'pausada' | 'encerrada'

// Conjunto padrao de metricas de midia paga (o que a maioria dos analistas usa).
export interface PaidMetrics {
  spend: number // investimento
  impressions: number
  reach: number
  clicks: number
  ctr: number // % (clicks / impressions)
  cpc: number // custo por clique
  cpm: number // custo por mil impressoes
  conversions: number
  costPerConversion: number // CPA
  conversionRate: number // % (conversions / clicks)
  revenue: number // receita atribuida
  roas: number // retorno sobre investimento em ads
  frequency: number // impressoes por pessoa (fadiga)
}

export interface PaidCampaign {
  id: string
  name: string
  platform: AdPlatform
  objective: string // ex.: Conversoes, Trafego, Alcance, Pesquisa
  stage: FunnelStage
  status: AdStatus
  metrics: PaidMetrics
}

export interface PlatformSummary {
  platform: AdPlatform
  status: SourceStatus | 'key-required'
  note: string
  metrics: PaidMetrics
}

export interface PaidTimePoint {
  date: string
  spend: number
  revenue: number
  roas: number
  conversions: number
  cpa: number
}

export interface FunnelStep {
  label: string // Impressoes -> Cliques -> Visitas LP -> Leads -> Compras
  value: number
}

export interface CreativePerf {
  id: string
  name: string
  platform: AdPlatform
  format: string // Reel, Imagem, Video, Search, Carrossel
  thumbnailEmoji: string
  spend: number
  impressions: number
  ctr: number
  hookRate: number // % que assiste 3s (video) — 0 quando nao se aplica
  roas: number
  frequency: number
  fatigue: 'ok' | 'atencao' | 'saturado'
}

export interface PaidTrafficPayload {
  updatedAt: string
  live: boolean
  sources: {
    meta: SourceStatus | 'key-required'
    google: SourceStatus | 'key-required'
  }
  grossMarginPct: number // usado para o ROAS de break-even
  breakEvenRoas: number // 1 / margem — abaixo disso a midia da prejuizo
  totals: PaidMetrics // blended / MER (todas as plataformas)
  platforms: PlatformSummary[]
  campaigns: PaidCampaign[]
  series: PaidTimePoint[] // ultimos ~30 dias
  funnel: FunnelStep[]
  creatives: CreativePerf[]
}

// ----- Analise de trafego por IA -------------------------------------------

export interface TrafficRecommendation {
  title: string
  rationale: string // por que
  action: string // o que fazer
  impact: 'alto' | 'medio' | 'baixo'
}

export interface TrafficAnalysis {
  generatedAt: string
  live: boolean
  summary: string
  wins: string[] // o que esta funcionando
  issues: string[] // o que esta ruim
  scaleReady: string[] // campanhas/criativos prontos para escalar
  pauseOrFix: string[] // o que pausar ou corrigir
  recommendations: TrafficRecommendation[]
}

// ===========================================================================
// EXPANSAO DA EMPRESA — kanban de projetos futuros + IA
// ===========================================================================

export type ProjectCategory = 'produto' | 'industria' | 'servico'
export type ProjectStage = 'ideias' | 'validacao' | 'planejamento' | 'desenvolvimento' | 'lancado'
export type Level = 'alto' | 'medio' | 'baixo'

// Quadrante da Matriz de Ansoff (estrategia de crescimento).
export type AnsoffQuadrant =
  | 'penetracao' // produtos atuais x mercados atuais
  | 'desenvolvimento-produto' // novos produtos x mercados atuais
  | 'desenvolvimento-mercado' // produtos atuais x novos mercados
  | 'diversificacao' // novos produtos x novos mercados

export interface ExpansionProject {
  id: string
  title: string
  category: ProjectCategory
  stage: ProjectStage
  description: string
  impact: Level // potencial de impacto
  effort: Level // esforco/complexidade
  ansoff?: AnsoffQuadrant // quadrante estrategico (opcional; auto se ausente)
  notes?: string
  createdAt: string
}

export interface ExpansionBoard {
  projects: ExpansionProject[]
}

// Sugestao de nova frente de expansao (gerada por IA).
export interface ExpansionSuggestion {
  title: string
  category: ProjectCategory
  rationale: string // por que casa com o Verbum
  marketSignal: string // dado de mercado que sustenta a ideia
  impact: Level
  effort: Level
  firstStep: string // primeiro passo pratico
}

export interface ExpansionIdeas {
  generatedAt: string
  live: boolean
  summary: string
  suggestions: ExpansionSuggestion[]
  sourcesUsed: { name: string; status: SourceStatus | 'key-required'; note: string }[]
}

// ===========================================================================
// FUNIS & FLUXOS — construtor visual (organograma de estrategias)
// ===========================================================================

export type FlowKind = 'funil' | 'lancamento' | 'remarketing' | 'outro'

// Tipos de no (cada um com cor/icone proprios na UI).
export type FlowNodeType =
  | 'trafego' // anuncio / fonte de trafego
  | 'lp' // landing page
  | 'lead' // captura de lead
  | 'email' // e-mail / automacao
  | 'vendas' // pagina de vendas
  | 'checkout' // checkout / compra
  | 'upsell' // upsell / order bump
  | 'remarketing' // remarketing / retargeting
  | 'conteudo' // conteudo / nutricao
  | 'decisao' // ponto de decisao (sim/nao)
  | 'obrigado' // pagina de obrigado
  | 'custom'

export interface FlowNode {
  id: string
  type: FlowNodeType
  label: string
  x: number // posicao no canvas
  y: number
  note?: string
}

export interface FlowEdge {
  id: string
  from: string // id do no de origem
  to: string // id do no de destino
  label?: string // ex.: "abriu", "não abriu", "comprou"
}

export interface Flow {
  id: string
  name: string
  kind: FlowKind
  nodes: FlowNode[]
  edges: FlowEdge[]
}

// ===========================================================================
// ASSINANTES — analytics demografico + machine learning
// ===========================================================================

export interface Distribution {
  label: string
  value: number // contagem
  pct: number // % do total
  churnRate?: number // % de churn nesse grupo (quando aplicavel)
  avgLtv?: number // LTV medio do grupo
}

// Peso/importancia de uma feature num modelo (coeficiente padronizado).
export interface FeatureWeight {
  feature: string
  weight: number // coeficiente padronizado (pode ser negativo)
  direction: 'aumenta' | 'reduz'
}

export interface Segment {
  name: string
  dimension: string // ex.: 'Como conheceu', 'Tempo de fé', 'Plano'
  size: number
  churnRate: number // %
  avgLtv: number
}

export interface StrategicPrediction {
  title: string
  detail: string
  confidence: 'alta' | 'media' | 'baixa'
  metric?: string
}

export interface CorrelationMatrix {
  labels: string[]
  matrix: number[][] // r de Pearson, -1..1
}

export interface SubscribersPayload {
  updatedAt: string
  source: 'synthetic' | 'live'
  note: string
  total: number
  active: number
  churned: number
  avgLtv: number
  avgAgeYears: number
  overallChurnRate: number // %
  avgFaithYears: number
  // distribuicoes (para os graficos de cada corte)
  byState: Distribution[]
  byCity: Distribution[]
  byAge: Distribution[]
  byGender: Distribution[]
  byMaritalStatus: Distribution[]
  byFaithDuration: Distribution[]
  byAcquisition: Distribution[] // como conheceu o Verbum
  byPlan: Distribution[]
  // machine learning
  ml: {
    trainedOn: number // nº de registros usados
    correlations: CorrelationMatrix
    churnModel: {
      accuracy: number // 0..1 (holdout)
      auc: number // 0..1
      weights: FeatureWeight[] // importancia das features
      topRiskSegments: Segment[]
    }
    ltvModel: {
      r2: number // 0..1
      weights: FeatureWeight[]
      topValueSegments: Segment[]
    }
    predictions: StrategicPrediction[]
  }
}
