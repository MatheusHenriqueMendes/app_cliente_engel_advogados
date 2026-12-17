/**
 * Tradução de um negócio do Bitrix24 para a trilha que o cliente lê.
 *
 * É aqui que o juridiquês morre: nomes técnicos de tarefa, descrições internas,
 * BBCode e campos não homologados não entram em nenhum dos DTOs produzidos.
 */

import {
  DEAL_FIELDS,
  STAGE_TO_TRAIL,
  TASK_DEAL_PREFIX,
  riteFromCaseData,
} from '@/config/bitrix-fields';
import { SUBSTEP_HOSTS, classifyTask } from '@/config/process-substeps';
import {
  PHASES,
  SENTENCE_LOCK_TEXT,
  TRAIL_STEPS,
  getPhase,
  getStep,
  stepPosition,
  type PhaseId,
  type TrailStep,
  type TrailStepId,
  type TrailVariables,
} from '@/config/process-trail';
import {
  addBusinessDays,
  addCalendarDays,
  businessDaysBetween,
  calendarDaysBetween,
  describeRemaining,
  describeRemainingCalendar,
  toISODate,
  todayISO,
} from '@/lib/business-days';
import { CLOSED_TASK_STATUSES, type RawDealBundle, type RawTask } from '@/lib/bitrix/types';
import type {
  ClientProcessDTO,
  SubstepDTO,
  CurrentMomentDTO,
  DelayNoticeDTO,
  PhaseGroupDTO,
  ProcessSummaryDTO,
  TimelineEntryDTO,
} from '@/lib/dto/client-process';

/* ─────────────────────────── utilidades locais ───────────────────────────── */

function readField(deal: Record<string, unknown>, field: string): string | null {
  if (!field) return null;
  const value = deal[field];
  if (value === undefined || value === null || value === '') return null;
  if (Array.isArray(value)) return value.map(String).join('\n');
  return String(value);
}

/** Quebra um campo de texto em itens de lista, aceitando quebra de linha, ';' ou '|'. */
function toList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(/\r?\n|;|\|/)
    .map((item) => item.replace(/^[-•*\s]+/, '').trim())
    .filter(Boolean);
}

function isTruthyFlag(value: string | null): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === 'y' || v === '1' || v === 'sim' || v === 'true';
}

function formatDateTimePtBr(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(date)
    .replace(', ', ' às ');
}

/* ───────────────────────────── mapeamento base ───────────────────────────── */

export function stageToStepId(stageId: string): TrailStepId | null {
  return STAGE_TO_TRAIL[stageId] ?? null;
}

/**
 * Etapa atual do negócio. Quando o STAGE_ID não está no De-Para, recai sobre o
 * último estágio conhecido do histórico, para nunca mostrar ao cliente uma
 * posição anterior à real.
 */
export function resolveCurrentStep(bundle: RawDealBundle): TrailStep {
  const direct = stageToStepId(bundle.deal.STAGE_ID);
  if (direct) return getStep(direct);

  for (let i = bundle.stageHistory.length - 1; i >= 0; i -= 1) {
    const mapped = stageToStepId(bundle.stageHistory[i]!.STAGE_ID);
    if (mapped) return getStep(mapped);
  }

  return getStep('1_contrato');
}

export function buildVariables(bundle: RawDealBundle): TrailVariables {
  const deal = bundle.deal as Record<string, unknown>;
  const caseNumber = readField(deal, DEAL_FIELDS.caseNumber);

  return {
    caseNumber,
    pendingDocuments: toList(readField(deal, DEAL_FIELDS.pendingDocuments)),
    amendmentItems: toList(readField(deal, DEAL_FIELDS.amendmentItems)),
    hearingDateTime: formatDateTimePtBr(readField(deal, DEAL_FIELDS.hearingAt)),
    courtFeesInstructions: buildCourtFeesText(deal),
    obligationDescription: readField(deal, DEAL_FIELDS.obligation),
    // Não há campo de rito no portal: ele é lido do número CNJ e da situação
    // das custas. Ver `riteFromCaseData` em src/config/bitrix-fields.ts.
    rite: riteFromCaseData({
      caseNumber,
      courtFeesStatusId: readField(deal, DEAL_FIELDS.courtFeesStatus),
      courtText: readField(deal, DEAL_FIELDS.tribunal),
    }),
  };
}

