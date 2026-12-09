import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getRepository } from '@/lib/bitrix';
import { isValidCpf, onlyDigits } from '@/lib/cpf';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { createChallenge, generateCode, resendCooldownSeconds } from '@/lib/otp/challenge';
import { getOtpProvider } from '@/lib/otp';
import { BRAND } from '@/config/brand';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({ cpf: z.string().min(11).max(14) });

const CONTACT_HELP = `Confira o número ou fale com a equipe pelo ${BRAND.contact.phone}.`;

export async function POST(request: Request) {
  const ip = clientIp(request.headers);

  const ipLimit = await rateLimit(`cpf:ip:${ip}`, 10, 300);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Informe um CPF válido.' }, { status: 400 });
  }

  const cpf = onlyDigits(parsed.data.cpf);
  if (!isValidCpf(cpf)) {
    return NextResponse.json({ error: 'CPF inválido. Confira os números digitados.' }, { status: 400 });
  }

  // Segundo limite, por CPF: impede varredura mesmo com troca de IP.
  const cpfLimit = await rateLimit(`cpf:doc:${cpf}`, 5, 600);
  if (!cpfLimit.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas para este CPF. Tente novamente em alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(cpfLimit.retryAfterSeconds) } },
    );
  }

  const contact = await getRepository().findContactByCpf(cpf);
  if (!contact) {
    return NextResponse.json(
      { error: `Não encontramos um cadastro com este CPF. ${CONTACT_HELP}` },
      { status: 404 },
    );
  }

  const phone = contact.PHONE?.[0]?.VALUE ?? null;
  const email = contact.EMAIL?.[0]?.VALUE ?? null;
  if (!phone && !email) {
    return NextResponse.json(
      { error: `Seu cadastro não tem telefone nem e-mail para o envio do código. ${CONTACT_HELP}` },
      { status: 409 },
    );
  }

  const firstName = (contact.NAME ?? '').trim().split(/\s+/)[0] ?? '';
  const code = generateCode();

  let delivery;
  try {
    delivery = await getOtpProvider().send({ code, phone, email, firstName });
  } catch {
    return NextResponse.json(
      { error: `Não foi possível enviar o código agora. ${CONTACT_HELP}` },
      { status: 502 },
    );
  }

  const challenge = await createChallenge({
    contactId: contact.ID,
    firstName,
    code,
    maskedTarget: delivery.maskedTarget,
    channel: delivery.channel,
    phone,
    email,
  });

  return NextResponse.json({
    challengeId: challenge.id,
    channel: delivery.channel,
    maskedTarget: delivery.maskedTarget,
    resendIn: resendCooldownSeconds(),
  });
}
