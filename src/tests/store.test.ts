import { beforeEach, describe, expect, it } from 'vitest';

import { cacheDelete, cached } from '@/lib/cache';
import { rateLimit, resetRateLimit } from '@/lib/rate-limit';
import { getStore } from '@/lib/store';

/**
 * O store compartilhado sustenta o bloqueio por tentativas, que é a defesa
 * principal da entrada por chave: diferente de um código que expirava em
 * minutos, a chave é estática e fica exposta a tentativa por semanas.
 */
describe('bloqueio por tentativas', () => {
  beforeEach(async () => {
    await resetRateLimit('cpf-teste');
    await resetRateLimit('ip-teste');
  });

  it('libera até o limite e barra a partir dele', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect((await rateLimit('cpf-teste', 5, 900)).allowed).toBe(true);
    }
    const barrado = await rateLimit('cpf-teste', 5, 900);
    expect(barrado.allowed).toBe(false);
    expect(barrado.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('continua barrando enquanto a janela não passa', async () => {
    for (let i = 0; i < 6; i += 1) await rateLimit('cpf-teste', 5, 900);
    expect((await rateLimit('cpf-teste', 5, 900)).allowed).toBe(false);
  });

  it('conta janelas separadas por chave', async () => {
    // Trocar de IP não zera o bloqueio por CPF, que é o que importa aqui.
    for (let i = 0; i < 5; i += 1) await rateLimit('cpf-teste', 5, 900);
    expect((await rateLimit('cpf-teste', 5, 900)).allowed).toBe(false);
    expect((await rateLimit('ip-teste', 20, 600)).allowed).toBe(true);
  });

  it('informa quantas tentativas restam', async () => {
    const primeira = await rateLimit('cpf-teste', 5, 900);
    expect(primeira.remaining).toBe(4);
    const segunda = await rateLimit('cpf-teste', 5, 900);
    expect(segunda.remaining).toBe(3);
  });
});

describe('store compartilhado', () => {
  it('guarda e devolve valor dentro do TTL', async () => {
    await getStore().set('t:1', { a: 1 }, 60);
    expect(await getStore().get('t:1')).toEqual({ a: 1 });
    await getStore().del('t:1');
    expect(await getStore().get('t:1')).toBeUndefined();
  });

  it('remove por prefixo', async () => {
    await getStore().set('pref:a', 1, 60);
    await getStore().set('pref:b', 2, 60);
    await getStore().set('outro:c', 3, 60);
    await getStore().delByPrefix('pref:');
    expect(await getStore().get('pref:a')).toBeUndefined();
    expect(await getStore().get('outro:c')).toBe(3);
  });
});

describe('cache', () => {
  it('serve do cache dentro do TTL e colapsa chamadas concorrentes', async () => {
    await cacheDelete('cache-teste');
    let chamadas = 0;
    const produtor = async () => {
      chamadas += 1;
      return { valor: chamadas };
    };

    const [a, b] = await Promise.all([
      cached('cache-teste:1', 60, produtor),
      cached('cache-teste:1', 60, produtor),
    ]);
    const c = await cached('cache-teste:1', 60, produtor);

    expect(chamadas).toBe(1);
    expect(a).toEqual(b);
    expect(c).toEqual(a);
  });
});
