/**
 * Contagem de dias úteis no fuso de São Paulo (America/Sao_Paulo).
 *
 * Considera feriados nacionais fixos e os móveis derivados da Páscoa
 * (Carnaval, Sexta-feira Santa e Corpus Christi). Feriados estaduais ou
 * municipais podem ser acrescentados em `EXTRA_HOLIDAYS`.
 *
 * Todas as datas circulam como 'YYYY-MM-DD' para evitar deslocamento de fuso.
 */

/** Feriados adicionais, no formato 'YYYY-MM-DD'. */
export const EXTRA_HOLIDAYS = new Set<string>([
  // Exemplo para Curitiba: '2026-09-08' (Nossa Senhora da Luz).
]);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toISODate(date: Date): string {
  // Converte para a data civil em São Paulo antes de serializar.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Domingo de Páscoa pelo algoritmo de Meeus/Jones/Butcher. */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function addDaysUTC(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

function isoOf(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

const holidayCache = new Map<number, Set<string>>();

export function holidaysOf(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;

  const easter = easterSunday(year);
  const set = new Set<string>([
    `${year}-01-01`, // Confraternização Universal
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalho
    `${year}-09-07`, // Independência
    `${year}-10-12`, // Nossa Senhora Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-11-20`, // Consciência Negra
    `${year}-12-25`, // Natal
    isoOf(addDaysUTC(easter, -48)), // Segunda de Carnaval
    isoOf(addDaysUTC(easter, -47)), // Terça de Carnaval
    isoOf(addDaysUTC(easter, -2)), // Sexta-feira Santa
    isoOf(addDaysUTC(easter, 60)), // Corpus Christi
  ]);

  for (const extra of EXTRA_HOLIDAYS) {
    if (extra.startsWith(`${year}-`)) set.add(extra);
  }

  holidayCache.set(year, set);
  return set;
}

export function isBusinessDay(iso: string): boolean {
  const date = fromISODate(iso);
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !holidaysOf(date.getUTCFullYear()).has(iso);
}

/** Soma `count` dias úteis a partir de `startISO`, exclusive. */
export function addBusinessDays(startISO: string, count: number): string {
  let cursor = fromISODate(startISO);
  let remaining = Math.max(0, Math.trunc(count));
  while (remaining > 0) {
    cursor = addDaysUTC(cursor, 1);
    if (isBusinessDay(isoOf(cursor))) remaining -= 1;
  }
  return isoOf(cursor);
}

/**
 * Dias úteis entre duas datas, exclusivo no início e inclusivo no fim.
 * Negativo quando `endISO` é anterior a `startISO`.
 */
export function businessDaysBetween(startISO: string, endISO: string): number {
  if (startISO === endISO) return 0;
  const forward = startISO < endISO;
  const from = forward ? startISO : endISO;
  const to = forward ? endISO : startISO;

  let cursor = fromISODate(from);
  const target = fromISODate(to);
  let count = 0;
  while (cursor < target) {
    cursor = addDaysUTC(cursor, 1);
    if (isBusinessDay(isoOf(cursor))) count += 1;
  }
  return forward ? count : -count;
}

/** Data civil de hoje em São Paulo. */
export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

/** Soma dias corridos (calendário) a uma data ISO. */
export function addCalendarDays(startISO: string, count: number): string {
  const cursor = fromISODate(startISO);
  cursor.setUTCDate(cursor.getUTCDate() + Math.max(0, Math.trunc(count)));
  return `${cursor.getUTCFullYear()}-${pad(cursor.getUTCMonth() + 1)}-${pad(cursor.getUTCDate())}`;
}

/** Dias corridos entre duas datas. Negativo quando `endISO` já passou. */
export function calendarDaysBetween(startISO: string, endISO: string): number {
  return Math.round((fromISODate(endISO).getTime() - fromISODate(startISO).getTime()) / 86_400_000);
}

/** Texto do prazo restante em dias corridos, sempre como estimativa. */
export function describeRemainingCalendar(remaining: number): string {
  if (remaining > 1) return `Estimativa de ${remaining} dias`;
  if (remaining === 1) return 'Estimativa de 1 dia';
  if (remaining === 0) return 'Previsto para hoje';
  const late = Math.abs(remaining);
  return late === 1 ? '1 dia além do previsto' : `${late} dias além do previsto`;
}

/** Texto do prazo restante, sempre como estimativa. */
export function describeRemaining(remaining: number): string {
  if (remaining > 1) return `Estimativa de ${remaining} dias úteis`;
  if (remaining === 1) return 'Estimativa de 1 dia útil';
  if (remaining === 0) return 'Previsto para hoje';
  const late = Math.abs(remaining);
  return late === 1 ? '1 dia útil além do previsto' : `${late} dias úteis além do previsto`;
}
