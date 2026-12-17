'use client';

import { useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'engel-tema';

/**
 * Script executado antes da primeira pintura.
 *
 * Sem ele a página nasce no tema escuro e salta para o claro quando o React
 * assume, o que pisca na cara de quem escolheu claro. Fica inline no <head>
 * justamente para rodar antes de qualquer renderização.
 */
export const THEME_BOOTSTRAP = `(function(){try{
var s=localStorage.getItem('${THEME_STORAGE_KEY}');
var t=s==='light'||s==='dark'?s:(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
document.documentElement.setAttribute('data-theme',t);
}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('dark');
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setTheme(currentTheme());
    setMontado(true);
  }, []);

  // Acompanha a preferência do sistema enquanto o cliente não escolher.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const aoMudar = (e: MediaQueryListEvent) => {
      if (localStorage.getItem(THEME_STORAGE_KEY)) return;
      const novo: Theme = e.matches ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', novo);
      setTheme(novo);
    };
    media.addEventListener('change', aoMudar);
    return () => media.removeEventListener('change', aoMudar);
  }, []);

  function alternar() {
    const novo: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', novo);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, novo);
    } catch {
      // Navegador sem armazenamento: o tema vale só para esta visita.
    }
    setTheme(novo);
  }

  const proximo = theme === 'dark' ? 'claro' : 'escuro';

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={`Mudar para o tema ${proximo}`}
      title={`Mudar para o tema ${proximo}`}
      className={`flex h-8 w-8 items-center justify-center rounded-lg border border-line text-mist/60 transition-colors hover:border-mist/25 hover:text-mist ${className}`}
    >
      {/* Antes de montar, nada é desenhado: o ícone certo depende do tema real. */}
      {montado ? (theme === 'dark' ? <IconeSol /> : <IconeLua />) : <span className="h-4 w-4" />}
    </button>
  );
}

function IconeSol() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function IconeLua() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}
