/**
 * DESCOBERTA READ-ONLY DO BITRIX24 — Engel Advogados
 * ---------------------------------------------------------------------------
 * Este script NÃO escreve nada. Ele só chama métodos de leitura: `*.fields`,
 * `*.list`, `*.get`. Qualquer método `add`, `update` ou `delete` é bloqueado
 * por uma trava explícita antes da requisição sair.
 *
 * Uso:
 *   1. preencha BITRIX24_WEBHOOK_URL no .env.local
 *   2. npm run bitrix:discovery
 *   3. o relatório sai no console e em discovery-report.json
 *
 * Dados pessoais são mascarados em todo o log.
 */

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const WEBHOOK = (process.env.BITRIX24_WEBHOOK_URL ?? '').trim();
const CATEGORY_ID = Number(process.env.BITRIX24_DEAL_CATEGORY_ID ?? 307);
const DEADLINE_GROUP_NAME = 'Gestão de prazo';

/** Trava: só estes verbos podem sair daqui. */
const READ_ONLY_SUFFIXES = ['.fields', '.list', '.get', '.getFields', '.stage.list'];
const FORBIDDEN = ['add', 'update', 'delete', 'set', 'import', 'register', 'unregister'];

function assertReadOnly(method: string): void {
  const tail = method.split('.').pop() ?? '';
  if (FORBIDDEN.some((verb) => tail.toLowerCase().startsWith(verb))) {
    throw new Error(`BLOQUEADO: ${method} não é um método de leitura.`);
  }
  if (!READ_ONLY_SUFFIXES.some((suffix) => method.endsWith(suffix)) && method !== 'sonet_group.get') {
    throw new Error(`BLOQUEADO: ${method} não está na lista de métodos permitidos.`);
  }
}

function mask(value: unknown): string {
  const s = String(value ?? '');
  if (!s) return '';
  if (s.length <= 4) return '*'.repeat(s.length);
  return `${s.slice(0, 2)}${'*'.repeat(s.length - 4)}${s.slice(-2)}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
  assertReadOnly(method);
  const base = WEBHOOK.endsWith('/') ? WEBHOOK : `${WEBHOOK}/`;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    await sleep(500); // teto de 2 req/s
    const response = await fetch(`${base}${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (response.status === 503 || response.status === 429) {
      await sleep(500 * 2 ** attempt);
      continue;
    }

    const payload = (await response.json()) as { result?: T; error_description?: string; error?: string };
    if (payload.error) throw new Error(`${method}: ${payload.error_description ?? payload.error}`);
    return payload.result as T;
  }

  throw new Error(`${method}: limite de tentativas excedido.`);
}

interface FieldInfo {
  type?: string;
  title?: string;
  listLabel?: string;
  formLabel?: string;
  isRequired?: boolean;
  items?: Array<{ ID: string; VALUE: string }>;
}

function describeFields(fields: Record<string, FieldInfo>, matcher: RegExp): Array<Record<string, unknown>> {
  return Object.entries(fields)
    .filter(([key]) => key.startsWith('UF_CRM_'))
    .map(([key, info]) => ({
      field: key,
      type: info.type,
      label: info.formLabel ?? info.listLabel ?? info.title ?? '',
      options: info.items?.map((i) => i.VALUE).slice(0, 12),
    }))
    .filter((f) => matcher.test(String(f.label)) || matcher.test(f.field));
}

