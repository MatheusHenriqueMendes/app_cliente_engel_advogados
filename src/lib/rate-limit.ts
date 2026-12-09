/**
 * Rate limiting em janela deslizante, compartilhado entre instâncias.
 * Ver `src/lib/store.ts` para a escolha entre memória e Redis.
 */

import { getStore, type RateWindowResult } from './store';

export type RateLimitResult = RateWindowResult;

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  return getStore().hitWindow(`rl:${key}`, limit, windowSeconds);
}

export async function resetRateLimit(key: string): Promise<void> {
  await getStore().del(`rl:${key}`);
}

/** Extrai o IP do cliente respeitando proxies reversos. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return headers.get('x-real-ip') ?? 'desconhecido';
}
