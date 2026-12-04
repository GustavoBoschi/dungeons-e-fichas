import { describe, expect, it } from 'vitest';
import type { Rolagem } from '../servicos/rolagens.service';
import { agruparRolagens, ehCritico } from './agrupar-rolagens';

const MIN = 60_000;
let seq = 0;
const rolagem = (fichaId: string, quando: number, extra: Partial<Rolagem> = {}): Rolagem => ({
  id: 'r' + ++seq,
  quando,
  personagem: fichaId.toUpperCase(),
  rotulo: 'Teste',
  fichaId,
  ...extra,
});

describe('chat de rolagens agrupado por pessoa', () => {
  it('rolagens seguidas da mesma ficha ficam num grupo só', () => {
    const g = agruparRolagens([
      rolagem('a', 0),
      rolagem('a', MIN),
      rolagem('b', 2 * MIN),
      rolagem('a', 3 * MIN),
    ]);
    expect(g.map((x) => [x.fichaId, x.itens.length])).toEqual([
      ['a', 2],
      ['b', 1],
      ['a', 1],
    ]);
  });

  it('uma pausa longa começa um grupo novo da mesma pessoa', () => {
    const g = agruparRolagens([rolagem('a', 0), rolagem('a', 6 * MIN)]);
    expect(g.length).toBe(2);
  });

  it('a chave é o id da primeira rolagem (não muda quando chega outra)', () => {
    const primeira = rolagem('a', 0);
    const antes = agruparRolagens([primeira]);
    const depois = agruparRolagens([primeira, rolagem('a', MIN)]);
    expect(depois[0].chave).toBe(antes[0].chave);
  });

  it('sem ficha (rolagem local), o nome decide', () => {
    const g = agruparRolagens([
      rolagem('', 0, { personagem: 'Lyra', fichaId: undefined }),
      rolagem('', MIN, { personagem: 'Lyra', fichaId: undefined }),
      rolagem('', 2 * MIN, { personagem: 'Bram', fichaId: undefined }),
    ]);
    expect(g.map((x) => x.personagem)).toEqual(['Lyra', 'Bram']);
  });

  it('o grupo fica com a cor mais recente', () => {
    const g = agruparRolagens([rolagem('a', 0), rolagem('a', MIN, { cor: 'verde' })]);
    expect(g[0].cor).toBe('verde');
  });

  it('crítico é 20 ou 1 natural', () => {
    const d20 = (natural: number) => ({
      modo: 'normal' as const,
      dados: [natural],
      natural,
      bonus: 0,
      total: natural,
    });
    expect(ehCritico(rolagem('a', 0, { d20: d20(20) }))).toBe(true);
    expect(ehCritico(rolagem('a', 0, { d20: d20(1) }))).toBe(true);
    expect(ehCritico(rolagem('a', 0, { d20: d20(12) }))).toBe(false);
    expect(ehCritico(rolagem('a', 0, { texto: 'Descansou' }))).toBe(false);
  });
});
