/**
 * MATRIZ OFICIAL DA TRILHA DO CLIENTE — Engel Advogados
 * ---------------------------------------------------------------------------
 * Módulo de configuração desacoplado. Nenhum componente de UI escreve texto de
 * etapa por conta própria: tudo vem daqui.
 *
 * Os IDs são únicos e estáveis porque a numeração visual do documento original
 * repete os números 11 e 15. A numeração exibida ao cliente fica em
 * `displayNumber` e nunca é usada como chave.
 *
 * Regras de linguagem aplicadas a todo texto deste arquivo:
 *  - sem ponto de exclamação;
 *  - sem "rápido", "fácil" ou "conte com a gente";
 *  - prazo sempre como estimativa, nunca como promessa;
 *  - sem juridiquês sem tradução ao lado.
 */

export type RiteKind = 'vara_civel' | 'juizado_especial' | 'indefinido';

export type PhaseId = 1 | 2 | 3 | 4 | 5;

export interface Phase {
  id: PhaseId;
  title: string;
  /** Frase curta que responde "onde estou?" no nível da macrofase. */
  summary: string;
}

export const PHASES: readonly Phase[] = [
  { id: 1, title: 'Início do caso', summary: 'Contrato, estratégia e documentos.' },
  { id: 2, title: 'Preparação do processo', summary: 'Petição, revisão e protocolo.' },
  { id: 3, title: 'Andamento no processo', summary: 'Análise do juiz, defesa da empresa e provas.' },
  { id: 4, title: 'Decisão e recurso', summary: 'Sentença e eventual recurso.' },
  { id: 5, title: 'Execução', summary: 'Cobrança do valor e encerramento.' },
] as const;

export type TrailStepId =
  | '1_contrato'
  | '2_estrategia'
  | '3_documentos'
  | '4_notificacao'
  | '5_peticao'
  | '6_revisao'
  | '7_custas'
  | '8_protocolada'
  | '9_analise_juiz'
  | '10_emenda'
  | '11_citacao'
  | '11_diligencias'
  | '12_audiencia'
  | '13_defesa'
  | '14_impugnacao'
  | '15_provas'
  | '15_sentenca'
  | '16_recurso'
  | '17_julgamento_recurso'
  | '18_transito'
  | '19_cumprimento'
  | '20_pagamento'
  | '20b_obrigacao_fazer'
  | '21_impugnacao_execucao'
  | '22_bloqueio'
  | '22a_busca_bens'
  | '23_deposito'
  | '24_alvara'
  | '25_repasse'
  | '26_encerramento';

/**
 * Variáveis dinâmicas seguras. Todas vêm de campos do Negócio 307 já
 * homologados para exibição ao cliente. Nada aqui pode conter texto interno.
 */
export interface TrailVariables {
  /** `8_protocolada` — número oficial dos autos. */
  caseNumber?: string | null;
  /** `3_documentos` — lista de documentos pendentes do cliente. */
  pendingDocuments?: string[];
  /** `10_emenda` — itens solicitados pelo juiz. */
  amendmentItems?: string[];
  /** `12_audiencia` — data e hora da audiência, já formatadas. */
  hearingDateTime?: string | null;
  /** `7_custas` — orientações de pagamento das custas. */
  courtFeesInstructions?: string | null;
  /** `20b_obrigacao_fazer` — o que o juiz determinou, em linguagem simples. */
  obligationDescription?: string | null;
  /** Rito do processo, usado nas etapas parametrizadas. */
  rite: RiteKind;
}