/** Orientações de custas montadas só com o que é homologado para o cliente. */
function buildCourtFeesText(deal: Record<string, unknown>): string | null {
  const link = readField(deal, DEAL_FIELDS.courtFeesLink);
  if (!link) return null;
  return `A guia de custas está disponível neste link: ${link}`;
}

/* ──────────────────────── Gestão de prazo (tarefas) ──────────────────────── */

/** Mantém apenas as tarefas realmente vinculadas a este negócio. */
export function tasksForDeal(bundle: RawDealBundle): RawTask[] {
  const link = `${TASK_DEAL_PREFIX}${bundle.deal.ID}`;
  return bundle.tasks.filter((task) => (task.ufCrmTask ?? []).includes(link));
}

export function isTaskOpen(task: RawTask): boolean {
  return !CLOSED_TASK_STATUSES.has(task.status);
}

/** Tarefa ativa de referência: a aberta com o prazo mais próximo. */
export function activeDeadlineTask(bundle: RawDealBundle): RawTask | null {
  const open = tasksForDeal(bundle).filter(isTaskOpen);
  if (open.length === 0) return null;

  const withDeadline = open.filter((t) => Boolean(t.deadline));
  if (withDeadline.length === 0) return open[0]!;

  return withDeadline.sort(
    (a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime(),
  )[0]!;
}

export interface ForecastResult {
  /** Texto exibido em "Em quanto tempo deve haver atualização". */
  text: string;
  /** Dias úteis restantes. Negativo quando o prazo foi superado. */
  remainingBusinessDays: number | null;
  overdue: boolean;
}

/**
 * Combina a estimativa padrão da etapa com a tarefa ativa da "Gestão de prazo".
 * A tarefa tem precedência: é o prazo que a operação realmente persegue.
 */
export function computeForecast(
  bundle: RawDealBundle,
  step: TrailStep,
  variables: TrailVariables,
  today = todayISO(),
): ForecastResult {
  if (step.isMilestone) {
    return { text: 'Etapa concluída', remainingBusinessDays: null, overdue: false };
  }

  const task = activeDeadlineTask(bundle);

  if (task?.deadline) {
    const deadlineISO = toISODate(new Date(task.deadline));
    const remaining = businessDaysBetween(today, deadlineISO);
    if (remaining < 0) {
      return {
        text: describeRemaining(remaining),
        remainingBusinessDays: remaining,
        overdue: true,
      };
    }
    return { text: describeRemaining(remaining), remainingBusinessDays: remaining, overdue: false };
  }

  if (step.awaitsCourt) {
    return {
      text: 'Aguarda decisão do juízo; não há prazo definido',
      remainingBusinessDays: null,
      overdue: false,
    };
  }

  const estimate = step.estimateBusinessDays(variables);
  if (estimate === null) {
    return { text: step.estimate(variables), remainingBusinessDays: null, overdue: false };
  }

  const enteredAt = stageEnteredAt(bundle, step.id) ?? bundle.deal.DATE_MODIFY ?? null;
  if (!enteredAt) {
    return { text: `Estimativa de ${estimate} dias úteis`, remainingBusinessDays: null, overdue: false };
  }

  const start = toISODate(new Date(enteredAt));

  if (step.estimateInCalendarDays) {
    const expected = addCalendarDays(start, estimate);
    const remaining = calendarDaysBetween(today, expected);
    return {
      text: describeRemainingCalendar(remaining),
      remainingBusinessDays: remaining,
      overdue: remaining < 0,
    };
  }

  const expected = addBusinessDays(start, estimate);
  const remaining = businessDaysBetween(today, expected);
  return {
    text: describeRemaining(remaining),
    remainingBusinessDays: remaining,
    overdue: remaining < 0,
  };
}

/** Momento em que o negócio entrou na etapa, segundo o histórico de estágios. */
export function stageEnteredAt(bundle: RawDealBundle, stepId: TrailStepId): string | null {
  for (let i = bundle.stageHistory.length - 1; i >= 0; i -= 1) {
    const entry = bundle.stageHistory[i]!;
    if (stageToStepId(entry.STAGE_ID) === stepId) return entry.CREATED_TIME;
  }
  return null;
}

/* ───────────────────────── regra do prazo superado ───────────────────────── */

/**
 * Card de atraso. Só aparece quando o prazo foi efetivamente superado; se está
 * em dia ou concluído, nada é exibido.
 */
export function resolveDelayNotice(
  bundle: RawDealBundle,
  forecast: ForecastResult,
): DelayNoticeDTO | null {
  if (!forecast.overdue) return null;

  const deal = bundle.deal as Record<string, unknown>;
  const reason = readField(deal, DEAL_FIELDS.delayReason);
  const owner = (readField(deal, DEAL_FIELDS.delayOwner) ?? '').toLowerCase();
  const internal = owner.includes('interno') || owner.includes('escrit');

  return {
    reason:
      reason ??
      'A etapa levou mais tempo do que o previsto. Nossa equipe segue com o andamento e atualiza este painel assim que houver novidade.',
    businessDaysLate:
      internal && forecast.remainingBusinessDays !== null
        ? Math.abs(forecast.remainingBusinessDays)
        : null,
    internal,
  };
}

/* ───────────────────────── trava da sentença ─────────────────────────────── */

export interface SentenceLockResult {
  locked: boolean;
  text: string;
}

/**
 * TRAVA DA SENTENÇA (`15_sentenca`).
 * Enquanto o campo de contato realizado não estiver marcado, o painel exibe
 * estritamente o texto padrão. A decisão nunca aparece isolada.
 */
/**
 * Variáveis usadas para montar o texto da etapa atual.
 *
 * Documentos pendentes e dados de custas têm bloco próprio na Tela 3, então
 * saem do texto para não aparecerem duas vezes na mesma tela.
 */
function variablesForCurrentText(step: TrailStep, variables: TrailVariables): TrailVariables {
  if (step.id === '3_documentos') return { ...variables, pendingDocuments: [] };
  if (step.id === '7_custas') return { ...variables, courtFeesInstructions: null };
  return variables;
}

export function resolveSentenceLock(
  bundle: RawDealBundle,
  step: TrailStep,
  variables: TrailVariables,
): SentenceLockResult {
  if (!step.requiresLawyerContact) {
    return { locked: false, text: step.text(variables) };
  }

  const contacted = isTruthyFlag(readField(bundle.deal as Record<string, unknown>, DEAL_FIELDS.sentenceContactDone));

  if (!contacted) return { locked: true, text: SENTENCE_LOCK_TEXT };

  return {
    locked: false,
    text: 'O juiz decidiu o caso. O advogado responsável já entrou em contato para explicar a decisão e os próximos passos.',
  };
}

/* ───────────────────── subníveis da etapa macro ──────────────────────────── */

/**
 * Movimentos em curso dentro da etapa atual, lidos das tarefas de prazo
 * ABERTAS do grupo "Gestão de prazos" vinculadas a este negócio.
 *
 * O título da tarefa serve só para reconhecer de qual movimento se trata. O que
 * sai daqui é exclusivamente o texto homologado em `process-substeps.ts`.
 * Tarefa que não casa com nenhum padrão conhecido não vira subnível: é melhor
 * não exibir o movimento do que arriscar vazar texto interno.
 */
export function resolveSubsteps(
  bundle: RawDealBundle,
  step: TrailStep,
  today = todayISO(),
): SubstepDTO[] {
  if (!SUBSTEP_HOSTS.has(step.id)) return [];

  const abertas = tasksForDeal(bundle).filter(isTaskOpen);
  const porId = new Map<string, SubstepDTO>();

  for (const task of abertas) {
    const definicao = classifyTask(task.title);
    if (!definicao) continue;
    // Duas tarefas do mesmo movimento viram um subnível só, com o prazo
    // mais apertado entre elas.
    const existente = porId.get(definicao.id);

    let forecast = 'Em andamento';
    let overdue = false;
    if (task.deadline) {
      const restante = businessDaysBetween(today, toISODate(new Date(task.deadline)));
      forecast = describeRemaining(restante);
      overdue = restante < 0;
    }

    if (!existente || (overdue && !existente.overdue)) {
      porId.set(definicao.id, {
        id: definicao.id,
        label: definicao.label,
        text: definicao.text,
        forecast,
        overdue,
      });
    }
  }

  return [...porId.values()];
}

/* ─────────────────────────── linha do tempo ──────────────────────────────── */

function occurredSteps(bundle: RawDealBundle): Map<TrailStepId, string> {
  const map = new Map<TrailStepId, string>();
  for (const entry of bundle.stageHistory) {
    const stepId = stageToStepId(entry.STAGE_ID);
    if (stepId && !map.has(stepId)) map.set(stepId, entry.CREATED_TIME);
  }
  return map;
}

function onlyDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return toISODate(date);
}

