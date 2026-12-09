/**
 * Símbolo e logotipo da Engel Advogados.
 *
 * Os traçados do símbolo (três arcos + círculo) foram extraídos em vetor do
 * Brandbook oficial, versão 01.2026, e não devem ser redesenhados à mão.
 */

export function EngelSymbol({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="148.65 281.49 207.78 157.51"
      role="img"
      aria-label="Símbolo da Engel Advogados"
      className={className}
      fill="currentColor"
    >
      <path d="M 184.875 297.515625 C 162.59375 311.59375 148.652344 333.746094 148.652344 359.050781 C 148.652344 384.359375 162.59375 407.320312 184.871094 422.078125 L 184.871094 389.074219 C 180.71875 380.351562 178.390625 370.570312 178.390625 360.246094 C 178.390625 349.921875 180.71875 340.140625 184.875 331.417969 Z" />
      <path d="M 243.480469 287.078125 C 208.542969 298.460938 184.875 326.078125 184.875 359.050781 C 184.875 392.023438 208.542969 421.019531 243.480469 433.066406 L 243.335938 415.195312 C 226.019531 403.273438 214.613281 383.089844 214.613281 360.25 C 214.613281 337.339844 226.082031 317.109375 243.480469 305.199219 Z" />
      <path d="M 338.3125 281.496094 C 284.535156 281.496094 243.484375 315.625 243.484375 359.050781 C 243.484375 402.476562 284.535156 439 338.3125 439 L 338.3125 426.53125 C 302.417969 426.53125 273.21875 396.796875 273.21875 360.246094 C 273.21875 323.699219 302.417969 293.964844 338.3125 293.964844 Z" />
      <circle cx="338.3125" cy="359.796875" r="18.113" />
    </svg>
  );
}

/** Lockup horizontal: símbolo + ENGEL / ADVOGADOS. */
export function EngelLogo({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <EngelSymbol className={compact ? 'h-5 w-auto' : 'h-7 w-auto'} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display tracking-[0.06em] ${compact ? 'text-base' : 'text-xl'}`}
          style={{ fontWeight: 500 }}
        >
          ENGEL
        </span>
        <span
          className={`font-sans uppercase text-mist/70 ${
            compact ? 'text-[0.5rem] tracking-[0.3em]' : 'text-[0.58rem] tracking-[0.34em]'
          }`}
        >
          Advogados
        </span>
      </span>
    </span>
  );
}

/** Versão empilhada, usada na tela de acesso. */
export function EngelLogoStacked({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col items-center gap-4 ${className}`}>
      <EngelSymbol className="h-10 w-auto text-mist" />
      <span className="flex flex-col items-center leading-none">
        <span className="font-display text-3xl tracking-[0.08em]" style={{ fontWeight: 500 }}>
          ENGEL
        </span>
        <span className="mt-1.5 font-sans text-[0.6rem] uppercase tracking-[0.42em] text-mist/70">
          Advogados
        </span>
      </span>
    </span>
  );
}
