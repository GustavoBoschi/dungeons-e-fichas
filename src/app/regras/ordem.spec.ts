import { describe, expect, it } from 'vitest';
import { juntarOrdem, ordenarPorChave, reordenar } from './ordem';

describe('reordenar', () => {
  const l = ['a', 'b', 'c', 'd'];

  it('para a frente, fica depois do alvo; para trás, antes', () => {
    expect(reordenar(l, 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(reordenar(l, 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
  });

  it('sem mudança quando é o mesmo ou não está na lista, e não mexe na original', () => {
    expect(reordenar(l, 'b', 'b')).toEqual(l);
    expect(reordenar(l, 'x', 'b')).toEqual(l);
    expect(l).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('ordem guardada', () => {
  it('a lista arrastada vai para a frente; as outras chaves continuam', () => {
    expect(juntarOrdem(['x', 'b', 'y', 'a'], ['a', 'b'])).toEqual(['a', 'b', 'x', 'y']);
  });

  it('ordena pela ordem guardada, com o que é novo no fim', () => {
    const itens = [{ k: 'a' }, { k: 'b' }, { k: 'novo' }, { k: 'c' }];
    const ordem = ['c', 'a', 'b'];
    expect(ordenarPorChave(itens, (i) => i.k, ordem).map((i) => i.k)).toEqual([
      'c',
      'a',
      'b',
      'novo',
    ]);
  });
});