export function buildTimeline(
  bundle: RawDealBundle,
  current: TrailStep,
  variables: TrailVariables,
  substeps: SubstepDTO[] = [],
): PhaseGroupDTO[] {
  const occurred = occurredSteps(bundle);
  const currentPos = stepPosition(current.id);

  const visible = TRAIL_STEPS.filter((step) => {
    if (step.id === current.id) return true;
    // Etapas condicionais só entram se realmente ocorreram neste processo.
    if (step.conditional) return occurred.has(step.id);
    return true;
  });

  const entries: TimelineEntryDTO[] = visible.map((step) => {
    const position = stepPosition(step.id);
    const status: TimelineEntryDTO['status'] =
      step.id === current.id ? 'em_andamento' : position < currentPos ? 'concluida' : 'prevista';

    return {
      stepId: step.id,
      displayNumber: step.displayNumber,
      phase: step.phase,
      title: step.title,
      estimate: step.estimate(variables),
      nextStep: step.nextStep,
      status,
      completedAt: status === 'concluida' ? onlyDate(occurred.get(step.id) ?? null) : null,
      conditional: step.conditional,
      // Só a etapa em andamento tem movimento aberto para mostrar.
      substeps: step.id === current.id ? substeps : [],
    };
  });

  return PHASES.map((phase) => {
    const steps = entries.filter((e) => e.phase === phase.id);
    const status: PhaseGroupDTO['status'] = steps.some((s) => s.status === 'em_andamento')
      ? 'em_andamento'
      : phase.id < current.phase
        ? 'concluida'
        : 'prevista';

    return { phase: { id: phase.id, title: phase.title }, summary: phase.summary, status, steps };
  }).filter((group) => group.steps.length > 0);
}

