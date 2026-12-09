import { NextResponse } from 'next/server';

import { getRepository } from '@/lib/bitrix';
import { processSummarySchema } from '@/lib/dto/client-process';
import { toProcessSummary } from '@/lib/trail/resolve';
import { currentSession } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: 'Sessão expirada.' }, { status: 401 });
  }

  const bundles = await getRepository().listDealBundlesForContact(session.contactId);

  // `.parse()` em modo strict: qualquer campo não homologado derruba a resposta
  // em vez de vazar para o cliente.
  const processes = bundles.map((bundle) => processSummarySchema.parse(toProcessSummary(bundle)));

  return NextResponse.json({ firstName: session.firstName, processes });
}
