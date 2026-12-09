import { NextResponse } from 'next/server';
import { z } from 'zod';

import {
  canResend,
  generateCode,
  getChallenge,
  resendCooldownSeconds,
  rotateCode,
} from '@/lib/otp/challenge';
import { getOtpProvider } from '@/lib/otp';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({ challengeId: z.string().uuid() });

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`resend:ip:${ip}`, 6, 600);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Muitos reenvios. Tente novamente em alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }

  const challenge = await getChallenge(parsed.data.challengeId);
  if (!challenge) {
    return NextResponse.json(
      { error: 'A sessão de verificação expirou. Informe o CPF novamente.' },
      { status: 410 },
    );
  }

  const state = canResend(challenge);
  if (!state.allowed) {
    return NextResponse.json(
      { error: `Aguarde ${state.waitSeconds} segundos para pedir um novo código.` },
      { status: 429 },
    );
  }

  const code = generateCode();
  try {
    await getOtpProvider().send({
      code,
      phone: challenge.phone,
      email: challenge.email,
      firstName: challenge.firstName,
    });
  } catch {
    return NextResponse.json(
      { error: 'Não foi possível reenviar o código agora.' },
      { status: 502 },
    );
  }

  await rotateCode(challenge, code);

  return NextResponse.json({ ok: true, resendIn: resendCooldownSeconds() });
}