/* ─────────────────────────── montagem dos DTOs ───────────────────────────── */

/**
 * Título amigável do caso.
 *
 * O `TITLE` do negócio no Bitrix é interno ("[2.3] CS - Gestão Processual -
 * ID: 618099") e não serve ao cliente. Conforme definido pela Engel, o título
 * é montado com o nome da parte contrária e o número do processo.
 */
function friendlyTitle(bundle: RawDealBundle): string {
  const deal = bundle.deal as Record<string, unknown>;
  const reu = cleanPartyName(readField(deal, DEAL_FIELDS.defendant));
  const numero = readField(deal, DEAL_FIELDS.caseNumber);

  if (reu && numero) return `${reu} — processo ${numero}`;
  if (reu) return `Caso contra ${reu}`;
  if (numero) return `Processo ${numero}`;
  return 'Seu processo';
}

/** Normaliza o nome do réu: remove CNPJ, sufixos societários em caixa alta e ruído. */
function cleanPartyName(raw: string | null): string | null {
  if (!raw) return null;
  const limpo = raw
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '') // CNPJ
    .replace(/\s+/g, ' ')
    .replace(/[-–—,;]\s*$/, '')
    .trim();
  if (!limpo) return null;

  // Caixa alta inteira vira capitalização de título, para não gritar na tela.
  if (limpo === limpo.toUpperCase()) {
    const minusculas = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
    return limpo
      .toLowerCase()
      .split(' ')
      .map((palavra, i) =>
        i > 0 && minusculas.has(palavra)
          ? palavra
          : palavra.charAt(0).toUpperCase() + palavra.slice(1),
      )
      .join(' ');
  }
  return limpo;
}

