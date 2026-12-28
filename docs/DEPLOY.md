# Roteiro de go-live — viapianastore

Guia único, na ordem, para colocar o site no ar. Consolida os roteiros de
ativação espalhados no `PENDENCIAS.txt` (Sprints 6, 6b e 7). O código já está
pronto e validado (build do frontend, imagem Docker do backend e CI passam);
o que falta é infraestrutura, credenciais e configuração — passos que exigem
acesso aos painéis. Os hosts são **Render** (backend) e **Cloudflare Workers**
(frontend); o banco é o Supabase.

Princípio de segurança do código: **tudo degrada de forma limpa**. Sem
credenciais do Mercado Pago o site funciona com pedido combinado pelo
WhatsApp. Dá para ir ao ar na Fase 1–2 e ativar pagamentos depois.

Notas operacionais:

- **Não existe stack de staging**: o deploy vai direto para produção (D-09).
  Por isso o site fica privado (Cloudflare Access) até o fim da Fase 11.
- Todas as contas (Cloudflare, Render, Supabase, UptimeRobot) são do Fernando
  por enquanto (D-06). A passagem para a Carolina acontece depois, sem checklist
  formal (D-08).

---

## Fase 1 — Backend no ar (Render)

A imagem é `backend/Dockerfile` (porta 8000, usuário não-root, healthcheck em
`GET /`). O Render entrega HTTPS público na 443 (exigido pelos webhooks do
Mercado Pago).

1. Render → New → Web Service → repositório `FernandoJohansen/Ecommerce`.
   - Language: **Docker**; Branch: `main`; Root Directory: `backend`;
     Dockerfile Path: `./Dockerfile`.
   - Region: **Virginia (US East)**. O Supabase está em `sa-east-1` e o Render
     não tem região na América do Sul (D-28, substitui D-04). A região não pode
     ser alterada depois.
   - Instance Type: **Free** (D-02). Só subir de plano com evidência: estourar
     as 750 h/mês, latência inaceitável ou OOM nos 512 MB.
2. Settings → Health Check Path: `/` (D-01).
3. Settings → Build & Deploy → Auto-Deploy: **After CI Checks Pass** (D-21).
   O Render não faz deploy se não encontrar checks, então o CI nunca pode ter
   filtro de paths.
4. Variáveis de ambiente (ver `backend/.env.example` para todas):

   | Variável | Valor | Origem |
   |---|---|---|
   | `SUPABASE_URL` | URL do projeto Supabase | Supabase → Project Settings → API |
   | `SUPABASE_KEY` | service role key (secreta) | Supabase → Project Settings → API |
   | `ENVIRONMENT` | `production` | fixo |
   | `ALLOWED_ORIGINS` | `https://viapianastore.<subdominio>.workers.dev` (sem barra no final) | subdomínio em Workers & Pages → Overview |
   | `FRONTEND_URL` | mesma origem de `ALLOWED_ORIGINS` | idem |
   | `PAYMENT_TOKEN_SECRET` | saída de `openssl rand -hex 32` | gerado localmente |
   | `RATE_LIMIT_TRUSTED_PROXY_HOPS` | `3` (validado em 2026-10-11 com o teste de XFF abaixo; 1 e 2 não funcionam) | fixo |
   | `PORT` | `8000` (o Dockerfile escuta em 8000; o padrão do Render é 10000) | fixo |

   Deixar **sem definir** no Render por enquanto: Mercado Pago,
   Brevo, `SUPABASE_DB_URL` e `ENABLE_API_DOCS`.

5. Deploy e teste: `curl https://SEU-BACKEND/` → `{"status":"ok"}` e
   `https://SEU-BACKEND/api/produtos` → catálogo.
6. Anotar a URL pública do backend — ela entra na Fase 2 como `VITE_API_URL`.

### Segredos

Não existe cópia mestre dos segredos de produção (D-15, revisada em
2026-10-24). Render e GitHub guardam as cópias em uso; nunca no repositório
nem no `backend/.env`. Segredo perdido = **gerar um novo no painel do serviço**
e atualizar Render/GitHub:

- Senha do banco/pooler: Supabase → Project Settings → Database → Reset
  database password.
- Service role key, project ref e URL: Supabase → Project Settings → API /
  General (sempre visíveis lá).
- Token de acesso da CLI: supabase.com/dashboard/account/tokens.
- `PAYMENT_TOKEN_SECRET`: gerar outro (`openssl rand -hex 32`) e trocar no
  Render (links de pagamento já enviados deixam de valer).
