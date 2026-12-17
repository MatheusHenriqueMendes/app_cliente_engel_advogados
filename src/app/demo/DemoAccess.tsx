'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { formatarChave, normalizarChave, TAMANHO_CHAVE } from '@/lib/access-key';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/cpf';
import { DEMO_CONTACTS, demoContactByCpf, formattedDemoCpf } from '@/lib/demo';

/**
 * Acesso da demonstração: mesma tela do app, sem servidor.
 * A conferência da chave acontece no navegador, contra a lista fictícia.
 */
export function DemoAccess() {
  const router = useRouter();
  const [cpf, setCpf] = useState('');
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const digitos = onlyDigits(cpf);
  const cpfOk = digitos.length === 11 && isValidCpf(digitos);
  const chaveOk = normalizarChave(chave).length === TAMANHO_CHAVE;

  function entrar(event: React.FormEvent) {
    event.preventDefault();
    if (!cpfOk || !chaveOk) return;

    const contato = demoContactByCpf(digitos);
    if (!contato || normalizarChave(contato.chave) !== normalizarChave(chave)) {
      setErro('CPF ou chave de acesso incorretos. Use um dos exemplos abaixo.');
      return;
    }
    router.push(`/demo/${contato.id}/processos/`);
  }

  return (
    <form onSubmit={entrar} className="animate-rise space-y-6" noValidate>
      <div className="space-y-2 text-center">
        <h1 className="font-display text-[1.75rem] leading-tight text-mist">
          Acompanhe o seu caso
        </h1>
        <p className="text-sm leading-relaxed text-mist/55">
          Entre com o seu CPF e a chave de acesso que a nossa equipe enviou a você.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="cpf" className="block text-xs uppercase tracking-[0.16em] text-mist/45">
          CPF
        </label>
        <input
          id="cpf"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          value={cpf}
          onChange={(e) => {
            setCpf(maskCpf(e.target.value));
            setErro(null);
          }}
          className="w-full rounded-xl border border-line bg-ink-800/60 px-4 py-3.5 text-lg tracking-wide text-mist outline-none transition-colors placeholder:text-mist/25 focus:border-azure/70 focus:bg-ink-800"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="chave" className="block text-xs uppercase tracking-[0.16em] text-mist/45">
          Chave de acesso
        </label>
        <input
          id="chave"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="ABCD-123-EFG"
          value={chave}
          onChange={(e) => {
            setChave(formatarChave(e.target.value));
            setErro(null);
          }}
          className="w-full rounded-xl border border-line bg-ink-800/60 px-4 py-3.5 text-lg uppercase tracking-[0.12em] text-mist outline-none transition-colors placeholder:tracking-normal placeholder:text-mist/25 focus:border-azure/70 focus:bg-ink-800"
        />
      </div>

      {erro ? (
        <p role="alert" className="text-sm leading-relaxed text-warn-strong/90">
          {erro}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!cpfOk || !chaveOk}
        className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
      >
        Entrar
      </button>

      <p className="border-t border-line pt-5 text-xs leading-relaxed text-mist/45">
        Guarde a sua chave. Quando alguém entrar em contato em nome da Engel, peça a chave para
        confirmar que é mesmo a nossa equipe. Nós nunca vamos dizer a sua chave a você: somos nós
        que pedimos, e só você responde.
      </p>

      <div className="space-y-2 border-t border-line pt-5">
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-mist/35">
          Acessos desta demonstração
        </p>
        {DEMO_CONTACTS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setCpf(maskCpf(c.cpf));
              setChave(c.chave);
              setErro(null);
            }}
            className="block w-full rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-azure/40"
          >
            <span className="block text-xs tabular-nums text-mist/80">
              {formattedDemoCpf(c.cpf)} · {c.chave}
            </span>
            <span className="block text-[0.7rem] leading-relaxed text-mist/40">{c.resumo}</span>
          </button>
        ))}
      </div>
    </form>
  );
}
