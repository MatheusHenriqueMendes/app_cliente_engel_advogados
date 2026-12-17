/**
 * Camada de dados simulada, espelhando o portal real da Engel.
 *
 * Desde a descoberta de 02/12/2026, os estágios, os campos `UF_CRM_*` e o
 * formato dos títulos aqui são os do portal engeladvogados — inclusive o CPF
 * gravado ora com pontuação, ora só com dígitos, como acontece na base real.
 *
 * As tarefas trazem `description` e títulos técnicos de propósito: é assim que
 * os testes comprovam que a sanitização não deixa nada vazar.
 *
 * Cenários:
 *   1. Fase 1, funil 191, aguardando documentos do cliente.
 *   2. Fase 2, funil 191, custas a pagar (15 dias corridos).
 *   3. Fase 3, funil 307, defesa/audiência com prazo superado (atraso interno).
 *   4. Fase 4, funil 307, sentença com a trava de contato ativa.
 *   5. Fase 5, funil 307, alvará solicitado.
 *   6. Fase 5, funil 307, arquivado.
 *   7. Estágio operacional "Atendimento aut. com IA", que não é etapa da
 *      trilha: o painel precisa manter a última etapa conhecida.
 */

import { onlyDigits } from '@/lib/cpf';
import { DEAL_CATEGORY_ID, ONBOARDING_CATEGORY_ID } from '@/config/bitrix-fields';
import type { BitrixRepository } from './repository';
import type { RawContact, RawDeal, RawDealBundle, RawStageHistoryEntry, RawTask } from './types';

/** Campos reais do portal. */
const CPF_FIELD = 'UF_CRM_1593099636001';
const CHAVE_FIELD = 'UF_CRM_CHAVE_PAINEL';
const F_CASE = 'UF_CRM_1598022938108';
const F_REU = 'UF_CRM_1598022884029';
const F_HEARING = 'UF_CRM_1670959674051';
const F_FEES_LINK = 'UF_CRM_1653309108252';
const F_FEES_STATUS = 'UF_CRM_1660304407146';
const F_DOCS = 'UF_CRM_1715979075307';
const F_TRIBUNAL = 'UF_CRM_1706137913874';

