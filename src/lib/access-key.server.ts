/**
 * Parte da chave de acesso que só pode rodar no servidor.
 *
 * Geração e comparação dependem de `node:crypto`. Mantê-las separadas do
 * módulo que o navegador importa evita que o sorteio da chave ou a comparação
 * em tempo constante acabem num bundle de cliente.
 */

import { randomInt, timingSafeEqual } from 'node:crypto';

import { ALFABETO, TAMANHO_CHAVE, normalizarChave } from './access-key';

/** Gera uma chave nova, sorteada com o gerador criptográfico do sistema. */
export function gerarChave(): string {
  let chave = '';
  for (let i = 0; i < TAMANHO_CHAVE; i += 1) {
    chave += ALFABETO[randomInt(0, ALFABETO.length)];
  }
  return chave;
}

/**
 * Compara a chave informada com a cadastrada, em tempo constante.
 *
 * Comparação ingênua com `===` vaza, pelo tempo de resposta, quantos
 * caracteres iniciais estão certos — o que transforma um ataque de força bruta
 * de inviável em questão de minutos.
 */
export function chaveConfere(informada: string, cadastrada: string): boolean {
  const a = Buffer.from(normalizarChave(informada), 'utf8');
  const b = Buffer.from(normalizarChave(cadastrada), 'utf8');

  // Chave não cadastrada nunca confere, mesmo que o cliente mande vazio.
  if (b.length === 0) return false;
  // `timingSafeEqual` exige o mesmo tamanho; o tamanho da chave é público,
  // então comparar tamanhos antes não vaza nada útil.
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
