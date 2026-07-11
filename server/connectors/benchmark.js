// ===========================================================================
// Conector de Benchmark — maiores players do mercado do Verbum.
// Categorias: "aprendizado" (formação/catequese) e "app-catolico".
// O Verbum entra com isUs: true para comparacao lado a lado.
//
// COMO LIGAR OS DADOS REAIS: preencher seguidores/engajamento via Graph API,
// TikTok API e social listening. Estrutura ja pronta em BenchmarkPlayer.
// ===========================================================================

function seedPlayers() {
  return [
    {
      id: 'verbum',
      name: 'Verbum',
      category: 'app-catolico',
      isUs: true,
      logoEmoji: '📖',
      instagramFollowers: 48230,
      tiktokFollowers: 31980,
      engagementRate: 0.075,
      postingFrequencyWeek: 6,
      growthPct30d: 12.4,
      contentPillars: ['Aprendizado', 'Oração diária', 'Vida dos santos', 'Apologética'],
      formats: [
        { format: 'Reels/Vídeo curto', sharePct: 48 },
        { format: 'Carrossel', sharePct: 34 },
        { format: 'Stories', sharePct: 18 },
      ],
      strengths: ['Didática forte', 'Conteúdo de aprendizado estruturado', 'Boa taxa de salvamento'],
      positioning: 'O app que ensina a fé católica de forma profunda e acessível.',
    },
    {
      id: 'hallow',
      name: 'Hallow',
      category: 'app-catolico',
      isUs: false,
      logoEmoji: '🙏',
      instagramFollowers: 512000,
      tiktokFollowers: 421000,
      engagementRate: 0.061,
      postingFrequencyWeek: 9,
      growthPct30d: 14.2,
      contentPillars: ['Oração guiada', 'Sono & descanso', 'Desafios (challenges)', 'Celebridades católicas'],
      formats: [
        { format: 'Reels/Vídeo curto', sharePct: 62 },
        { format: 'Carrossel', sharePct: 20 },
        { format: 'Stories', sharePct: 18 },
      ],
      strengths: ['Produção premium', 'Parcerias com criadores e famosos', 'Campanhas sazonais (Quaresma)'],
      positioning: 'App de oração e meditação nº1 do mundo.',
    },
    {
      id: 'hesed',
      name: 'Instituto Hesed',
      category: 'aprendizado',
      isUs: false,
      logoEmoji: '🎓',
      instagramFollowers: 340000,
      tiktokFollowers: 88000,
      engagementRate: 0.048,
      postingFrequencyWeek: 7,
      growthPct30d: 11.9,
      contentPillars: ['Formação', 'Cursos', 'Estudo bíblico', 'Lives'],
      formats: [
        { format: 'Carrossel', sharePct: 46 },
        { format: 'Reels/Vídeo curto', sharePct: 38 },
        { format: 'Lives', sharePct: 16 },
      ],
      strengths: ['Autoridade em formação', 'Carrosséis densos e salváveis', 'Comunidade engajada'],
      positioning: 'Formação católica séria para quem quer aprofundar a fé.',
    },
    {
      id: 'ave-maria',
      name: 'Bíblia Ave Maria',
      category: 'aprendizado',
      isUs: false,
      logoEmoji: '📕',
      instagramFollowers: 96000,
      tiktokFollowers: 22000,
      engagementRate: 0.069,
      postingFrequencyWeek: 8,
      growthPct30d: 21.5,
      contentPillars: ['Versículo do dia', 'Planos de leitura', 'Reflexões', 'Frases de santos'],
      formats: [
        { format: 'Post estático', sharePct: 44 },
        { format: 'Reels/Vídeo curto', sharePct: 40 },
        { format: 'Carrossel', sharePct: 16 },
      ],
      strengths: ['Consistência diária', 'Alta recorrência', 'Formato simples e replicável'],
      positioning: 'A Palavra de Deus todos os dias, no seu feed.',
    },
    {
      id: 'formed',
      name: 'FORMED',
      category: 'app-catolico',
      isUs: false,
      logoEmoji: '🎬',
      instagramFollowers: 168000,
      tiktokFollowers: 41000,
      engagementRate: 0.039,
      postingFrequencyWeek: 5,
      growthPct30d: 6.8,
      contentPillars: ['Estudos em vídeo', 'Documentários', 'Formação paroquial', 'Sacramentos'],
      formats: [
        { format: 'Reels/Vídeo curto', sharePct: 55 },
        { format: 'Carrossel', sharePct: 30 },
        { format: 'Stories', sharePct: 15 },
      ],
      strengths: ['Catálogo de vídeo robusto', 'Uso paroquial/institucional', 'Credibilidade de marca'],
      positioning: 'A "Netflix católica" de formação em vídeo.',
    },
    {
      id: 'magnificat',
      name: 'Magnificat',
      category: 'app-catolico',
      isUs: false,
      logoEmoji: '🕯️',
      instagramFollowers: 74000,
      tiktokFollowers: 9000,
      engagementRate: 0.043,
      postingFrequencyWeek: 4,
      growthPct30d: 4.1,
      contentPillars: ['Liturgia diária', 'Oração', 'Meditações', 'Revista'],
      formats: [
        { format: 'Post estático', sharePct: 50 },
        { format: 'Carrossel', sharePct: 32 },
        { format: 'Reels/Vídeo curto', sharePct: 18 },
      ],
      strengths: ['Tradição litúrgica', 'Público fiel', 'Conteúdo de missa/liturgia'],
      positioning: 'A companhia de oração diária baseada na liturgia.',
    },
  ]
}

export async function getBenchmark() {
  return {
    updatedAt: new Date().toISOString(),
    players: seedPlayers(),
  }
}
