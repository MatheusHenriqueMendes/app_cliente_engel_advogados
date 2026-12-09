/**
 * Tipos crus do Bitrix24. Nada daqui atravessa a fronteira do backend:
 * tudo passa por `toClientProcess` antes de virar resposta de API.
 */

export interface RawContact {
  ID: string;
  NAME?: string;
  LAST_NAME?: string;
  PHONE?: Array<{ VALUE: string; VALUE_TYPE?: string }>;
  EMAIL?: Array<{ VALUE: string; VALUE_TYPE?: string }>;
  [key: string]: unknown;
}

export interface RawDeal {
  ID: string;
  TITLE: string;
  CATEGORY_ID: string;
  STAGE_ID: string;
  CONTACT_ID?: string;
  DATE_CREATE?: string;
  DATE_MODIFY?: string;
  CLOSED?: 'Y' | 'N';
  [key: string]: unknown;
}

export interface RawStageHistoryEntry {
  ID: string;
  TYPE_ID: string;
  OWNER_ID: string;
  CREATED_TIME: string;
  CATEGORY_ID: string;
  STAGE_SEMANTIC_ID: string;
  STAGE_ID: string;
}

export type RawTaskStatus = '1' | '2' | '3' | '4' | '5' | '6' | '7';

export interface RawTask {
  id: string;
  title: string;
  status: RawTaskStatus;
  deadline: string | null;
  createdDate: string | null;
  closedDate: string | null;
  groupId: string;
  ufCrmTask?: string[];
  /**
   * Descrição interna da tarefa. Presente no tipo para documentar que ela
   * EXISTE no Bitrix e é deliberadamente descartada na sanitização.
   */
  description?: string;
}

export interface RawDealBundle {
  deal: RawDeal;
  stageHistory: RawStageHistoryEntry[];
  tasks: RawTask[];
}

/** Status do Bitrix que significam "tarefa encerrada". */
export const CLOSED_TASK_STATUSES: ReadonlySet<RawTaskStatus> = new Set(['5', '7']);