function progressOf(current: TrailStep): number {
  const mainline = TRAIL_STEPS.filter((s) => !s.conditional);
  const index = mainline.findIndex((s) => s.id === current.id);
  if (index < 0) {
    // Etapa condicional: usa a posição da fase para não travar a barra.
    return Math.min(1, (current.phase - 0.5) / PHASES.length);
  }
  return Number(((index + 1) / mainline.length).toFixed(4));
}

function nextPhaseTitle(current: TrailStep): string | null {
  if (!current.nextStepId) return null;
  const next = getStep(current.nextStepId);
  if (next.phase === current.phase) {
    const upcoming = (current.phase + 1) as PhaseId;
    return upcoming <= 5 ? getPhase(upcoming).title : null;
  }
  return getPhase(next.phase).title;
}

export function toProcessSummary(bundle: RawDealBundle, today = todayISO()): ProcessSummaryDTO {
  const current = resolveCurrentStep(bundle);
  const variables = buildVariables(bundle);
  const forecast = computeForecast(bundle, current, variables, today);
  const delay = resolveDelayNotice(bundle, forecast);

  return {
    id: bundle.deal.ID,
    title: friendlyTitle(bundle),
    caseNumber: variables.caseNumber ?? null,
    phase: { id: current.phase, title: getPhase(current.phase).title },
    stepTitle: current.title,
    progress: progressOf(current),
    updateForecast: forecast.text,
    hasDelayNotice: delay !== null,
    closed: bundle.deal.CLOSED === 'Y',
  };
}

export function toClientProcess(bundle: RawDealBundle, today = todayISO()): ClientProcessDTO {
  const current = resolveCurrentStep(bundle);
  const variables = buildVariables(bundle);
  const forecast = computeForecast(bundle, current, variables, today);
  const delay = resolveDelayNotice(bundle, forecast);
  const lock = resolveSentenceLock(bundle, current, variablesForCurrentText(current, variables));
  const substeps = resolveSubsteps(bundle, current, today);

  const momento: CurrentMomentDTO = {
    stepId: current.id,
    displayNumber: current.displayNumber,
    title: current.title,
    text: lock.text,
    updateForecast: forecast.text,
    estimate: current.estimate(variables),
    nextStep: current.nextStep,
    nextPhase: nextPhaseTitle(current),
    awaitsCourt: current.awaitsCourt,
    lockedForLawyerContact: lock.locked,
    substeps,
  };

  const summary = toProcessSummary(bundle, today);

  return {
    ...summary,
    current: momento,
    delay,
    pendingDocuments: current.id === '3_documentos' ? (variables.pendingDocuments ?? []) : [],
    courtFeesInstructions:
      current.id === '7_custas' ? (variables.courtFeesInstructions ?? null) : null,
    timeline: buildTimeline(bundle, current, variables, substeps),
  };
}
