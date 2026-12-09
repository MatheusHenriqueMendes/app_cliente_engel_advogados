/** Validação e normalização de CPF. Sem dependências externas. */

export function onlyDigits(value: string): string {
  return (value ?? '').replace(/\D+/g, '');
}

/** Aplica a máscara 000.000.000-00 progressivamente. */
export function maskCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Formata 11 dígitos como 000.000.000-00. */
export function formatCpf(digits: string): string {
  const d = onlyDigits(digits);
  if (d.length !== 11) return d;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Exibe apenas os três dígitos centrais: ***.456.***-** */
export function maskCpfForDisplay(digits: string): string {
  const d = onlyDigits(digits);
  if (d.length !== 11) return '***.***.***-**';
  return `***.${d.slice(3, 6)}.***-**`;
}

export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const digits = cpf.split('').map(Number);

  for (const [length, position] of [
    [9, 10],
    [10, 11],
  ] as const) {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += digits[i] * (position - i);
    const remainder = (sum * 10) % 11;
    const check = remainder === 10 || remainder === 11 ? 0 : remainder;
    if (check !== digits[length]) return false;
  }

  return true;
}

/**
 * Variações de busca no Bitrix24: o CPF pode estar gravado com ou sem
 * pontuação, e a consulta precisa cobrir as duas formas.
 */
export function cpfSearchVariants(value: string): string[] {
  const d = onlyDigits(value);
  if (d.length !== 11) return [d].filter(Boolean);
  return [d, formatCpf(d)];
}
