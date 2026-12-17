import { describe, expect, it } from 'vitest';

import {
  TAMANHO_CHAVE,
  formatarChave,
  formatoValido,
  normalizarChave,
} from '@/lib/access-key';
import { chaveConfere, gerarChave } from '@/lib/access-key.server';
import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import { CONTACT_ACCESS_KEY_FIELD } from '@/config/bitrix-fields';
import { clientProcessSchema, processSummarySchema } from '@/lib/dto/client-process';
import { toClientProcess, toProcessSummary } from '@/lib/trail/resolve';

describe('geração da chave', () => {
  it('tem o tamanho definido e só usa o alfabeto sem ambiguidade', () => {
    for (let i = 0; i < 200; i += 1) {
      const chave = gerarChave();
      expect(chave).toHaveLength(TAMANHO_CHAVE);
      // Nada de 0, O, 1, I, L, 5, S, 2 ou Z: confundem ao ditar.
      expect(chave).not.toMatch(/[0O1ILS5Z2]/);
      expect(formatoValido(chave)).toBe(true);
    }
  });

  it('não repete chave em um lote grande', () => {
    const lote = new Set(Array.from({ length: 2000 }, () => gerarChave()));
    expect(lote.size).toBe(2000);
  });

  it('formata em blocos de 4-3-3', () => {
    expect(formatarChave('HJKM4T9PQR')).toBe('HJKM-4T9-PQR');
    expect(formatarChave('hjkm4t9pqr')).toBe('HJKM-4T9-PQR');
  });
});

describe('conferência da chave', () => {
  it('ignora caixa, hífen e espaço', () => {
    expect(chaveConfere('hjkm-4t9-pqr', 'HJKM4T9PQR')).toBe(true);
    expect(chaveConfere('  HJKM 4T9 PQR ', 'HJKM-4T9-PQR')).toBe(true);
  });

  it('recusa chave errada', () => {
    expect(chaveConfere('HJKM-4T9-PQX', 'HJKM-4T9-PQR')).toBe(false);
    expect(chaveConfere('HJKM-4T9-PQ', 'HJKM-4T9-PQR')).toBe(false);
  });

  it('recusa quando o cadastro não tem chave', () => {
    // Sem isso, cliente sem chave cadastrada entraria com qualquer coisa.
    expect(chaveConfere('', '')).toBe(false);
    expect(chaveConfere('QUALQUERCO', '')).toBe(false);
    expect(chaveConfere('', 'HJKM4T9PQR')).toBe(false);
  });

  it('recusa formato inválido antes de consultar o Bitrix', () => {
    expect(formatoValido('curta')).toBe(false);
    expect(formatoValido('HJKM4T9PQRX')).toBe(false);
    // O alfabeto não tem 0 nem O.
    expect(formatoValido('HJKM4T90QR')).toBe(false);
  });

  it('normaliza acento, que pode entrar por teclado de celular', () => {
    expect(normalizarChave('HJKM-4T9-PQR')).toBe('HJKM4T9PQR');
    expect(normalizarChave('hjkm 4t9 pqr')).toBe('HJKM4T9PQR');
  });
});

describe('a chave nunca atravessa para o cliente', () => {
  it('nenhum DTO de processo carrega a chave de acesso', async () => {
    const repo = new MockBitrixRepository();
    const saida: unknown[] = [];
    for (const contato of ['1001', '1002', '1003']) {
      for (const bundle of await repo.listDealBundlesForContact(contato)) {
        saida.push(clientProcessSchema.parse(toClientProcess(bundle)));
        saida.push(processSummarySchema.parse(toProcessSummary(bundle)));
      }
    }
    const json = JSON.stringify(saida);
    expect(json).not.toContain(CONTACT_ACCESS_KEY_FIELD);
    for (const chave of ['HJKM-4T9-PQR', 'XBNC-78V-WYD', 'QRTU-346-FGH']) {
      expect(json).not.toContain(chave);
      expect(json).not.toContain(normalizarChave(chave));
    }
  });

  it('o contato do mock tem chave cadastrada, e ela confere', async () => {
    const repo = new MockBitrixRepository();
    const contato = await repo.findContactByCpf('52998224725');
    const cadastrada = String((contato as Record<string, unknown>)[CONTACT_ACCESS_KEY_FIELD] ?? '');
    expect(cadastrada).toBeTruthy();
    expect(chaveConfere('hjkm4t9pqr', cadastrada)).toBe(true);
    expect(chaveConfere('XBNC-78V-WYD', cadastrada)).toBe(false);
  });
});