- Token da API da Cloudflare: My Profile → API Tokens → Roll.

Exceção: a **senha de criptografia dos backups** não pode ser regenerada — sem
ela o `.dump.gpg` não abre. Anote-a em papel guardado em local seguro.

Regra de rotação (D-30): a senha do banco/pooler do Supabase é rotacionada
antes do primeiro backup e antes de o Render receber segredos (Dashboard →
Project Settings → Database → Reset database password).

### Validar o IP do rate limit (XFF)

Confirma que `RATE_LIMIT_TRUSTED_PROXY_HOPS=3` está correto atrás do proxy do
Render (Cloudflare + balanceador do Render: o IP real é o 3º a partir da
direita no `X-Forwarded-For`; com 1 ou 2 cada requisição caía num balde novo e
o limite nunca disparava). Duas partes:

a. Da máquina de dev, enviar 31 requisições a `$API/health/db`, cada uma com
   um header `X-Forwarded-For` falso diferente. A 31ª deve retornar **429** (os
   valores forjados são ignorados).
b. Com o limite estourado, abrir `$API/health/db` num celular em dados móveis:
   deve retornar **200** (chaves por cliente, não um balde compartilhado).

Se (a) ou (b) falhar, ajustar `RATE_LIMIT_TRUSTED_PROXY_HOPS` e repetir.

### Monitoramento (UptimeRobot)

- Monitor HTTP(s) com keyword em `$API/health/db`, keyword `ok`, intervalo de
  **5 min** (D-29): mantém a instância acordada (abaixo do limite de 15 min de
  inatividade) e conta como atividade no Supabase (D-03, D-17).
- Contato de alerta: somente o e-mail do Fernando (D-07).
- Render → Account Settings → Notifications: avisos de deploy falho também
  para o Fernando.
- Sem monitor do frontend enquanto o gate do Access estiver ligado (D-18).

> Opcional (hardening): as docs da API (`/docs`, `/openapi.json`) ficam
> desligadas por padrão; só ligam com `ENABLE_API_DOCS=true`.

## Fase 2 — Frontend no ar (Cloudflare Workers)

O deploy é o workflow **Deploy Frontend** (`.github/workflows/deploy-frontend.yml`).

Ordem: Render primeiro, depois `VITE_API_URL`, depois a primeira execução
manual do workflow (`gh workflow run "Deploy Frontend"`) e, logo em seguida,
ligar o Access.

1. No GitHub, `Settings > Environments` → criar o Environment **`production`**
   com *Deployment branches and tags* = **Selected branches** → `main`. O job
   de deploy usa `environment: production`, então só a `main` chega ao token.
   - **Secret de Environment** `CLOUDFLARE_API_TOKEN` (em `production`, não
     como secret de repositório — apague o de repositório se existir) — token
     criado com o template "Edit Cloudflare Workers" (Cloudflare → My Profile
     → API Tokens).

   Em `Settings > Secrets and variables > Actions`:
   - **Variable** `VITE_API_URL` — URL pública do backend no Render (Fase 1).
     Entra no bundle e na CSP em tempo de build; mudar exige novo deploy. O
     workflow **falha de propósito** sem ela.
   - **Variable** `VITE_MERCADO_PAGO_PUBLIC_KEY` — Public Key de produção do
     Mercado Pago. É **opcional**: sem ela o workflow só emite um aviso e
     publica assim mesmo, com a aba Cartão mostrando "método indisponível".
   - **Variable** `VITE_CF_ANALYTICS_TOKEN` — token do Cloudflare Web Analytics
     (opcional; ver "Cloudflare Web Analytics (opcional)" abaixo).
   **Cloudflare Web Analytics (opcional).** Métricas de visitas sem cookies:
   1. Cloudflare → Web Analytics → Add a site → hostname
      `viapianastore.paradoxxnoob.workers.dev` (depois, o domínio próprio da
      Fase 14).
   2. No snippet de JavaScript, copie só o valor do `token`.
   3. No GitHub, crie a Variable `VITE_CF_ANALYTICS_TOKEN` com esse valor e
      republique o frontend.
   O token é público por definição (vai em todas as páginas) e não tem relação
   com o secret `CLOUDFLARE_API_TOKEN`. Sem a variável, o deploy só emite um
   aviso, não carrega o beacon e a CSP continua fechada. Com ela, a CSP libera
   apenas `static.cloudflareinsights.com` e `cloudflareinsights.com`. As
   navegações do SPA são contadas automaticamente.
