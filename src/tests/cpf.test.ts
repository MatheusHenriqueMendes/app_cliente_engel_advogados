import { describe, expect, it } from 'vitest';

import { cpfSearchVariants, formatCpf, isValidCpf, maskCpf, maskCpfForDisplay } from '@/lib/cpf';

describe('validação de CPF', () => {
  it('aceita CPFs válidos com e sem pontuação', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224725')).toBe(true);
    expect(isValidCpf('111.444.777-35')).toBe(true);
  });

  it('recusa dígitos verificadores errados', () => {
    expect(isValidCpf('529.982.247-26')).toBe(false);
    expect(isValidCpf('11144477734')).toBe(false);
  });

  it('recusa sequências repetidas e tamanhos inválidos', () => {
    expect(isValidCpf('00000000000')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('1234567890')).toBe(false);
    expect(isValidCpf('')).toBe(false);
  });

  it('aplica a máscara progressivamente', () => {
    expect(maskCpf('529')).toBe('529');
    expect(maskCpf('529982')).toBe('529.982');
    expect(maskCpf('529982247')).toBe('529.982.247');
    expect(maskCpf('52998224725')).toBe('529.982.247-25');
    expect(maskCpf('529982247259999')).toBe('529.982.247-25');
  });

  it('gera as duas grafias para a busca no Bitrix24', () => {
    expect(cpfSearchVariants('52998224725')).toEqual(['52998224725', '529.982.247-25']);
    expect(formatCpf('52998224725')).toBe('529.982.247-25');
  });

  it('mascara o CPF para exibição', () => {
    expect(maskCpfForDisplay('52998224725')).toBe('***.982.***-**');
  });
});
