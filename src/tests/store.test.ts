import { beforeEach, describe, expect, it } from 'vitest';

import {
  canResend,
  createChallenge,
  generateCode,
  getChallenge,
  rotateCode,
  verifyChallenge,
} from '@/lib/otp/challenge';
import { rateLimit, resetRateLimit } from '@/lib/rate-limit';
import { cached, cacheDelete } from '@/lib/cache';
import { getStore } from '@/lib/store';

process.env.SESSION_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';

const novoDesafio = (code: string) =>
  createChallenge({
    contactId: '1001',
    firstName: 'Mariana',
    code,
    maskedTarget: 'ma****@exemplo.com.br',
    channel: 'email',
    phone: null,
    email: 'mariana@exemplo.com.br',
  });

describe('desafio de OTP no store compartilhado', () => {
  it('fica no store, e não numa variável do processo que o criou', async () => {
    const desafio = await novoDesafio('123456');
    // Quem valida lê do store, que é o que torna o deploy multi-instância viável.
    const doStore = await getStore().get<{ id: string }>(`otp:${desafio.id}`);
    expect(doStore?.id).toBe(desafio.id);
  });

  it('nunca guarda o código em claro', async () => {
    const desafio = await novoDesafio('654321');
    expect(JSON.stringify(desafio)).not.toContain('654321');
    expect(desafio.codeHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('aceita o código correto uma única vez', async () => {
    const desafio = await novoDesafio('111222');
    expect(await verifyChallenge(desafio.id, '111222')).toMatchObject({ ok: true });
    // Reaproveitar o mesmo código não entra.
    expect(await verifyChallenge(desafio.id, '111222')).toMatchObject({
      ok: false,
      reason: 'expirado',
    });
  });

  it('recusa o código errado e preserva a contagem de tentativas', async () => {
    const desafio = await novoDesafio('333444');
    expect(await verifyChallenge(desafio.id, '000000')).toMatchObject({ reason: 'incorreto' });
    expect((await getChallenge(desafio.id))?.attempts).toBe(1);
    // O código certo continua valendo depois de um erro.
    expect(await verifyChallenge(desafio.id, '333444')).toMatchObject({ ok: true });
  });

  it('bloqueia após cinco tentativas erradas', async () => {
    const desafio = await novoDesafio('555666');
    for (let i = 0; i < 5; i += 1) {
      expect(await verifyChallenge(desafio.id, '000000')).toMatchObject({ reason: 'incorreto' });
    }
    expect(await verifyChallenge(desafio.id, '555666')).toMatchObject({ reason: 'tentativas' });
  });

  it('o reenvio troca o código e zera as tentativas', async () => {
    const desafio = await novoDesafio('777888');
    await verifyChallenge(desafio.id, '000000');

    const novo = generateCode();
    await rotateCode(desafio, novo);

    expect((await getChallenge(desafio.id))?.attempts).toBe(0);
    expect(await verifyChallenge(desafio.id, '777888')).toMatchObject({ reason: 'incorreto' });
  });

  it('segura o reenvio durante o cooldown', async () => {
    const desafio = await novoDesafio('999000');
    const estado = canResend(desafio);
    expect(estado.allowed).toBe(false);
    expect(estado.waitSeconds).toBeGreaterThan(0);
  });
});

describe('rate limiting', () => {
  beforeEach(async () => {
    await resetRateLimit('teste');
  });

  it('libera até o limite e barra depois', async () => {
    for (let i = 0; i < 3; i += 1) {
      expect((await rateLimit('teste', 3, 60)).allowed).toBe(true);
    }
    const barrado = await rateLimit('teste', 3, 60);
    expect(barrado.allowed).toBe(false);
    expect(barrado.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('conta janelas separadas por chave', async () => {
    await rateLimit('chave-a', 1, 60);
    expect((await rateLimit('chave-a', 1, 60)).allowed).toBe(false);
    expect((await rateLimit('chave-b', 1, 60)).allowed).toBe(true);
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
