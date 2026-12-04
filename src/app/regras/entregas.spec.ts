import { describe, expect, it } from 'vitest';
import { itemVazio } from '../modelos/personagem';
import { itemRecebido, separarParaEntregar } from './entregas';

const pocao = () => ({
  ...itemVazio(),
  nome: 'Poção de cura',
  quantidade: 3,
  categoria: 'consumivel' as const,
  peso: 0.25,
});

describe('entregar itens entre fichas', () => {
  it('entregar parte deixa o resto; entregar tudo tira o item', () => {
    const p = pocao();
    const parte = separarParaEntregar([p], p.id, 2)!;
    expect(parte.itens[0].quantidade).toBe(1);
    expect(parte.entregue.quantidade).toBe(2);
    const tudo = separarParaEntregar([p], p.id, 5)!;
    expect(tudo.itens).toEqual([]);
    expect(tudo.entregue.quantidade).toBe(3);
  });

  it('o que vai sai guardado (não vestido)', () => {
    const espada = {
      ...itemVazio(),
      nome: 'Espada longa',
      categoria: 'arma' as const,
      equipado: true,
    };
    expect(separarParaEntregar([espada], espada.id, 1)!.entregue.equipado).toBe(false);
  });

  it('o item recebido ganha id novo e só os campos de item', () => {
    const enviado = { ...pocao(), id: 'id-de-fora', equipado: true, extra: '<script>' };
    const r = itemRecebido(enviado)!;
    expect(r.id).not.toBe('id-de-fora');
    expect(r.nome).toBe('Poção de cura');
    expect(r.quantidade).toBe(3);
    expect(r.equipado).toBe(false);
    expect('extra' in r).toBe(false);
  });

  it('recusa o que não é item e corrige números fora do lugar', () => {
    expect(itemRecebido(null)).toBeNull();
    expect(itemRecebido({ nome: '   ' })).toBeNull();
    const r = itemRecebido({
      nome: 'x'.repeat(500),
      quantidade: -4,
      peso: 'pesado',
      categoria: 'nave',
    })!;
    expect(r.nome.length).toBe(120);
    expect(r.quantidade).toBe(1);
    expect(r.peso).toBeNull();
    expect(r.categoria).toBe('aventura');
  });
});
