/**
 * DTOs de saída do backend.
 *
 * Estes schemas são a fronteira entre o Bitrix24 e o cliente. Toda resposta de
 * API passa por `.parse()`, e o modo `strict` garante que nenhum campo extra
 * — um `UF_CRM_*` não homologado, uma descrição de tarefa, um ID de advogado —
 * atravesse por descuido.
 */

import { z } from 'zod';

export const phaseSchema = z
  .object({
    id: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    title: z.string(),
  })
  .strict();

/**
 * Subnível de uma etapa macro, vindo de uma tarefa de prazo aberta.
 * Carrega só texto homologado: o título interno da tarefa não atravessa.
 */
export const substepSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    text: z.string(),
    /** Previsão em palavras, sempre como estimativa. */
    forecast: z.string(),
    overdue: z.boolean(),
  })
  .strict();

export const timelineEntrySchema = z
  .object({
    stepId: z.string(),
    displayNumber: z.string(),
    phase: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    title: z.string(),
    estimate: z.string(),
    nextStep: z.string(),
    status: z.enum(['concluida', 'em_andamento', 'prevista']),
    /** Data real de entrada na etapa, quando o histórico de estágios registrou. */
    completedAt: z.string().nullable(),
    conditional: z.boolean(),
    /** Movimentos em curso dentro desta etapa. Vazio quando não há. */
    substeps: z.array(substepSchema),
  })
  .strict();

export const phaseGroupSchema = z
  .object({
    phase: phaseSchema,
    summary: z.string(),
    status: z.enum(['concluida', 'em_andamento', 'prevista']),
    steps: z.array(timelineEntrySchema),
  })
  .strict();

export const delayNoticeSchema = z
  .object({
    /** Justificativa curta já homologada para o cliente. */
    reason: z.string(),
    /** Dias úteis além do previsto. Só preenchido quando o atraso é interno. */
    businessDaysLate: z.number().int().nullable(),
    internal: z.boolean(),
  })
  .strict();

export const currentMomentSchema = z
  .object({
    stepId: z.string(),
    displayNumber: z.string(),
    title: z.string(),
    /** "O que está acontecendo" — texto da trilha, já interpolado. */
    text: z.string(),
    /** "Em quanto tempo deve haver atualização". */
    updateForecast: z.string(),
    /** Prazo estimado da etapa, em palavras. */
    estimate: z.string(),
    nextStep: z.string(),
    nextPhase: z.string().nullable(),
    awaitsCourt: z.boolean(),
    /** Verdadeiro quando a trava da sentença está ativa. */
    lockedForLawyerContact: z.boolean(),
    /** Movimentos em curso dentro da etapa atual. */
    substeps: z.array(substepSchema),
  })
  .strict();

export const processSummarySchema = z
  .object({
    id: z.string(),
    title: z.string(),
    caseNumber: z.string().nullable(),
    phase: phaseSchema,
    stepTitle: z.string(),
    /** 0 a 1, para a barra de progresso. */
    progress: z.number().min(0).max(1),
    updateForecast: z.string(),
    hasDelayNotice: z.boolean(),
    closed: z.boolean(),
  })
  .strict();

export const clientProcessSchema = processSummarySchema
  .extend({
    current: currentMomentSchema,
    delay: delayNoticeSchema.nullable(),
    /** Documentos pendentes do cliente, quando a etapa os pede. */
    pendingDocuments: z.array(z.string()),
    /** Orientações de custas, quando a etapa as pede. */
    courtFeesInstructions: z.string().nullable(),
    timeline: z.array(phaseGroupSchema),
  })
  .strict();

export const sessionInfoSchema = z
  .object({ firstName: z.string(), processCount: z.number().int().min(0) })
  .strict();

export type PhaseDTO = z.infer<typeof phaseSchema>;
export type SubstepDTO = z.infer<typeof substepSchema>;
export type TimelineEntryDTO = z.infer<typeof timelineEntrySchema>;
export type PhaseGroupDTO = z.infer<typeof phaseGroupSchema>;
export type DelayNoticeDTO = z.infer<typeof delayNoticeSchema>;
export type CurrentMomentDTO = z.infer<typeof currentMomentSchema>;
export type ProcessSummaryDTO = z.infer<typeof processSummarySchema>;
export type ClientProcessDTO = z.infer<typeof clientProcessSchema>;
export type SessionInfoDTO = z.infer<typeof sessionInfoSchema>;
