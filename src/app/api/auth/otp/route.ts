import { NextResponse } from 'next/server';
import { z } from 'zod';

import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from '@/lib/session';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { verifyChallenge } from '@/lib/otp/challenge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
});

const MESSAGES = {
  expirado: 'O código expirou. Peça um novo código para continuar.',
  incorreto: 'Código incorreto. Confira os seis dígitos e tente novamente.',
  tentativas: 'Número de tentativas excedido. Peça um novo código.',
} as const;

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`otp:ip:${ip}`, 15, 300);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Informe os seis dígitos do código.' }, { status: 400 });
  }

  const attemptLimit = await rateLimit(`otp:challenge:${parsed.data.challengeId}`, 8, 600);
  if (!attemptLimit.allowed) {
    return NextResponse.json({ error: MESSAGES.tentativas }, { status: 429 });
  }

  const outcome = await verifyChallenge(parsed.data.challengeId, parsed.data.code);
  if (!outcome.ok) {
    return NextResponse.json({ error: MESSAGES[outcome.reason] }, { status: 401 });
  }

  const token = await createSessionToken({
    contactId: outcome.contactId,
    firstName: outcome.firstName,
  });

  const response = NextResponse.json({ ok: true, firstName: outcome.firstName });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
