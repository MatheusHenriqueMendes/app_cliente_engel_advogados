/**
 * Desafios de OTP pendentes.
 *
 * O código nunca é guardado em claro: fica como HMAC-SHA256 com o
 * SESSION_SECRET. O desafio vive no store compartilhado, para que a instância
 * que valida o código seja sempre capaz de enxergar o que outra gerou.
 */

import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

import { getStore } from '@/lib/store';

const TTL_SECONDS = Number(process.env.OTP_TTL_SECONDS ?? 300);
const RESEND_COOLDOWN = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60);
const MAX_ATTEMPTS = 5;

export interface Challenge {
  id: string;
  contactId: string;
  firstName: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  maskedTarget: string;
  channel: 'whatsapp' | 'email';
  /** Destino real, só no servidor, usado no reenvio. */
  phone: string | null;
  email: string | null;
}

const keyOf = (id: string) => `otp:${id}`;

function hashCode(code: string, challengeId: string): string {
  const key = process.env.SESSION_SECRET ?? '';
  return createHmac('sha256', key).update(`${challengeId}:${code}`).digest('hex');
}

export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function createChallenge(input: {
  contactId: string;
  firstName: string;
  code: string;
  maskedTarget: string;
  channel: 'whatsapp' | 'email';
  phone: string | null;
  email: string | null;
}): Promise<Challenge> {
  const id = randomUUID();
  const challenge: Challenge = {
    id,
    contactId: input.contactId,
    firstName: input.firstName,
    codeHash: hashCode(input.code, id),
    expiresAt: Date.now() + TTL_SECONDS * 1000,
    attempts: 0,
    lastSentAt: Date.now(),
    maskedTarget: input.maskedTarget,
    channel: input.channel,
    phone: input.phone,
    email: input.email,
  };

  await getStore().set(keyOf(id), challenge, TTL_SECONDS);
  return challenge;
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  const challenge = await getStore().get<Challenge>(keyOf(id));
  if (!challenge) return null;
  if (challenge.expiresAt <= Date.now()) {
    await getStore().del(keyOf(id));
    return null;
  }
  return challenge;
}

export type VerifyOutcome =
  | { ok: true; contactId: string; firstName: string }
  | { ok: false; reason: 'expirado' | 'incorreto' | 'tentativas' };

export async function verifyChallenge(id: string, code: string): Promise<VerifyOutcome> {
  const challenge = await getChallenge(id);
  if (!challenge) return { ok: false, reason: 'expirado' };

  if (challenge.attempts >= MAX_ATTEMPTS) {
    await getStore().del(keyOf(id));
    return { ok: false, reason: 'tentativas' };
  }

  challenge.attempts += 1;

  const expected = Buffer.from(challenge.codeHash, 'hex');
  const received = Buffer.from(hashCode(code, id), 'hex');
  const matches = expected.length === received.length && timingSafeEqual(expected, received);

  if (!matches) {
    const restante = Math.max(1, Math.ceil((challenge.expiresAt - Date.now()) / 1000));
    await getStore().set(keyOf(id), challenge, restante);
    return { ok: false, reason: 'incorreto' };
  }

  // Código válido: o desafio morre aqui, para não servir a um segundo acesso.
  await getStore().del(keyOf(id));
  return { ok: true, contactId: challenge.contactId, firstName: challenge.firstName };
}

export interface ResendState {
  allowed: boolean;
  waitSeconds: number;
}

export function canResend(challenge: Challenge): ResendState {
  const elapsed = (Date.now() - challenge.lastSentAt) / 1000;
  if (elapsed >= RESEND_COOLDOWN) return { allowed: true, waitSeconds: 0 };
  return { allowed: false, waitSeconds: Math.ceil(RESEND_COOLDOWN - elapsed) };
}

export async function rotateCode(challenge: Challenge, code: string): Promise<void> {
  challenge.codeHash = hashCode(code, challenge.id);
  challenge.expiresAt = Date.now() + TTL_SECONDS * 1000;
  challenge.lastSentAt = Date.now();
  challenge.attempts = 0;
  await getStore().set(keyOf(challenge.id), challenge, TTL_SECONDS);
}

export function otpTtlSeconds(): number {
  return TTL_SECONDS;
}

export function resendCooldownSeconds(): number {
  return RESEND_COOLDOWN;
}
