/**
 * Sessão do cliente autenticado.
 *
 * O cookie é assinado (JWT HS256) e marcado HttpOnly / Secure / SameSite=Strict.
 * O payload carrega apenas o CONTACT_ID do Bitrix24 e o primeiro nome. O CPF
 * nunca é gravado no cookie.
 */

import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const NOME_BASE = 'engel_sessao';
const TTL_MINUTES = Number(process.env.SESSION_TTL_MINUTES ?? 30);

export interface SessionPayload {
  contactId: string;
  firstName: string;
}

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error('SESSION_SECRET ausente ou com menos de 32 caracteres.');
  }
  return new TextEncoder().encode(value);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer('painel.engeladvogados')
    .setExpirationTime(`${TTL_MINUTES}m`)
    .sign(secret());
}

export async function readSessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: 'painel.engeladvogados' });
    const contactId = typeof payload.contactId === 'string' ? payload.contactId : null;
    const firstName = typeof payload.firstName === 'string' ? payload.firstName : '';
    if (!contactId) return null;
    return { contactId, firstName };
  } catch {
    return null;
  }
}

/**
 * Caminho do cookie. Na raiz do domínio é '/'; servido dentro de um site
 * existente, fica restrito ao prefixo, para o cookie não ser enviado nas
 * requisições do resto do site.
 */
export function sessionCookiePath(): string {
  return process.env.APP_BASE_PATH || '/';
}

/**
 * Nome do cookie de sessão.
 *
 * Com o painel na raiz de um subdomínio e em HTTPS, usamos o prefixo
 * `__Host-`: o navegador só aceita o cookie se ele vier com Secure, Path=/ e
 * sem atributo Domain. Isso impede o chamado cookie tossing — outro
 * subdomínio de engeladvogados.com.br, ou o próprio domínio, gravando um
 * cookie `engel_sessao` para o domínio inteiro e forçando uma sessão no
 * painel. Sem o prefixo, o navegador enviaria os dois e a escolha ficaria
 * indefinida.
 *
 * O prefixo exige Path=/, então ele não vale quando o app é servido sob um
 * caminho, nem em desenvolvimento, que roda sem HTTPS.
 */
export function sessionCookieName(): string {
  const naRaiz = sessionCookiePath() === '/';
  const emProducao = process.env.NODE_ENV === 'production';
  return naRaiz && emProducao ? `__Host-${NOME_BASE}` : NOME_BASE;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: sessionCookiePath(),
    maxAge: TTL_MINUTES * 60,
  };
}

/** Lê a sessão corrente a partir dos cookies da requisição. */
export async function currentSession(): Promise<SessionPayload | null> {
  // A partir do Next 15 `cookies()` devolve uma Promise.
  const jar = await cookies();
  const token = jar.get(sessionCookieName())?.value;
  if (!token) return null;
  return readSessionToken(token);
}
