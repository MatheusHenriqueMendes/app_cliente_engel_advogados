import { notFound } from 'next/navigation';

import { AppHeader } from '@/components/AppHeader';
import { DemoBanner } from '@/components/DemoBanner';
import { Footer } from '@/components/Footer';
import { ProcessDetail } from '@/components/ProcessDetail';
import { demoContactById, demoProcess, demoRoutes } from '@/lib/demo';

export async function generateStaticParams() {
  return demoRoutes();
}

export default async function DemoProcesso({
  params,
}: {
  params: { contato: string; id: string };
}) {
  const contato = demoContactById(params.contato);
  if (!contato) notFound();

  const process = await demoProcess(contato.id, params.id);
  if (!process) notFound();

  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <AppHeader firstName={contato.firstName} exitHref="/demo" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <ProcessDetail process={process} backHref={`/demo/${contato.id}/processos`} />
      </main>
      <Footer className="safe-bottom px-5 pb-6 pt-10" />
    </div>
  );
}