2. Rodar o workflow. A URL sai como `https://viapianastore.<subdominio>.workers.dev`.
3. Voltar ao Render e ajustar `ALLOWED_ORIGINS` e `FRONTEND_URL` para essa
   origem (sem barra no final).
4. Supabase → Authentication → URL Configuration: Site URL e Redirect URLs
   incluem a origem workers.dev.
5. Smoke test (ver checklist no fim).
6. **Gatilho automático** (D-22, ativo desde o plano 10-10): todo push em
   `main` publica o frontend depois que o CI fica verde (`workflow_run`; runs
   de pull request nunca publicam). O backend publica pelo Render com "After CI
   Checks Pass" (D-21). O disparo manual (Actions → Deploy Frontend → Run
   workflow) continua para republicar, por exemplo depois de mudar variáveis
   `VITE_*` — **só a partir da `main`** (em outra branch o job é ignorado).
   Se o CI de um commit antigo terminar depois do de um mais novo, o deploy
   do antigo é pulado (o SHA testado precisa ser o topo da `main`).

### Site privado (Cloudflare Access)

D-16. Workers & Pages → `viapianastore` → Settings → Domains & Routes → linha
workers.dev → **Enable Cloudflare Access** → Manage Cloudflare Access:

- Policy: **Allow**; Include → Emails = somente o e-mail do Fernando.
- Login method: **One-time PIN**.
- No primeiro uso do Zero Trust pede um nome de time e o plano Free.
- **Preview URLs** (`<versão>-viapianastore.<subdominio>.workers.dev`) têm
  toggle de Access separado e furariam o gate. O `wrangler.jsonc` fixa
  `"preview_urls": false`; depois de cada deploy, confira em Settings →
  Domains & Routes que a linha *Preview URLs* está **Disabled** (ou, se um dia
  for ligada, com Access habilitado).

Por quê (D-10): o WhatsApp é só para dúvidas/FAQ, nunca para pedido ou
pagamento. O fallback de WhatsApp do checkout nunca pode chegar a clientes.

O Access **não foi configurado** na Fase 10 (10-08): o Zero Trust Free exige
cartão e o Fernando recusou. As instruções acima ficam como opção para a
Fase 14. Desde 2026-12-17 o site é **público** na rota workers.dev: o
`wrangler.jsonc` fixa `"workers_dev": true` e `"preview_urls": false`. Cada
deploy aplica esses valores (`false` tiraria o site do ar), então **depois de
cada deploy do frontend** rode:

```bash
curl -sI https://viapianastore.paradoxxnoob.workers.dev
```

Esperado: 200 com o app. As Preview URLs continuam desligadas.

## Fase 3 — Pagamentos: PIX, cartão e boleto (Mercado Pago)

Detalhes: `PENDENCIAS.txt` → Sprint 6b. Passo a passo (decisões D-01 a D-11 da
Fase 11):

1. **Conta:** aplicação CheckoutBricks na conta vendedor da Carolina (D-01,
   exceção ao D-06 da Fase 10), criada pelo Fernando logado com o login dela,
   com ajuda dela no 2FA (D-02). Credenciais de produção direto, sem rodada de
   teste (D-03). Access Token e Public Key da mesma aplicação, ambos de
   produção (prefixo `APP_USR-`).
2. **Webhook no painel MP:** URL
   `https://ecommerce-vdmm.onrender.com/api/pagamento/webhook/mercadopago`,
   evento "Pagamentos"; copie a assinatura secreta. Na Fase 14 só a URL muda
   para o subdomínio `api.`; o secret continua (D-04).
3. **Render → Environment** (valores exatos):

   | Variável | Valor |
   | --- | --- |
   | `MERCADO_PAGO_ACCESS_TOKEN` | token de produção |
   | `MERCADO_PAGO_WEBHOOK_URL` | `https://ecommerce-vdmm.onrender.com/api/pagamento/webhook/mercadopago` |
   | `MERCADO_PAGO_WEBHOOK_SECRET` | assinatura secreta do painel |
   | `WEBHOOK_REQUIRE_SIGNATURE` | `true` (D-05) |
   | `PEDIDO_EXPIRA_HORAS` | `1` (explícito, D-08) |
   | `MERCADO_PAGO_MAX_PARCELAS` | `12` (D-09) |

   Segredos só no Render, nunca em chat, commits ou logs. Se vazar, regenere
   no painel MP e atualize o Render (os dois precisam bater, senão todo
   webhook recebe 401).