export interface TrailStep {
  id: TrailStepId;
  /** Número mostrado ao cliente. Pode repetir entre etapas distintas. */
  displayNumber: string;
  phase: PhaseId;
  title: string;
  /** Texto exibido ao cliente. Recebe as variáveis seguras. */
  text: (v: TrailVariables) => string;
  /** Prazo estimado, em palavras. Nunca uma promessa. */
  estimate: (v: TrailVariables) => string;
  /**
   * Estimativa em dias úteis usada para calcular a previsão de atualização.
   * `null` quando a etapa depende exclusivamente do juízo ou já está concluída.
   */
  estimateBusinessDays: (v: TrailVariables) => number | null;
  /** Quando true, o painel informa que o prazo depende do juízo ou do tribunal. */
  awaitsCourt: boolean;
  /** Etapa condicional: só aparece na linha do tempo se ocorreu ou está ativa. */
  conditional: boolean;
  /** Próximo passo, em linguagem do cliente. */
  nextStep: string;
  /** Etapa seguinte na sequência principal, quando existe. */
  nextStepId: TrailStepId | null;
  /** Quando true, a etapa já nasce concluída (marco, não espera). */
  isMilestone?: boolean;
  /**
   * Quando true, a estimativa é contada em dias corridos, não úteis.
   * Confirmado pela Engel para as custas.
   */
  estimateInCalendarDays?: boolean;
  /** Trava de negócio: o texto não pode ser exibido sem o alinhamento jurídico. */
  requiresLawyerContact?: boolean;
}

const bullets = (items: string[] | undefined): string => {
  if (!items || items.length === 0) return '';
  return items.map((i) => `• ${i}`).join('\n');
};

