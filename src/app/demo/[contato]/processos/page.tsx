import { notFound } from 'next/navigation';

import { AppHeader } from '@/components/AppHeader';
import { DemoBanner } from '@/components/DemoBanner';
import { Footer } from '@/components/Footer';
import { ProcessOverview } from '@/components/ProcessOverview';
import { DEMO_CONTACTS, demoContactById, demoSummaries } from '@/lib/demo';

export function generateStaticParams() {
  return DEMO_CONTACTS.map((c) => ({ contato: c.id }));
}

export default async function DemoProcessos({
  params,
}: {
  params: Promise<{ contato: string }>;
}) {
  const { contato: contatoId } = await params;
  const contato = demoContactById(contatoId);
  if (!contato) notFound();

  const processes = await demoSummaries(contato.id);

  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <AppHeader firstName={contato.firstName} exitHref="/demo" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <ProcessOverview
          processes={processes}
          hrefBase={`/demo/${contato.id}/processos`}
        />
      </main>
      <Footer className="safe-bottom px-5 pb-6 pt-10" />
    </div>
  );
}
