/**
 * Cliente REST do Bitrix24.
 *
 * Responsabilidades:
 *  - throttling de no máximo 2 requisições por segundo;
 *  - retry com exponential backoff para QUERY_LIMIT_EXCEEDED e 5xx;
 *  - consolidação de chamadas pelo endpoint `batch` (até 50 comandos);
 *  - nenhum dado pessoal nos logs.
 */

const MAX_REQUESTS_PER_SECOND = 2;
const MAX_RETRIES = 4;
const BATCH_LIMIT = 50;

export class BitrixError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'BitrixError';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fila que espaça as chamadas em 1/2s, preservando a ordem de entrada. */
class Throttle {
  private queue: Promise<void> = Promise.resolve();
  private readonly intervalMs = Math.ceil(1000 / MAX_REQUESTS_PER_SECOND);

  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.then(
      () => sleep(this.intervalMs),
      () => sleep(this.intervalMs),
    );
    return result;
  }
}

const RETRYABLE_CODES = new Set(['QUERY_LIMIT_EXCEEDED', 'OPERATION_TIME_LIMIT', 'ERROR_CORE']);

export class BitrixClient {
  private readonly throttle = new Throttle();
  private readonly baseUrl: string;

  constructor(webhookUrl = process.env.BITRIX24_WEBHOOK_URL ?? '') {
    if (!webhookUrl) {
      throw new BitrixError('BITRIX24_WEBHOOK_URL não configurada.', 'CONFIG_MISSING');
    }
    this.baseUrl = webhookUrl.endsWith('/') ? webhookUrl : `${webhookUrl}/`;
  }

  async call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    return this.withRetry(method, async () => {
      const response = await fetch(`${this.baseUrl}${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        cache: 'no-store',
      });

      if (response.status === 503 || response.status === 429 || response.status >= 500) {
        throw new BitrixError(
          `Bitrix24 indisponível no método ${method}.`,
          'QUERY_LIMIT_EXCEEDED',
          response.status,
        );
      }

      const payload = (await response.json()) as {
        result?: T;
        error?: string;
        error_description?: string;
      };

      if (payload.error) {
        throw new BitrixError(
          `Bitrix24 recusou ${method}: ${payload.error_description ?? payload.error}`,
          payload.error,
          response.status,
        );
      }

      return payload.result as T;
    });
  }

  /**
   * Executa vários comandos numa requisição só.
   * `commands` é um mapa nome → { method, params }.
   */
  async batch<T extends Record<string, unknown>>(
    commands: Record<string, { method: string; params?: Record<string, unknown> }>,
  ): Promise<T> {
    const names = Object.keys(commands);
    if (names.length === 0) return {} as T;

    const chunks: Array<Record<string, string>> = [];
    for (let i = 0; i < names.length; i += BATCH_LIMIT) {
      const chunk: Record<string, string> = {};
      for (const name of names.slice(i, i + BATCH_LIMIT)) {
        const { method, params } = commands[name]!;
        chunk[name] = `${method}?${encodeParams(params ?? {})}`;
      }
      chunks.push(chunk);
    }

    const merged: Record<string, unknown> = {};
    for (const chunk of chunks) {
      const response = await this.call<{
        result: Record<string, unknown>;
        result_error?: Record<string, { error: string; error_description: string }>;
      }>('batch', { halt: 0, cmd: chunk });

      const errors = response?.result_error ?? {};
      for (const [name, detail] of Object.entries(errors)) {
        throw new BitrixError(
          `Comando ${name} falhou no batch: ${detail.error_description}`,
          detail.error,
        );
      }

      Object.assign(merged, response?.result ?? {});
    }

    return merged as T;
  }

  private async withRetry<T>(method: string, task: () => Promise<T>): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      try {
        return await this.throttle.run(task);
      } catch (error) {
        lastError = error;
        const retryable =
          error instanceof BitrixError &&
          (RETRYABLE_CODES.has(error.code) ||
            error.status === 503 ||
            error.status === 429 ||
            (error.status ?? 0) >= 500);

        if (!retryable || attempt === MAX_RETRIES) break;

        // 500ms, 1s, 2s, 4s — com jitter para não sincronizar instâncias.
        const backoff = 500 * 2 ** attempt + Math.floor(Math.random() * 250);
        // eslint-disable-next-line no-console
        console.warn(
          `[bitrix] ${method} falhou (tentativa ${attempt + 1}). Nova tentativa em ${backoff}ms.`,
        );
        await sleep(backoff);
      }
    }

    throw lastError;
  }
}

/** Serializa parâmetros aninhados no formato que o endpoint `batch` espera. */
export function encodeParams(params: Record<string, unknown>, prefix = ''): string {
  const parts: string[] = [];

  const walk = (value: unknown, key: string): void => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${key}[${index}]`));
      return;
    }
    if (typeof value === 'object') {
      for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
        walk(childValue, `${key}[${childKey}]`);
      }
      return;
    }
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  };

  for (const [key, value] of Object.entries(params)) {
    walk(value, prefix ? `${prefix}[${key}]` : key);
  }

  return parts.join('&');
}

let singleton: BitrixClient | null = null;

export function getBitrixClient(): BitrixClient {
  if (!singleton) singleton = new BitrixClient();
  return singleton;
}
