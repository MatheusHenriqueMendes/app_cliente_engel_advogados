import { redirect } from 'next/navigation';

import { AppHeader } from '@/components/AppHeader';
import { Footer } from '@/components/Footer';
import { ProcessOverview } from '@/components/ProcessOverview';
import { getRepository } from '@/lib/bitrix';
import { processSummarySchema } from '@/lib/dto/client-process';
import { currentSession } from '@/lib/session';
import { toProcessSummary } from '@/lib/trail/resolve';

export const dynamic = 'force-dynamic';

export default async function ProcessosPage() {
  const session = await currentSession();
  if (!session) redirect('/acesso');

  const bundles = await getRepository().listDealBundlesForContact(session.contactId);
  // Mesma fronteira usada pela API: nada entra na página sem passar pelo schema.
  const processes = bundles.map((bundle) => processSummarySchema.parse(toProcessSummary(bundle)));

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader firstName={session.firstName} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <ProcessOverview processes={processes} />
      </main>
      <Footer className="safe-bottom px-5 pb-6 pt-10" />
    </div>
  );
}
