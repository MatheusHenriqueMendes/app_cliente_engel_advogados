/**
 * Sessão do cliente autenticado.
 *
 * O cookie é assinado (JWT HS256) e marcado HttpOnly / Secure / SameSite=Strict.
 * O payload carrega apenas o CONTACT_ID do Bitrix24 e o primeiro nome. O CPF
 * nunca é gravado no cookie.
 */

import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'engel_sessao';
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

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: TTL_MINUTES * 60,
  };
}

/** Lê a sessão corrente a partir dos cookies da requisição. */
export async function currentSession(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return readSessionToken(token);
}
