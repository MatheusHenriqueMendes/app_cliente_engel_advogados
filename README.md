# Painel de Acompanhamento Processual — Engel Advogados

Aplicação web responsiva e PWA instalável para que os clientes da Engel acompanhem
seus processos pelo CPF, em linguagem simples. Next.js 14 (App Router) +
TypeScript + Tailwind CSS, integrada ao Bitrix24 via webhook de servidor.

> **Estado atual:** a descoberta read-only rodou no portal `engeladvogados` em
> 02/12/2026. Estágios, campos `UF_CRM_*`, grupo de prazos e formato do CPF já
> estão mapeados em `src/config/bitrix-fields.ts`. O app segue em
> `USE_BITRIX_MOCK=true` porque três campos ainda precisam ser criados no
> Bitrix (ver "Pendências"), e a camada de mock agora espelha o portal real.

---

## Como rodar

```bash
npm install
cp .env.example .env.local          # ajuste SESSION_SECRET
npm run dev                         # http://localhost:3000
```

### Dados de teste (modo mock)

| CPF | Cliente | Cenários |
| --- | --- | --- |
| `529.982.247-25` | Mariana Prado | 4 casos: Fase 1 (documentos, funil 191), Fase 3 com prazo superado, Fase 3 em estágio operacional, Fase 5 (alvará) |
| `111.444.777-35` | Rafael Monteiro | Fase 4, sentença com a trava de contato ativa |
| `390.533.447-05` | Helena Duarte | Fase 2 (custas, 15 dias corridos) e processo arquivado |

O CPF do primeiro contato está gravado com pontuação e o do segundo só com
dígitos, como acontece na base real. O código OTP aparece no console do
servidor: `[OTP mock] código 123456 destinado a ma****@exemplo.com.br`.

---

## O que a descoberta encontrou

Rodada em 02/12/2026 no portal `engeladvogados`. Resultado bruto em
`discovery-report.json`.

| | |
| --- | --- |
| Campo de CPF no contato | `UF_CRM_1593099636001` — preenchido em 20/20 da amostra, ora com pontuação, ora só com dígitos |
| Grupo de prazos | **"Gestão de prazos"** (plural), `GROUP_ID` **551** |
| Vínculo tarefa → negócio | `UF_CRM_TASK` com `D_{DEAL_ID}` — confirmado em 50/50 das tarefas recentes |
| Funil 307 | "[7] CS - Gestão Processual", 13 estágios, **8.455 negócios** |
| Funil 191 | "[6] CS - Onboarding", 13 estágios, **5.673 negócios** |
| Telefone / e-mail do contato | 20/20 com telefone, 19/20 com e-mail |

### A jornada do cliente vive em dois funis

O funil 307 começa em "Ajuízado": as Fases 1 e 2 da trilha (contrato até o
protocolo) estão no funil 191. Os negócios **não migram** entre eles — o
histórico de estágios de um negócio do 307 começa no próprio 307.

O painel lê os dois funis. Num caso já ajuizado, as etapas das Fases 1 e 2
aparecem como concluídas sem data: elas necessariamente ocorreram, mas a data
real está no negócio do 191, que não tem chave de ligação confiável (um mesmo
contato chega a ter sete negócios no 191).

### Etapas da trilha que não têm estágio no Bitrix

Emenda, diligências para citação, impugnação da empresa, bloqueio e penhora,
busca de bens, valor depositado em juízo e obrigação de fazer existem na matriz
oficial mas não têm estágio correspondente nos funis 191 e 307. Elas continuam
na linha do tempo como etapas previstas e só aparecem como ocorridas se um
estágio passar a representá-las.

### Campos que existem e nunca vão ao cliente

A descoberta encontrou `UF_CRM_1638277072652` **"Resultado da sentença"**
(Procedente / Parcialmente procedente / Improcedente / Acordo). É exatamente o
que a trava da sentença existe para não exibir: o campo não entra no `select`
e há teste garantindo que nem o valor nem o rótulo aparecem no JSON.

Mesmo tratamento para honorários contratuais sobre a condenação e para
"Justificativa da decisão".

### Rito, sem campo dedicado

Não existe campo de rito: "Número da vara" está preenchido em 2/50 e "Justiça
(segmento)" em 3/50. O que existe em 100% dos casos é o número CNJ e a
"Situação das custas". `riteFromCaseData` lê em camadas — custas dispensadas
por JEC, depois o segmento do número CNJ, depois o texto do juízo — e devolve
`indefinido` quando não há sinal, caso em que o painel mostra os dois prazos.

---

## Etapa 0 — descoberta read-only no Bitrix24

