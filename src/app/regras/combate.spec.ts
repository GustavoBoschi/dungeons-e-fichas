import { describe, expect, it } from 'vitest';
import { inimigoVazio } from '../modelos/inimigo';
import { derrotado, ordemDoCombate, proximoTurno, rolarIniciativa, turnoNaOrdem } from './combate';
import { EntradaDeIniciativa } from './iniciativa';

const linha = (id: string, valor: number | null): EntradaDeIniciativa => ({
  id,
  nome: id,
  valor,
  tipo: 'inimigo',
  quando: 0,
});

describe('combate', () => {
  const ordem = ordemDoCombate([linha('c', 5), linha('a', 18), linha('x', null), linha('b', 12)]);

  it('a ordem só tem quem rolou, do maior para o menor', () => {
    expect(ordem.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('sem turno guardado, a vez é do primeiro na rodada 1', () => {
    expect(turnoNaOrdem(ordem, null)).toEqual({ rodada: 1, atual: 'a' });
    expect(turnoNaOrdem([], null)).toBeNull();
    expect(proximoTurno(ordem, null)).toEqual({ rodada: 1, atual: 'a' });
  });

  it('quem saiu do combate passa a vez para o primeiro, na mesma rodada', () => {
    expect(turnoNaOrdem(ordem, { rodada: 3, atual: 'sumiu' })).toEqual({ rodada: 3, atual: 'a' });
  });

  it('o próximo turno anda na ordem e dar a volta começa outra rodada', () => {
    expect(proximoTurno(ordem, { rodada: 1, atual: 'a' })).toEqual({ rodada: 1, atual: 'b' });
    expect(proximoTurno(ordem, { rodada: 1, atual: 'c' })).toEqual({ rodada: 2, atual: 'a' });
  });

  it('pula os derrotados, mas não trava se só sobrar quem tem a vez', () => {
    expect(proximoTurno(ordem, { rodada: 1, atual: 'a' }, new Set(['b']))).toEqual({
      rodada: 1,
      atual: 'c',
    });
    expect(proximoTurno(ordem, { rodada: 1, atual: 'b' }, new Set(['c']))).toEqual({
      rodada: 2,
      atual: 'a',
    });
    expect(proximoTurno(ordem, { rodada: 1, atual: 'a' }, new Set(['b', 'c']))).toEqual({
      rodada: 1,
      atual: 'b',
    });
    expect(proximoTurno([linha('so', 10)], { rodada: 4, atual: 'so' })).toEqual({
      rodada: 5,
      atual: 'so',
    });
  });

  it('a iniciativa do inimigo é d20 + Destreza', () => {
    const goblin = { ...inimigoVazio('Goblin'), atributos: { ...inimigoVazio().atributos, des: 14 } };
    expect(rolarIniciativa(goblin, () => 11)).toBe(13);
    expect(rolarIniciativa({ ...goblin, atributos: { ...goblin.atributos, des: null } }, () => 1)).toBe(1);
  });

  it('derrotado é a vida em 0 com máximo conhecido', () => {
    expect(derrotado({ pvAtual: 0, pvMax: 7 })).toBe(true);
    expect(derrotado({ pvAtual: 3, pvMax: 7 })).toBe(false);
    expect(derrotado({ pvAtual: 0, pvMax: null })).toBe(false);
  });
});
