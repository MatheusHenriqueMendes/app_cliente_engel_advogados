import Link from 'next/link';

import { EngelLogoStacked } from '@/components/EngelLogo';
import { Footer } from '@/components/Footer';

export default function NotFound() {
  return (
    <main className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center gap-10 px-5 py-10 text-center">
      <EngelLogoStacked />
      <div className="max-w-sm space-y-3">
        <h1 className="font-display text-2xl text-mist">Página não encontrada</h1>
        <p className="text-sm leading-relaxed text-mist/55">
          O endereço acessado não existe ou o processo não está vinculado ao seu cadastro.
        </p>
        <Link
          href="/processos"
          className="inline-block rounded-xl border border-line px-4 py-2.5 text-sm text-mist/70 transition-colors hover:border-azure/40 hover:text-mist"
        >
          Voltar ao painel
        </Link>
      </div>
      <Footer />
    </main>
  );
}