Com o webhook preenchido no `.env.local`:

```bash
npm run bitrix:discovery
```

O script **não escreve nada**: há uma trava explícita que recusa qualquer método
fora de `*.fields`, `*.list`, `*.get` e `sonet_group.get`. Ele mapeia:

1. `crm.contact.fields` → o `UF_CRM_*` onde fica o CPF;
2. `crm.dealcategory.stage.list` (fallback `crm.status.list`) → os `STAGE_ID` do funil 307;
3. `crm.deal.fields` → os campos customizados do negócio;
4. `sonet_group.get` → o `GROUP_ID` do grupo "Gestão de prazo";
5. `tasks.task.getFields` + amostra de `tasks.task.list` (dados pessoais mascarados).

Saída no console e em `discovery-report.json`.

### O que fazer com o resultado

Dois arquivos, e só eles:

- **`.env.local`** — nomes dos campos `UF_CRM_*` e o `GROUP_ID`;
- **`src/config/bitrix-fields.ts`** — a tabela `STAGE_TO_TRAIL`, que liga cada
  `STAGE_ID` do funil 307 a uma etapa da trilha.

Depois, `USE_BITRIX_MOCK=false` e o app passa a ler o Bitrix real. Nenhum outro
módulo cita um `UF_CRM_*` literal.

---

## Arquitetura

```
src/
  config/
    process-trail.ts      Matriz oficial das 5 fases e 30 etapas (IDs únicos)
    bitrix-fields.ts      Mapeamento UF_CRM_* e De-Para STAGE_ID → etapa
    brand.ts              Constantes da marca
  lib/
    bitrix/
      repository.ts       Interface única de acesso a dados
      mock-repository.ts  Camada de mock com os cenários reais
      rest-repository.ts  Bitrix24 real, com batch e cache por sessão
      client.ts           Throttling 2 req/s, retry com backoff, endpoint batch
      index.ts            Fábrica: alterna por USE_BITRIX_MOCK
    dto/client-process.ts Schemas Zod strict — a fronteira de saída
    trail/resolve.ts      Tradução Bitrix → trilha do cliente (sanitização)
    otp/                  Adapter de OTP: mock, WhatsApp (Meta direta), e-mail
    session.ts            JWT HS256 em cookie HttpOnly/Secure/SameSite=Strict
    business-days.ts      Dias úteis, feriados nacionais fixos e móveis
    rate-limit.ts         Janela deslizante por IP e por CPF
    cache.ts              TTL em memória, com colapso de chamadas concorrentes
  app/
    acesso/               Tela 1 — CPF e OTP
    processos/            Tela 2 — visão horizontal dos processos
    processos/[id]/       Tela 3 — íntegra do processo
    api/                  Rotas de autenticação e de processos
scripts/bitrix-discovery.ts
```

### Segurança

- **CPF sozinho não abre nada.** O fluxo é CPF → OTP de 6 dígitos → sessão.
- Cookie de sessão **HttpOnly, Secure, SameSite=Strict**, assinado (HS256),
  carregando apenas `CONTACT_ID` e o primeiro nome. O CPF nunca entra no cookie.
- Código OTP guardado como HMAC-SHA256, comparado em tempo constante, com TTL,
  limite de tentativas e cooldown de reenvio.
- **Rate limiting duplo:** por IP e por CPF, para impedir varredura.
- **Prevenção de IDOR:** toda consulta a um processo passa por
  `getDealBundle(contactId, dealId)`, que só devolve o negócio quando ele
  pertence ao contato da sessão **e** está na `CATEGORY_ID` configurada.
  "Não existe" e "não é seu" devolvem a mesma resposta 404.
- **Bloqueio de vazamento interno:** descrições de tarefa, BBCode `[USER=...]`,
  IDs de advogados e estagiários, honorários e campos não homologados nunca são
  sequer solicitados ao Bitrix — e os schemas Zod em modo `strict` derrubam a
  resposta se algo escapar. Há teste automatizado para isso.
- Respostas de API com `Cache-Control: no-store`; o service worker não cacheia `/api`.

### Resiliência com o Bitrix24

- `batch` consolida negócio + histórico de estágios + tarefas numa requisição;
- throttling de 2 req/s em fila ordenada;
- retry com exponential backoff e jitter para `QUERY_LIMIT_EXCEEDED`, 429 e 5xx;
- cache de 90 s por contato (ajustável em `BITRIX_CACHE_TTL_SECONDS`).

---

## Regras de negócio implementadas

**Trava da sentença (`15_sentenca`).** Enquanto o campo de contato realizado não
estiver marcado no negócio, o painel exibe estritamente o texto padrão dos 3 dias
úteis. A decisão nunca aparece isolada.