async function main(): Promise<void> {
  if (!WEBHOOK) {
    console.error('BITRIX24_WEBHOOK_URL não configurada. Preencha o .env.local e rode de novo.');
    process.exit(1);
  }

  console.log('Descoberta read-only iniciada. Nenhum dado será alterado.\n');

  const report: Record<string, unknown> = { geradoEm: new Date().toISOString(), categoryId: CATEGORY_ID };

  /* 1 — campo de CPF no contato */
  console.log('1/5  crm.contact.fields — procurando o campo de CPF');
  const contactFields = await call<Record<string, FieldInfo>>('crm.contact.fields');
  const cpfCandidates = describeFields(contactFields, /cpf|documento|cadastro de pessoa/i);
  report.cpfCandidates = cpfCandidates;
  console.table(cpfCandidates);

  /* 2 — estágios do funil */
  console.log(`\n2/5  crm.dealcategory.stage.list — estágios do funil ${CATEGORY_ID}`);
  let stages: Array<{ STATUS_ID: string; NAME: string; SORT?: string }> = [];
  try {
    stages = await call('crm.dealcategory.stage.list', { id: CATEGORY_ID });
  } catch {
    stages = await call('crm.status.list', { filter: { ENTITY_ID: `DEAL_STAGE_${CATEGORY_ID}` } });
  }
  const stageRows = stages.map((s) => ({ stageId: s.STATUS_ID, nome: s.NAME, ordem: s.SORT }));
  report.stages = stageRows;
  console.table(stageRows);

  /* 3 — campos do negócio */
  console.log('\n3/5  crm.deal.fields — campos customizados do negócio');
  const dealFields = await call<Record<string, FieldInfo>>('crm.deal.fields');
  const dealCandidates = describeFields(
    dealFields,
    /autos|processo|movimenta|rito|emenda|audi|custas|atraso|justificativa|sentença|sentenca|liberac|documento|prazo|vara|juizado/i,
  );
  report.dealFieldCandidates = dealCandidates;
  report.allDealUserFields = Object.keys(dealFields).filter((k) => k.startsWith('UF_CRM_')).length;
  console.table(dealCandidates);

  /* 4 — grupo de trabalho */
  console.log(`\n4/5  sonet_group.get — grupo "${DEADLINE_GROUP_NAME}"`);
  const groups = await call<Array<{ ID: string; NAME: string }>>('sonet_group.get', {
    FILTER: { '%NAME': DEADLINE_GROUP_NAME },
    SELECT: ['ID', 'NAME'],
  });
  const groupRows = groups.map((g) => ({ groupId: g.ID, nome: g.NAME }));
  report.deadlineGroups = groupRows;
  console.table(groupRows);

  const groupId = groups[0]?.ID;

  /* 5 — amostra de tarefas */
  if (groupId) {
    console.log(`\n5/5  tasks.task.getFields + amostra do grupo ${groupId}`);
    const taskFields = await call<{ fields: Record<string, FieldInfo> }>('tasks.task.getFields');
    report.taskFieldKeys = Object.keys(taskFields?.fields ?? {});

    const sample = await call<{ tasks: Array<Record<string, unknown>> }>('tasks.task.list', {
      filter: { GROUP_ID: groupId },
      select: ['ID', 'TITLE', 'STATUS', 'DEADLINE', 'CREATED_DATE', 'CLOSED_DATE', 'GROUP_ID', 'UF_CRM_TASK'],
      start: 0,
    });

    const rows = (sample?.tasks ?? []).slice(0, 10).map((t) => ({
      id: t.id ?? t.ID,
      titulo: mask(t.title ?? t.TITLE),
      status: t.status ?? t.STATUS,
      deadline: t.deadline ?? t.DEADLINE,
      vinculo: JSON.stringify(t.ufCrmTask ?? t.UF_CRM_TASK ?? []),
    }));
    report.taskSample = rows;
    console.table(rows);
  } else {
    console.log('\n5/5  grupo não encontrado. Confira o nome exato do grupo de trabalho.');
  }

  const out = resolve(process.cwd(), 'discovery-report.json');
  writeFileSync(out, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`\nRelatório salvo em ${out}`);
  console.log('Use os valores encontrados para preencher src/config/bitrix-fields.ts e o .env.local.');
}

main().catch((error) => {
  console.error('\nFalha na descoberta:', error instanceof Error ? error.message : error);
  process.exit(1);
});
