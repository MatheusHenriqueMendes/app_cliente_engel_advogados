import { MockBitrixRepository } from './mock-repository';
import type { BitrixRepository } from './repository';
import { RestBitrixRepository } from './rest-repository';

export type { BitrixRepository } from './repository';
export * from './types';

let instance: BitrixRepository | null = null;

/**
 * Alterna entre mock e Bitrix24 real pela variável `USE_BITRIX_MOCK`.
 * O mock também entra como rede de segurança quando o webhook não está
 * configurado, para o painel nunca cair por configuração ausente.
 */
export function getRepository(): BitrixRepository {
  if (instance) return instance;

  const useMock = (process.env.USE_BITRIX_MOCK ?? 'true').toLowerCase() !== 'false';
  const hasWebhook = Boolean(process.env.BITRIX24_WEBHOOK_URL);

  if (useMock || !hasWebhook) {
    if (!useMock && !hasWebhook) {
      // eslint-disable-next-line no-console
      console.warn('[bitrix] BITRIX24_WEBHOOK_URL ausente. Seguindo com a camada de mock.');
    }
    instance = new MockBitrixRepository();
  } else {
    instance = new RestBitrixRepository();
  }

  return instance;
}

/** Usado nos testes para forçar uma implementação. */
export function setRepository(repository: BitrixRepository | null): void {
  instance = repository;
}