**Prazo superado.** Em dia ou concluído, nada aparece. Superado, exibe-se a
justificativa curta homologada; quando o atraso é interno, também quantos dias
úteis passaram do previsto. A tarefa ativa da "Gestão de prazo" tem precedência
sobre a estimativa padrão da etapa.

**Etapas condicionais** só entram na linha do tempo se ocorreram no histórico
daquele processo ou se são a etapa atual.

**Rito.** `11_citacao`, `14_impugnacao`, `16_recurso` e `20_pagamento` mudam o
prazo exibido conforme Vara Cível ou Juizado Especial.

**Linguagem.** Sem ponto de exclamação, sem "rápido", "fácil" ou "conte com a
gente", sem juridiquês e sem promessa de prazo ou de resultado — tudo verificado
por teste automatizado, inclusive sobre os textos dos componentes de UI.

---

## Testes

```bash
npm test
```

40 testes cobrindo validação de CPF, vínculo `UF_CRM_TASK` no formato `D_{ID}`,
filtro estrito do funil, dias úteis e feriados, cálculo de atraso, trava da
sentença, montagem da linha do tempo, diretrizes de linguagem e o teste de
segurança que garante que nenhuma descrição interna de tarefa chega ao JSON da API.



---

## Demonstração para os gestores (GitHub Pages)

O app completo precisa de servidor. Para os gestores revisarem os textos da
trilha, as fases e a navegação sem esperar deploy, existe uma **build estática
com dados fictícios**, publicada automaticamente no GitHub Pages.

```bash
npm run build:demo        # gera ./out
npx serve out             # conferir localmente
```

A demo nasce do mesmo código: mesma matriz da trilha, mesmas funções de
tradução, mesmos componentes. O que muda é a origem dos dados (a camada de
mock, em tempo de build) e a ausência de sessão — qualquer código de seis
dígitos entra, porque não há servidor nem e-mail.

**Nenhum dado real sai do Bitrix24.** A build estática não tem webhook, não faz
requisição a lugar nenhum e o workflow falha de propósito se encontrar qualquer
URL de webhook dentro de `out/`. Um aviso fixo no topo de toda tela diz que os
dados são fictícios.

Publicação: `.github/workflows/pages.yml` roda a cada push na `main`.

### O que pedir aos gestores

A demo serve para decidir o que ainda está em aberto:

1. Os textos de cada etapa dizem o que o cliente precisa saber, sem juridiquês?
2. O título do caso — parte contrária mais número do processo — funciona?
3. A trava da sentença está no tom certo?
4. Falta alguma etapa na linha do tempo, ou sobra alguma?
5. O card de prazo superado explica o suficiente sem prometer nada?

### Rotas da demo

| Rota | O que mostra |
| --- | --- |
| `/demo` | Tela de acesso, com os três CPFs de exemplo |
| `/demo/1001/processos` | Quatro casos: documentos, prazo superado, alvará |
| `/demo/1002/processos` | Sentença com a trava de contato ativa |
| `/demo/1003/processos` | Custas a pagar e processo arquivado |

As rotas `/demo` também existem na build com servidor. Se não quiser isso em
produção, basta remover `src/app/demo` antes do deploy do app real.

---

## Como publicar na web

O painel **não roda em GitHub Pages**. Pages serve arquivo estático, e aqui
existe servidor: as rotas de API, o webhook do Bitrix24 (que só pode ser
chamado do backend, nunca do navegador), o cookie de sessão assinado e o envio
do código por e-mail. O GitHub entra como repositório e CI; quem executa é
outro lugar.

### Antes de qualquer deploy

**O store precisa ser compartilhado.** Desafio de OTP, rate limiting e cache
vivem em `src/lib/store.ts`. Sem `REDIS_URL`, ficam na memória do processo — e
aí, com mais de uma instância, o código de OTP gerado numa não existe na que
valida, e o login falha de forma intermitente. Com `REDIS_URL` definida, tudo
passa ao Redis e o problema some.

Resumindo: **instância única** pode rodar sem Redis; **Vercel serverless ou
réplicas** exigem Redis.

### Opção A — VPS com Docker (recomendada)

Mantém CPF e dados de processo na infraestrutura do escritório, e aproveita um
Redis que já exista na máquina.

```bash
cp .env.example .env            # preencha webhook, SESSION_SECRET e SMTP
openssl rand -base64 48         # gere o SESSION_SECRET
docker compose up -d --build
```

