/**
 * MAPEAMENTO DE CAMPOS DO BITRIX24 — portal engeladvogados
 * ---------------------------------------------------------------------------
 * Valores confirmados pela descoberta read-only de 02/12/2026
 * (`npm run bitrix:discovery`). Este é o único arquivo que cita `UF_CRM_*`.
 *
 * ACHADO ESTRUTURAL — a jornada do cliente mora em DOIS funis:
 *
 *   funil 191  "[6] CS - Onboarding"        → Fases 1 e 2 (contrato → protocolo)
 *   funil 307  "[7] CS - Gestão Processual" → Fases 3, 4 e 5 (ajuizado → arquivo)
 *
 * Os negócios NÃO migram entre eles: um processo nasce direto no 307, e o
 * histórico de estágios do 307 começa no próprio 307. Por isso, num caso já
 * ajuizado, as etapas das Fases 1 e 2 são exibidas como concluídas sem data —
 * elas necessariamente ocorreram, mas a data real está no negócio do 191, que
 * não tem chave de ligação confiável (um mesmo contato chega a ter 7 negócios
 * no 191).
 */

import type { RiteKind, TrailStepId } from './process-trail';

/** Funil judicial — Fases 3 a 5. */
export const DEAL_CATEGORY_ID = Number(process.env.BITRIX24_DEAL_CATEGORY_ID ?? 307);

/** Funil de onboarding — Fases 1 e 2. */
export const ONBOARDING_CATEGORY_ID = Number(process.env.BITRIX24_ONBOARDING_CATEGORY_ID ?? 191);

/** Funis lidos pelo painel, em ordem de prioridade de exibição. */
export const CLIENT_CATEGORY_IDS = [DEAL_CATEGORY_ID, ONBOARDING_CATEGORY_ID] as const;

/** Prefixo do vínculo tarefa → negócio no campo UF_CRM_TASK. Confirmado em uso. */
export const TASK_DEAL_PREFIX = 'D_';

/** Grupo de trabalho dos prazos. Atenção: o nome real está no plural. */
export const DEADLINE_GROUP_NAME = 'Gestão de prazos';
export const DEADLINE_GROUP_ID = process.env.BITRIX24_DEADLINE_GROUP_ID ?? '551';

/** Campo do contato onde fica o CPF. Confirmado: 20/20 contatos preenchidos. */
export const CONTACT_CPF_FIELD = process.env.BITRIX24_CONTACT_CPF_FIELD ?? 'UF_CRM_1593099636001';

/**
 * Campo do contato onde fica a chave de acesso ao painel.
 * PRECISA SER CRIADO no portal — ver o runbook no README.
 * Sugestão de rótulo no Bitrix: "Chave de acesso ao painel".
 */
export const CONTACT_ACCESS_KEY_FIELD =
  process.env.BITRIX24_CONTACT_ACCESS_KEY_FIELD ?? 'UF_CRM_CHAVE_PAINEL';

/**
 * Campos do Negócio homologados para o cliente.
 * Tudo que NÃO estiver aqui jamais é solicitado ao Bitrix.
 */
