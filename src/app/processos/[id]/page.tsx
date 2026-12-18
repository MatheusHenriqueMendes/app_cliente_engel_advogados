import { notFound, redirect } from 'next/navigation';

import { AppHeader } from '@/components/AppHeader';
import { Footer } from '@/components/Footer';
import { ProcessDetail } from '@/components/ProcessDetail';
import { CLIENT_CATEGORY_IDS } from '@/config/bitrix-fields';
import { getRepository } from '@/lib/bitrix';
import { clientProcessSchema } from '@/lib/dto/client-process';
import { currentSession } from '@/lib/session';
import { toClientProcess } from '@/lib/trail/resolve';

export const dynamic = 'force-dynamic';

export default async function ProcessoPage({
  params,
}: {
  // No Next 15+ os parâmetros de rota chegam como Promise.
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await currentSession();
  if (!session) redirect('/acesso');

  if (!/^\d+$/.test(id)) notFound();

  // Mesma barreira contra IDOR da rota de API: o negócio precisa pertencer ao
  // contato autenticado e estar no funil configurado.
  const bundle = await getRepository().getDealBundle(session.contactId, id);
  if (!bundle || !CLIENT_CATEGORY_IDS.some((c) => String(c) === String(bundle.deal.CATEGORY_ID))) {
    notFound();
  }

  const process = clientProcessSchema.parse(toClientProcess(bundle));

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader firstName={session.firstName} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <ProcessDetail process={process} />
      </main>
      <Footer className="safe-bottom px-5 pb-6 pt-10" />
    </div>
  );
}
