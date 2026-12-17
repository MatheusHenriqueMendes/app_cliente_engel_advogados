/**
 * SUBNÍVEIS DAS ETAPAS MACRO
 * ---------------------------------------------------------------------------
 * Dentro de uma etapa macro acontecem movimentos menores — emenda,
 * esclarecimentos, embargos, contrarrazões, recurso. Eles não têm estágio
 * próprio no funil 307: o que existe é uma tarefa de prazo no grupo
 * "Gestão de prazos" do Bitrix24.
 *
 * REGRA DE SEGURANÇA DESTE ARQUIVO
 * O título da tarefa é interno e jamais é exibido. Ele serve apenas para
 * reconhecer, por padrão de texto, de qual movimento se trata. O que o cliente
 * lê é sempre o `label` e o `text` escritos aqui, já homologados.
 *
 * Tarefa aberta que não casa com nenhum padrão não vira subnível nenhum. O
 * silêncio é o comportamento seguro: é melhor não mostrar um movimento do que
 * mostrar texto interno do escritório.
 */

import type { TrailStepId } from './process-trail';

export type SubstepId =
  | 'emenda'
  | 'esclarecimentos'
  | 'embargos'
  | 'contrarrazoes'
  | 'recurso'
  | 'replica'
  | 'provas'
  | 'audiencia';

export interface SubstepDefinition {
  id: SubstepId;
  /** Nome exibido ao cliente. */
  label: string;
  /** Explicação curta, em linguagem simples. */
  text: string;
  /**
   * Padrões reconhecidos no título da tarefa, já sem acentos e em minúsculas.
   * Ordem importa: o primeiro que casar vence.
   */
  patterns: RegExp[];
}

/**
 * Etapas macro que podem abrigar subníveis.
 * Fora delas, nenhum subnível é exibido, mesmo que haja tarefa aberta.
 */
export const SUBSTEP_HOSTS: ReadonlySet<TrailStepId> = new Set<TrailStepId>([
  '9_analise_juiz',
  '11_citacao',
  '13_defesa',
  '14_impugnacao',
  '15_provas',
  '15_sentenca',
  '16_recurso',
  '17_julgamento_recurso',
]);

export const SUBSTEPS: readonly SubstepDefinition[] = [
  {
    id: 'emenda',
    label: 'Ajustes pedidos pelo juiz',
    text: 'O juiz pediu ajustes ou documentos antes de seguir adiante. Nossa equipe está preparando a resposta e entra em contato se precisar de algo seu.',
    patterns: [/\bemenda\b/, /emendar/, /art\.?\s*321/],
  },
  {
    id: 'esclarecimentos',
    label: 'Esclarecimentos ao juízo',
    text: 'O juiz pediu esclarecimentos sobre um ponto do processo. Estamos preparando a resposta.',
    patterns: [/esclarecimento/, /\bdespacho\b/, /cumprir determinacao/],
  },
  {
    id: 'embargos',
    label: 'Pedido de correção da decisão',
    text: 'Pedimos ao juiz que esclareça ou corrija um ponto da decisão. É um pedido de ajuste do texto, não um recurso para mudar o resultado.',
    patterns: [/embargos? de declaracao/, /\bembdecl\b/, /\bembargos\b/],
  },
  {
    id: 'contrarrazoes',
    label: 'Nossa resposta ao recurso',
    text: 'A empresa recorreu e estamos apresentando a nossa resposta ao tribunal.',
    patterns: [/contrarrazoes/, /contraminuta/, /contra-?razoes/],
  },
  {
    id: 'recurso',
    label: 'Nosso recurso',
    text: 'Estamos levando o caso para a instância superior reanalisar a decisão.',
    patterns: [/apelacao/, /recurso inominado/, /\brecurso\b/, /agravo/],
  },
  {
    id: 'replica',
    label: 'Nossa resposta à defesa',
    text: 'Estamos rebatendo os argumentos e os documentos apresentados pela empresa.',
    patterns: [/replica/, /impugnacao a contestacao/, /impugnar defesa/, /art\.?\s*351/],
  },
  {
    id: 'provas',
    label: 'Produção de provas',
    text: 'Estamos reunindo o que o juiz definiu para esclarecer os fatos. Avisamos se precisarmos de algo de você.',
    patterns: [/pericia/, /\bprovas?\b/, /\btestemunha/, /quesitos/],
  },
  {
    id: 'audiencia',
    label: 'Preparação da audiência',
    text: 'Estamos preparando a audiência. Enviaremos orientações antes do dia.',
    patterns: [/audiencia/, /\bconciliacao\b/, /\binstrucao\b/],
  },
] as const;

/** Remove acentos e baixa a caixa, para o padrão não depender de grafia. */
export function normalizeTitle(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Identifica o movimento a partir do título interno da tarefa.
 * Devolve `null` quando nada casa — e então nada é exibido.
 */
export function classifyTask(title: string): SubstepDefinition | null {
  const normalizado = normalizeTitle(title);
  for (const substep of SUBSTEPS) {
    if (substep.patterns.some((p) => p.test(normalizado))) return substep;
  }
  return null;
}