export const DEAL_FIELDS = {
  /** 'Número do processo' — preenchido em 50/50 da amostra. */
  caseNumber: process.env.BITRIX24_FIELD_CASE_NUMBER ?? 'UF_CRM_1598022938108',
  /** 'Réu (texto)' — compõe o título amigável do caso. */
  defendant: process.env.BITRIX24_FIELD_DEFENDANT ?? 'UF_CRM_1598022884029',
  /** 'Data/Hora da audiência'. */
  hearingAt: process.env.BITRIX24_FIELD_HEARING_AT ?? 'UF_CRM_1670959674051',
  /** '[CG] - IS - Link para pagamento de custas'. */
  courtFeesLink: process.env.BITRIX24_FIELD_COURT_FEES_LINK ?? 'UF_CRM_1653309108252',
  /** 'Situação das custas' (enumeration). */
  courtFeesStatus: process.env.BITRIX24_FIELD_COURT_FEES_STATUS ?? 'UF_CRM_1660304407146',
  /** '**[CG] - Lista de documentos para iniciar análise'. */
  pendingDocuments: process.env.BITRIX24_FIELD_PENDING_DOCS ?? 'UF_CRM_1715979075307',
  /** 'Comarca/Juízo' (enumeration) — apoia a leitura do rito. */
  court: process.env.BITRIX24_FIELD_COURT ?? 'UF_CRM_1774362319920',
  /** 'Tribunal' (texto, vindo do Escavador). */
  tribunal: process.env.BITRIX24_FIELD_TRIBUNAL ?? 'UF_CRM_1706137913874',

  /* ─── Campos existentes que NUNCA vão ao cliente ───────────────────────
   * Declarados aqui só para ficar registrado que foram vistos na descoberta
   * e deliberadamente deixados de fora do `select`:
   *   UF_CRM_1638277072652  'Resultado da sentença'  (Procedente / Improcedente…)
   *   UF_CRM_1603377250421  honorários contratuais sobre a condenação
   *   UF_CRM_1755542667112  'Justificativa da decisão'
   * O primeiro é exatamente o que a trava da sentença existe para não exibir.
   */

  /** AINDA NÃO EXISTE no portal. Ver nota da trava da sentença, abaixo. */
  sentenceContactDone: process.env.BITRIX24_FIELD_SENTENCE_CONTACT ?? '',
  /** AINDA NÃO EXISTE no portal: justificativa curta homologada de atraso. */
  delayReason: process.env.BITRIX24_FIELD_DELAY_REASON ?? '',
  /** AINDA NÃO EXISTE no portal: responsabilidade do atraso. */
  delayOwner: process.env.BITRIX24_FIELD_DELAY_OWNER ?? '',
  /** AINDA NÃO EXISTE no portal: itens pedidos pelo juiz na emenda. */
  amendmentItems: process.env.BITRIX24_FIELD_AMENDMENT_ITEMS ?? '',
  /** AINDA NÃO EXISTE no portal: descrição da obrigação de fazer. */
  obligation: process.env.BITRIX24_FIELD_OBLIGATION ?? '',
} as const;

/** IDs do enum 'Situação das custas' que significam custas dispensadas no Juizado. */
export const COURT_FEES_WAIVED_JEC = '105897';

/** Lista plana dos UF_CRM_* a pedir no `select`. Campos vazios são ignorados. */
export function selectableDealFields(): string[] {
  return Object.values(DEAL_FIELDS).filter((f): f is string => Boolean(f));
}

/**
 * DE-PARA — funil 307 "[7] CS - Gestão Processual" → etapas da trilha.
 * Estágios reais confirmados na descoberta.
 */
export const STAGE_TO_TRAIL: Readonly<Record<string, TrailStepId>> = {
  /* ── Funil 307 — Fases 3, 4 e 5 ── */
  'C307:UC_JUOUX0': '9_analise_juiz', //  10  Ajuízado
  // 'C307:UC_L1ZQBY' (Atendimento aut. com IA) é estágio operacional interno:
  // fica FORA do de-para de propósito, e o painel mantém a última etapa
  // conhecida do histórico enquanto o negócio passa por ele.
  'C307:UC_B8B1T4': '9_analise_juiz', //  30  Liminar
  'C307:PREPAYMENT_INVOI': '13_defesa', //  40  Defesa / Audiência
  'C307:EXECUTING': '15_provas', //  50  Produzindo Provas
  'C307:UC_OS5AK9': '15_sentenca', //  60  (C) Sentença
  'C307:UC_XCFEW8': '16_recurso', //  70  Recurso
  'C307:UC_8LKYPH': '19_cumprimento', //  80  Execução
  'C307:UC_APL77H': '24_alvara', //  90  Alvará solicitado
  'C307:NEW': '25_repasse', // 100  Aguardando arquivamento
  'C307:WON': '26_encerramento', // 110  Arquivado

  /* ── Funil 191 — Fases 1 e 2 ── */
  'C191:NEW': '2_estrategia', //  10  Definir estratégia
  'C191:7': '3_documentos', //  20  Documento do Caso
  'C191:UC_FQ15AK': '4_notificacao', //  30  Administrativa/Suspenso
  'C191:UC_H7KPBB': '5_peticao', //  50  Elaboração
  'C191:UC_X0UO9H': '5_peticao', //  60  Ajustes
  'C191:UC_M9B8SK': '6_revisao', //  70  Aprovação
  'C191:UC_LZ9TYI': '7_custas', //  80  DIS - Emissão de guias iniciais
  'C191:UC_QUYS08': '7_custas', //  90  DIS - Pagamento de guias iniciais
  'C191:UC_OMX0X1': '8_protocolada', // 100  DIS - Distribuição de inicial
  'C191:WON': '8_protocolada', // 110  Negócios Fechados
};