4. **GitHub:** variable `VITE_MERCADO_PAGO_PUBLIC_KEY` = Public Key; depois
   rode o Deploy Frontend de novo a partir da `main` (a key entra no build,
   D-06) e então o `curl` de "Site privado".
5. **Parcelamento:** até 12x; juros pagos pelo cliente (padrão do MP), sem
   parcelamento sem juros no painel (D-10). PIX, cartão e boleto entram
   juntos (D-11).
6. **Conferências:**
   - `curl https://ecommerce-vdmm.onrender.com/api/pagamento/metodos` →
     `pix`, `cartao`, `boleto` true e `max_parcelas` 12.
   - Log do Render sem o aviso "MERCADO_PAGO_WEBHOOK_SECRET não configurado".
   - `scripts/verify_webhook.sh https://ecommerce-vdmm.onrender.com` (401 sem
     assinatura e com assinatura inválida).
   - Com o secret exportado num terminal separado (nunca colado no chat):
     `MP_WEBHOOK_SECRET=... scripts/verify_webhook.sh https://ecommerce-vdmm.onrender.com --replay`
     e confirme no log do Render `webhook.received` seguido de
     `webhook.duplicate`.
   - Painel MP → "Simular" notificação retorna 200.
7. **Compras de teste sem publicar o site** (abaixo).

### Compras de teste sem publicar o site

O site fica offline até a Fase 14, então as compras de teste rodam de um build
local de produção contra a API de produção. Em `frontend/`:

```bash
VITE_API_URL=https://ecommerce-vdmm.onrender.com \
VITE_MERCADO_PAGO_PUBLIC_KEY=<public key> bun run build
bunx wrangler dev -c dist/server/wrangler.json --port 8787
```

1. No Render, adicione `http://localhost:8787` ao `ALLOWED_ORIGINS`
   **temporariamente** (separado por vírgula, mantendo a origem workers.dev).
2. Compre Varetas (R$ 8,00) com PIX, cartão e boleto como convidado (ou com
   login e-mail/senha, que é chamada de API).
3. O comprador não pode ser a conta vendedor da Carolina: use banco/cartão do
   próprio Fernando.
4. Marque os pedidos de teste com nome do cliente começando por `TESTE F11`
   para a limpeza da Fase 16 encontrá-los.
5. Estorne PIX e cartão no painel MP; pague o boleto e espere a compensação em
   1-2 dias úteis.
6. Ao terminar, **remova `http://localhost:8787` do `ALLOWED_ORIGINS`**.

Se o Card Brick falhar em localhost, pare e decida (o Access no workers.dev
exige Zero Trust Free com cartão, recusado na Fase 10).

**Atenção:** com o Mercado Pago ativo, pedido `novo` sem pagamento pagável
expira em 1h (`PEDIDO_EXPIRA_HORAS=1`) com devolução de estoque. PIX vigente
(24h), boleto antes do vencimento (3 dias) ou cartão em análise mantêm o pedido
até aquele pagamento caducar; pagamento aprovado nunca expira o pedido (vira
`pago`).

## Fase 4 — Frete fixo (Correios, envio manual)

Desde 2026-12-27 não há integração de frete: o valor é R$ 15,00 em Ponta
Grossa (CEP 84000-000 a 84099-999, entrega local em até 48 horas, de segunda a
sábado até as 17h) e R$ 22,00 no resto do Brasil, grátis a partir de R$ 300,00
em produtos. Fora de Ponta Grossa, a Carolina posta nos Correios em até 2 dias úteis e informa o código
de rastreio no admin.

- Para mudar os valores: `FRETE_LOCAL_CENTAVOS`, `FRETE_FIXO_CENTAVOS` e
  `FRETE_GRATIS_MINIMO_CENTAVOS` no Render (opcionais). Atualize também a seção "Entrega" de `/termos`.
- **Com o Mercado Pago ativo, a loja aceita pedidos**: não há mais trava de
  frete.

## Fase 5 — Domínio, DNS e SSL

1. Registrar o domínio (ex. registro.br) e colocar o DNS no Cloudflare.
2. Frontend: Workers & Pages → viapianastore → Settings → Domains & Routes →
   Add Custom Domain (SSL automático).
3. Backend: subdomínio `api.` apontando para o Render (CNAME; o Render emite
   o certificado sozinho).
4. Propagar a mudança de URL nos 3 lugares:
   - `ALLOWED_ORIGINS` (backend) → nova origem do site
   - Variable `VITE_API_URL` no GitHub → `https://api.seudominio.com.br` +
     **novo deploy do frontend**
   - `MERCADO_PAGO_WEBHOOK_URL` + URL na tela de Webhooks do painel MP
