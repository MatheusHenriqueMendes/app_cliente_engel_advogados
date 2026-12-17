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
dígitos, como acontece na base real. As chaves de acesso do modo mock são
`HJKM-4T9-PQR`, `XBNC-78V-WYD` e `QRTU-346-FGH`, na ordem da tabela acima.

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
    access-key.ts         Formato e normalização da chave (também no cliente)
    access-key.server.ts  Geração e comparação em tempo constante
    session.ts            JWT HS256 em cookie HttpOnly/Secure/SameSite=Strict
    business-days.ts      Dias úteis, feriados nacionais fixos e móveis
    rate-limit.ts         Janela deslizante por IP e por CPF
    cache.ts              TTL em memória, com colapso de chamadas concorrentes
  app/
    acesso/               Tela 1 — CPF e chave de acesso
    processos/            Tela 2 — visão horizontal dos processos
    processos/[id]/       Tela 3 — íntegra do processo
    api/                  Rotas de autenticação e de processos
scripts/bitrix-discovery.ts
```

### Segurança

- **CPF sozinho não abre nada.** O fluxo é CPF + chave de acesso → sessão. CPF
  no Brasil não é segredo, então a chave é o fator que de fato protege.
- Cookie de sessão **HttpOnly, Secure, SameSite=Strict**, assinado (HS256),
  carregando apenas `CONTACT_ID` e o primeiro nome. O CPF nunca entra no cookie.
- Chave comparada em **tempo constante**, para o tempo de resposta não revelar
  quantos caracteres iniciais estão certos.
- **Bloqueio por tentativas:** 5 por CPF a cada 15 minutos e 20 por IP a cada
  10 minutos. O limite por CPF é o que importa: ele sobrevive à troca de IP.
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

## Acesso do cliente: CPF e chave

O cliente entra com o CPF e uma **chave de acesso** gerada pelo escritório. Não
há código por e-mail: o fluxo de OTP foi removido, e com ele a dependência de
SMTP.

A chave também é o combinado antigolpe. Quem liga em nome da Engel **pede** a
chave; nunca a diz. Dizer a chave em voz alta a queima nos dois papéis: deixa
de provar quem é o cliente e deixa de provar quem é a Engel. O texto na tela de
acesso diz isso ao cliente.

### Formato

Dez caracteres num alfabeto sem ambiguidade — sem `0/O`, `1/I/L`, `5/S`, `2/Z` —
exibidos como `ABCD-123-EFG`. Cerca de 47 bits. A conferência ignora caixa,
hífen e espaço, porque cobrar exatidão disso só geraria chamado no suporte.

### Onde a chave mora

Num campo do **contato** no Bitrix24, em texto legível. Foi decisão da Engel,
para que a equipe possa informá-la ao cliente e a Sofia possa reenviar a mesma
chave.

O custo dessa escolha está registrado aqui: **a chave é visível a todo usuário
do portal e a qualquer integração que use o webhook**. As defesas que compensam
isso são:

- bloqueio de **5 tentativas por CPF a cada 15 minutos**, que continua valendo
  mesmo se o atacante trocar de IP;
- limite adicional de 20 tentativas por IP a cada 10 minutos;
- comparação em **tempo constante**, para o tempo de resposta não revelar
  quantos caracteres iniciais estão certos;
- resposta idêntica para CPF inexistente, chave errada e cadastro sem chave,
  para o painel não virar uma lista de quem é cliente da Engel.

Se um dia quiserem fechar essa exposição, basta guardar o hash em vez da chave:
aí ninguém lê a chave, e "reenviar" passa a ser "gerar outra".

### Gerar as chaves

```bash
B24_WEBHOOK=... npx tsx scripts/gerar-chaves.ts piloto-painel-clientes.csv
```

O script **não escreve no Bitrix24**. Ele lê os contatos e produz
`chaves-de-acesso.csv` para a equipe importar. Escrita no portal exige
autorização do responsável, e uma importação conferida à mão é mais segura do
que um laço de `update` correndo sobre a base de clientes.

Trate o arquivo gerado como lista de senhas.

---

## Como publicar na web

O painel não roda em GitHub Pages: há servidor por trás das rotas de API, do
webhook do Bitrix24 e do cookie de sessão. O Pages continua servindo só a
demonstração estática.

### Antes de qualquer deploy

1. **Criar o campo da chave** no contato do Bitrix24 e apontá-lo em
   `BITRIX24_CONTACT_ACCESS_KEY_FIELD`.
2. **Gerar e importar as chaves** dos clientes do piloto.
3. **Store compartilhado.** Com mais de uma instância, `REDIS_URL` é
   obrigatória: o bloqueio por tentativas precisa ser visto por todas elas,
   senão um atacante ganha 5 tentativas por instância.
4. **Vulnerabilidade do Next.** `npm audit` aponta um DoS em Server Components
   que só é corrigido no Next 16. Decidir a migração antes de abrir para
   cliente real.

### Publicar em engeladvogados.com.br/appcliente

O caminho precisa de duas peças: o app rodando em algum lugar, e o servidor que
responde por `engeladvogados.com.br` repassando `/appcliente` para ele.

**1. O app, na VPS**

```bash
cp .env.example .env            # webhook, SESSION_SECRET, campo da chave
openssl rand -base64 48         # gere o SESSION_SECRET
docker compose up -d --build
```

O `APP_BASE_PATH=/appcliente` já vem no `.env.example` e **é usado em tempo de
build**: o Next embute o caminho nos assets e nas rotas, então não dá para
decidir isso só na execução. Trocar o caminho exige rebuild.

Na VPS que já roda Redis, aponte `REDIS_URL` para ele, use um `REDIS_PREFIX`
próprio e remova o serviço `redis` do `docker-compose.yml`.

**2. O proxy reverso**

Depende de quem serve o site hoje. Com Nginx no mesmo servidor:

```nginx
location /appcliente/ {
    proxy_pass http://127.0.0.1:3000/appcliente/;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    # Sem este cabeçalho, o rate limiting enxerga todos os clientes
    # como um IP só — o do proxy.
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Com Traefik ou com o proxy do EasyPanel, o equivalente é uma regra de
`PathPrefix(/appcliente)` apontando para o contêiner.

Se o site estiver numa plataforma gerenciada que não permita proxy por
caminho, o caminho `/appcliente` não é possível, e a saída é o subdomínio
`appcliente.engeladvogados.com.br` — um registro DNS e certificado
automático, sem encostar no site atual.

**3. Conferir depois de subir**

- `https://engeladvogados.com.br/appcliente` abre a tela de acesso
- entrar com um CPF e a chave de um cliente do piloto
- o cookie de sessão vem `Secure` (só funciona em HTTPS)
- o rate limiting conta por cliente, e não por proxy: cinco tentativas erradas
  seguidas com o mesmo CPF devem devolver 429

### Variáveis de ambiente em produção

| Variável | Observação |
| --- | --- |
| `BITRIX24_WEBHOOK_URL` | Webhook de entrada. Nunca commitar, nunca prefixar com `NEXT_PUBLIC_` |
| `USE_BITRIX_MOCK` | `false` em produção |
| `BITRIX24_CONTACT_ACCESS_KEY_FIELD` | Campo do contato com a chave |
| `APP_BASE_PATH` | `/appcliente`. Usado em tempo de build |
| `SESSION_SECRET` | `openssl rand -base64 48`, mínimo 32 caracteres |
| `REDIS_URL` | Obrigatória com mais de uma instância |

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
| Acesso | **CPF + chave de acesso**, sem código por e-mail |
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
