'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ProcessSummaryDTO } from '@/lib/dto/client-process';
import { PhaseBadge, ProgressBar } from './Primitives';

/**
 * Tela 2 — visão geral horizontal.
 *
 * Desktop: trilha de cards lado a lado com scroll-snap, setas e indicadores.
 * Mobile: carrossel fluido com cards a ~88% da largura, deixando o próximo
 * card à mostra. A partir de 4 processos, o cliente pode alternar para uma
 * lista compacta.
 */
export function ProcessOverview({
  processes,
  hrefBase = '/processos',
}: {
  processes: ProcessSummaryDTO[];
  /** Prefixo das rotas. A demo estática usa /demo/{contato}/processos. */
  hrefBase?: string;
}) {
  const [compact, setCompact] = useState(false);
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const allowCompact = processes.length >= 4;

  const syncActive = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let nearest = 0;
    let shortest = Number.POSITIVE_INFINITY;
    Array.from(track.children).forEach((child, index) => {
      const el = child as HTMLElement;
      const mid = el.offsetLeft + el.offsetWidth / 2;
      const distance = Math.abs(mid - center);
      if (distance < shortest) {
        shortest = distance;
        nearest = index;
      }
    });
    setActive(nearest);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.addEventListener('scroll', syncActive, { passive: true });
    return () => track.removeEventListener('scroll', syncActive);
  }, [syncActive, compact]);

  function scrollTo(index: number) {
    const track = trackRef.current;
    const target = track?.children[index] as HTMLElement | undefined;
    if (!track || !target) return;
    track.scrollTo({ left: target.offsetLeft - 8, behavior: 'smooth' });
  }

  if (processes.length === 0) {
    return (
      <div className="rounded-xl2 border border-line bg-ink-800/45 p-8 text-center">
        <p className="text-sm leading-relaxed text-mist/60">
          Ainda não há processos vinculados ao seu cadastro neste painel. Assim que o seu caso
          entrar na nossa fila de análise, ele aparece aqui.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <h1 className="font-display text-2xl leading-tight text-mist sm:text-[1.75rem]">
            {processes.length === 1 ? 'Seu processo' : 'Seus processos'}
          </h1>
          <p className="mt-1 text-sm text-mist/50">
            {processes.length === 1
              ? 'Toque no card para ver a íntegra do caso.'
              : `${processes.length} casos em acompanhamento. Toque em um card para ver a íntegra.`}
          </p>
        </div>

        {allowCompact ? (
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className="self-start shrink-0 rounded-lg border border-line px-3 py-1.5 text-xs text-mist/60 transition-colors hover:border-mist/25 hover:text-mist sm:self-auto"
          >
            {compact ? 'Ver em cards' : 'Ver em lista'}
          </button>
        ) : null}
      </div>

      {compact ? (
        <ul className="space-y-2">
          {processes.map((process) => (
            <li key={process.id}>
              <Link
                href={`${hrefBase}/${process.id}`}
                className="flex items-center gap-4 rounded-xl border border-line bg-ink-800/45 px-4 py-3.5 transition-colors hover:border-azure/40 hover:bg-ink-700/50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-azure/30 bg-azure/10 text-sm tabular-nums text-azure-bright">
                  {process.phase.id}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-mist">{process.title}</span>
                  <span className="block truncate text-xs text-mist/45">
                    {process.stepTitle} · {process.updateForecast}
                  </span>
                </span>
                {process.hasDelayNotice ? (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn-strong/85" />
                ) : null}
                <span aria-hidden className="shrink-0 text-mist/30">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="relative">
            <div
              ref={trackRef}
              className="snap-row -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0"
            >
              {processes.map((process) => (
                <ProcessCard key={process.id} process={process} hrefBase={hrefBase} />
              ))}
            </div>
            {processes.length > 1 ? (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-16 bg-gradient-to-l from-ink-900 to-transparent md:block"
              />
            ) : null}
          </div>

          {processes.length > 1 ? (
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5" role="tablist" aria-label="Navegação entre processos">
                {processes.map((process, index) => (
                  <button
                    key={process.id}
                    type="button"
                    role="tab"
                    aria-selected={index === active}
                    aria-label={`Processo ${index + 1} de ${processes.length}`}
                    onClick={() => scrollTo(index)}
                    className={`h-1.5 rounded-full transition-all ${
                      index === active ? 'w-6 bg-azure-bright' : 'w-1.5 bg-mist/20'
                    }`}
                  />
                ))}
              </div>

              <div className="hidden gap-2 md:flex">
                <ArrowButton
                  label="Processo anterior"
                  onClick={() => scrollTo(Math.max(0, active - 1))}
                  disabled={active === 0}
                >
                  ‹
                </ArrowButton>
                <ArrowButton
                  label="Próximo processo"
                  onClick={() => scrollTo(Math.min(processes.length - 1, active + 1))}
                  disabled={active === processes.length - 1}
                >
                  ›
                </ArrowButton>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function ArrowButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-mist/60 transition-colors hover:border-mist/25 hover:text-mist disabled:cursor-not-allowed disabled:text-mist/20"
    >
      {children}
    </button>
  );
}

function ProcessCard({
  process,
  hrefBase,
}: {
  process: ProcessSummaryDTO;
  hrefBase: string;
}) {
  return (
    <Link
      href={`${hrefBase}/${process.id}`}
      className="snap-item group flex w-[88%] shrink-0 flex-col justify-between rounded-xl2 border border-line bg-ink-800/45 p-5 shadow-card transition-colors hover:border-azure/40 hover:bg-ink-700/45 sm:w-[21rem]"
    >
      <div className="space-y-3 sm:min-h-[8.5rem]">
        <div className="flex items-start justify-between gap-3">
          <PhaseBadge phase={process.phase} compact />
          {process.closed ? (
            <span className="rounded-full border border-line px-2 py-0.5 text-[0.65rem] text-mist/45">
              Encerrado
            </span>
          ) : null}
        </div>

        <h2 className="font-display text-xl leading-snug text-mist">{process.title}</h2>

        {process.caseNumber ? (
          <p className="font-mono text-[0.7rem] tracking-tight text-mist/35">
            {process.caseNumber}
          </p>
        ) : (
          <p className="text-[0.7rem] text-mist/30">Número disponível após o protocolo</p>
        )}
      </div>

      <div className="mt-6 space-y-3">
        <div>
          <p className="text-[0.65rem] uppercase tracking-[0.16em] text-mist/35">Etapa atual</p>
          <p className="mt-0.5 text-sm text-mist/85">{process.stepTitle}</p>
        </div>

        <ProgressBar value={process.progress} />

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-xs text-mist/50">{process.updateForecast}</p>
          <span
            aria-hidden
            className="text-mist/30 transition-transform group-hover:translate-x-0.5 group-hover:text-azure-bright"
          >
            ›
          </span>
        </div>

        {process.hasDelayNotice ? (
          <p className="flex items-center gap-2 text-[0.7rem] text-warn-strong/90">
            <span className="h-1.5 w-1.5 rounded-full bg-warn-strong/85" />
            Há uma observação sobre o prazo desta etapa
          </p>
        ) : null}
      </div>
    </Link>
  );
}
