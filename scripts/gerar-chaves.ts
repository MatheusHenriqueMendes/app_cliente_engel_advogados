/**
 * GERAÇÃO DAS CHAVES DE ACESSO
 * ---------------------------------------------------------------------------
 * Lê contatos do Bitrix24 e gera uma chave para cada um.
 *
 * ESTE SCRIPT NÃO ESCREVE NO BITRIX24. Ele só lê e produz um CSV para a equipe
 * importar. Escrita no portal exige autorização explícita do responsável, e
 * uma importação conferida à mão é mais segura do que um laço de `update`
 * rodando sobre a base de clientes.
 *
 * Uso:
 *   B24_WEBHOOK=... npx tsx scripts/gerar-chaves.ts contatos.csv
 *
 * O CSV de entrada precisa de uma coluna "ID do contato" (o próprio arquivo do
 * piloto serve). Sem argumento, gera para todos os contatos com CPF nos funis
 * do cliente.
 *
 * A saída traz ID, nome, CPF e a chave. Trate esse arquivo como lista de
 * senhas: ele não deve ir para o repositório nem para conversa.
 */

import { readFileSync, writeFileSync } from 'node:fs';

import { formatarChave } from '../src/lib/access-key';
import { gerarChave } from '../src/lib/access-key.server';

const WEBHOOK = (process.env.B24_WEBHOOK ?? process.env.BITRIX24_WEBHOOK_URL ?? '').trim();
const CPF_FIELD = process.env.BITRIX24_CONTACT_CPF_FIELD ?? 'UF_CRM_1593099636001';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ler<T>(metodo: string, params: Record<string, unknown>): Promise<T> {
  const fim = metodo.split('.').pop() ?? '';
  if (!['get', 'list', 'fields'].includes(fim)) {
    throw new Error(`BLOQUEADO: ${metodo} não é leitura. Este script não escreve no portal.`);
  }
  await sleep(520); // teto de 2 req/s
  const base = WEBHOOK.endsWith('/') ? WEBHOOK : `${WEBHOOK}/`;
  let resposta: Response;
  try {
    resposta = await fetch(`${base}${metodo}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    // A exceção carregaria a URL do webhook; não deixe vazar para o log.
    throw new Error(`Falha de rede em ${metodo}.`);
  }
  const payload = (await resposta.json()) as { result?: T; error?: string };
  if (payload.error) throw new Error(`${metodo}: ${payload.error}`);
  return payload.result as T;
}

function idsDoCsv(caminho: string): string[] {
  const linhas = readFileSync(caminho, 'utf-8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const cabecalho = linhas[0]!.split(';').map((c) => c.replace(/^"|"$/g, '').trim());
  const coluna = cabecalho.findIndex((c) => /id do contato/i.test(c));
  if (coluna < 0) throw new Error('O CSV precisa de uma coluna "ID do contato".');
  return linhas
    .slice(1)
    .filter(Boolean)
    .map((l) => l.split(';')[coluna]!.replace(/^"|"$/g, '').trim())
    .filter(Boolean);
}

async function main(): Promise<void> {
  if (!WEBHOOK) throw new Error('B24_WEBHOOK não definido.');

  const arquivo = process.argv[2];
  const ids = arquivo ? idsDoCsv(arquivo) : [];
  if (ids.length === 0) {
    throw new Error('Informe o CSV com os contatos: npx tsx scripts/gerar-chaves.ts lista.csv');
  }

  const contatos: Array<Record<string, unknown>> = [];
  for (let i = 0; i < ids.length; i += 50) {
    const lote = await ler<Array<Record<string, unknown>>>('crm.contact.list', {
      filter: { ID: ids.slice(i, i + 50) },
      select: ['ID', 'NAME', 'LAST_NAME', CPF_FIELD],
    });
    contatos.push(...lote);
  }

  const linhas = contatos.map((c) => {
    const nome = [c.NAME, c.LAST_NAME].filter(Boolean).join(' ').trim();
    return {
      id: String(c.ID),
      nome,
      cpf: String(c[CPF_FIELD] ?? ''),
      chave: formatarChave(gerarChave()),
    };
  });

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv =
    '\uFEFF' +
    ['ID do contato;Nome;CPF;Chave de acesso']
      .concat(linhas.map((l) => [l.id, l.nome, l.cpf, l.chave].map(esc).join(';')))
      .join('\n');

  const saida = 'chaves-de-acesso.csv';
  writeFileSync(saida, csv, 'utf-8');

  console.log(`${linhas.length} chaves geradas em ${saida}`);
  console.log('Importe a coluna "Chave de acesso" no campo do contato no Bitrix24.');
  console.log('Trate o arquivo como lista de senhas: ele não vai para o repositório.');
}

main().catch((erro) => {
  console.error('Falha:', erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
