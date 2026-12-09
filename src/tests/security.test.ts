import { describe, expect, it } from 'vitest';

import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import { clientProcessSchema, processSummarySchema } from '@/lib/dto/client-process';
import { toClientProcess, toProcessSummary } from '@/lib/trail/resolve';

const repo = new MockBitrixRepository();

/** Marcadores que só existem no lado interno do Bitrix24. */
const VAZAMENTOS = [
  /\[USER=\d+\]/i, // BBCode de menção
  /\[\/USER\]/i,
  /honorários (internos|contratuais)/i, // valores internos do escritório
  /estagiári/i,
  /minutar/i, // nome técnico de tarefa
  /art\.\s?\d+/i, // citação de artigo em título de tarefa
  /fls\.\s?\d+/i, // folhas dos autos
  /uso interno/i,
  /não repassar/i,
  /Dra?\.\s/i, // nome de advogado vindo de tarefa
  /eproc|projudi|pje/i, // sistemas internos citados em tarefas
];

async function todosOsProcessos() {
  const contatos = ['1001', '1002', '1003'];
  const saida: unknown[] = [];
  for (const contato of contatos) {
    for (const bundle of await repo.listDealBundlesForContact(contato)) {
      saida.push(clientProcessSchema.parse(toClientProcess(bundle)));
      saida.push(processSummarySchema.parse(toProcessSummary(bundle)));
    }
  }
  return saida;
}

describe('bloqueio de vazamento interno', () => {
  it('nenhum DTO carrega descrição, BBCode ou dado interno de tarefa', async () => {
    const json = JSON.stringify(await todosOsProcessos());
    for (const padrao of VAZAMENTOS) {
      expect(json, `padrão interno encontrado no JSON da API: ${padrao}`).not.toMatch(padrao);
    }
  });

  it('nenhum DTO carrega chave UF_CRM_ nem campo cru do Bitrix', async () => {
    const json = JSON.stringify(await todosOsProcessos());
    expect(json).not.toContain('UF_CRM_');
    expect(json).not.toContain('STAGE_ID');
    expect(json).not.toContain('CATEGORY_ID');
    expect(json).not.toContain('CONTACT_ID');
    expect(json).not.toContain('DESCRIPTION');
  });

  it('o schema strict rejeita qualquer campo extra que escape da sanitização', async () => {
    const bundle = (await repo.listDealBundlesForContact('1001'))[0]!;
    const contaminado = {
      ...toClientProcess(bundle),
      descricaoInterna: 'Minutar réplica art. 351',
    };
    expect(() => clientProcessSchema.parse(contaminado)).toThrow();
  });

  it('nenhuma descrição interna de tarefa aparece no JSON, nem em parte', async () => {
    const json = JSON.stringify(await todosOsProcessos());

    for (const contato of ['1001', '1002', '1003']) {
      for (const bundle of await repo.listDealBundlesForContact(contato)) {
        for (const task of bundle.tasks) {
          expect(task.description, 'o cenário precisa ter descrição interna').toBeTruthy();
          // Nem a descrição inteira, nem qualquer frase dela.
          expect(json).not.toContain(task.description);
          for (const frase of task.description!.split('.').map((f) => f.trim()).filter((f) => f.length > 12)) {
            expect(json, `trecho interno vazou: ${frase}`).not.toContain(frase);
          }
        }
      }
    }
  });

  it('títulos técnicos das tarefas nunca chegam ao cliente', async () => {
    const bundle = (await repo.getDealBundle('1001', '5003'))!;
    const tituloTecnico = bundle.tasks[0]!.title;
    expect(tituloTecnico).toContain('Minutar réplica');

    const json = JSON.stringify(clientProcessSchema.parse(toClientProcess(bundle)));
    expect(json).not.toContain(tituloTecnico);
  });
});
