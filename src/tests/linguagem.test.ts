import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { SUBSTEPS } from '@/config/process-substeps';
import { PHASES, TRAIL_STEPS, type TrailVariables } from '@/config/process-trail';
import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import { clientProcessSchema } from '@/lib/dto/client-process';
import { toClientProcess } from '@/lib/trail/resolve';

const repo = new MockBitrixRepository();

/** Termos proibidos pelas diretrizes de comunicação da Engel. */
const PROIBIDOS = [/\brápid[oa]s?\b/i, /\bfácil|\bfáceis\b/i, /conte com a gente/i];

const RITOS = ['vara_civel', 'juizado_especial', 'indefinido'] as const;

function todosOsTextosDaTrilha(): string[] {
  const textos: string[] = [];
  for (const rito of RITOS) {
    const vars: TrailVariables = {
      rite: rito,
      caseNumber: '0000000-00.2026.8.16.0001',
      pendingDocuments: ['Documento A'],
      amendmentItems: ['Item A'],
      hearingDateTime: '01/01/2027 às 10:00',
      courtFeesInstructions: 'Guia anexa.',
      obligationDescription: 'reativar a conta',
    };
    for (const step of TRAIL_STEPS) {
      textos.push(step.title, step.text(vars), step.estimate(vars), step.nextStep);
    }
  }
  for (const phase of PHASES) textos.push(phase.title, phase.summary);
  // Os subníveis também são texto que o cliente lê.
  for (const sub of SUBSTEPS) textos.push(sub.label, sub.text);
  return textos;
}

describe('diretrizes de linguagem', () => {
  it('nenhum texto da trilha usa ponto de exclamação', () => {
    for (const texto of todosOsTextosDaTrilha()) {
      expect(texto, `exclamação encontrada em: ${texto}`).not.toContain('!');
    }
  });

  it('nenhum texto da trilha usa os termos proibidos', () => {
    for (const texto of todosOsTextosDaTrilha()) {
      for (const termo of PROIBIDOS) {
        expect(texto, `termo proibido em: ${texto}`).not.toMatch(termo);
      }
    }
  });

  it('nenhuma resposta de API usa exclamação ou termo proibido', async () => {
    for (const contato of ['1001', '1002', '1003']) {
      for (const bundle of await repo.listDealBundlesForContact(contato)) {
        const json = JSON.stringify(clientProcessSchema.parse(toClientProcess(bundle)));
        expect(json).not.toContain('!');
        for (const termo of PROIBIDOS) expect(json).not.toMatch(termo);
      }
    }
  });

  it('nenhum texto visível na interface usa exclamação ou termo proibido', () => {
    const arquivos = [
      'src/components/AccessFlow.tsx',
      'src/components/ProcessOverview.tsx',
      'src/components/ProcessDetail.tsx',
      'src/components/Footer.tsx',
      'src/components/AppHeader.tsx',
      'src/app/not-found.tsx',
    ];

    for (const arquivo of arquivos) {
      const fonte = readFileSync(arquivo, 'utf-8');
      // Só o texto entre aspas simples/duplas que o usuário lê, ignorando
      // operadores de código (!==, !variavel, etc.).
      const literais = fonte.match(/(['"])(?:(?!\1)[^\\]|\\.)*\1/g) ?? [];
      for (const literal of literais) {
        if (literal.includes('!')) {
          expect.fail(`exclamação em ${arquivo}: ${literal}`);
        }
        for (const termo of PROIBIDOS) {
          expect(literal, `termo proibido em ${arquivo}`).not.toMatch(termo);
        }
      }

      // Texto solto em JSX, fora de aspas.
      const jsxTexto = fonte.replace(/(['"])(?:(?!\1)[^\\]|\\.)*\1/g, '');
      for (const termo of PROIBIDOS) {
        expect(jsxTexto, `termo proibido em JSX de ${arquivo}`).not.toMatch(termo);
      }
    }
  });

  it('todo prazo é apresentado como estimativa, nunca como promessa', () => {
    const promessas = [/garantimos/i, /com certeza/i, /certamente ser/i, /prometemos/i];
    for (const texto of todosOsTextosDaTrilha()) {
      for (const promessa of promessas) {
        expect(texto, `promessa encontrada em: ${texto}`).not.toMatch(promessa);
      }
    }
  });
});
