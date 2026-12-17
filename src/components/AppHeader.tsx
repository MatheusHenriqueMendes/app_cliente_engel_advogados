'use client';

import { useRouter } from 'next/navigation';

import { EngelLogo } from './EngelLogo';
import { ThemeToggle } from './ThemeToggle';

export function AppHeader({
  firstName,
  exitHref,
}: {
  firstName: string;
  /** Quando informado, "Sair" apenas navega — usado no modo demonstração. */
  exitHref?: string;
}) {
  const router = useRouter();

  async function sair() {
    if (exitHref) {
      router.replace(exitHref);
      return;
    }
    await fetch('/api/auth/sair', { method: 'POST' });
    router.replace('/acesso');
    router.refresh();
  }

  return (
    <header className="safe-top sticky top-0 z-20 border-b border-line bg-ink-900/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 pb-3 pt-3">
        <EngelLogo compact />
        <div className="flex items-center gap-3">
          {firstName ? (
            <span className="hidden text-xs text-mist/45 sm:inline">Olá, {firstName}</span>
          ) : null}
          <ThemeToggle />
          <button
            type="button"
            onClick={sair}
            className="rounded-lg border border-line px-3 py-1.5 text-xs text-mist/60 transition-colors hover:border-mist/25 hover:text-mist"
          >
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
