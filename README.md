# Frontend do painel — Next.js (App Router)

Painel administrativo do Appetito. Fala **somente** com o núcleo
(`app-appetito-backend`) e com o cardápio quando configurado; nunca conecta
direto no Supabase e não carrega `service_role`, chave de provedor ou chave
publishable do Supabase.

## Variáveis de ambiente

Copie `.env.example` para `.env` e preencha. Nenhum valor real vai para o
repositório.

| Variável | Onde é usada | Descrição |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | navegador (build-time) | URL pública do núcleo. Obrigatória; não há URL fixa no código. |
| `BACKEND_URL` | servidor do Next | URL do núcleo nas server actions e API routes. Se vazia, usa `NEXT_PUBLIC_API_URL`. |
| `NEXT_PUBLIC_CARDAPIO_FRONTEND_URL` | navegador (build-time) | URL pública do cardápio digital (links "Ver cardápio"/demonstração). |
| `POTENCIALIZADOR_API_URL` | servidor do Next | URL interna do microsserviço potencializador (proxy). |
| `ROBO_API_URL` | servidor do Next | URL interna do robô de atendimento (proxy). |
| `CARTAODIGITAL_API_URL` | servidor do Next | URL interna do microsserviço cardápio digital (proxy). |
| `INTERNAL_PROXY_SECRET` | servidor do Next | Opcional. Segredo enviado como `X-Proxy-Secret` para o header `X-User-Id` no núcleo. |
| `SESSION_SECRET` | servidor do Next | Segredo da sessão httpOnly (`iron-session`), mínimo 32 caracteres. |

## Desenvolvimento

```bash
npm install
cp .env.example .env   # preencha as URLs locais
npm run dev            # http://localhost:3000
```

## Produção (standalone)

```bash
npm run build
npm start
```

O `next.config.mjs` usa `output: 'standalone'`. Com as variáveis definidas,
o servidor standalone é iniciado por `node .next/standalone/server.js`.

### Docker

```bash
cp .env.example .env   # preencha sem valores reais
docker compose up --build
```

- Build multi-stage com `npm ci`, `npm run build` e imagem final enxuta.
- A imagem roda como usuário não-root (`nextjs`), sem modo dev.
- `NEXT_PUBLIC_*` são embutidas no build (build args); as demais URL e
  segredos são lidos em runtime pelo servidor.
- Nenhuma variável do Supabase existe no `Dockerfile` ou no `docker-compose.yml`.

## Testes

Os testes de ponta a ponta existem em `e2e/` (Playwright) e exigem a
aplicação e o backend rodando:

```bash
npm run test:e2e
```
