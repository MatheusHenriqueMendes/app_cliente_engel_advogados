import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';

import { PwaRegister } from '@/components/PwaRegister';
import { THEME_BOOTSTRAP } from '@/components/ThemeToggle';

import './globals.css';

/**
 * Tipografia oficial (Brandbook, p. 51-52):
 *  - Behind The Nineties nos títulos, com Cormorant Garamond como alternativa
 *    Google Fonts indicada pelo próprio manual;
 *  - Inter no texto corrido.
 */
const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});

const sans = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

/** Prefixo do site. Vazio no app; o subcaminho do Pages na build da demo. */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: 'Painel do cliente — Engel Advogados',
  description:
    'Acompanhe a fase, o prazo estimado e o próximo passo do seu caso na Engel Advogados.',
  manifest: `${basePath}/manifest.webmanifest`,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Painel Engel',
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#050C19' },
    { media: '(prefers-color-scheme: light)', color: '#F4F5F7' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="font-sans antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
