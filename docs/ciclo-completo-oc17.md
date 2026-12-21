# OC-17 — Ciclo completo do Appetito (matriz e roteiro manual)

Teste de ponta a ponta com provedores externos mockados (Mercado Pago,
Stripe, iFood e Groq sem rede real). Fiscal/NFC-e fora: sprint de
28/12/2026, PDV não fiscal. Nenhum frontend conecta direto no Supabase;
tudo passa pelo núcleo (`app-appetito-backend`), fonte oficial
`restaurants`.

Estado da main quando esta branch foi criada (21/12/2026): OC-16
(frontends) e OC-18 mergeadas. OC-08B e OC-19 estavam em PRs abertos,
**não** mergeados, portanto fora desta base. OC-14/OC-15 em andamento
em desktop/totem. O backend não foi tocado nesta entrega (ver lacunas).

## Como rodar

Painel (este repo):

```bash
npm ci
npx playwright install chromium   # uma vez, na máquina de teste
npm run test:e2e                  # suíte completa, núcleo mockado via page.route
```

Cadastro/login/onboarding passam por server actions (servidor → núcleo),
então precisam do núcleo mockado de pé:

```bash
node e2e/fixtures/mock-core.mjs 8003
CICLO_COM_MOCK_CORE=1 npx playwright test --config=playwright.local.config.ts e2e/tests/ciclo-completo.spec.ts
```

Cardápio: `npm test` no repo do cardápio. Robô: `pytest test/` no repo
do robô (Groq e catálogo mockados).

## Cenário principal

| # | Passo | Cobertura automatizada |
|---|-------|------------------------|
| 1 | Cadastro, confirmação de e-mail, login, onboarding, categoria e produto com preço | Painel: `ciclo-completo.spec.ts` (cadastro/login/onboarding com mock-core; categoria/produto via page.route). Confirmação de e-mail real é manual (roteiro abaixo). |
| 2 | Cliente abre cardápio pelo slug, monta pedido, valor recalculado no servidor, acompanhamento com tracking token | Cardápio: `e2e/ciclo-completo.spec.ts`. Recálculo de verdade é do núcleo (lacuna backend). |
| 3 | Pix criado pelo núcleo, QR + copia-e-cola, webhook confirma, pedido pago uma única vez | Cardápio: `e2e/checkout-pix.spec.ts` (criação só com `order_id`, polling até pago). Webhook/idempotência é do núcleo (lacuna backend). |
| 4 | Pedido no painel/cozinha avança até concluído | Painel: `ciclo-completo.spec.ts` (new → preparing → ready → finished, retirada). |
| 5 | Pedido iFood na mesma fila, confirmação, cancelamento com motivo oficial, 409 ≠ 422 | Painel: `e2e/tests/ifood-painel.spec.ts` (já existia). |
| 6 | Robô responde com catálogo real e manda link uma vez, sem inventar | Robô: `test/test_ciclo_completo.py` + `test/test_robo_chat.py`. |
| 7 | Assinatura Stripe: checkout hospedado, retorno reconsulta status, fatura no painel, ativa no dashboard | Painel: `e2e/tests/plans-subscription.spec.ts` (checkout/retorno/status) e dashboard em `ciclo-completo.spec.ts`. **Fatura: lacuna real** — ver abaixo. |

## Cenários de falha

| # | Cenário | Cobertura |
|---|---------|-----------|
| 8 | Pix expirado oferece nova cobrança sem recriar pedido | Cardápio: `checkout-pix.spec.ts`. |
| 9 | Webhook repetido (Pix/Stripe/iFood) responde duplicate sem reprocessar | **Backend** — não coberto aqui (lacuna). Roteiro manual abaixo. |
| 10 | Evento em erro com retry reprocessa | **Backend** — idem. |
| 11 | iFood fora do ar, pedido próprio continua entrando e sendo pago | Painel: `ciclo-completo.spec.ts` (status iFood 502, pedido próprio avança). Pagamento do pedido próprio: cardápio `checkout-pix.spec.ts`. |
| 12 | Assinatura vencida/inadimplente avisa no painel sem apagar dados | Painel: dashboard past_due/suspended em `ciclo-completo.spec.ts`; planos em `plans-subscription.spec.ts`. Mudança de estado no restaurante é do núcleo. |
| 13 | Robô sem chave interna 401; catálogo fora do ar manda link sem inventar | Robô: `test_robo_chat.py` + `test_ciclo_completo.py`. |