/**
 * Estágios que o painel não deve exibir como um caso em andamento.
 * O cliente não vê desistência, reajuizamento nem perda como etapa da trilha.
 */
export const HIDDEN_STAGES: ReadonlySet<string> = new Set([
  'C307:LOSE', // Reajuizamento
  'C307:UC_BXBAO0', // Churn/Desistência do processo
  'C191:LOSE', // Negócios não Fechados
  'C191:UC_CE7TK7', // não fechado / distrato
  'C191:UC_NF8W5Z', // Acordo — tratado fora da trilha judicial
]);

/**
 * RITO — Vara Cível x Juizado Especial.
 *
 * A descoberta mostrou que não existe campo de rito no negócio: 'Número da
 * vara' está preenchido em 2/50 e 'Justiça (segmento)' em 3/50. O que existe
 * em 100% dos casos é o número CNJ e a 'Situação das custas'.
 *
 * Leitura em camadas, da mais confiável para a mais frágil:
 *   1. custas dispensadas por JEC → Juizado;
 *   2. número CNJ: o 5º campo (J) diz o segmento da Justiça;
 *   3. texto da vara/juízo, quando houver.
 * Sem sinal suficiente, devolve 'indefinido', e o painel mostra os dois prazos.
 */
export function riteFromCaseData(input: {
  caseNumber?: string | null;
  courtFeesStatusId?: string | null;
  courtText?: string | null;
}): RiteKind {
  if (input.courtFeesStatusId && String(input.courtFeesStatusId) === COURT_FEES_WAIVED_JEC) {
    return 'juizado_especial';
  }

  const texto = (input.courtText ?? '').toLowerCase();
  if (/juizado|jec\b/.test(texto)) return 'juizado_especial';
  if (/c[íi]vel|vara/.test(texto)) return 'vara_civel';

  // NNNNNNN-DD.AAAA.J.TR.OOOO — J é o segmento da Justiça.
  const cnj = (input.caseNumber ?? '').replace(/\s/g, '');
  const match = /^\d{7}-\d{2}\.\d{4}\.(\d)\.(\d{2})\.(\d{4})$/.exec(cnj);
  if (match) {
    const segmento = match[1];
    // 5 = Justiça do Trabalho, 4 = Justiça Federal: não são Juizado Especial
    // Cível, então os prazos de Vara prevalecem.
    if (segmento === '5' || segmento === '4') return 'vara_civel';
  }

  return 'indefinido';
}

/** Mantido para compatibilidade com o mapeamento por campo, quando houver. */
export function normalizeRite(raw: unknown): RiteKind {
  const v = String(raw ?? '').toLowerCase();
  if (!v) return 'indefinido';
  if (v.includes('juizado') || v.includes('jec')) return 'juizado_especial';
  if (v.includes('cível') || v.includes('civel') || v.includes('vara')) return 'vara_civel';
  return 'indefinido';
}
