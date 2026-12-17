/**
 * Implementação real sobre a REST do Bitrix24.
 *
 * Toda a leitura de um cliente cabe em poucas requisições: um `batch` traz o
 * negócio, o histórico de estágios e as tarefas de "Gestão de prazo" de uma vez.
 * O resultado fica em cache por sessão, com TTL curto.
 */

import {
  CLIENT_CATEGORY_IDS,
  CONTACT_ACCESS_KEY_FIELD,
  CONTACT_CPF_FIELD,
  DEADLINE_GROUP_ID,
  DEADLINE_GROUP_NAME,
  HIDDEN_STAGES,
  TASK_DEAL_PREFIX,
  selectableDealFields,
} from '@/config/bitrix-fields';
import { cached } from '@/lib/cache';
import { cpfSearchVariants } from '@/lib/cpf';
import { getBitrixClient, type BitrixClient } from './client';
import type { BitrixRepository } from './repository';
import type { RawContact, RawDeal, RawDealBundle, RawStageHistoryEntry, RawTask } from './types';

const CACHE_TTL = Number(process.env.BITRIX_CACHE_TTL_SECONDS ?? 90);

const DEAL_SELECT = [
  'ID',
  'TITLE',
  'CATEGORY_ID',
  'STAGE_ID',
  'CONTACT_ID',
  'DATE_CREATE',
  'DATE_MODIFY',
  'CLOSED',
];

/**
 * Campos pedidos nas tarefas. `UF_CRM_TASK` precisa ser declarado
 * explicitamente, senão o Bitrix não o devolve. `DESCRIPTION` fica de fora de
 * propósito: o que não é buscado não pode vazar.
 */
const TASK_SELECT = [
  'ID',
  'TITLE',
  'STATUS',
  'DEADLINE',
  'CREATED_DATE',
  'CLOSED_DATE',
  'GROUP_ID',
  'UF_CRM_TASK',
];

interface SonetGroup {
  ID: string;
  NAME: string;
}

export class RestBitrixRepository implements BitrixRepository {
  readonly mode = 'rest' as const;

  constructor(private readonly client: BitrixClient = getBitrixClient()) {}

  /** GROUP_ID do grupo "Gestão de prazos". Confirmado: 551. */
  private async deadlineGroupId(): Promise<string | null> {
    const fromEnv = DEADLINE_GROUP_ID;
    if (fromEnv) return fromEnv;

    return cached('sonet:deadline-group', 3600, async () => {
      const groups = await this.client.call<SonetGroup[]>('sonet_group.get', {
        FILTER: { '%NAME': DEADLINE_GROUP_NAME },
        SELECT: ['ID', 'NAME'],
      });
      const exact = groups?.find(
        (g) => g.NAME?.trim().toLowerCase() === DEADLINE_GROUP_NAME.toLowerCase(),
      );
      return (exact ?? groups?.[0])?.ID ?? null;
    });
  }

  async findContactByCpf(cpf: string): Promise<RawContact | null> {
    const variants = cpfSearchVariants(cpf);
    if (variants.length === 0 || !CONTACT_CPF_FIELD) return null;

    // Uma requisição só cobre as duas grafias do CPF.
    const commands: Record<string, { method: string; params: Record<string, unknown> }> = {};
    variants.forEach((variant, index) => {
      commands[`v${index}`] = {
        method: 'crm.contact.list',
        params: {
          filter: { [CONTACT_CPF_FIELD]: variant },
          select: [
            'ID',
            'NAME',
            'LAST_NAME',
            'PHONE',
            'EMAIL',
            CONTACT_CPF_FIELD,
            CONTACT_ACCESS_KEY_FIELD,
          ],
          start: 0,
        },
      };
    });

    const result = await this.client.batch<Record<string, RawContact[]>>(commands);
    for (const key of Object.keys(commands)) {
      const hit = result[key]?.[0];
      if (hit) return hit;
    }
    return null;
  }

