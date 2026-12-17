'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { formatarChave, normalizarChave, TAMANHO_CHAVE } from '@/lib/access-key';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/cpf';

/**
 * Tela 1 — entrada por CPF e chave de acesso.
 *
 * A chave é cadastrada pelo escritório e entregue ao cliente. Ela também é o
 * combinado antigolpe: quem liga em nome da Engel pede a chave, nunca a diz.
 */
export function AccessFlow() {
  const router = useRouter();
  const [cpf, setCpf] = useState('');
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cpfDigitos = onlyDigits(cpf);
  const cpfOk = cpfDigitos.length === 11 && isValidCpf(cpfDigitos);
  const chaveOk = normalizarChave(chave).length === TAMANHO_CHAVE;
  const pronto = cpfOk && chaveOk;

  async function entrar(event: React.FormEvent) {
    event.preventDefault();
    if (!pronto || enviando) return;

    setEnviando(true);
    setErro(null);
    try {
      const resposta = await fetch('/api/auth/entrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfDigitos, chave: normalizarChave(chave) }),
      });
      const payload = await resposta.json();
      if (!resposta.ok) {
        setErro(payload.error ?? 'Não foi possível entrar agora.');
        setChave('');
        return;
      }
      router.replace('/processos');
      router.refresh();
    } catch {
      setErro('Não foi possível entrar agora. Verifique sua conexão.');
    } finally {
      setEnviando(false);
    }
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
          name="cpf"
          inputMode="numeric"
          autoComplete="username"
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
          name="chave"
          autoComplete="current-password"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="ABCD-123-EFG"
          value={chave}
          onChange={(e) => {
            setChave(formatarChave(e.target.value));
            setErro(null);
          }}
          className="w-full rounded-xl border border-line bg-ink-800/60 px-4 py-3.5 text-lg uppercase tracking-[0.12em] text-mist outline-none transition-colors placeholder:tracking-normal placeholder:text-mist/25 focus:border-azure/70 focus:bg-ink-800"
          aria-describedby={erro ? 'acesso-erro' : 'acesso-ajuda'}
        />
        <p id="acesso-ajuda" className="text-xs leading-relaxed text-mist/40">
          A chave não distingue maiúsculas de minúsculas.
        </p>
      </div>

      {erro ? (
        <p id="acesso-erro" role="alert" className="text-sm leading-relaxed text-warn-strong/90">
          {erro}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!pronto || enviando}
        className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
      >
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>

      <p className="border-t border-line pt-5 text-xs leading-relaxed text-mist/45">
        Guarde a sua chave. Quando alguém entrar em contato em nome da Engel, peça a chave para
        confirmar que é mesmo a nossa equipe. Nós nunca vamos dizer a sua chave a você: somos nós
        que pedimos, e só você responde.
      </p>
    </form>
  );
}