5. **Hardening de auth (item 7 do VULNERABILIDADES.txt):** com o domínio no ar,
   frontend e backend passam a compartilhar o domínio registrável — momento
   certo de migrar o JWT de localStorage para cookie `HttpOnly; Secure;
   SameSite=Lax; Domain=.seudominio.com` (fecha roubo de token por XSS sem
   reabrir CSRF). Antes do domínio isso exigiria `SameSite=None` + CSRF e ficaria
   pior. Plano detalhado no VULNERABILIDADES.txt, item 7.

## Limites dos planos gratuitos

| Serviço | Limite | Sinal de alerta | O que fazer |
|---|---|---|---|
| Render Free | Dorme após 15 min ocioso (cold start ~1 min); 750 h/mês por workspace (cabe só um serviço free sempre acordado); instância única; rollback só para os 2 últimos deploys; sem portas SMTP | Primeira requisição lenta, "suspended", reinícios por OOM nos logs | Manter o monitor de 5 min; subir de plano só com evidência |
| Supabase Free | 500 MB de banco, 1 GB de storage, 5 GB de egress, 50k MAU; pausa após ~1 semana sem atividade; sem backups automáticos (D-19) | Banner "project paused", e-mails de cota | Monitor de 5 min conta como atividade; rodar `scripts/backup_db.sh`; upgrade se a cota apertar |
| Cloudflare Workers Free | 100k requisições/dia, 10 ms de CPU/requisição, 50 subrequests (D-05) | Erro 1027 (teto diário), 1102 (CPU) | Workers Paid só com evidência |
| UptimeRobot Free | 50 monitores, intervalo mínimo de 5 min | Alertas atrasados | Conferir os termos de uso comercial antes do lançamento (Fase 16) |
| GitHub Actions | Cota de minutos do plano | Jobs em fila ou falhando por cota | Reduzir execuções; revisar plano |

## Rollback

D-25.

- **Backend:** Render → serviço → Events → deploy anterior → Rollback (no plano
  free só os 2 últimos aparecem). Depois, `git revert <sha>` e push (o Render
  faz novo deploy após o CI).
- **Frontend:** `cd frontend && bunx wrangler rollback` (escolher a versão
  anterior; confirmar opções com `bunx wrangler rollback --help`). Depois,
  `git revert`.
- **Banco:** migrations são só para frente; corrigir com uma nova migration.
  Recuperação de desastre = restaurar um dump de `scripts/backup_db.sh` (os
  comandos de restauração estão no cabeçalho do script).

## Banco: desenvolvimento local e migrations (Supabase CLI)

D-11, D-12, D-23, D-27.

- Desenvolvimento local usa o Supabase Local em Docker:
  `bunx supabase@2.120.0 start`. API `http://127.0.0.1:54321`, banco
  `postgresql://postgres:postgres@127.0.0.1:54322/postgres`, Studio `54323`,
  Mailpit `54324`.
- `backend/.env` aponta para o stack local, nunca para produção.
  `SUPABASE_DB_URL` só é exportada no shell ao rodar o backup.
- Testes de integração (`cd backend && uv run pytest tests/integration -v`)
  rodam apenas contra o Supabase Local e não estão no CI.
- Histórico: `supabase/migrations/20261010000000_baseline.sql` é o schema de
  produção verificado (baseline); o seed de dev local é `supabase/seed.sql`; os
  18 arquivos antigos estão arquivados em `supabase/legacy-migrations/` (só
  histórico, nunca reexecutar).
- Fluxo de mudança: `bunx supabase@2.120.0 migration new <nome>` → editar →
  `supabase db reset` local → rodar os testes → commit →
  `supabase link --project-ref <ref>` (uma vez) → `supabase db push` →
  `supabase migration list` deve mostrar Local == Remote.
- **Proibido em produção:** `db push --include-seed`, `db reset --linked` e
  editar `supabase_migrations` à mão (use `supabase migration repair`).

## Lançamento: dados da loja e revisão jurídica

Bloqueadores de lançamento (D-02, D-03). O site pode ficar no ar em modo privado com os placeholders, mas **não deve ser divulgado** enquanto houver itens abertos.