Em VPS que já roda Redis, aponte `REDIS_URL` para ele, use um `REDIS_PREFIX`
próprio para não colidir com as outras chaves e remova o serviço `redis` do
`docker-compose.yml`. Depois é só pôr o domínio e o certificado na frente
(Traefik, Nginx ou o proxy do EasyPanel).

### Opção B — Vercel

O caminho mais rápido para um link de teste: importar o repositório do GitHub e
preencher as variáveis de ambiente. Duas ressalvas:

- `REDIS_URL` é **obrigatória** (Upstash, Vercel KV ou o Redis do escritório
  exposto com TLS). Sem ela o login fica intermitente.
- O webhook do Bitrix24 passa a sair dos IPs da Vercel. Se o portal tiver
  restrição por IP, some os ranges deles à lista.

### Variáveis de ambiente em produção

| Variável | Observação |
| --- | --- |
| `BITRIX24_WEBHOOK_URL` | Webhook de entrada do portal. Nunca commitar, nunca prefixar com `NEXT_PUBLIC_` |
| `USE_BITRIX_MOCK` | `false` em produção |
| `SESSION_SECRET` | `openssl rand -base64 48`, mínimo 32 caracteres |
| `REDIS_URL` | Obrigatória com mais de uma instância |
| `OTP_PROVIDER` | `email` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | Remetente no domínio da Engel, com SPF e DKIM, senão o código cai em spam |

O `.env.local` está no `.gitignore` e deve continuar assim: o webhook dá acesso
de leitura e escrita ao CRM inteiro.

### Checklist antes de abrir para cliente de verdade

1. Domínio próprio com HTTPS — o cookie de sessão é `Secure` e não viaja em HTTP.
2. `USE_BITRIX_MOCK=false` e os três campos pendentes criados no Bitrix.
3. SMTP com SPF e DKIM configurados no domínio da Engel.
4. Redis, se houver mais de uma instância.
5. Testar o fluxo com um CPF real de cliente antes de divulgar.
6. Conferir o de-para dos estágios com quem opera o funil.

### CI

`.github/workflows/ci.yml` roda checagem de tipos, os testes e o build a cada
push e pull request. É o que impede que uma mudança quebre a sanitização ou as
diretrizes de linguagem sem ninguém perceber.

---

## Identidade visual

Extraída do Brandbook Engel Advogados, versão 01.2026:

| | |
| --- | --- |
| Primárias | `#050C19` `#0C1528` `#0858AF` `#EFEFEF` |
| Secundárias | `#101C33` `#162742` `#4343FF` (uso digital) |
| Títulos | Behind The Nineties → alternativa Google Fonts: Cormorant Garamond |
| Texto | Inter |

O símbolo (três arcos + círculo) está em `src/components/EngelLogo.tsx` como
vetor recuperado diretamente do PDF do brandbook, e também em
`public/icons/symbol.svg` para os ícones do PWA.

---

## Decisões da Engel já aplicadas

| | |
| --- | --- |
| Custas | 15 dias **corridos** — `estimateInCalendarDays` |
| Notificação à empresa | "Conforme o tipo de caso", sem número |
| Rito | Lido do número do processo e da situação das custas |
| OTP | **E-mail**, via SMTP (`EmailOtpProvider`) |
| Título do caso | Parte contrária + número do processo, com o nome normalizado |

## Pendências — três campos a criar no Bitrix

O painel funciona sem eles, com comportamento seguro. Criando-os, três coisas
melhoram:

1. **Contato pós-sentença realizado** (booleano, negócio 307).
   Hoje a trava da sentença nunca abre: o cliente sempre vê o texto padrão dos
   3 dias úteis. Com o campo, o texto passa a confirmar que o advogado já
   explicou a decisão. Mapear em `BITRIX24_FIELD_SENTENCE_CONTACT`.

2. **Justificativa do atraso, homologada para o cliente** (texto, negócio 307).
   Hoje, quando o prazo é superado, o card mostra um texto neutro. Com o campo,
   mostra a justificativa real escrita pela equipe.
   Mapear em `BITRIX24_FIELD_DELAY_REASON`.

3. **Responsabilidade do atraso** (lista: interno / externo).
   Só quando o atraso é interno o painel informa quantos dias úteis passaram do
   previsto — é o que a regra pede, e sem o campo essa contagem fica oculta.
   Mapear em `BITRIX24_FIELD_DELAY_OWNER`.

Ainda em aberto: confirmar o de-para de alguns estágios do 307 —
"Liminar" hoje cai em "Análise inicial do juiz", "Aguardando arquivamento" cai
em "Repasse ao cliente", e "Atendimento aut. com IA" ficou fora da trilha de
propósito, mantendo a última etapa conhecida enquanto o negócio passa por ele.