## Lacunas encontradas (não corrigidas nesta tarefa de testes)

1. **Fatura da assinatura não é exibida de verdade.** O status do núcleo
   traz `invoices[]`, mas a tela de planos não renderiza fatura e a
   página `settings/account/invoices` exibe `MOCK_INVOICES` fixo no
   código (valores inventados de R$ 97,90). Teste correspondente está
   `test.fixme` em `ciclo-completo.spec.ts` até a tela consumir o núcleo.
2. **Backend não verificado nesta rodada.** Webhooks idempotentes
   (cenários 9/10), recálculo de valor, Pix pago uma única vez e mudança
   de estado da assinatura moram no núcleo; esta entrega cobre os
   frontends e o robô com o núcleo mockado. Não declarar esses trechos
   provados sem a suíte do backend.
3. Placeholder da senha no cadastro diz "Mínimo 6 caracteres", mas a
   server action exige 8 — inconsistência menor de UX.
4. Checkout do cardápio envia `unit_price`/`total_price` do cliente e um
   campo `subttotal` (grafia errada). Só é seguro se o núcleo ignorar e
   recalcular — confirmar na suíte do backend.

## Roteiro manual (o que automação com mock não prova)

Pré-requisitos externos: domínio com HTTPS, credenciais novas de
Mercado Pago e Stripe, Price IDs, homologação iFood, conta recebedora
do Pix definida.

1. **E-mail real**: cadastrar com e-mail de verdade → chega confirmação →
   login antes de confirmar é barrado → confirmar → login cria
   restaurante (onboarding) e cai no dashboard. Anotar: tempo de entrega
   do e-mail e qualquer erro na tela.
2. **Pix real pequeno**: pedido pelo cardápio publicado → QR/copia-e-cola
   → pagar R$ 0,01–1,00 → webhook público confirma → pedido pago uma vez
   só no painel. Reenviar o mesmo webhook (painel do Mercado Pago) →
   resposta duplicate, sem duplicar pagamento. Anotar IDs e horários.
3. **Pix expirado real**: gerar cobrança, esperar expirar, gerar nova no
   mesmo pedido e pagar. Anotar se o pedido foi reaproveitado.
4. **iFood homologação**: pedido de teste entra na fila, confirmar pelo
   painel (ou pelo app local, conforme o modo da loja — só um comanda),
   cancelar outro com motivo oficial. Derrubar a integração e confirmar
   que pedido próprio continua entrando e sendo pago.
5. **Stripe real (test mode com Price IDs reais)**: assinar pelo checkout
   hospedado, voltar e ver status reconsultado, fatura real exibida
   (depende da lacuna 1), simular inadimplência e ver aviso no dashboard
   sem perda de dados. Reenviar webhook → duplicate sem duplicar fatura.
6. **Robô no WhatsApp real**: perguntar preço de item existente (confere
   com o catálogo), pedir item inexistente (não inventa), pedir o link
   (vem uma vez). Anotar qualquer preço divergente.
7. **Desktop/totem**: instalar o build da OC-14, abrir, logar e operar um
   pedido iFood no modo distribuído. Anotar avisos do sistema
   (SmartScreen/Gatekeeper) enquanto não houver assinatura de código.

## O que continua dependendo de ambiente real

Pix de verdade e webhook público, homologação iFood, Price IDs e
webhook do Stripe, domínio/HTTPS, entrega de e-mail de confirmação e
instaladores assinados. Mock verde não é produção pronta.
