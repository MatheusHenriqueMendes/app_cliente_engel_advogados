import { NextResponse } from 'next/server';

import { getRepository } from '@/lib/bitrix';
import { currentSession } from '@/lib/session';
import { sessionInfoSchema } from '@/lib/dto/client-process';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ error: 'Sessão expirada.' }, { status: 401 });
  }

  const bundles = await getRepository().listDealBundlesForContact(session.contactId);

  return NextResponse.json(
    sessionInfoSchema.parse({ firstName: session.firstName, processCount: bundles.length }),
  );
}
