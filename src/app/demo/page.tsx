import { DemoBanner } from '@/components/DemoBanner';
import { EngelLogoStacked } from '@/components/EngelLogo';
import { Footer } from '@/components/Footer';
import { ThemeToggle } from '@/components/ThemeToggle';
import { DemoAccess } from './DemoAccess';

export const metadata = {
  title: 'Demonstração — Painel do cliente Engel Advogados',
};

/**
 * Tela de acesso da demonstração.
 *
 * Reproduz a Tela 1 do app, inclusive a máscara de CPF e as seis caixas do
 * código. O que não existe aqui é o envio real: qualquer código de seis
 * dígitos entra, porque não há servidor nem e-mail nesta build.
 */
export default function DemoHome() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <main className="safe-top safe-bottom flex flex-1 flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-[25rem] space-y-10">
          <div className="flex justify-end">
            <ThemeToggle />
          </div>
          <EngelLogoStacked className="w-full" />
          <section className="rounded-xl2 border border-line bg-ink-800/45 p-6 shadow-card backdrop-blur-sm sm:p-7">
            <DemoAccess />
          </section>
          <Footer />
        </div>
      </main>
    </div>
  );
}
