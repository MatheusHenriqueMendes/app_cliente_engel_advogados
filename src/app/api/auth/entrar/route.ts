import { NextResponse } from 'next/server';
import { z } from 'zod';

import { BRAND } from '@/config/brand';
import { CONTACT_ACCESS_KEY_FIELD } from '@/config/bitrix-fields';
import { formatoValido } from '@/lib/access-key';
import { chaveConfere } from '@/lib/access-key.server';
import { getRepository } from '@/lib/bitrix';
import { isValidCpf, onlyDigits } from '@/lib/cpf';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { sessionCookieName, createSessionToken, sessionCookieOptions } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  cpf: z.string().min(11).max(14),
  chave: z.string().min(1).max(32),
});

const AJUDA = `Se precisar de ajuda, fale com a equipe pelo ${BRAND.contact.phone}.`;

/**
 * Entrada por CPF e chave de acesso.
 *
 * A chave é estática, diferente do código por e-mail que expirava em minutos.
 * Isso muda a ameaça: um atacante tem semanas para tentar, em vez de cinco
 * minutos. Por isso há dois limites aqui, e o de CPF é o que realmente
 * importa — ele segue valendo mesmo que o atacante troque de IP.
 */
export async function POST(request: Request) {
  const ip = clientIp(request.headers);

  const limiteIp = await rateLimit(`entrar:ip:${ip}`, 20, 600);
  if (!limiteIp.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(limiteIp.retryAfterSeconds) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Informe o CPF e a chave de acesso.' }, { status: 400 });
  }

  const cpf = onlyDigits(parsed.data.cpf);
  if (!isValidCpf(cpf)) {
    return NextResponse.json({ error: 'CPF inválido. Confira os números digitados.' }, { status: 400 });
  }

  // Bloqueio por CPF: cinco tentativas a cada quinze minutos.
  const limiteCpf = await rateLimit(`entrar:doc:${cpf}`, 5, 900);
  if (!limiteCpf.allowed) {
    return NextResponse.json(
      {
        error: `Acesso bloqueado por tentativas seguidas. Aguarde alguns minutos. ${AJUDA}`,
      },
      { status: 429, headers: { 'Retry-After': String(limiteCpf.retryAfterSeconds) } },
    );
  }

  // Formato errado nem chega ao Bitrix: poupa requisição e não vira oráculo.
  if (!formatoValido(parsed.data.chave)) {
    return NextResponse.json({ error: `CPF ou chave de acesso incorretos. ${AJUDA}` }, { status: 401 });
  }

  const contato = await getRepository().findContactByCpf(cpf);

  // Resposta única para CPF inexistente, chave errada e cadastro sem chave.
  // Diferenciar aqui entregaria ao atacante a lista de quem é cliente.
  const cadastrada = contato
    ? String((contato as Record<string, unknown>)[CONTACT_ACCESS_KEY_FIELD] ?? '')
    : '';

  if (!contato || !chaveConfere(parsed.data.chave, cadastrada)) {
    return NextResponse.json({ error: `CPF ou chave de acesso incorretos. ${AJUDA}` }, { status: 401 });
  }

  const firstName = (contato.NAME ?? '').trim().split(/\s+/)[0] ?? '';

  let token: string;
  try {
    token = await createSessionToken({ contactId: contato.ID, firstName });
  } catch {
    // SESSION_SECRET ausente ou curto. Sem este tratamento, o cliente recebia
    // uma resposta vazia e nenhuma pista do que fazer.
    // eslint-disable-next-line no-console
    console.error('[auth] SESSION_SECRET ausente ou com menos de 32 caracteres.');
    return NextResponse.json(
      { error: `O painel está em manutenção. ${AJUDA}` },
      { status: 503 },
    );
  }

  const response = NextResponse.json({ ok: true, firstName });
  response.cookies.set(sessionCookieName(), token, sessionCookieOptions());
  return response;
}
