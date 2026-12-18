/**
 * O nome e o caminho do cookie mudam conforme o app esteja na raiz de um
 * subdomínio ou sob um caminho de outro site. Como o prefixo `__Host-` é
 * recusado pelo navegador quando os atributos não batem, um engano aqui
 * derruba a sessão em produção sem erro visível no servidor.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { sessionCookieName, sessionCookiePath, sessionCookieOptions } from '@/lib/session';

afterEach(() => {
  vi.unstubAllEnvs();
});

function ambiente(nodeEnv: string, basePath: string | undefined) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.stubEnv('APP_BASE_PATH', basePath === undefined ? '' : basePath);
}

describe('cookie de sessão', () => {
  it('usa o prefixo __Host- na raiz do domínio em produção', () => {
    ambiente('production', '');
    expect(sessionCookieName()).toBe('__Host-engel_sessao');
    expect(sessionCookiePath()).toBe('/');
  });

  it('usa o prefixo mesmo sem APP_BASE_PATH definida', () => {
    ambiente('production', undefined);
    expect(sessionCookieName()).toBe('__Host-engel_sessao');
  });

  it('não usa o prefixo quando servido sob um caminho', () => {
    // __Host- exige Path=/. Sob /appcliente o navegador recusaria o cookie.
    ambiente('production', '/appcliente');
    expect(sessionCookieName()).toBe('engel_sessao');
    expect(sessionCookiePath()).toBe('/appcliente');
  });

  it('não usa o prefixo fora de produção, que roda sem HTTPS', () => {
    ambiente('development', '');
    expect(sessionCookieName()).toBe('engel_sessao');
  });

  it('mantém os atributos que o prefixo __Host- exige', () => {
    ambiente('production', '');
    const o = sessionCookieOptions();
    expect(o.secure).toBe(true);
    expect(o.path).toBe('/');
    expect(o.httpOnly).toBe(true);
    expect(o.sameSite).toBe('strict');
    // Domain não pode ser definido: o prefixo exige a ausência do atributo.
    expect('domain' in o).toBe(false);
  });

  it('restringe o cookie ao prefixo quando há caminho, para não vazar no resto do site', () => {
    ambiente('production', '/appcliente');
    expect(sessionCookieOptions().path).toBe('/appcliente');
  });
});