export const TRAIL_STEPS: readonly TrailStep[] = [
  /* ───────────────────────── FASE 1 — Início do caso ───────────────────── */
  {
    id: '1_contrato',
    displayNumber: '1',
    phase: 1,
    title: 'Contrato assinado',
    text: () => 'Você contratou a Engel. Seu caso entrou na nossa fila de análise.',
    estimate: () => 'Concluída',
    estimateBusinessDays: () => null,
    awaitsCourt: false,
    conditional: false,
    isMilestone: true,
    nextStep: 'Definição da estratégia',
    nextStepId: '2_estrategia',
  },
  {
    id: '2_estrategia',
    displayNumber: '2',
    phase: 1,
    title: 'Definição da estratégia',
    text: () => 'Seu caso está com o advogado responsável, que define o melhor caminho jurídico.',
    estimate: () => '3 dias úteis',
    estimateBusinessDays: () => 3,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Envio de documentos',
    nextStepId: '3_documentos',
  },
  {
    id: '3_documentos',
    displayNumber: '3',
    phase: 1,
    title: 'Documentos do caso',
    text: (v) => {
      const base = 'Precisamos de alguns documentos seus. A lista está neste painel.';
      const list = bullets(v.pendingDocuments);
      return list ? `${base}\n\n${list}` : base;
    },
    estimate: () => '3 a 5 dias úteis; depende do envio',
    estimateBusinessDays: () => 5,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Notificação ou petição inicial',
    nextStepId: '5_peticao',
  },
  {
    id: '4_notificacao',
    displayNumber: '4',
    phase: 1,
    title: 'Notificação à empresa',
    text: () => 'Enviamos uma notificação formal à empresa pedindo a solução do caso.',
    estimate: () => 'Conforme o tipo de caso',
    estimateBusinessDays: () => null,
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Elaboração da petição',
    nextStepId: '5_peticao',
  },

  /* ──────────────────── FASE 2 — Preparação do processo ────────────────── */
  {
    id: '5_peticao',
    displayNumber: '5',
    phase: 2,
    title: 'Elaboração da petição inicial',
    text: () => 'Nossa equipe escreve o pedido que será levado ao juiz.',
    estimate: () => '4 dias úteis',
    estimateBusinessDays: () => 4,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Revisão da petição',
    nextStepId: '6_revisao',
  },
  {
    id: '6_revisao',
    displayNumber: '6',
    phase: 2,
    title: 'Revisão da petição',
    text: () => 'O advogado revisa a petição antes do protocolo.',
    estimate: () => '2 dias úteis',
    estimateBusinessDays: () => 2,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Pagamento de custas ou protocolo',
    nextStepId: '8_protocolada',
  },
  {
    id: '7_custas',
    displayNumber: '7',
    phase: 2,
    title: 'Custas',
    text: (v) => {
      const base = 'O processo exige o pagamento de custas. Os dados estão neste painel.';
      return v.courtFeesInstructions ? `${base}\n\n${v.courtFeesInstructions}` : base;
    },
    // Confirmado pela Engel em 02/12/2026: 15 dias CORRIDOS.
    estimate: () => '15 dias corridos',
    estimateBusinessDays: () => 15,
    estimateInCalendarDays: true,
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Protocolo da ação',
    nextStepId: '8_protocolada',
  },
  {
    id: '8_protocolada',
    displayNumber: '8',
    phase: 2,
    title: 'Ação protocolada',
    text: (v) =>
      v.caseNumber
        ? `Seu processo foi protocolado. Número: ${v.caseNumber}.`
        : 'Seu processo foi protocolado. O número aparece aqui assim que o tribunal o disponibiliza.',
    estimate: () => 'Concluída',
    estimateBusinessDays: () => null,
    awaitsCourt: false,
    conditional: false,
    isMilestone: true,
    nextStep: 'Análise inicial do juiz',
    nextStepId: '9_analise_juiz',
  },

  /* ──────────────────── FASE 3 — Andamento no processo ─────────────────── */
  {
    id: '9_analise_juiz',
    displayNumber: '9',
    phase: 3,
    title: 'Análise inicial do juiz',
    text: () =>
      'O juiz lê a petição e decide sobre pedidos como justiça gratuita ou liminar, quando houver.',
    estimate: () => 'Sem prazo definido; depende do juízo',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: false,
    nextStep: 'Chamada da empresa',
    nextStepId: '11_citacao',
  },
  {
    id: '10_emenda',
    displayNumber: '10',
    phase: 3,
    title: 'Emenda',
    text: (v) => {
      const items = bullets(v.amendmentItems);
      const resumo = items
        ? `Resumindo o que foi pedido:\n${items}`
        : 'Assim que o juiz detalhar o que foi pedido, a lista aparece aqui.';
      return [
        'O juiz analisou o seu processo e pediu alguns ajustes antes de seguir adiante.',
        'Isso se chama "emenda": é como se ele dissesse "antes de continuar, me mande estes documentos ou informações". É algo comum e faz parte do andamento normal do caso.',
        resumo,
        'Nossa equipe vai entrar em contato com você nos próximos dias para recolher esses documentos. Esse pedido tem prazo, então pedimos que nos envie tudo assim que possível. Se faltar algum item, o processo pode ser encerrado sem análise do seu pedido.',
      ].join('\n\n');
    },
    estimate: () => 'Média de 15 dias úteis',
    estimateBusinessDays: () => 15,
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Empresa chamada a responder',
    nextStepId: '11_citacao',
  },
  {
    id: '11_citacao',
    displayNumber: '11',
    phase: 3,
    title: 'Empresa chamada a responder',
    text: () =>
      'A empresa foi comunicada oficialmente sobre o ajuizamento da ação e tem prazo para apresentar defesa.',
    estimate: (v) =>
      v.rite === 'juizado_especial'
        ? 'No Juizado, a defesa é apresentada na audiência'
        : v.rite === 'vara_civel'
          ? 'Vara Cível: 15 dias úteis'
          : 'Vara Cível: 15 dias úteis. Juizado: na audiência',
    estimateBusinessDays: (v) => (v.rite === 'juizado_especial' ? null : 15),
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Defesa da empresa ou audiência',
    nextStepId: '13_defesa',
  },
  {
    id: '11_diligencias',
    displayNumber: '11',
    phase: 3,
    title: 'Diligências para citação',
    text: () =>
      [
        'Ainda não conseguimos encontrar a empresa (ou pessoa) que estamos processando. Ela precisa ser avisada oficialmente do processo para poder se defender, e só assim o caso avança.',
        'Estamos procurando novos endereços e, quando encontrarmos, vamos pedir ao juiz que envie a comunicação nesse local. Isso é comum e não prejudica o seu direito. Assim que houver novidade, lhe atualizaremos.',
      ].join('\n\n'),
    estimate: () => 'Média de 2 meses',
    estimateBusinessDays: () => 40,
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Audiência, se houver, ou apresentação de defesa',
    nextStepId: '13_defesa',
  },
  {
    id: '12_audiencia',
    displayNumber: '12',
    phase: 3,
    title: 'Audiência',
    text: (v) =>
      v.hearingDateTime
        ? `O juiz marcou audiência para ${v.hearingDateTime}. Enviaremos orientações antes do dia.`
        : 'O juiz marcou audiência. A data aparece aqui assim que for confirmada, e enviaremos orientações antes do dia.',
    estimate: () => 'Data fixada pelo juízo',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: true,
    nextStep: 'Defesa ou provas',
    nextStepId: '13_defesa',
  },
  {
    id: '13_defesa',
    displayNumber: '13',
    phase: 3,
    title: 'Defesa da empresa recebida',
    text: () => 'A empresa apresentou defesa. Estamos analisando cada argumento.',
    estimate: () => 'Em seguida, nossa resposta',
    estimateBusinessDays: () => null,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Nossa resposta (impugnação)',
    nextStepId: '14_impugnacao',
  },
  {
    id: '14_impugnacao',
    displayNumber: '14',
    phase: 3,
    title: 'Nossa resposta à defesa (impugnação)',
    text: () =>
      'Vamos rebater todos os argumentos e documentação apresentados pela empresa. Entraremos em contato, caso seja necessário algum esclarecimento com você.',
    estimate: (v) =>
      v.rite === 'juizado_especial'
        ? 'No Juizado, em regra na audiência'
        : v.rite === 'vara_civel'
          ? '15 dias úteis'
          : '15 dias úteis; no Juizado, em regra na audiência',
    estimateBusinessDays: (v) => (v.rite === 'juizado_especial' ? null : 15),
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Provas',
    nextStepId: '15_provas',
  },
  {
    id: '15_provas',
    displayNumber: '15',
    phase: 3,
    title: 'Provas',
    text: () =>
      'O juiz definiu como serão esclarecidos os fatos. Avisamos se precisarmos de algo de você.',
    estimate: () => 'Prazo fixado pelo juiz',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: false,
    nextStep: 'Sentença',
    nextStepId: '15_sentenca',
  },

  /* ───────────────────── FASE 4 — Decisão e recurso ────────────────────── */
  {
    id: '15_sentenca',
    displayNumber: '15',
    phase: 4,
    title: 'Sentença',
    // TRAVA DE NEGÓCIO: ver `resolveSentenceLock` em src/lib/trail/resolve.ts.
    text: () =>
      'O juiz decidiu o caso. Em até 3 dias úteis após a intimação, o advogado responsável entra em contato para explicar e tirar suas dúvidas.',
    estimate: () => 'Contato em até 3 dias úteis',
    estimateBusinessDays: () => 3,
    awaitsCourt: false,
    conditional: false,
    requiresLawyerContact: true,
    nextStep: 'Recurso, se houver',
    nextStepId: '16_recurso',
  },
  {
    id: '16_recurso',
    displayNumber: '16',
    phase: 4,
    title: 'Recurso (nosso ou da empresa)',
    text: () => 'Houve recurso. O processo segue para análise da instância superior.',
    estimate: (v) =>
      v.rite === 'juizado_especial'
        ? 'Recurso inominado: 10 dias úteis'
        : v.rite === 'vara_civel'
          ? 'Apelação: 15 dias úteis'
          : 'Apelação: 15 dias úteis. Recurso inominado: 10 dias úteis',
    estimateBusinessDays: (v) => (v.rite === 'juizado_especial' ? 10 : 15),
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Julgamento do recurso',
    nextStepId: '17_julgamento_recurso',
  },
  {
    id: '17_julgamento_recurso',
    displayNumber: '17',
    phase: 4,
    title: 'Julgamento do recurso',
    text: () =>
      'O recurso aguarda julgamento. Se houver sessão com sustentação oral, avisamos a data e o advogado conversa com você antes.',
    estimate: () => 'Sem prazo definido; depende do tribunal',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: true,
    nextStep: 'Resultado e orientação do advogado',
    nextStepId: '18_transito',
  },

  /* ────────────────────────── FASE 5 — Execução ────────────────────────── */
  {
    id: '18_transito',
    displayNumber: '18',
    phase: 5,
    title: 'Trânsito em julgado',
    text: () =>
      'Não cabe mais recurso e a decisão é definitiva. Começa a fase de fazer a empresa pagar ou cumprir o que foi decidido.',
    estimate: () => 'Depende do retorno do processo à vara de origem; média de 1 mês',
    estimateBusinessDays: () => 20,
    awaitsCourt: true,
    conditional: false,
    nextStep: 'Pedido de cumprimento de sentença',
    nextStepId: '19_cumprimento',
  },
  {
    id: '19_cumprimento',
    displayNumber: '19',
    phase: 5,
    title: 'Pedido de cumprimento de sentença',
    text: () =>
      'Apresentamos ao juiz o cálculo atualizado do valor e pedimos que a empresa seja intimada a pagar.',
    estimate: () => '10 dias úteis após o trânsito em julgado',
    estimateBusinessDays: () => 10,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Intimação da empresa',
    nextStepId: '20_pagamento',
  },
  {
    id: '20_pagamento',
    displayNumber: '20',
    phase: 5,
    title: 'Prazo para pagamento',
    text: (v) =>
      v.rite === 'juizado_especial'
        ? 'A empresa foi intimada e tem prazo para pagar. No Juizado, a multa por falta de pagamento segue o entendimento da vara, e informamos a você o que for definido.'
        : 'A empresa foi intimada e tem 15 dias úteis para pagar. Se não pagar, o valor sobe 10% de multa e mais 10% de honorários.',
    estimate: () => '15 dias úteis',
    estimateBusinessDays: () => 15,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Pagamento ou impugnação',
    nextStepId: '23_deposito',
  },
  {
    id: '20b_obrigacao_fazer',
    displayNumber: '20-B',
    phase: 5,
    title: 'Cumprimento da ordem (obrigação de fazer)',
    text: (v) => {
      const o = v.obligationDescription?.trim();
      const determinacao = o
        ? `O juiz mandou a empresa ${o}.`
        : 'O juiz mandou a empresa cumprir a determinação judicial.';
      return `${determinacao} Se ela não cumprir no prazo, paga multa diária, que depois cobramos junto com o resto.`;
    },
    estimate: () => 'Prazo fixado pelo juiz',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: true,
    nextStep: 'Confirmação com o cliente ou cobrança da multa',
    nextStepId: '23_deposito',
  },
  {
    id: '21_impugnacao_execucao',
    displayNumber: '21',
    phase: 5,
    title: 'Impugnação da empresa',
    text: () =>
      'A empresa contestou o valor ou a cobrança. Vamos responder e o juiz decide. Em regra, isso não impede que a cobrança continue.',
    estimate: () =>
      'Empresa: 15 dias úteis após o prazo de pagamento. Nossa resposta: prazo do juiz ou 5 dias úteis',
    estimateBusinessDays: () => 15,
    awaitsCourt: false,
    conditional: true,
    nextStep: 'Decisão da impugnação',
    nextStepId: '22_bloqueio',
  },
  {
    id: '22_bloqueio',
    displayNumber: '22',
    phase: 5,
    title: 'Bloqueio e penhora',
    text: () =>
      'A empresa não pagou. Pedimos ao juiz que bloqueie dinheiro nas contas dela e, se for preciso, outros bens.',
    estimate: () => 'Sem prazo definido; depende do juízo e dos sistemas',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: true,
    nextStep: 'Liberação do valor ou busca de outros bens',
    nextStepId: '23_deposito',
  },
  {
    id: '22a_busca_bens',
    displayNumber: '22-A',
    phase: 5,
    title: 'Busca de bens',
    text: () =>
      'Ainda não achamos valores suficientes. Continuamos procurando veículos, imóveis e outros bens em nome da empresa.',
    estimate: () => 'Sem prazo definido; sem bens, o processo pode ficar suspenso por até 1 ano',
    estimateBusinessDays: () => null,
    awaitsCourt: true,
    conditional: true,
    nextStep: 'Penhora do que for encontrado',
    nextStepId: '23_deposito',
  },
  {
    id: '23_deposito',
    displayNumber: '23',
    phase: 5,
    title: 'Valor depositado em juízo',
    text: () =>
      'O dinheiro está na conta judicial. Pedimos ao juiz que libere para nós por alvará ou transferência bancária.',
    estimate: () => 'Média de 2 a 3 meses',
    estimateBusinessDays: () => 50,
    awaitsCourt: true,
    conditional: false,
    nextStep: 'Alvará expedido',
    nextStepId: '24_alvara',
  },
  {
    id: '24_alvara',
    displayNumber: '24',
    phase: 5,
    title: 'Alvará expedido',
    text: () =>
      'A vara confeccionou o documento que autoriza a liberação do valor e determinou o repasse pelo banco. Precisamos aguardar o banco transferir o valor.',
    estimate: () => '15 a 30 dias',
    estimateBusinessDays: () => 20,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Repasse ao cliente',
    nextStepId: '25_repasse',
  },
  {
    id: '25_repasse',
    displayNumber: '25',
    phase: 5,
    title: 'Repasse ao cliente',
    text: () =>
      'O valor foi liberado. Faremos o repasse com o demonstrativo, descontando os honorários previstos no contrato.',
    estimate: () => '10 dias úteis após a identificação dos valores',
    estimateBusinessDays: () => 10,
    awaitsCourt: false,
    conditional: false,
    nextStep: 'Encerramento',
    nextStepId: '26_encerramento',
  },
  {
    id: '26_encerramento',
    displayNumber: '26',
    phase: 5,
    title: 'Encerramento',
    text: () => 'A dívida foi paga e o juiz encerra o processo, que vai para o arquivo.',
    estimate: () => 'Sem prazo definido',
    estimateBusinessDays: () => null,
    awaitsCourt: false,
    conditional: false,
    isMilestone: true,
    nextStep: 'Processo finalizado',
    nextStepId: null,
  },
] as const;

/** Ordem canônica da trilha, usada para montar a linha do tempo. */
export const TRAIL_ORDER: readonly TrailStepId[] = TRAIL_STEPS.map((s) => s.id);

const STEP_INDEX = new Map<TrailStepId, TrailStep>(TRAIL_STEPS.map((s) => [s.id, s]));

export function getStep(id: TrailStepId): TrailStep {
  const step = STEP_INDEX.get(id);
  if (!step) throw new Error(`Etapa desconhecida na trilha: ${id}`);
  return step;
}

export function getPhase(id: PhaseId): Phase {
  const phase = PHASES.find((p) => p.id === id);
  if (!phase) throw new Error(`Fase desconhecida: ${id}`);
  return phase;
}

export function stepPosition(id: TrailStepId): number {
  return TRAIL_ORDER.indexOf(id);
}

/** Texto padrão exibido enquanto a trava da sentença está ativa. */
export const SENTENCE_LOCK_TEXT =
  'O juiz decidiu o caso. Em até 3 dias úteis após a intimação, o advogado responsável entra em contato para explicar e tirar suas dúvidas.';
