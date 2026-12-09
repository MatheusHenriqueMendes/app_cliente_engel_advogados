import type { PhaseDTO } from '@/lib/dto/client-process';

export function PhaseBadge({ phase, compact = false }: { phase: PhaseDTO; compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-azure/30 bg-azure/10 text-azure-bright ${
        compact ? 'px-2.5 py-0.5 text-[0.65rem]' : 'px-3 py-1 text-xs'
      }`}
    >
      <span className="font-medium tabular-nums">Fase {phase.id}</span>
      <span className="text-mist/60">{phase.title}</span>
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="space-y-1.5">
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-mist/10"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progresso do caso'}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-azure to-azure-bright transition-[width] duration-700"
          style={{ width: `${percent}%` }}
        />
      </div>
      {label ? <p className="text-[0.68rem] text-mist/40">{label}</p> : null}
    </div>
  );
}

export function StatusDot({ status }: { status: 'concluida' | 'em_andamento' | 'prevista' }) {
  const styles = {
    concluida: 'bg-azure/70 ring-azure/20',
    em_andamento: 'bg-azure-bright ring-azure-bright/30 shadow-[0_0_0_4px_rgba(67,67,255,0.12)]',
    prevista: 'bg-mist/20 ring-mist/10',
  } as const;

  return <span className={`mt-1.5 block h-2.5 w-2.5 shrink-0 rounded-full ring-4 ${styles[status]}`} />;
}

/** Formata 2026-03-14 como 14 de março de 2026. */
export function formatLongDate(iso: string | null): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
