'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { ClientProcessDTO, PhaseGroupDTO } from '@/lib/dto/client-process';
import { PhaseBadge, ProgressBar, StatusDot, formatLongDate } from './Primitives';

export function ProcessDetail({
  process,
  backHref = '/processos',
}: {
  process: ClientProcessDTO;
  backHref?: string;
}) {
  return (
    <div className="space-y-8">
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs text-mist/45 transition-colors hover:text-mist/80"
        >
          <span aria-hidden>‹</span> Todos os processos
        </Link>

        <div className="mt-4 space-y-3">
          <PhaseBadge phase={process.phase} />
          <h1 className="font-display text-[1.7rem] leading-tight text-mist sm:text-3xl">
            {process.title}
          </h1>
          {process.caseNumber ? (
            <p className="font-mono text-xs tracking-tight text-mist/40">{process.caseNumber}</p>
          ) : (
            <p className="text-xs text-mist/35">
              O número do processo aparece aqui depois do protocolo.
            </p>
          )}
        </div>
      </div>

      <CurrentMoment process={process} />

      {process.delay ? <DelayNotice delay={process.delay} /> : null}

      {process.pendingDocuments.length > 0 ? (
        <PendingDocuments items={process.pendingDocuments} />
      ) : null}

      {process.courtFeesInstructions ? (
        <InfoPanel title="Dados para o pagamento das custas" body={process.courtFeesInstructions} />
      ) : null}

      <Timeline groups={process.timeline} />
    </div>
  );
}

/* ─────────── Bloco de destaque: momento atual e próximos passos ─────────── */

function CurrentMoment({ process }: { process: ClientProcessDTO }) {
  const { current } = process;

  return (
    <section className="rounded-xl2 border border-azure/25 bg-gradient-to-b from-ink-700/70 to-ink-800/50 p-5 shadow-card sm:p-6">
      <p className="text-[0.65rem] uppercase tracking-[0.18em] text-azure-bright/80">
        Onde o seu caso está
      </p>

      <h2 className="mt-2 font-display text-2xl leading-snug text-mist">{current.title}</h2>

      <div className="mt-4 space-y-3 text-[0.94rem] leading-relaxed text-mist/80">
        {current.text.split('\n').map((line, index) =>
          line.trim().startsWith('•') ? (
            <p key={index} className="pl-3 text-mist/70">
              {line}
            </p>
          ) : line.trim() === '' ? null : (
            <p key={index}>{line}</p>
          ),
        )}
      </div>

      <div className="mt-6">
        <ProgressBar value={process.progress} />
      </div>

      <dl className="mt-6 grid gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
        <Field
          label="Em quanto tempo deve haver atualização"
          value={current.updateForecast}
          hint={
            current.awaitsCourt
              ? 'Este prazo depende do juízo'
              : `Prazo estimado da etapa: ${current.estimate.toLowerCase()}`
          }
        />
        <Field label="Próximo passo" value={current.nextStep} hint={
          current.nextPhase ? `Próxima fase: ${current.nextPhase}` : 'Última fase do caso'
        } />
      </dl>

      {current.lockedForLawyerContact ? (
        <p className="mt-5 rounded-lg border border-line bg-ink-900/40 px-4 py-3 text-xs leading-relaxed text-mist/55">
          O conteúdo da decisão é explicado pelo advogado responsável, que entra em contato com
          você. Qualquer dúvida sobre o resultado é tratada nessa conversa.
        </p>
      ) : null}
    </section>
  );
}

function Field({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-mist/35">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-mist/90">{value}</dd>
      {hint ? <p className="mt-0.5 text-xs text-mist/40">{hint}</p> : null}
    </div>
  );
}

/* ─────────────────────── Regra do prazo superado ────────────────────────── */