- [ ] Preencher cada campo `TODO_CAROLINA` em `frontend/src/lib/loja.ts`: razão social, CNPJ/CPF, e-mail, telefone e WhatsApp (formato `55` + DDD + número, somente dígitos).
- [ ] Confirmar o endereço (Bonifácio Vilela, 1633, Ponta Grossa, PR, 84015-460).
- [ ] Saber o que muda ao preencher: as frases de contato de `/privacidade`, `/termos`, `/trocas-e-devolucoes`, `/pedidos`, `/checkout` e `/rastreio` usam `ContatoLoja` e, enquanto e-mail e WhatsApp estiverem pendentes, indicam só o Instagram. A identificação do vendedor em `/termos` (seção 1) e do controlador em `/privacidade` (seção 1) continua mostrando `TODO_CAROLINA` até o preenchimento; por isso o guard (`lojaCompleta()`, abaixo) precisa estar ativo antes de divulgar o site.
- [ ] Carolina ou um advogado revisa os textos de `/privacidade`, `/termos` e `/trocas-e-devolucoes` (`frontend/src/routes/privacidade.tsx`, `termos.tsx`, `trocas-e-devolucoes.tsx`).
- [ ] Se algum texto mudar, atualizar `POLITICAS_VERSAO` e `POLITICAS_ATUALIZADA_EM` em `loja.ts` e adicionar o novo valor em `POLITICAS_VERSOES_ACEITAS` (`backend/app/core/politicas.py`). O deploy do frontend espera o backend em produção aceitar a nova versão (`GET /api/politicas/versoes`) antes de publicar.
- [ ] Verificar (em `frontend/`): `bun -e 'import { lojaCompleta } from "./src/lib/loja"; process.exit(lojaCompleta() ? 0 : 1)' && echo OK` deve imprimir `OK`. É a mesma regra do guard do deploy e do runtime: falha com campo `TODO_CAROLINA` ou vazio, e com WhatsApp fora do formato `55` + DDD + número (ex.: `42999999999` sem o `55` é rejeitado, e com ele todos os links de WhatsApp do site sumiriam). (Um `grep TODO_CAROLINA` sempre acha a constante `PLACEHOLDER` e os comentários; não use grep para essa verificação.)
- [ ] Ativar o guard do deploy: `gh variable set LOJA_DADOS_OBRIGATORIOS --body true`. A partir daí o deploy do frontend falha se `lojaCompleta()` for falso (algum campo de `LOJA` pendente ou WhatsApp inválido).

## Fase 6 — Pós-go-live (operação)

Pendências já mapeadas, fora do código:

- [ ] Supabase: conferir se a **confirmação de e-mail** está ativa
  (Authentication → Providers → Email).
- [x] Supabase: **rotacionar a senha do session pooler** — feito na Fase 10
  (D-30). `SUPABASE_DB_URL` só no shell ao rodar o backup.
- [ ] Backups: o workflow `.github/workflows/backup-db.yml` roda todo dia
  quando existem o secret `SUPABASE_DB_URL` e a variável
  `BACKUP_AGE_RECIPIENT` (chave pública age; gere com `age-keygen`). Rodar uma
  vez pelo Actions, baixar o artefato e testar a restauração num projeto
  Supabase de teste (`docs/OPERACAO.md`).
- [ ] Ajustar o **estoque real** pela aba Estoque do admin (seed deixou 20
  para tudo).
- [ ] Estorno/chargeback NÃO reverte pedido automaticamente — seguir o
  procedimento de `docs/OPERACAO.md` (Reembolso e estorno).
- [x] Monitor UptimeRobot do backend (`/health/db`, 5 min) — feito na Fase 10.
- [ ] Monitor UptimeRobot do frontend — o site é público desde 2026-12-17;
  criar o monitor HTTP para a URL do site (D-18).

## Checklist rápido de smoke test (depois de cada fase)

- Script: `scripts/smoke.sh https://<backend>.onrender.com https://viapianastore.<subdominio>.workers.dev`
  deve terminar em `smoke OK` (D-26). Com o gate do Access ligado, os headers do
  site só são checados se `CF_ACCESS_CLIENT_ID`/`CF_ACCESS_CLIENT_SECRET`
  estiverem exportados.
- Enquanto o site for privado: Workers & Pages → `viapianastore` → Settings →
  Domains & Routes mostra *Preview URLs* = **Disabled**.
- Passada manual na UI, logado pelo Access: vitrine carrega, busca, página de
  produto, criar conta + login, carrinho, checkout até a tela final. Ficar de
  olho em erro 1102 do Workers.
- Pagamento de teste do método recém-ativado (a partir da Fase 11)
- Admin: pedido aparece, status muda, auditoria registra
