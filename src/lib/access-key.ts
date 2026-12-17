/**
 * Chave de acesso do cliente.
 *
 * Substitui o código por e-mail: o cliente entra com CPF e uma chave gerada
 * pelo escritório. A chave também serve como mecanismo antigolpe — é o que o
 * cliente pede para confirmar que está mesmo falando com a Engel.
 *
 * DECISÃO DE ARMAZENAMENTO (Engel, dez/2026)
 * A chave fica legível num campo do contato no Bitrix24, para que a equipe
 * possa informá-la ao cliente e a Sofia possa reenviar a mesma chave. Isso tem
 * um custo conhecido: a chave é visível a todo usuário do portal e a qualquer
 * integração que use o webhook. As defesas abaixo existem por causa disso.
 *
 * REGRA DE USO ANTIGOLPE
 * A chave é sempre PEDIDA ao cliente, nunca dita pelo escritório. Dizer a chave
 * em voz alta num atendimento a queima nos dois papéis: deixa de provar quem é
 * o cliente e deixa de provar quem é a Engel.
 */

/**
 * Este módulo é importado por componentes de cliente, então não pode tocar em
 * `node:crypto`. Geração e comparação da chave ficam em `access-key.server.ts`.
 */

/**
 * Alfabeto sem caracteres que se confundem ao ditar ou copiar:
 * sem 0/O, sem 1/I/L, sem 5/S, sem 2/Z.
 */
export const ALFABETO = 'ABCDEFGHJKMNPQRTUVWXY346789';

/** Tamanho da chave. 10 caracteres neste alfabeto dão cerca de 47 bits. */
export const TAMANHO_CHAVE = 10;

/** Formato exibido e aceito: 4 + 3 + 3, separados por hífen. */
export function formatarChave(bruta: string): string {
  const c = normalizarChave(bruta);
  if (c.length !== TAMANHO_CHAVE) return c;
  return `${c.slice(0, 4)}-${c.slice(4, 7)}-${c.slice(7)}`;
}

/**
 * Normaliza para comparação: remove espaços, hífens e acentos, e sobe a caixa.
 * O cliente digita a chave de papel ou de uma mensagem; cobrar exatidão de
 * maiúsculas e hífens só geraria chamado no suporte.
 */
export function normalizarChave(bruta: string): string {
  return (bruta ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/** Verdadeiro quando a chave tem a forma esperada, antes de ir ao Bitrix. */
export function formatoValido(bruta: string): boolean {
  const c = normalizarChave(bruta);
  return c.length === TAMANHO_CHAVE && [...c].every((ch) => ALFABETO.includes(ch));
}
