# Verbum · Painel de Marketing

Sistema de acompanhamento de marketing do **Verbum** (aprendizado e app católico).

## Aba: Marketing de Conteúdo
- **Analytics** — Instagram e TikTok: seguidores, alcance, engajamento, audiência, melhores horários e top posts.
- **Trends** — termos mais pesquisados do nicho no **Google Trends (dados reais, sem chave)**, tendências de Instagram/TikTok e players em ascensão (curados até termos as chaves de IG/TikTok).
- **Benchmark** — comparativo do Verbum com os maiores players de aprendizado e app católico.
- **Análise por IA** — estrategista de crescimento (Claude) que adapta o que funciona nos concorrentes para o perfil do Verbum.

## Aba: Marketing Tradicional (Campanhas & Estratégia)
- **Avatar & Oferta** — manequim visual do avatar (mente, coração, dores, objeções, comportamentos, aspirações), nicho/subnicho e construtor de oferta (com equação de valor). Tudo editável e **salvo no servidor**.
- **Estratégias Proativas** — pesquisa de necessidades/desejos reprimidos e tendências latentes a partir de várias fontes (Google Trends real, Reddit, YouTube*, blogs) + monitor do **nível de consciência** dos leads (Eugene Schwartz), com síntese por IA.
- **SWOT & Benchmark** — matriz SWOT editável + benchmark com players de aprendizado cristão.
- **KPIs** — faturamento, despesa, margem, lucro líquido, CAC, LTV, LTV/CAC, ROI — editável e persistido.
- **Assinantes** — todos os cortes demográficos (estado, cidade, faixa etária, gênero, estado civil, tempo de fé, como conheceu, plano) nos melhores gráficos + **machine learning real** (regressão logística de churn com AUC, regressão linear de LTV com R², matriz de correlação e previsões estratégicas). Base sintética realista pronta para conectar seu CRM em `server/connectors/subscribers.js`.

\* YouTube requer `YOUTUBE_API_KEY`; sem ela, a fonte aparece como "requer chave".

## Aba: Tráfego Pago
Análise completa de mídia paga (Meta Ads + Google Ads), no padrão dos melhores media buyers:
- **Visão Geral** — KPIs blended (MER), ROAS vs. **break-even** (derivado da sua margem), Meta vs. Google, tendências de investimento/receita/ROAS, scorecard de saúde e diagnóstico automático.
- **Campanhas** — tabela ordenável por campanha/plataforma/etapa do funil, com todas as métricas (CTR, CPC, CPM, CPA, ROAS, frequência).
- **Funil & Criativos** — funil de conversão com drop-off por etapa e desempenho de criativos com detecção de **fadiga**.
- **Análise por IA** — um gestor de tráfego sênior (Claude) que recomenda o que escalar, pausar e corrigir.

Pronto para `META_AD_ACCOUNT_ID`+`META_ADS_TOKEN` e para as credenciais do Google Ads (ver `.env.example`). Sem tokens, usa exemplos realistas do nicho.

## Aba: Expansão
Kanban dos projetos futuros da empresa, separados em **Produtos / Indústria / Serviços**, com drag-and-drop entre estágios (Ideias → Validação → Planejamento → Desenvolvimento → Lançado) e matriz Impacto × Esforço. Inclui um **consultor de IA** que lê todos os dados do Verbum (avatares, nicho, oferta, SWOT, KPIs) + sinais reais de mercado e sugere novas frentes de expansão — cada sugestão pode ser adicionada ao board.

## Aba: Funis & Fluxos
Construtor **visual** de fluxos (organograma) para funis de venda, lançamentos e remarketing: arraste nós, conecte com setas, edite e salve. Traz templates prontos (Funil de vendas, Lançamento, Remarketing). Tudo persistido no workspace.

## Como rodar

```bash
npm install
cp .env.example .env   # (Windows: copy .env.example .env)
npm run dev
```

- Cliente (Vite): http://localhost:5173
- API (Express): http://localhost:8787
- Um comando (`npm run dev`) sobe os dois juntos.

## Dados ao vivo vs. dados-semente

O **Google Trends já é real** (sem chave). As demais integrações estão **totalmente implementadas e prontas para o token**: basta preencher o `.env` (veja instruções detalhadas de escopo em `.env.example`) e os dados reais passam a fluir **automaticamente** — com cache e fallback seguro (token inválido só gera aviso e cai para a semente, sem quebrar o app).

| Integração | Variáveis | Onde entra | Status |
|---|---|---|---|
| Google Trends | _nenhuma_ | Trends | ✅ ativo |
| Claude API | `ANTHROPIC_API_KEY` | Análise por IA + Pesquisa | pronto p/ chave |
| Instagram (Meta Graph API) | `IG_BUSINESS_ID`, `META_ACCESS_TOKEN` | Analytics | ✅ implementado |
| TikTok (Display API v2) | `TIKTOK_ACCESS_TOKEN` | Analytics | ✅ implementado |
| YouTube (Data API v3) | `YOUTUBE_API_KEY` | Estratégias > sinais | ✅ implementado |

Confira o que está ligado em `GET /api/health`. Os campos que uma API não expõe (ex.: série histórica de seguidores do TikTok, que a Display API não fornece) caem para a semente e ficam documentados no código.

## Arquitetura

```
server/                 API Express (conectores + IA)
  connectors/           analytics, trends, benchmark (dados-semente + stubs de API real)
  ai/analyst.js         Claude API + fallback offline
src/
  types.ts              contrato de tipos compartilhado
  lib/                  api client, hook de fetch, formatação
  components/ui.tsx     kit de UI (cards, stats, gráficos)
  views/ContentMarketing.tsx
  views/content/        Analytics, Trends, Benchmark, IA
```
