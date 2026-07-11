/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta liturgica do Verbum
        ink: '#1a1523',        // fundo profundo (roxo-tinta)
        panel: '#241d31',      // cartoes
        panel2: '#2e2540',     // cartoes elevados
        line: '#3a2f4f',       // bordas
        cream: '#f5efe1',      // texto claro / marfim
        muted: '#a99fbc',      // texto secundario
        gold: '#d4af37',       // ouro liturgico (destaque)
        goldsoft: '#e8cf7d',
        wine: '#7c2d4a',       // vinho
        royal: '#5b3d8c',      // roxo real
        sage: '#6b8f71',       // verde (crescimento)
        rose: '#c96b7f',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px rgba(0,0,0,0.25)',
        glow: '0 0 0 1px rgba(212,175,55,0.25), 0 8px 30px rgba(0,0,0,0.35)',
      },
      backgroundImage: {
        'gold-fade': 'linear-gradient(135deg, #d4af37 0%, #e8cf7d 100%)',
        'panel-fade': 'linear-gradient(160deg, #2e2540 0%, #241d31 100%)',
      },
    },
  },
  plugins: [],
}
