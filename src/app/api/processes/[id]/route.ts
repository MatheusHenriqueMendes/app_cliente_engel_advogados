import { NextResponse } from 'next/server';

import { CLIENT_CATEGORY_IDS } from '@/config/bitrix-fields';
import { getRepository } from '@/lib/bitrix';
import { clientProcessSchema } from '@/lib/dto/client-process';
import { toClientProcess } from '@/lib/trail/resolve';
import { currentSession } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: 'Sessão expirada.' }, { status: 401 });
  }

  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: 'Processo não encontrado.' }, { status: 404 });
  }

  // PREVENÇÃO DE IDOR: o repositório só devolve o negócio quando ele pertence
  // ao CONTACT_ID da sessão E está no funil configurado.
  const bundle = await getRepository().getDealBundle(session.contactId, id);

  if (!bundle || !CLIENT_CATEGORY_IDS.some((c) => String(c) === String(bundle.deal.CATEGORY_ID))) {
    // Mesma resposta para "não existe" e "não é seu": nada a inferir daqui.
    return NextResponse.json({ error: 'Processo não encontrado.' }, { status: 404 });
  }

  return NextResponse.json(clientProcessSchema.parse(toClientProcess(bundle)));
}
