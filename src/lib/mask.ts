/** Mascaramento de dados pessoais para exibição e para logs. */

export function maskPhone(raw: string | null | undefined): string | null {
  const d = (raw ?? '').replace(/\D+/g, '');
  if (d.length < 4) return null;
  const last = d.slice(-4);
  const ddd = d.length >= 10 ? d.slice(d.length - 11 === 0 ? 0 : d.length - 11, d.length - 9) : '';
  return ddd ? `(${ddd}) ****-${last}` : `****-${last}`;
}

export function maskEmail(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  const at = value.indexOf('@');
  if (at < 1) return null;
  const user = value.slice(0, at);
  const domain = value.slice(at + 1);
  const head = user.slice(0, Math.min(2, user.length));
  return `${head}${'*'.repeat(Math.max(1, user.length - head.length))}@${domain}`;
}

/** Usado nos logs da descoberta e do runtime. Nunca registrar dado cru. */
export function maskForLog(raw: string | null | undefined): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  if (value.length <= 4) return '*'.repeat(value.length);
  return `${value.slice(0, 2)}${'*'.repeat(value.length - 4)}${value.slice(-2)}`;
}
