import { describe, expect, it } from 'vitest';

import {
  addBusinessDays,
  businessDaysBetween,
  describeRemaining,
  holidaysOf,
  isBusinessDay,
} from '@/lib/business-days';

describe('dias úteis', () => {
  it('ignora sábados e domingos', () => {
    // 2026-03-14 é sábado, 2026-03-15 é domingo, 2026-03-16 é segunda.
    expect(isBusinessDay('2026-03-14')).toBe(false);
    expect(isBusinessDay('2026-03-15')).toBe(false);
    expect(isBusinessDay('2026-03-16')).toBe(true);
  });

  it('reconhece feriados nacionais fixos e móveis', () => {
    expect(isBusinessDay('2026-01-01')).toBe(false);
    expect(isBusinessDay('2026-09-07')).toBe(false);
    // Páscoa de 2026: 05 de abril. Sexta-feira Santa: 03 de abril.
    expect(holidaysOf(2026).has('2026-04-03')).toBe(true);
    expect(isBusinessDay('2026-04-03')).toBe(false);
  });

  it('soma dias úteis pulando o fim de semana', () => {
    // Sexta 2026-03-13 + 1 dia útil = segunda 2026-03-16.
    expect(addBusinessDays('2026-03-13', 1)).toBe('2026-03-16');
    expect(addBusinessDays('2026-03-13', 5)).toBe('2026-03-20');
  });

  it('conta dias úteis entre duas datas', () => {
    expect(businessDaysBetween('2026-03-16', '2026-03-20')).toBe(4);
    expect(businessDaysBetween('2026-03-13', '2026-03-16')).toBe(1);
    expect(businessDaysBetween('2026-03-20', '2026-03-16')).toBe(-4);
    expect(businessDaysBetween('2026-03-16', '2026-03-16')).toBe(0);
  });

  it('descreve o prazo sempre como estimativa', () => {
    expect(describeRemaining(5)).toBe('Estimativa de 5 dias úteis');
    expect(describeRemaining(1)).toBe('Estimativa de 1 dia útil');
    expect(describeRemaining(0)).toBe('Previsto para hoje');
    expect(describeRemaining(-3)).toBe('3 dias úteis além do previsto');
  });
});
