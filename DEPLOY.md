# Como subir o Verbum para a web

## Entenda a arquitetura (importante)
Este sistema tem **duas partes**:
1. **Frontend** (React/Vite) — vira arquivos estáticos (`dist/`). Vai perfeito no Netlify/Vercel.
2. **Backend** (Node/Express, pasta `server/`) — roda a IA (Claude), o machine learning, o Google Trends e **salva seus dados** (avatares, KPIs, fluxos…). Isso precisa de um **servidor Node de verdade** — o Netlify/Vercel sozinhos (100% estáticos) não rodam esse backend.

Por isso o caminho recomendado é: **frontend no Vercel/Netlify + backend no Render** (Node grátis). Há também a opção de subir **tudo num serviço só** (mais simples).

---

## Pré-requisito: colocar o código no GitHub
Netlify, Vercel e Render puxam do GitHub.

```bash
cd "sistema de maketing - Verbum"
git init
git add .
git commit -m "Verbum marketing dashboard"
# crie um repositório vazio em github.com (ex.: verbum-marketing) e:
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/verbum-marketing.git
git push -u origin main
```
> O `.gitignore` já ignora `node_modules`, `dist` e `.env` (suas chaves não vão pro GitHub).

---

## Opção A — Backend no Render + Frontend no Vercel/Netlify (recomendado)

### Passo 1 — Backend (API) no Render
1. Entre em https://render.com → **New +** → **Web Service** → conecte o repositório.
2. Configure:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `node server/index.js`
   - **Instance Type:** Free
3. Em **Environment**, adicione as chaves (todas opcionais — sem elas o app usa dados de exemplo):
   - `ANTHROPIC_API_KEY` → liga a IA (console.anthropic.com)
   - (opcional) `IG_BUSINESS_ID`, `META_ACCESS_TOKEN`, `TIKTOK_ACCESS_TOKEN`, `YOUTUBE_API_KEY`, `META_AD_ACCOUNT_ID`, `META_ADS_TOKEN`, `GOOGLE_ADS_*`
4. **Create Web Service.** Ao final você terá uma URL tipo `https://verbum-api.onrender.com`. Teste `https://verbum-api.onrender.com/api/health`.
5. **Persistência durável (opcional, plano pago):** em **Disks**, crie um disco montado em `/var/data` e adicione as envs `DATA_DIR=/var/data` e `CACHE_DIR=/var/data/.cache`. No plano free os dados salvos são efêmeros (resetam a cada deploy/hibernação).

> Dica: o `render.yaml` na raiz já traz essa configuração pronta (inclusive o disco). Você pode usar **New + → Blueprint** e apontar para o repo para criar tudo de uma vez.

### Passo 2 — Frontend no Vercel
1. https://vercel.com → **Add New… → Project** → importe o repositório.
2. Framework: **Vite** (detectado). Build: `npm run build`, Output: `dist`.
3. **Antes de fazer deploy**, edite o arquivo `vercel.json` (já existe na raiz) e troque
   `https://SEU-BACKEND.onrender.com` pela URL real do Render. Faça commit/push.
   - Isso encaminha `/api/*` para o backend (sem CORS).
4. **Deploy.** Pronto — sua URL fica tipo `https://verbum.vercel.app`.

### Passo 2 (alternativa) — Frontend no Netlify
1. https://app.netlify.com → **Add new site → Import an existing project** → repo.
2. Build: `npm run build`, Publish directory: `dist` (o `netlify.toml` já define isso).
3. Edite `netlify.toml` e troque `https://SEU-BACKEND.onrender.com` pela URL do Render. Commit/push.
4. **Deploy site.**

> Alternativa ao proxy: em vez de editar o `vercel.json`/`netlify.toml`, você pode definir a variável de ambiente **`VITE_API_BASE`** (ex.: `https://verbum-api.onrender.com`) no painel do Vercel/Netlify. O frontend passa a chamar o backend direto (o backend já libera CORS).

---

## Opção B — Tudo num serviço só (mais simples), no Render
O servidor Express serve o frontend buildado automaticamente.
1. Render → **New + → Web Service** → repo.
2. **Build Command:** `npm install && npm run build`
3. **Start Command:** `node server/index.js`
4. Adicione as envs (ANTHROPIC_API_KEY etc.). Deploy.
5. Uma única URL serve o app **e** a API. (Frontend fica no Vercel/Netlify só se você quiser a CDN deles.)

---

## Checklist
- [ ] Código no GitHub
- [ ] Backend no Render respondendo em `/api/health`
- [ ] URL do backend colocada no `vercel.json`/`netlify.toml` (ou em `VITE_API_BASE`)
- [ ] Frontend deployado
- [ ] `ANTHROPIC_API_KEY` setada (para a IA sair do modo offline)
- [ ] (opcional) Disco persistente no Render para salvar dados de verdade
