import type { RawContact, RawDealBundle } from './types';

/**
 * Contrato único de acesso aos dados. Mock e REST implementam a mesma
 * interface, e a UI nunca sabe qual das duas está ativa.
 */
export interface BitrixRepository {
  readonly mode: 'mock' | 'rest';

  /** Busca o contato pelo CPF, com e sem pontuação. */
  findContactByCpf(cpf: string): Promise<RawContact | null>;

  /**
   * Negócios do funil configurado pertencentes ao contato, já acompanhados do
   * histórico de estágios e das tarefas de "Gestão de prazo".
   */
  listDealBundlesForContact(contactId: string): Promise<RawDealBundle[]>;

  /**
   * Um único negócio. Retorna `null` quando o negócio não pertence ao contato
   * ou não está no funil configurado — a barreira contra IDOR.
   */
  getDealBundle(contactId: string, dealId: string): Promise<RawDealBundle | null>;
}
