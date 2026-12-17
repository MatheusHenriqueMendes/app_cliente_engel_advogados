/**
 * Armazenamento compartilhado entre instâncias.
 *
 * O painel guarda três coisas fora do banco: o desafio de OTP, as janelas de
 * rate limiting e o cache das respostas do Bitrix24. Em uma única instância,
 * memória basta. Em qualquer deploy com mais de um processo — Vercel
 * serverless, réplicas no EasyPanel, autoscaling — o código de OTP gerado numa
 * instância precisa ser visível na que valida, senão o login falha de forma
 * intermitente e sem erro claro.
 *
 * Com `REDIS_URL` definida, tudo passa a viver no Redis. Sem ela, o painel
 * continua funcionando em memória, que é o certo para desenvolvimento e para
 * um deploy de instância única.
 */

import type { Redis } from 'ioredis';

export interface RateWindowResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface KvStore {
  readonly kind: 'memory' | 'redis';
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  /** Janela deslizante: registra um acesso e diz se ele cabe no limite. */
  hitWindow(key: string, limit: number, windowSeconds: number): Promise<RateWindowResult>;
}

/* ───────────────────────────── memória ──────────────────────────────────── */

interface Entry {
  value: unknown;
  expiresAt: number;
}

class MemoryStore implements KvStore {
  readonly kind = 'memory' as const;
  private readonly data = new Map<string, Entry>();
  private readonly windows = new Map<string, number[]>();

  async get<T>(key: string): Promise<T | undefined> {
    const entry = this.data.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.data.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    this.data.delete(key);
    // As janelas de rate limiting vivem em outro mapa; esquecer delas fazia
    // `resetRateLimit` não surtir efeito nenhum.
    this.windows.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of this.data.keys()) {
      if (key.startsWith(prefix)) this.data.delete(key);
    }
    for (const key of this.windows.keys()) {
      if (key.startsWith(prefix)) this.windows.delete(key);
    }
  }

  async hitWindow(key: string, limit: number, windowSeconds: number): Promise<RateWindowResult> {
    const now = Date.now();
    const start = now - windowSeconds * 1000;
    const hits = (this.windows.get(key) ?? []).filter((t) => t > start);

    if (hits.length >= limit) {
      this.windows.set(key, hits);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((hits[0]! + windowSeconds * 1000 - now) / 1000)),
      };
    }

    hits.push(now);
    this.windows.set(key, hits);
    return { allowed: true, remaining: limit - hits.length, retryAfterSeconds: 0 };
  }
}

/* ────────────────────────────── Redis ───────────────────────────────────── */

class RedisStore implements KvStore {
  readonly kind = 'redis' as const;

  constructor(private readonly client: Redis) {}

  async get<T>(key: string): Promise<T | undefined> {
    const raw = await this.client.get(key);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', Math.max(1, Math.ceil(ttlSeconds)));
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    // SCAN em vez de KEYS: não bloqueia o Redis compartilhado com o n8n.
    let cursor = '0';
    do {
      const [next, found] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
      cursor = next;
      if (found.length) await this.client.del(...found);
    } while (cursor !== '0');
  }

  /** Janela deslizante com sorted set: um membro por acesso, pontuado no tempo. */
  async hitWindow(key: string, limit: number, windowSeconds: number): Promise<RateWindowResult> {
    const now = Date.now();
    const start = now - windowSeconds * 1000;
    const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;

    const pipeline = this.client.multi();
    pipeline.zremrangebyscore(key, 0, start);
    pipeline.zcard(key);
    pipeline.zadd(key, now, member);
    pipeline.expire(key, Math.ceil(windowSeconds));
    const results = await pipeline.exec();

    const count = Number(results?.[1]?.[1] ?? 0);

    if (count >= limit) {
      // Estourou: desfaz o próprio registro para não punir a janela seguinte.
      await this.client.zrem(key, member);
      const oldest = await this.client.zrange(key, 0, 0, 'WITHSCORES');
      const oldestAt = Number(oldest?.[1] ?? now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((oldestAt + windowSeconds * 1000 - now) / 1000)),
      };
    }

    return { allowed: true, remaining: limit - count - 1, retryAfterSeconds: 0 };
  }
}

/* ───────────────────────────── fábrica ──────────────────────────────────── */

let store: KvStore | null = null;

export function getStore(): KvStore {
  if (store) return store;

  const url = process.env.REDIS_URL;
  if (!url) {
    store = new MemoryStore();
    return store;
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const IORedis = require('ioredis') as typeof import('ioredis').default;
  const client = new IORedis(url, {
    maxRetriesPerRequest: 3,
    lazyConnect: false,
    keyPrefix: process.env.REDIS_PREFIX ?? 'painel-engel:',
  });

  client.on('error', (error: Error) => {
    // eslint-disable-next-line no-console
    console.error('[store] Redis indisponível:', error.message);
  });

  store = new RedisStore(client);
  return store;
}

/** Usado nos testes para forçar o store em memória. */
export function resetStore(): void {
  store = null;
}
