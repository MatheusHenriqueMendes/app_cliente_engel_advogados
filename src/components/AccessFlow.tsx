'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { isValidCpf, maskCpf, onlyDigits } from '@/lib/cpf';

type Step = 'cpf' | 'codigo';

interface Challenge {
  challengeId: string;
  channel: 'whatsapp' | 'email';
  maskedTarget: string;
  resendIn: number;
}

export function AccessFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('cpf');
  const [cpf, setCpf] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const boxes = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (step === 'codigo') boxes.current[0]?.focus();
  }, [step]);

  // Envia assim que os seis dígitos existem, venham de digitação ou colagem.
  useEffect(() => {
    const preenchido = digits.join('');
    if (step !== 'codigo' || preenchido.length !== 6 || busy) return;
    void submitCode(preenchido);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, step]);

  const cpfDigits = onlyDigits(cpf);
  const cpfReady = cpfDigits.length === 11 && isValidCpf(cpfDigits);
  const code = digits.join('');

  async function submitCpf(event: React.FormEvent) {
    event.preventDefault();
    if (!cpfReady || busy) return;

    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/cpf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfDigits }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? 'Não foi possível continuar agora.');
        return;
      }
      setChallenge(payload);
      setCountdown(payload.resendIn ?? 60);
      setStep('codigo');
    } catch {
      setError('Não foi possível continuar agora. Verifique sua conexão.');
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(value: string) {
    if (!challenge || value.length !== 6 || busy) return;

    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId: challenge.challengeId, code: value }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? 'Código incorreto.');
        setDigits(Array(6).fill(''));
        boxes.current[0]?.focus();
        return;
      }
      router.replace('/processos');
      router.refresh();
    } catch {
      setError('Não foi possível validar o código agora.');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!challenge || countdown > 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/reenviar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId: challenge.challengeId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? 'Não foi possível reenviar o código.');
        return;
      }
      setCountdown(payload.resendIn ?? 60);
      setDigits(Array(6).fill(''));
      boxes.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  }

  function writeDigit(index: number, raw: string) {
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

    const target = Math.min(5, index + value.length);
    boxes.current[target]?.focus();
  }

  /**
   * Colagem do código recebido por e-mail. Tratada à parte do `onChange`
   * porque nem toda colagem chega como um único evento de mudança.
   */
  function onPaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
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

  function onKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      boxes.current[index - 1]?.focus();
      setDigits((prev) => prev.map((d, i) => (i === index - 1 ? '' : d)));
    }
    if (event.key === 'ArrowLeft' && index > 0) boxes.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) boxes.current[index + 1]?.focus();
  }

  if (step === 'cpf') {
    return (
      <form onSubmit={submitCpf} className="animate-rise space-y-6" noValidate>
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
            name="cpf"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="go"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => {
              setCpf(maskCpf(e.target.value));
              setError(null);
            }}
            className="w-full rounded-xl border border-line bg-ink-800/60 px-4 py-3.5 text-lg tracking-wide text-mist outline-none transition-colors placeholder:text-mist/25 focus:border-azure/70 focus:bg-ink-800"
            aria-describedby={error ? 'acesso-erro' : undefined}
          />
        </div>

        {error ? (
          <p id="acesso-erro" role="alert" className="text-sm leading-relaxed text-warn-strong/90">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!cpfReady || busy}
          className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
        >
          {busy ? 'Enviando código…' : 'Continuar'}
        </button>
      </form>
    );
  }

  return (
    <div className="animate-rise space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="font-display text-[1.75rem] leading-tight text-mist">Código de acesso</h1>
        <p className="text-sm leading-relaxed text-mist/55">
          Enviamos seis dígitos{' '}
          {challenge?.channel === 'whatsapp' ? 'pelo WhatsApp' : 'para o e-mail'}{' '}
          <span className="text-mist/80">{challenge?.maskedTarget}</span>.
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
            onChange={(e) => writeDigit(index, e.target.value)}
            onPaste={(e) => onPaste(index, e)}
            onKeyDown={(e) => onKeyDown(index, e)}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            aria-label={`Dígito ${index + 1} de 6`}
            className="otp-box h-14 w-full rounded-xl border border-line bg-ink-800/60 text-center text-xl text-mist outline-none transition-colors focus:border-azure/70 focus:bg-ink-800"
          />
        ))}
      </div>

      {error ? (
        <p role="alert" className="text-center text-sm leading-relaxed text-warn-strong/90">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => submitCode(code)}
        disabled={code.length !== 6 || busy}
        className="w-full rounded-xl bg-azure px-4 py-3.5 text-sm font-medium tracking-wide text-white transition-all hover:bg-azure-hover disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-mist/35"
      >
        {busy ? 'Validando…' : 'Entrar'}
      </button>

      <div className="flex items-center justify-between text-xs text-mist/45">
        <button
          type="button"
          onClick={() => {
            setStep('cpf');
            setDigits(Array(6).fill(''));
            setError(null);
          }}
          className="transition-colors hover:text-mist/80"
        >
          Usar outro CPF
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={countdown > 0 || busy}
          className="transition-colors hover:text-mist/80 disabled:cursor-not-allowed disabled:text-mist/30"
        >
          {countdown > 0 ? `Reenviar em ${countdown}s` : 'Reenviar código'}
        </button>
      </div>
    </div>
  );
}
