import { describe, expect, it } from 'vitest';

import { SUBSTEP_HOSTS, classifyTask } from '@/config/process-substeps';
import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import { clientProcessSchema } from '@/lib/dto/client-process';
import { resolveCurrentStep, resolveSubsteps, toClientProcess } from '@/lib/trail/resolve';
import type { RawDealBundle } from '@/lib/bitrix/types';

const repo = new MockBitrixRepository();

async function bundleOf(contactId: string, dealId: string): Promise<RawDealBundle> {
  const bundle = await repo.getDealBundle(contactId, dealId);
  if (!bundle) throw new Error(`Cenário ausente: ${dealId}`);
  return bundle;
}

describe('classificação das tarefas de prazo', () => {
  it('reconhece os movimentos pelos títulos reais do escritório', () => {
    expect(classifyTask('Prazo - Emenda à inicial art. 321 CPC - VC - ID: 5008')?.id).toBe('emenda');
    expect(classifyTask('Prazo - Esclarecimentos ao juízo - ID: 5008')?.id).toBe('esclarecimentos');
    expect(classifyTask('Prazo - Embargos de Declaração - ID: 1')?.id).toBe('embargos');
    expect(
      classifyTask('Prazo - Recebimento de recurso - VC - Contrarrazões/Contraminuta - VC')?.id,
    ).toBe('contrarrazoes');
    expect(classifyTask('Prazo - Apelação - ID: 2')?.id).toBe('recurso');
    expect(classifyTask('Prazo - Minutar réplica art. 351 - VC')?.id).toBe('replica');
  });

  it('ignora acento e caixa', () => {
    expect(classifyTask('PRAZO - EMENDA A INICIAL')?.id).toBe('emenda');
    expect(classifyTask('prazo - contrarrazoes')?.id).toBe('contrarrazoes');
  });

  it('devolve nulo para tarefa que não é movimento conhecido', () => {
    expect(classifyTask('Conferir andamento no eproc - rotina interna')).toBeNull();
    expect(classifyTask('Ligar para o cliente')).toBeNull();
    expect(classifyTask('')).toBeNull();
  });
});

describe('subníveis da etapa macro', () => {
  it('monta um subnível por tarefa aberta reconhecida', async () => {
    const bundle = await bundleOf('1003', '5008');
    const step = resolveCurrentStep(bundle);
    expect(step.id).toBe('9_analise_juiz');
    expect(SUBSTEP_HOSTS.has(step.id)).toBe(true);

    const ids = resolveSubsteps(bundle, step).map((s) => s.id);
    expect(ids).toContain('emenda');
    expect(ids).toContain('esclarecimentos');
  });

  it('não usa tarefa já concluída', async () => {
    const bundle = await bundleOf('1003', '5008');
    // A réplica do cenário está com status 5 (concluída).
    const ids = resolveSubsteps(bundle, resolveCurrentStep(bundle)).map((s) => s.id);
    expect(ids).not.toContain('replica');
  });

  it('não inventa subnível para tarefa de rotina interna', async () => {
    const bundle = await bundleOf('1003', '5008');
    const substeps = resolveSubsteps(bundle, resolveCurrentStep(bundle));
    // Três tarefas abertas, mas só duas são movimentos conhecidos.
    expect(substeps).toHaveLength(2);
  });

  it('marca o movimento cujo prazo foi superado', async () => {
    const bundle = await bundleOf('1003', '5008');
    const substeps = resolveSubsteps(bundle, resolveCurrentStep(bundle));
    const esclarecimentos = substeps.find((s) => s.id === 'esclarecimentos');
    expect(esclarecimentos?.overdue).toBe(true);
    expect(substeps.find((s) => s.id === 'emenda')?.overdue).toBe(false);
  });

  it('não exibe subnível em etapa que não hospeda movimentos', async () => {
    // Alvará expedido não é etapa hospedeira.
    const bundle = await bundleOf('1001', '5004');
    const step = resolveCurrentStep(bundle);
    expect(SUBSTEP_HOSTS.has(step.id)).toBe(false);
    expect(resolveSubsteps(bundle, step)).toHaveLength(0);
  });

  it('anexa os subníveis à etapa em andamento da linha do tempo', async () => {
    const bundle = await bundleOf('1003', '5008');
    const dto = clientProcessSchema.parse(toClientProcess(bundle));

    expect(dto.current.substeps.length).toBe(2);
    const emAndamento = dto.timeline
      .flatMap((g) => g.steps)
      .filter((s) => s.status === 'em_andamento');
    expect(emAndamento).toHaveLength(1);
    expect(emAndamento[0]!.substeps.length).toBe(2);

    // Nenhuma outra etapa carrega subnível.
    const outras = dto.timeline.flatMap((g) => g.steps).filter((s) => s.status !== 'em_andamento');
    expect(outras.every((s) => s.substeps.length === 0)).toBe(true);
  });
});

describe('subníveis não vazam dado interno', () => {
  it('nenhum título técnico de tarefa aparece no JSON', async () => {
    const bundle = await bundleOf('1003', '5008');
    const json = JSON.stringify(clientProcessSchema.parse(toClientProcess(bundle)));

    for (const task of bundle.tasks) {
      expect(json).not.toContain(task.title);
      expect(json).not.toContain(task.description);
    }
    expect(json).not.toMatch(/art\.\s?\d+|USER=|eproc|fls\.|Dra\.|honorários contratuais/i);
  });

  it('o texto exibido é o homologado, não o da tarefa', async () => {
    const bundle = await bundleOf('1003', '5008');
    const emenda = resolveSubsteps(bundle, resolveCurrentStep(bundle)).find(
      (s) => s.id === 'emenda',
    );
    expect(emenda?.label).toBe('Ajustes pedidos pelo juiz');
    expect(emenda?.text).toContain('O juiz pediu ajustes');
    expect(emenda?.text).not.toContain('321');
  });
});
