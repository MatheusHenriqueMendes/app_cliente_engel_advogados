/**
 * Cache com TTL por cima do store compartilhado.
 * Em memória por padrão; no Redis quando `REDIS_URL` está definida.
 */

import { getStore } from './store';

export const DEFAULT_TTL_SECONDS = Number(process.env.BITRIX_CACHE_TTL_SECONDS ?? 90);

/** Chamadas concorrentes na mesma chave e no mesmo processo colapsam numa só. */
const inflight = new Map<string, Promise<unknown>>();

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  return getStore().get<T>(key);
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds = DEFAULT_TTL_SECONDS) {
  await getStore().set(key, value, ttlSeconds);
}

export async function cacheDelete(prefix: string): Promise<void> {
  await getStore().delByPrefix(prefix);
}

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  producer: () => Promise<T>,
): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit !== undefined) return hit;

  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = producer()
    .then(async (value) => {
      await cacheSet(key, value, ttlSeconds);
      return value;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
