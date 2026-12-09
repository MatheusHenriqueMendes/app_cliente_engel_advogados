import { beforeAll, describe, expect, it } from 'vitest';

import {
  CLIENT_CATEGORY_IDS,
  DEAL_CATEGORY_ID,
  ONBOARDING_CATEGORY_ID,
  TASK_DEAL_PREFIX,
  riteFromCaseData,
} from '@/config/bitrix-fields';
import { TRAIL_STEPS, getStep, type TrailVariables } from '@/config/process-trail';
import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import type { RawDealBundle } from '@/lib/bitrix/types';
import {
  activeDeadlineTask,
  buildTimeline,
  buildVariables,
  computeForecast,
  resolveCurrentStep,
  resolveDelayNotice,
  resolveSentenceLock,
  tasksForDeal,
  toClientProcess,
} from '@/lib/trail/resolve';

const repo = new MockBitrixRepository();

async function bundleOf(contactId: string, dealId: string): Promise<RawDealBundle> {
  const bundle = await repo.getDealBundle(contactId, dealId);
  if (!bundle) throw new Error(`Cenário ausente: ${dealId}`);
  return bundle;
}

describe('matriz da trilha', () => {
  it('tem IDs únicos mesmo com numeração visual repetida', () => {
    const ids = TRAIL_STEPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Os números 11 e 15 aparecem duas vezes de propósito.
    const numbers = TRAIL_STEPS.map((s) => s.displayNumber);
    expect(numbers.filter((n) => n === '11')).toHaveLength(2);
    expect(numbers.filter((n) => n === '15')).toHaveLength(2);
  });

  it('cobre as cinco fases', () => {
    expect(new Set(TRAIL_STEPS.map((s) => s.phase))).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it('parametriza o rito nas etapas 11, 14, 16 e 20', () => {
    const civel: TrailVariables = { rite: 'vara_civel' };
    const juizado: TrailVariables = { rite: 'juizado_especial' };

    expect(getStep('11_citacao').estimate(civel)).toContain('15 dias úteis');
    expect(getStep('11_citacao').estimate(juizado)).toContain('audiência');
    expect(getStep('16_recurso').estimate(civel)).toContain('Apelação');
    expect(getStep('16_recurso').estimate(juizado)).toContain('10 dias úteis');
    expect(getStep('14_impugnacao').estimateBusinessDays(juizado)).toBeNull();
    expect(getStep('20_pagamento').text(civel)).toContain('15 dias úteis');
  });

  it('interpola as variáveis dinâmicas seguras', () => {
    const vars: TrailVariables = {
      rite: 'vara_civel',
      caseNumber: '5004321-18.2026.8.16.0001',
      amendmentItems: ['Comprovante de residência', 'Extrato do SPC'],
      hearingDateTime: '14/04/2026 às 14:30',
    };

    expect(getStep('8_protocolada').text(vars)).toContain('5004321-18.2026.8.16.0001');
    expect(getStep('10_emenda').text(vars)).toContain('Comprovante de residência');
    expect(getStep('12_audiencia').text(vars)).toContain('14/04/2026 às 14:30');
  });
});

describe('vínculo das tarefas de Gestão de prazo', () => {
  it('só aceita tarefas com UF_CRM_TASK no formato D_{DEAL_ID}', async () => {
    const bundle = await bundleOf('1001', '5002');
    const linked = tasksForDeal(bundle);
    expect(linked.length).toBeGreaterThan(0);
    for (const task of linked) {
      expect(task.ufCrmTask).toContain(`${TASK_DEAL_PREFIX}${bundle.deal.ID}`);
    }
  });

  it('descarta tarefa de outro negócio', async () => {
    const bundle = await bundleOf('1001', '5002');
    const forjada = {
      ...bundle,
      tasks: [{ ...bundle.tasks[0]!, id: '999', ufCrmTask: ['D_9999'] }],
    };
    expect(tasksForDeal(forjada)).toHaveLength(0);
  });

  it('elege como tarefa ativa a aberta com prazo mais próximo', async () => {
    const bundle = await bundleOf('1001', '5002');
    const active = activeDeadlineTask(bundle);
    expect(active).not.toBeNull();
    // A tarefa concluída (status 5) não pode ser escolhida.
    expect(active!.status).not.toBe('5');
  });
});

describe('filtro estrito dos funis do cliente', () => {
  it('só devolve negócios dos funis 307 e 191', async () => {
    const bundles = await repo.listDealBundlesForContact('1001');
    expect(bundles.length).toBeGreaterThan(0);
    const permitidos = CLIENT_CATEGORY_IDS.map(String);
    for (const bundle of bundles) {
      expect(permitidos).toContain(String(bundle.deal.CATEGORY_ID));
    }
  });

  it('cobre a jornada nos dois funis: onboarding e gestão processual', async () => {
    const bundles = await repo.listDealBundlesForContact('1001');
    const categorias = new Set(bundles.map((b) => String(b.deal.CATEGORY_ID)));
    expect(categorias).toContain(String(ONBOARDING_CATEGORY_ID));
    expect(categorias).toContain(String(DEAL_CATEGORY_ID));
  });

  it('não devolve negócio de outro contato', async () => {
    // 5005 pertence ao contato 1002.
    expect(await repo.getDealBundle('1001', '5005')).toBeNull();
    expect(await repo.getDealBundle('1002', '5005')).not.toBeNull();
  });
});

describe('cálculo de prazo e atraso', () => {
  it('não gera alerta quando o prazo está em dia', async () => {
    const bundle = await bundleOf('1001', '5001');
    const step = resolveCurrentStep(bundle);
    const forecast = computeForecast(bundle, step, buildVariables(bundle));
    expect(forecast.overdue).toBe(false);
    expect(resolveDelayNotice(bundle, forecast)).toBeNull();
  });

  it('gera o card de atraso quando o prazo da tarefa foi superado', async () => {
    const bundle = await bundleOf('1001', '5003');
    const step = resolveCurrentStep(bundle);
    const forecast = computeForecast(bundle, step, buildVariables(bundle));
    expect(forecast.overdue).toBe(true);
    expect(forecast.remainingBusinessDays).toBeLessThan(0);

    const delay = resolveDelayNotice(bundle, forecast);
    expect(delay).not.toBeNull();
    // Enquanto os campos de justificativa e de responsabilidade não existirem
    // no portal, o painel usa o texto neutro e não afirma culpa do escritório.
    expect(delay!.internal).toBe(false);
    expect(delay!.businessDaysLate).toBeNull();
    expect(delay!.reason).toMatch(/mais tempo do que o previsto/);
    // E jamais o nome técnico da tarefa.
    expect(delay!.reason).not.toMatch(/réplica|art\.|USER=/i);
  });

  it('mostra o atraso em dias úteis a partir do prazo da tarefa', async () => {
    const bundle = await bundleOf('1001', '5003');
    const forecast = computeForecast(bundle, resolveCurrentStep(bundle), buildVariables(bundle));
    expect(forecast.text).toMatch(/dias úteis além do previsto/);
  });

  it('conta as custas em dias corridos, não úteis', async () => {
    const bundle = await bundleOf('1003', '5006');
    const step = resolveCurrentStep(bundle);
    expect(step.id).toBe('7_custas');
    expect(step.estimateInCalendarDays).toBe(true);

    const forecast = computeForecast(bundle, step, buildVariables(bundle));
    // Texto em dias corridos não usa a palavra "úteis".
    expect(forecast.text).not.toMatch(/úte/);
    expect(step.estimate(buildVariables(bundle))).toBe('15 dias corridos');
  });

  it('informa dependência do juízo em vez de contagem regressiva', async () => {
    const bundle = await bundleOf('1001', '5002');
    const semTarefa = { ...bundle, tasks: [] };
    const forecast = computeForecast(semTarefa, getStep('9_analise_juiz'), buildVariables(bundle));
    expect(forecast.text).toContain('juízo');
    expect(forecast.remainingBusinessDays).toBeNull();
  });
});

describe('trava da sentença', () => {
  it('exibe o texto padrão enquanto o contato do advogado não é confirmado', async () => {
    const bundle = await bundleOf('1002', '5005');
    const step = resolveCurrentStep(bundle);
    expect(step.id).toBe('15_sentenca');

    const lock = resolveSentenceLock(bundle, step, buildVariables(bundle));
    expect(lock.locked).toBe(true);
    expect(lock.text).toContain('3 dias úteis');
    // A decisão nunca aparece isolada.
    expect(lock.text).not.toMatch(/procedente|improcedente|publicada/i);
  });

  it('permanece travada enquanto não existir campo de contato no portal', async () => {
    // A descoberta não encontrou campo de "contato pós-sentença realizado".
    // Sem ele, a trava nunca abre — que é o comportamento seguro.
    const bundle = await bundleOf('1002', '5005');
    const lock = resolveSentenceLock(bundle, resolveCurrentStep(bundle), buildVariables(bundle));
    expect(lock.locked).toBe(true);
  });

  it('nunca expõe o resultado da sentença gravado no negócio', async () => {
    const bundle = await bundleOf('1002', '5005');
    // O negócio tem 'Resultado da sentença' = 78283 (Parcialmente procedente).
    expect((bundle.deal as Record<string, unknown>).UF_CRM_1638277072652).toBe('78283');

    const json = JSON.stringify(toClientProcess(bundle));
    expect(json).not.toContain('78283');
    expect(json).not.toMatch(/procedente|improcedente/i);
  });

  it('mantém a trava ativa no DTO completo', async () => {
    const bundle = await bundleOf('1002', '5005');
    const dto = toClientProcess(bundle);
    expect(dto.current.lockedForLawyerContact).toBe(true);
    expect(dto.phase.id).toBe(4);
  });
});

describe('linha do tempo', () => {
  it('esconde etapas condicionais que não ocorreram', async () => {
    const bundle = await bundleOf('1001', '5001');
    const timeline = buildTimeline(bundle, resolveCurrentStep(bundle), buildVariables(bundle));
    const ids = timeline.flatMap((g) => g.steps.map((s) => s.stepId));

    // Nenhuma diligência, audiência ou emenda ocorreu neste caso.
    expect(ids).not.toContain('11_diligencias');
    expect(ids).not.toContain('12_audiencia');
    expect(ids).not.toContain('10_emenda');
    // As etapas da sequência principal continuam visíveis para dar previsibilidade.
    expect(ids).toContain('15_sentenca');
    expect(ids).toContain('26_encerramento');
  });

  it('mostra a etapa condicional que ocorreu no histórico', async () => {
    // No portal real não há estágio de emenda; a notificação à empresa
    // (C191:UC_FQ15AK) é a condicional que de fato existe.
    const bundle = await bundleOf('1001', '5001');
    const comNotificacao = {
      ...bundle,
      stageHistory: [
        ...bundle.stageHistory,
        {
          ID: 'x',
          TYPE_ID: '2',
          OWNER_ID: bundle.deal.ID,
          CREATED_TIME: new Date().toISOString(),
          CATEGORY_ID: String(ONBOARDING_CATEGORY_ID),
          STAGE_SEMANTIC_ID: 'P',
          STAGE_ID: 'C191:UC_FQ15AK',
        },
      ],
    };
    const timeline = buildTimeline(
      comNotificacao,
      resolveCurrentStep(bundle),
      buildVariables(bundle),
    );
    expect(timeline.flatMap((g) => g.steps.map((s) => s.stepId))).toContain('4_notificacao');
  });

  it('mantém a última etapa conhecida em estágio operacional fora da trilha', async () => {
    // C307:UC_L1ZQBY "Atendimento aut. com IA" não é etapa da trilha.
    const bundle = await bundleOf('1001', '5002');
    expect(bundle.deal.STAGE_ID).toBe('C307:UC_L1ZQBY');
    const step = resolveCurrentStep(bundle);
    // Cai para o último estágio mapeado do histórico: Defesa / Audiência.
    expect(step.id).toBe('13_defesa');
  });

  it('marca concluídas com a data real do histórico de estágios', async () => {
    const bundle = await bundleOf('1001', '5004');
    const timeline = buildTimeline(bundle, resolveCurrentStep(bundle), buildVariables(bundle));
    const concluded = timeline.flatMap((g) => g.steps).filter((s) => s.status === 'concluida');
    expect(concluded.some((s) => s.completedAt !== null)).toBe(true);
    expect(concluded.every((s) => s.completedAt === null || /^\d{4}-\d{2}-\d{2}$/.test(s.completedAt))).toBe(true);
  });

  it('tem exatamente uma etapa em andamento', async () => {
    const bundle = await bundleOf('1001', '5004');
    const dto = toClientProcess(bundle);
    const andamento = dto.timeline.flatMap((g) => g.steps).filter((s) => s.status === 'em_andamento');
    expect(andamento).toHaveLength(1);
    expect(andamento[0]!.stepId).toBe('24_alvara');
  });
});

describe('título amigável do caso', () => {
  it('usa a parte contrária e o número do processo', async () => {
    const bundle = await bundleOf('1001', '5003');
    const dto = toClientProcess(bundle);
    expect(dto.title).toBe('Multipropriedade Litoral Ltda — processo 0001514-83.2025.8.16.0165');
  });

  it('normaliza nome de réu em caixa alta', async () => {
    const bundle = await bundleOf('1001', '5004');
    const dto = toClientProcess(bundle);
    expect(dto.title).toContain('Seguradora Nacional S.a.');
    expect(dto.title).not.toContain('SEGURADORA NACIONAL');
  });

  it('nunca usa o TITLE interno do negócio', async () => {
    for (const contato of ['1001', '1002', '1003']) {
      for (const bundle of await repo.listDealBundlesForContact(contato)) {
        const dto = toClientProcess(bundle);
        expect(dto.title).not.toMatch(/CS - Gestão Processual|CS - Onboarding|ID: \d+/);
      }
    }
  });

  it('cai para o número do processo quando não há réu', async () => {
    const bundle = await bundleOf('1001', '5003');
    const semReu = { ...bundle, deal: { ...bundle.deal, UF_CRM_1598022884029: '' } };
    expect(toClientProcess(semReu).title).toBe('Processo 0001514-83.2025.8.16.0165');
  });
});

describe('leitura do rito sem campo dedicado', () => {
  it('reconhece Juizado pelas custas dispensadas - JEC', () => {
    expect(riteFromCaseData({ courtFeesStatusId: '105897' })).toBe('juizado_especial');
  });

  it('reconhece o segmento pelo número CNJ', () => {
    // Justiça do Trabalho (segmento 5) não é Juizado Especial Cível.
    expect(riteFromCaseData({ caseNumber: '0001514-83.2025.5.09.0001' })).toBe('vara_civel');
  });

  it('usa o texto do juízo quando existe', () => {
    expect(riteFromCaseData({ courtText: '2º Juizado Especial Cível' })).toBe('juizado_especial');
    expect(riteFromCaseData({ courtText: '5ª Vara Cível de Curitiba' })).toBe('vara_civel');
  });

  it('devolve indefinido quando não há sinal, e o painel mostra os dois prazos', () => {
    expect(riteFromCaseData({ caseNumber: '0001514-83.2025.8.16.0165' })).toBe('indefinido');
    expect(getStep('11_citacao').estimate({ rite: 'indefinido' })).toContain('Juizado');
  });
});

describe('sem repetição na Tela 3', () => {
  it('o texto da etapa de custas não repete o bloco de pagamento', async () => {
    const bundle = await bundleOf('1003', '5006');
    const dto = toClientProcess(bundle);
    expect(dto.courtFeesInstructions).toBeTruthy();
    // O link aparece uma única vez, no bloco dedicado.
    expect(dto.current.text).not.toContain('pagamento.exemplo.com.br');
    expect(dto.courtFeesInstructions).toContain('pagamento.exemplo.com.br');
  });

  it('o texto da etapa de documentos não repete a lista', async () => {
    const bundle = await bundleOf('1001', '5001');
    const dto = toClientProcess(bundle);
    expect(dto.pendingDocuments.length).toBeGreaterThan(0);
    expect(dto.current.text).not.toContain('Comprovante de residência');
    expect(dto.pendingDocuments).toContain('Comprovante de residência atualizado');
  });
});
