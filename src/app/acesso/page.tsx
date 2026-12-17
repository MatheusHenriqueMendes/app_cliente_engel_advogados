import { redirect } from 'next/navigation';

import { AccessFlow } from '@/components/AccessFlow';
import { EngelLogoStacked } from '@/components/EngelLogo';
import { Footer } from '@/components/Footer';
import { ThemeToggle } from '@/components/ThemeToggle';
import { currentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function AcessoPage() {
  if (await currentSession()) redirect('/processos');

  return (
    <main className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-[25rem] space-y-10">
          <div className="flex justify-end">
            <ThemeToggle />
          </div>
        <EngelLogoStacked className="w-full" />

        <section className="rounded-xl2 border border-line bg-ink-800/45 p-6 shadow-card backdrop-blur-sm sm:p-7">
          <AccessFlow />
        </section>

        <Footer />
      </div>
    </main>
  );
}
