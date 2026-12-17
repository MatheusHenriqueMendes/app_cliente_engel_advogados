'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { isValidCpf, maskCpf, onlyDigits } from '@/lib/cpf';
import { DEMO_CONTACTS, demoContactByCpf, formattedDemoCpf } from '@/lib/demo';

type Step = 'cpf' | 'codigo';

export function DemoAccess() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('cpf');
  const [cpf, setCpf] = useState('');
  const [contato, setContato] = useState<{ id: string; firstName: string } | null>(null);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [error, setError] = useState<string | null>(null);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (step === 'codigo') boxes.current[0]?.focus();
  }, [step]);

  const digitos = onlyDigits(cpf);
  const pronto = digitos.length === 11 && isValidCpf(digitos);

  function enviarCpf(event: React.FormEvent) {
    event.preventDefault();
    if (!pronto) return;
    const encontrado = demoContactByCpf(digitos);
    if (!encontrado) {
      setError('Este CPF não faz parte da demonstração. Use um dos exemplos abaixo.');
      return;
    }
    setContato({ id: encontrado.id, firstName: encontrado.firstName });
    setError(null);
    setStep('codigo');
  }

  const codigo = digits.join('');

  // Navegar dentro do updater de `setDigits` é efeito colateral em função que
  // o React pode reexecutar. O efeito abaixo observa o código completo.
  useEffect(() => {
    if (step !== 'codigo' || codigo.length !== 6 || !contato) return;
    router.push(`/demo/${contato.id}/processos/`);
  }, [codigo, contato, router, step]);

  /**
   * Colar o código inteiro é o caminho mais comum: o cliente recebe seis
   * dígitos por e-mail e cola na primeira caixa. O `onChange` sozinho não dá
   * conta de toda colagem, então o evento de paste é tratado à parte.
   */
  function colar(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
    const texto = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!texto) return;
    event.preventDefault();
    setDigits((prev) => {
      const next = [...prev];
      texto.split('').forEach((char, offset) => {
        if (index + offset < 6) next[index + offset] = char;
      });
      return next;
    });
    boxes.current[Math.min(5, index + texto.length)]?.focus();
  }

  function escrever(index: number, raw: string) {
    const value = raw.replace(/\D/g, '');
    if (!value) {
      setDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      value.split('').forEach((char, offset) => {
        if (index + offset < 6) next[index + offset] = char;
      });
      return next;
    });
    boxes.current[Math.min(5, index + value.length)]?.focus();
  }

  if (step === 'cpf') {
    return (
      <form onSubmit={enviarCpf} className="animate-rise space-y-6" noValidate>
        <div className="space-y-2 text-center">
          <h1 className="font-display text-[1.75rem] leading-tight text-mist">
            Acompanhe o seu caso
          </h1>
          <p className="text-sm leading-relaxed text-mist/55">
            Informe o seu CPF. Enviamos um código de acesso para o contato cadastrado.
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
              setError(null);
            }}
            className="w-full rounded-xl border border-line bg-ink-800/60 px-4 py-3.5 text-lg tracking-wide text-mist outline-none transition-colors placeholder:text-mist/25 focus:border-azure/70 focus:bg-ink-800"
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm leading-relaxed text-warn-strong/90">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!pronto}
          className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
        >
          Continuar
        </button>

        <div className="space-y-2 border-t border-line pt-5">
          <p className="text-[0.68rem] uppercase tracking-[0.16em] text-mist/35">
            CPFs desta demonstração
          </p>
          {DEMO_CONTACTS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCpf(maskCpf(c.cpf));
                setError(null);
              }}
              className="block w-full rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-azure/40"
            >
              <span className="block text-xs tabular-nums text-mist/80">
                {formattedDemoCpf(c.cpf)}
              </span>
              <span className="block text-[0.7rem] leading-relaxed text-mist/40">{c.resumo}</span>
            </button>
          ))}
        </div>
      </form>
    );
  }

  return (
    <div className="animate-rise space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="font-display text-[1.75rem] leading-tight text-mist">Código de acesso</h1>
        <p className="text-sm leading-relaxed text-mist/55">
          No app, seis dígitos chegam por e-mail. Nesta demonstração, qualquer código de seis
          dígitos entra.
        </p>
      </div>

      <div className="flex justify-between gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              boxes.current[index] = el;
            }}
            value={digit}
            onChange={(e) => escrever(index, e.target.value)}
            onPaste={(e) => colar(index, e)}
            inputMode="numeric"
            maxLength={6}
            aria-label={`Dígito ${index + 1} de 6`}
            className="otp-box h-14 w-full rounded-xl border border-line bg-ink-800/60 text-center text-xl text-mist outline-none transition-colors focus:border-azure/70 focus:bg-ink-800"
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => contato && router.push(`/demo/${contato.id}/processos/`)}
        disabled={codigo.length !== 6}
        className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
      >
        Entrar
      </button>

      <button
        type="button"
        onClick={() => {
          setStep('cpf');
          setDigits(Array(6).fill(''));
        }}
        className="block w-full text-center text-xs text-mist/45 transition-colors hover:text-mist/80"
      >
        Usar outro CPF
      </button>
    </div>
  );
}