  async listDealBundlesForContact(contactId: string): Promise<RawDealBundle[]> {
    return cached(`deals:${contactId}`, CACHE_TTL, async () => {
      // Um único filtro cobre os dois funis da jornada do cliente.
      const deals = await this.client.call<RawDeal[]>('crm.deal.list', {
        filter: { CONTACT_ID: contactId, CATEGORY_ID: [...CLIENT_CATEGORY_IDS] },
        select: [...DEAL_SELECT, ...selectableDealFields()],
        order: { DATE_MODIFY: 'DESC' },
      });

      // Desistência, reajuizamento e distrato não viram caso no painel.
      const visiveis = (deals ?? []).filter((d) => !HIDDEN_STAGES.has(d.STAGE_ID));
      if (!visiveis.length) return [];
      return this.hydrate(visiveis);
    });
  }

  async getDealBundle(contactId: string, dealId: string): Promise<RawDealBundle | null> {
    const bundles = await this.listDealBundlesForContact(contactId);
    // A verificação de propriedade acontece aqui: só retorna o que já veio
    // filtrado por CONTACT_ID e CATEGORY_ID na consulta acima.
    return bundles.find((b) => b.deal.ID === dealId) ?? null;
  }

  /** Histórico de estágios e tarefas de todos os negócios, num batch só. */
  private async hydrate(deals: RawDeal[]): Promise<RawDealBundle[]> {
    const groupId = await this.deadlineGroupId();
    const commands: Record<string, { method: string; params: Record<string, unknown> }> = {};

    for (const deal of deals) {
      commands[`hist_${deal.ID}`] = {
        method: 'crm.stagehistory.list',
        params: {
          entityTypeId: 2,
          // Sem filtro de funil: o histórico precisa trazer a passagem pelos
          // dois funis quando ela existir.
          filter: { OWNER_ID: deal.ID },
          order: { CREATED_TIME: 'ASC' },
          select: ['ID', 'TYPE_ID', 'OWNER_ID', 'CREATED_TIME', 'CATEGORY_ID', 'STAGE_SEMANTIC_ID', 'STAGE_ID'],
        },
      };

      const taskFilter: Record<string, unknown> = {
        UF_CRM_TASK: `${TASK_DEAL_PREFIX}${deal.ID}`,
      };
      if (groupId) taskFilter.GROUP_ID = groupId;

      commands[`task_${deal.ID}`] = {
        method: 'tasks.task.list',
        params: { filter: taskFilter, select: TASK_SELECT, start: 0 },
      };
    }

    const result = await this.client.batch<Record<string, unknown>>(commands);

    return deals.map((deal) => {
      const history = (result[`hist_${deal.ID}`] as { items?: RawStageHistoryEntry[] } | RawStageHistoryEntry[] | undefined);
      const stageHistory = Array.isArray(history) ? history : (history?.items ?? []);

      const taskPayload = result[`task_${deal.ID}`] as { tasks?: Array<Record<string, unknown>> } | undefined;
      const tasks = (taskPayload?.tasks ?? []).map(normalizeTask).filter((t): t is RawTask => t !== null);

      return { deal, stageHistory, tasks };
    });
  }
}

/** Converte a tarefa do formato camelCase do tasks.task.list para o tipo interno. */
function normalizeTask(raw: Record<string, unknown>): RawTask | null {
  const id = String(raw.id ?? raw.ID ?? '');
  if (!id) return null;

  const link = raw.ufCrmTask ?? raw.UF_CRM_TASK;
  const ufCrmTask = Array.isArray(link) ? link.map(String) : link ? [String(link)] : [];

  return {
    id,
    title: String(raw.title ?? raw.TITLE ?? ''),
    status: String(raw.status ?? raw.STATUS ?? '2') as RawTask['status'],
    deadline: (raw.deadline ?? raw.DEADLINE ?? null) as string | null,
    createdDate: (raw.createdDate ?? raw.CREATED_DATE ?? null) as string | null,
    closedDate: (raw.closedDate ?? raw.CLOSED_DATE ?? null) as string | null,
    groupId: String(raw.groupId ?? raw.GROUP_ID ?? ''),
    ufCrmTask,
    // DESCRIPTION nunca é solicitada; se vier, é descartada aqui.
  };
}
