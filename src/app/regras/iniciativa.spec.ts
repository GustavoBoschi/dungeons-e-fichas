import { describe, expect, it } from 'vitest';
import { EntradaDeIniciativa, ordenarIniciativa, valorDigitado } from './iniciativa';

const e = (nome: string, valor: number | null): EntradaDeIniciativa => ({
  id: nome,
  nome,
  valor,
  tipo: 'ficha',
  quando: 0,
});

describe('iniciativa da mesa', () => {
  it('o maior primeiro, sem valor no fim, empate pelo nome', () => {
    const ordem = ordenarIniciativa([
      e('Thorin', 12),
      e('Goblin', null),
      e('Elara', 18),
      e('Bruxa', 12),
      e('Arqueiro', null),
    ]);
    expect(ordem.map((x) => x.nome)).toEqual(['Elara', 'Bruxa', 'Thorin', 'Arqueiro', 'Goblin']);
  });

  it('o campo aceita inteiros curtos', () => {
    expect(valorDigitado(' 17 ')).toBe(17);
    expect(valorDigitado('-1')).toBe(-1);
    expect(valorDigitado('')).toBeNull();
    expect(valorDigitado('12a')).toBeNull();
    expect(valorDigitado('100')).toBeNull();
  });
});