const GROUP = '551';

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}
function daysAhead(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

interface MockDeal extends RawDeal {
  __history: Array<{ stage: string; at: string; category: number }>;
  __tasks: RawTask[];
}

const CONTACTS: RawContact[] = [
  {
    ID: '1001',
    NAME: 'Mariana',
    LAST_NAME: 'Prado Vasconcelos',
    PHONE: [{ VALUE: '+5541991234567', VALUE_TYPE: 'MOBILE' }],
    EMAIL: [{ VALUE: 'mariana.prado@exemplo.com.br', VALUE_TYPE: 'HOME' }],
    // Com pontuação, como boa parte da base real.
    [CPF_FIELD]: '529.982.247-25',
    [CHAVE_FIELD]: 'HJKM-4T9-PQR',
  },
  {
    ID: '1002',
    NAME: 'Rafael',
    LAST_NAME: 'Monteiro Lins',
    PHONE: [{ VALUE: '+5541988887766', VALUE_TYPE: 'MOBILE' }],
    EMAIL: [{ VALUE: 'rafael.lins@exemplo.com.br', VALUE_TYPE: 'WORK' }],
    // Só dígitos, como o restante da base real.
    [CPF_FIELD]: '11144477735',
    [CHAVE_FIELD]: 'XBNC-78V-WYD',
  },
  {
    ID: '1003',
    NAME: 'Helena',
    LAST_NAME: 'Duarte Camargo',
    PHONE: [{ VALUE: '+5541997654321', VALUE_TYPE: 'MOBILE' }],
    EMAIL: [{ VALUE: 'helena.camargo@exemplo.com.br', VALUE_TYPE: 'HOME' }],
    [CPF_FIELD]: '390.533.447-05',
    [CHAVE_FIELD]: 'QRTU-346-FGH',
  },
];

const J = DEAL_CATEGORY_ID; // 307
const O = ONBOARDING_CATEGORY_ID; // 191

const DEALS: MockDeal[] = [
  /* ─── 1. Fase 1 — funil 191, aguardando documentos ────────────────────── */
  {
    ID: '5001',
    TITLE: `[1.2] CS - Onboarding - ID: 5001`,
    CATEGORY_ID: String(O),
    STAGE_ID: 'C191:7',
    CONTACT_ID: '1001',
    DATE_CREATE: daysAgo(9),
    DATE_MODIFY: daysAgo(2),
    CLOSED: 'N',
    [F_REU]: 'TELEFONIA BRASIL S.A.',
    [F_DOCS]: 'RG e CPF\nComprovante de residência atualizado\nFaturas dos últimos 6 meses',
    __history: [
      { stage: 'C191:NEW', at: daysAgo(9), category: O },
      { stage: 'C191:7', at: daysAgo(2), category: O },
    ],
    __tasks: [
      {
        id: '90011',
        title: 'Conferir protocolo - 5001',
        status: '3',
        deadline: daysAhead(3),
        createdDate: daysAgo(2),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5001'],
        description:
          'Cobrar documentos via WhatsApp. [USER=312]Dra. Camila[/USER] pediu prioridade. Honorários internos: R$ 3.500,00.',
      },
    ],
  },

  /* ─── 2. Fase 2 — funil 191, custas a pagar (dias corridos) ───────────── */
  {
    ID: '5006',
    TITLE: `[1.2] CS - Onboarding - ID: 5006`,
    CATEGORY_ID: String(O),
    STAGE_ID: 'C191:UC_QUYS08',
    CONTACT_ID: '1003',
    DATE_CREATE: daysAgo(24),
    DATE_MODIFY: daysAgo(3),
    CLOSED: 'N',
    [F_REU]: 'BANCO EXEMPLO S/A',
    [F_FEES_LINK]: 'https://pagamento.exemplo.com.br/guia/abc123',
    [F_FEES_STATUS]: '311775', // Cliente pagará as guias de custas
    __history: [
      { stage: 'C191:NEW', at: daysAgo(24), category: O },
      { stage: 'C191:7', at: daysAgo(21), category: O },
      { stage: 'C191:UC_H7KPBB', at: daysAgo(12), category: O },
      { stage: 'C191:UC_M9B8SK', at: daysAgo(6), category: O },
      { stage: 'C191:UC_LZ9TYI', at: daysAgo(5), category: O },
      { stage: 'C191:UC_QUYS08', at: daysAgo(3), category: O },
    ],
    __tasks: [
      {
        id: '90061',
        title: 'Prazo - Emissão de guias - ID: 5006',
        status: '5',
        deadline: daysAgo(2),
        createdDate: daysAgo(5),
        closedDate: daysAgo(3),
        groupId: GROUP,
        ufCrmTask: ['D_5006'],
        description: 'Guia emitida pelo financeiro. Valor retido conforme contrato.',
      },
    ],
  },

  /* ─── 3. Fase 3 — funil 307, prazo superado, atraso interno ───────────── */
  {
    ID: '5003',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5003`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:PREPAYMENT_INVOI',
    CONTACT_ID: '1001',
    DATE_CREATE: daysAgo(140),
    DATE_MODIFY: daysAgo(18),
    CLOSED: 'N',
    [F_REU]: 'Multipropriedade Litoral Ltda',
    [F_CASE]: '0001514-83.2025.8.16.0165',
    [F_TRIBUNAL]: 'Tribunal de Justiça do Paraná',
    [F_HEARING]: daysAhead(26),
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(140), category: J },
      { stage: 'C307:UC_B8B1T4', at: daysAgo(100), category: J },
      { stage: 'C307:PREPAYMENT_INVOI', at: daysAgo(18), category: J },
    ],
    __tasks: [
      {
        id: '90031',
        title: 'Prazo - Minutar réplica art. 351 - VC - ID: 5003',
        status: '3',
        deadline: daysAgo(6),
        createdDate: daysAgo(18),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5003'],
        description:
          'Réplica pendente. [USER=312]Dra. Camila[/USER] solicitou revisão. Não repassar ao cliente.',
      },
    ],
  },

  /* ─── 4. Fase 4 — funil 307, sentença com trava de contato ────────────── */
  {
    ID: '5005',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5005`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:UC_OS5AK9',
    CONTACT_ID: '1002',
    DATE_CREATE: daysAgo(210),
    DATE_MODIFY: daysAgo(1),
    CLOSED: 'N',
    [F_REU]: 'SERVICOS INTEGRADOS DO SUL LTDA',
    [F_CASE]: '5032892-96.2026.8.24.0008',
    [F_TRIBUNAL]: 'Tribunal de Justiça de Santa Catarina',
    // Campo interno que JAMAIS pode chegar ao cliente.
    UF_CRM_1638277072652: '78283', // Parcialmente procedente
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(210), category: J },
      { stage: 'C307:PREPAYMENT_INVOI', at: daysAgo(150), category: J },
      { stage: 'C307:EXECUTING', at: daysAgo(45), category: J },
      { stage: 'C307:UC_OS5AK9', at: daysAgo(1), category: J },
    ],
    __tasks: [
      {
        id: '90051',
        title: 'Prazo - Sentença JEC - Contato pós-sentença - ID: 5005',
        status: '2',
        deadline: daysAhead(2),
        createdDate: daysAgo(1),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5005'],
        description: 'Sentença parcialmente procedente. Avaliar recurso. Uso interno.',
      },
    ],
  },

  /* ─── 5. Fase 5 — funil 307, alvará solicitado ────────────────────────── */
  {
    ID: '5004',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5004`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:UC_APL77H',
    CONTACT_ID: '1001',
    DATE_CREATE: daysAgo(400),
    DATE_MODIFY: daysAgo(11),
    CLOSED: 'N',
    [F_REU]: 'SEGURADORA NACIONAL S.A.',
    [F_CASE]: '5015787-49.2025.8.21.0033',
    [F_TRIBUNAL]: 'Tribunal de Justiça do Rio Grande do Sul',
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(400), category: J },
      { stage: 'C307:PREPAYMENT_INVOI', at: daysAgo(300), category: J },
      { stage: 'C307:EXECUTING', at: daysAgo(250), category: J },
      { stage: 'C307:UC_OS5AK9', at: daysAgo(180), category: J },
      { stage: 'C307:UC_8LKYPH', at: daysAgo(100), category: J },
      { stage: 'C307:UC_APL77H', at: daysAgo(11), category: J },
    ],
    __tasks: [
      {
        id: '90041',
        title: 'Prazo - Acompanhar expedição de alvará - ID: 5004',
        status: '3',
        deadline: daysAhead(9),
        createdDate: daysAgo(11),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5004'],
        description: 'Verificar conta judicial. Honorários contratuais: 30%.',
      },
    ],
  },

  /* ─── 6. Fase 3 — estágio operacional fora da trilha ──────────────────── */
  {
    ID: '5002',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5002`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:UC_L1ZQBY', // Atendimento aut. com IA — não é etapa da trilha
    CONTACT_ID: '1001',
    DATE_CREATE: daysAgo(70),
    DATE_MODIFY: daysAgo(4),
    CLOSED: 'N',
    [F_REU]: 'BANCO DIGITAL PAGAMENTOS S.A.',
    [F_CASE]: '5432734-33.2026.8.21.7000',
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(70), category: J },
      { stage: 'C307:PREPAYMENT_INVOI', at: daysAgo(30), category: J },
      { stage: 'C307:UC_L1ZQBY', at: daysAgo(4), category: J },
    ],
    __tasks: [
      {
        id: '90021',
        title: 'Prazo - Contrarrazões/Contraminuta - VC - ID: 5002',
        status: '2',
        deadline: daysAhead(9),
        createdDate: daysAgo(4),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5002'],
        description: 'Cumprir despacho fls. 42. Responsável: estagiário ID 884.',
      },
    ],
  },

  /* ─── 8. Fase 3 — análise inicial do juiz, com emenda em curso ────────── */
  {
    ID: '5008',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5008`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:UC_JUOUX0',
    CONTACT_ID: '1003',
    DATE_CREATE: daysAgo(55),
    DATE_MODIFY: daysAgo(5),
    CLOSED: 'N',
    [F_REU]: 'COMERCIO DE MOVEIS PLANEJADOS LTDA',
    [F_CASE]: '5004321-18.2026.8.16.0001',
    [F_TRIBUNAL]: 'Tribunal de Justiça do Paraná',
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(55), category: J },
    ],
    __tasks: [
      {
        id: '90081',
        title: 'Prazo - Emenda à inicial art. 321 CPC - VC - ID: 5008',
        status: '3',
        deadline: daysAhead(7),
        createdDate: daysAgo(5),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5008'],
        description:
          'Cumprir despacho fls. 42. [USER=312]Dra. Camila[/USER] revisa antes do protocolo.',
      },
      {
        id: '90082',
        title: 'Prazo - Esclarecimentos ao juízo - ID: 5008',
        status: '2',
        deadline: daysAgo(3),
        createdDate: daysAgo(5),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5008'],
        description: 'Responder despacho. Uso interno, não repassar ao cliente.',
      },
      {
        id: '90083',
        title: 'Conferir andamento no eproc - rotina interna',
        status: '3',
        deadline: daysAhead(2),
        createdDate: daysAgo(5),
        closedDate: null,
        groupId: GROUP,
        ufCrmTask: ['D_5008'],
        description: 'Rotina de acompanhamento. Honorários contratuais: 30%.',
      },
      {
        id: '90084',
        title: 'Prazo - Minutar réplica art. 351 - VC - ID: 5008',
        status: '5',
        deadline: daysAgo(20),
        createdDate: daysAgo(30),
        closedDate: daysAgo(21),
        groupId: GROUP,
        ufCrmTask: ['D_5008'],
        description: 'Concluída. Não deve aparecer como movimento em curso.',
      },
    ],
  },

  /* ─── 7. Fase 5 — arquivado ───────────────────────────────────────────── */
  {
    ID: '5007',
    TITLE: `[2.3] CS - Gestão Processual - ID: 5007`,
    CATEGORY_ID: String(J),
    STAGE_ID: 'C307:WON',
    CONTACT_ID: '1003',
    DATE_CREATE: daysAgo(620),
    DATE_MODIFY: daysAgo(60),
    CLOSED: 'Y',
    [F_REU]: 'CONCESSIONARIA RODOVIAS UNIDAS S/A',
    [F_CASE]: '5782651-34.2026.8.09.0160',
    [F_FEES_STATUS]: '105897', // Custas dispensadas - JEC
    __history: [
      { stage: 'C307:UC_JUOUX0', at: daysAgo(620), category: J },
      { stage: 'C307:PREPAYMENT_INVOI', at: daysAgo(500), category: J },
      { stage: 'C307:UC_OS5AK9', at: daysAgo(400), category: J },
      { stage: 'C307:UC_8LKYPH', at: daysAgo(280), category: J },
      { stage: 'C307:UC_APL77H', at: daysAgo(120), category: J },
      { stage: 'C307:NEW', at: daysAgo(90), category: J },
      { stage: 'C307:WON', at: daysAgo(60), category: J },
    ],
    __tasks: [
      {
        id: '90071',
        title: 'Prazo - Repasse ao cliente - ID: 5007',
        status: '5',
        deadline: daysAgo(70),
        createdDate: daysAgo(90),
        closedDate: daysAgo(62),
        groupId: GROUP,
        ufCrmTask: ['D_5007'],
        description: 'Repasse concluído. Honorários retidos conforme contrato.',
      },
    ],
  },
];

function toHistory(deal: MockDeal): RawStageHistoryEntry[] {
  return deal.__history.map((entry, index) => ({
    ID: `${deal.ID}-${index}`,
    TYPE_ID: '2',
    OWNER_ID: deal.ID,
    CREATED_TIME: entry.at,
    CATEGORY_ID: String(entry.category),
    STAGE_SEMANTIC_ID: entry.stage.endsWith(':WON') ? 'S' : 'P',
    STAGE_ID: entry.stage,
  }));
}

function toBundle(deal: MockDeal): RawDealBundle {
  const { __history, __tasks, ...rest } = deal;
  return { deal: rest as RawDeal, stageHistory: toHistory(deal), tasks: __tasks };
}

const VISIBLE_CATEGORIES = new Set([String(J), String(O)]);

export class MockBitrixRepository implements BitrixRepository {
  readonly mode = 'mock' as const;

  async findContactByCpf(cpf: string): Promise<RawContact | null> {
    const target = onlyDigits(cpf);
    if (target.length !== 11) return null;
    // Compara só os dígitos, cobrindo as duas grafias da base real.
    return CONTACTS.find((c) => onlyDigits(String(c[CPF_FIELD] ?? '')) === target) ?? null;
  }

  async listDealBundlesForContact(contactId: string): Promise<RawDealBundle[]> {
    return DEALS.filter(
      (d) => d.CONTACT_ID === contactId && VISIBLE_CATEGORIES.has(d.CATEGORY_ID),
    ).map(toBundle);
  }

  async getDealBundle(contactId: string, dealId: string): Promise<RawDealBundle | null> {
    const deal = DEALS.find(
      (d) =>
        d.ID === dealId && d.CONTACT_ID === contactId && VISIBLE_CATEGORIES.has(d.CATEGORY_ID),
    );
    return deal ? toBundle(deal) : null;
  }
}

export const MOCK_CPF_FIELD = CPF_FIELD;
