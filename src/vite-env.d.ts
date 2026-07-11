/// <reference types="vite/client" />

interface ImportMetaEnv {
  // URL base do backend em producao (ex.: https://verbum-api.onrender.com).
  // Vazio em dev/local -> usa caminho relativo /api (proxy do Vite).
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
