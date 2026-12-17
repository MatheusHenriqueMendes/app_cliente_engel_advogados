/**
 * Modo demonstração.
 *
 * Uma build estática do painel, com dados fictícios, para os gestores da Engel
 * revisarem os textos da trilha, as fases e a navegação sem que nenhum dado de
 * cliente real saia do Bitrix24.
 *
 * A demo reaproveita a mesma matriz da trilha, as mesmas funções de tradução e
 * os mesmos componentes do app. O que muda é só a origem dos dados e a
 * ausência de sessão: tudo é gerado em tempo de build.
 */

import { MockBitrixRepository } from '@/lib/bitrix/mock-repository';
import { clientProcessSchema, processSummarySchema } from '@/lib/dto/client-process';
import { toClientProcess, toProcessSummary } from '@/lib/trail/resolve';
import { formatCpf, onlyDigits } from '@/lib/cpf';

const repo = new MockBitrixRepository();

/** Contatos fictícios oferecidos na tela de acesso da demo. */
export const DEMO_CONTACTS = [
  {
    id: '1001',
    firstName: 'Mariana',
    cpf: '52998224725',
    chave: 'HJKM-4T9-PQR',
    resumo: 'Quatro casos: documentos pendentes, prazo superado e alvará',
  },
  {
    id: '1002',
    firstName: 'Rafael',
    cpf: '11144477735',
    chave: 'XBNC-78V-WYD',
    resumo: 'Um caso em sentença, com a trava de contato do advogado',
  },
  {
    id: '1003',
    firstName: 'Helena',
    cpf: '39053344705',
    chave: 'QRTU-346-FGH',
    resumo: 'Custas a pagar, um caso com emenda em curso e um arquivado',
  },
] as const;

export function demoContactByCpf(cpf: string) {
  const alvo = onlyDigits(cpf);
  return DEMO_CONTACTS.find((c) => c.cpf === alvo) ?? null;
}

export function demoContactById(id: string) {
  return DEMO_CONTACTS.find((c) => c.id === id) ?? null;
}

export function formattedDemoCpf(cpf: string): string {
  return formatCpf(cpf);
}

/** Resumos de um contato, já passados pelo mesmo schema estrito do app. */
export async function demoSummaries(contactId: string) {
  const bundles = await repo.listDealBundlesForContact(contactId);
  return bundles.map((b) => processSummarySchema.parse(toProcessSummary(b)));
}

/** Processo completo, pela mesma tradução que o app usa em produção. */
export async function demoProcess(contactId: string, dealId: string) {
  const bundle = await repo.getDealBundle(contactId, dealId);
  if (!bundle) return null;
  return clientProcessSchema.parse(toClientProcess(bundle));
}

/** Todos os pares contato/processo, para gerar as páginas estáticas. */
export async function demoRoutes(): Promise<Array<{ contato: string; id: string }>> {
  const rotas: Array<{ contato: string; id: string }> = [];
  for (const contato of DEMO_CONTACTS) {
    for (const bundle of await repo.listDealBundlesForContact(contato.id)) {
      rotas.push({ contato: contato.id, id: bundle.deal.ID });
    }
  }
  return rotas;
}