function DelayNotice({ delay }: { delay: NonNullable<ClientProcessDTO['delay']> }) {
  return (
    <section className="rounded-xl border border-amber-300/20 bg-amber-300/[0.04] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-300/80" />
        <div className="space-y-2">
          <p className="text-sm font-medium text-amber-100/90">Sobre o prazo desta etapa</p>
          <p className="text-sm leading-relaxed text-mist/70">{delay.reason}</p>
          {delay.internal && delay.businessDaysLate !== null ? (
            <p className="text-xs text-mist/50">
              {delay.businessDaysLate === 1
                ? 'Passou 1 dia útil do previsto.'
                : `Passaram ${delay.businessDaysLate} dias úteis do previsto.`}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Blocos auxiliares ────────────────────────────── */

function PendingDocuments({ items }: { items: string[] }) {
  return (
    <section className="rounded-xl border border-line bg-ink-800/45 p-5">
      <h3 className="font-display text-lg text-mist">Documentos que precisamos</h3>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-mist/75">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-azure-bright" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-mist/40">
        Nossa equipe entra em contato para recolher os documentos. Se preferir adiantar, responda a
        mensagem que enviamos pelo WhatsApp.
      </p>
    </section>
  );
}

function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <section className="rounded-xl border border-line bg-ink-800/45 p-5">
      <h3 className="font-display text-lg text-mist">{title}</h3>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-mist/75">
        {body.split('\n').map((line, index) => (
          <p key={index}>{line}</p>
        ))}
      </div>
    </section>
  );
}

/* ──────────────── Bloco histórico e futuro: linha do tempo ──────────────── */

/**
 * Texto de prazo de uma etapa na linha do tempo.
 *
 * Marcos como "Ação protocolada" trazem "Concluída" como prazo estimado na
 * matriz oficial. Exibir isso numa etapa que ainda não chegou diria ao cliente
 * o contrário do que acontece, então o prazo de marco só aparece depois de a
 * etapa ocorrer.
 */
function stepTiming(step: PhaseGroupDTO['steps'][number]): string {
  if (step.status === 'concluida') {
    return formatLongDate(step.completedAt) ?? 'Concluída';
  }
  if (/^conclu/i.test(step.estimate)) {
    return step.status === 'em_andamento' ? 'Em conclusão' : 'Marco do processo';
  }
  return step.estimate;
}

function Timeline({ groups }: { groups: PhaseGroupDTO[] }) {
  const current = groups.find((g) => g.status === 'em_andamento');
  const [open, setOpen] = useState<number[]>(current ? [current.phase.id] : [1]);

  function toggle(id: number) {
    setOpen((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-xl text-mist">Tudo o que foi feito no processo</h2>
        <p className="mt-1 text-sm text-mist/50">
          As cinco fases do caso, do contrato ao encerramento.
        </p>
      </div>

      <div className="space-y-2">
        {groups.map((group) => {
          const isOpen = open.includes(group.phase.id);
          return (
            <div
              key={group.phase.id}
              className={`overflow-hidden rounded-xl border transition-colors ${
                group.status === 'em_andamento'
                  ? 'border-azure/30 bg-ink-700/40'
                  : 'border-line bg-ink-800/35'
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(group.phase.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-4 px-4 py-4 text-left"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums ${
                    group.status === 'concluida'
                      ? 'border-azure/30 bg-azure/10 text-azure-bright'
                      : group.status === 'em_andamento'
                        ? 'border-azure-bright/50 bg-azure-bright/15 text-azure-bright'
                        : 'border-line text-mist/35'
                  }`}
                >
                  {group.phase.id}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-mist">{group.phase.title}</span>
                  <span className="block text-xs text-mist/40">
                    {group.status === 'em_andamento'
                      ? 'Fase atual'
                      : group.status === 'concluida'
                        ? 'Concluída'
                        : group.summary}
                  </span>
                </span>

                <span
                  aria-hidden
                  className={`shrink-0 text-mist/30 transition-transform ${isOpen ? 'rotate-90' : ''}`}
                >
                  ›
                </span>
              </button>

              {isOpen ? (
                <ol className="space-y-5 border-t border-line px-4 py-5 sm:px-5">
                  {group.steps.map((step) => (
                    <li key={step.stepId} className="flex gap-3.5">
                      <StatusDot status={step.status} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span
                            className={`text-sm ${
                              step.status === 'prevista' ? 'text-mist/45' : 'text-mist'
                            }`}
                          >
                            {step.title}
                          </span>
                          {step.status === 'em_andamento' ? (
                            <span className="rounded-full bg-azure-bright/15 px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.12em] text-azure-bright">
                              Em andamento
                            </span>
                          ) : null}
                          {step.conditional && step.status !== 'prevista' ? (
                            <span className="text-[0.6rem] uppercase tracking-[0.12em] text-mist/30">
                              Etapa eventual
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs leading-relaxed text-mist/45">
                          {stepTiming(step)}
                        </p>

                        {step.status === 'em_andamento' ? (
                          <p className="text-xs text-mist/40">Próximo passo: {step.nextStep}</p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
