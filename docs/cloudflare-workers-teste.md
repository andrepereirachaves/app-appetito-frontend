# Painel no Cloudflare Workers (teste, via OpenNext)

Preparacao para hospedar o painel (`app-appetito-frontend`, Next.js
15.5.31) no Cloudflare Workers com `@opennextjs/cloudflare`. E uma
configuracao de **teste**: nenhum deploy real foi feito nesta branch
(falta autenticacao Cloudflare e variaveis reais). Totem/desktop nao
entram aqui.

## Arquivos

- `wrangler.jsonc` — Worker `appetito-painel-teste`, `main`
  `.open-next/worker.js`, assets `.open-next/assets` (binding `ASSETS`),
  `nodejs_compat`. A unica var e `BACKEND_URL` =
  `https://appetito-nucleo-teste.appetito-app.workers.dev` (nucleo de
  teste). BDD 22/12/2026: o Worker publicado tinha essa variavel
  apontando para host inexistente e o login falhava como "Credenciais
  invalidas". Ao republicar, conferir a var no painel da Cloudflare
  (var definida no painel sobrescreve o arquivo) e nunca usar
  placeholder: o codigo trata `.invalid`/exemplo como nao configurado
  e responde erro honesto de servidor indisponivel.
- `open-next.config.ts` — cache incremental/tag/fila em `dummy`
  (no-op), sem R2 obrigatorio. ISR/SSG nao persiste entre requisicoes
  e revalidacao por tag nao tem efeito. Para producao, usar cache
  incremental no R2 (bucket + binding) e, se necessario, tag cache e
  fila com Durable Objects.
- `next.config.mjs` — `initOpenNextCloudflareForDev()` so em
  desenvolvimento; headers de seguranca mantidos; `output:
  'standalone'` mantido porque o Dockerfile copia `.next/standalone`
  e o OpenNext forca standalone internamente no build dele, sem
  conflito.

## Comandos

```bash
npm run build:cf    # opennextjs-cloudflare build (gera .open-next/)
npm run preview:cf  # build + preview local no workerd (wrangler)
npm run deploy:cf   # build + deploy (exige login Cloudflare)
```

`.open-next/`, `.wrangler/` e `.dev.vars*` estao no `.gitignore`.
Para preview local com segredos, criar `.dev.vars` local (nunca
commitar) com os nomes abaixo.

## Variaveis necessarias (somente nomes)

Build-time (embutidas no bundle do navegador; definir no ambiente
**antes** de `npm run build:cf`, nao adianta setar depois no Worker):

- `NEXT_PUBLIC_API_URL` (mesma URL do nucleo, se usada)
- `NEXT_PUBLIC_CARDAPIO_FRONTEND_URL`
  (teste: `https://appetito-cardapio-teste.appetito-app.workers.dev`)

Runtime, nao secretas (vars do Worker / `wrangler.jsonc`):

- `BACKEND_URL` (URL publica HTTPS do nucleo; teste ja preenchida no `wrangler.jsonc`)
- `ROBO_API_URL`
- `POTENCIALIZADOR_API_URL`
- `CARTAODIGITAL_API_URL`

Runtime, secretas (**nunca** no `wrangler.jsonc` nem no git; usar
`wrangler secret put <NOME>` ou `.dev.vars` local):

- `SESSION_SECRET` (minimo 32 caracteres; sessao iron-session)
- `INTERNAL_PROXY_SECRET`

Observacoes:

- Sem `BACKEND_URL` real e HTTPS, login/proxy nao funcionam no
  Worker: o nucleo precisa estar publico e acessivel da Cloudflare
  (nada de `127.0.0.1`). Plano gratuito: painel e nucleo-subconjunto
  em Workers free; assinatura so Stripe com Pix (backend cuida),
  sem servico pago de hospedagem.
- `ROBO_API_URL`, `POTENCIALIZADOR_API_URL` e `CARTAODIGITAL_API_URL`
  so sao usadas pelo proxy `/api/proxy/services/*`; sem servico
  publico equivalente, essas rotas falham no teste.
- Middleware (`src/middleware.ts`, runtime edge padrao) e
  `iron-session` (WebCrypto) sao compativeis com o Worker; o cookie
  `appetito_session` continua httpOnly e `secure` em producao.
- Limite do plano gratuito: Worker de ate 3 MiB apos gzip. Conferir o
  tamanho reportado no build/`wrangler deploy --dry-run` antes de
  publicar; acima disso, plano pago (10 MiB) ou corte de bundle.
