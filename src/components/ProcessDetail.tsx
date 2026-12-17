'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { ClientProcessDTO, PhaseGroupDTO, SubstepDTO } from '@/lib/dto/client-process';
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
          {/* O título já traz o número quando existe; repetir seria ruído. */}
          {process.caseNumber && !process.title.includes(process.caseNumber) ? (
            <p className="font-mono text-xs tracking-tight text-mist/40">{process.caseNumber}</p>
          ) : !process.caseNumber ? (
            <p className="text-xs text-mist/35">
              O número do processo aparece aqui depois do protocolo.
            </p>
          ) : null}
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

  /**
   * As três perguntas que o painel existe para responder, em sequência.
   * Cada degrau avança um pouco para a direita, para que a leitura siga a
   * ordem: onde estou, quando tenho notícia, o que vem depois.
   */
  const degraus = [
    {
      rotulo: 'Onde o seu caso está',
      valor: current.title,
      apoio: `Fase ${process.phase.id} — ${process.phase.title}`,
    },
    {
      rotulo: 'Em quanto tempo deve haver atualização',
      valor: current.updateForecast,
      apoio: current.awaitsCourt
        ? 'Este prazo depende do juízo'
        : `Prazo estimado da etapa: ${current.estimate.toLowerCase()}`,
    },
    {
      rotulo: 'Próximo passo',
      valor: current.nextStep,
      apoio: current.nextPhase ? `Próxima fase: ${current.nextPhase}` : 'Última fase do caso',
    },
  ];

  // Recuo crescente: o primeiro degrau encosta na margem, os seguintes avançam.
  const recuo = ['ml-0', 'ml-4 sm:ml-8', 'ml-8 sm:ml-16'];

  return (
    <section className="rounded-xl2 border border-azure/25 bg-gradient-to-b from-ink-700/70 to-ink-800/50 p-5 shadow-card sm:p-6">
      <ol className="space-y-5">
        {degraus.map((degrau, index) => (
          <li key={degrau.rotulo} className={`relative pl-6 ${recuo[index]}`}>
            {/* Marcador do degrau, pulsando junto com o valor. */}
            <span
              aria-hidden
              className="marcador-pulsante absolute left-0 top-[0.45rem] block h-2.5 w-2.5 rounded-full bg-azure-bright"
              style={{ animationDelay: `${index * 0.35}s` }}
            />
            {/* Fio ligando um degrau ao seguinte. */}
            {index < degraus.length - 1 ? (
              <span
                aria-hidden
                className="absolute left-[0.3rem] top-[1.1rem] block w-px bg-gradient-to-b from-azure/50 to-transparent"
                style={{ height: 'calc(100% + 0.9rem)' }}
              />
            ) : null}

            <p className="text-[0.63rem] uppercase tracking-[0.16em] text-mist/40">
              {degrau.rotulo}
            </p>
            <p
              className="destaque-pulsante mt-1 font-display text-xl leading-snug sm:text-2xl"
              style={{ animationDelay: `${index * 0.35}s` }}
            >
              {degrau.valor}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-mist/45">{degrau.apoio}</p>

          </li>
        ))}
      </ol>

      <div className="mt-7 border-t border-line pt-5">
        <p className="text-[0.63rem] uppercase tracking-[0.16em] text-mist/40">
          O que está acontecendo
        </p>
        <div className="mt-3 space-y-3 text-[0.94rem] leading-relaxed text-mist/80">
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
      </div>

      <div className="mt-6">
        <ProgressBar value={process.progress} />
      </div>

      {current.lockedForLawyerContact ? (
        <p className="mt-5 rounded-lg border border-line bg-ink-900/40 px-4 py-3 text-xs leading-relaxed text-mist/55">
          O conteúdo da decisão é explicado pelo advogado responsável, que entra em contato com
          você. Qualquer dúvida sobre o resultado é tratada nessa conversa.
        </p>
      ) : null}
    </section>
  );
}

/* ─────────────────────── Regra do prazo superado ────────────────────────── */

function DelayNotice({ delay }: { delay: NonNullable<ClientProcessDTO['delay']> }) {
  return (
    <section className="rounded-xl border border-warn/25 bg-warn/[0.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warn-strong/85" />
        <div className="space-y-2">
          <p className="text-sm font-medium text-warn-strong">Sobre o prazo desta etapa</p>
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

/**
 * Subníveis de uma etapa macro.
 *
 * Cada item nasce de uma tarefa de prazo aberta no Bitrix24, mas o texto é
 * sempre o homologado: nada do título interno da tarefa chega aqui.
 */
function SubstepList({ substeps }: { substeps: SubstepDTO[] }) {
  return (
    <ul className="mt-3 space-y-2.5 border-l border-line pl-4">
      {substeps.map((substep) => (
        <li key={substep.id} className="relative">
          <span
            aria-hidden
            className={`absolute -left-[1.05rem] top-[0.4rem] block h-1.5 w-1.5 rounded-full ${
              substep.overdue ? 'bg-warn-strong/85' : 'bg-azure/70'
            }`}
          />
          <p className="text-[0.8rem] leading-snug text-mist/85">{substep.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-mist/50">{substep.text}</p>
          <p
            className={`mt-0.5 text-[0.7rem] ${
              substep.overdue ? 'text-warn-strong/90' : 'text-mist/40'
            }`}
          >
            {substep.forecast}
          </p>
        </li>
      ))}
    </ul>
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

                        {step.substeps.length > 0 ? (
                          <SubstepList substeps={step.substeps} />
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
