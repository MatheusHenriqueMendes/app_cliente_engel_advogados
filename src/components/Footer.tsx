import { BRAND } from '@/config/brand';

/** Rodapé discreto: privacidade e canais de atendimento. */
export function Footer({ className = '' }: { className?: string }) {
  return (
    <footer className={`text-center text-[0.72rem] leading-relaxed text-mist/45 ${className}`}>
      <p>
        Seus dados são usados apenas para mostrar o andamento do seu caso, conforme a Lei Geral de
        Proteção de Dados.
      </p>
      <p className="mt-2">
        <a className="transition-colors hover:text-mist/80" href={BRAND.contact.phoneHref}>
          {BRAND.contact.phone}
        </a>
        <span className="mx-2 text-mist/25">|</span>
        <a className="transition-colors hover:text-mist/80" href={`mailto:${BRAND.contact.email}`}>
          {BRAND.contact.email}
        </a>
      </p>
    </footer>
  );
}
