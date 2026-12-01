import { describe, expect, it } from 'vitest';
import { itemVazio, normalizarPersonagem, personagemVazio } from '../modelos/personagem';
import { capacidade, carga, formatarPeso, pesoDaCategoria, totalEmOuro } from './inventario';

describe('carga e moedas', () => {
  const ficha = () => {
    const p = personagemVazio();
    p.atributos.for = 16;
    p.itens = [
      { ...itemVazio(), nome: 'Cota', peso: 27.5, categoria: 'armadura', equipado: true },
      { ...itemVazio(), nome: 'Tocha', peso: 0.5, quantidade: 10 },
      { ...itemVazio(), nome: 'Anel', peso: null, categoria: 'tesouro' },
    ];
    p.moedas = { pc: 34, pp: 18, pe: 0, po: 47, pl: 1 };
    return p;
  };

  it('soma os itens e as moedas (50 moedas = meio quilo)', () => {
    expect(pesoDaCategoria(ficha(), 'aventura')).toBe(5);
    expect(carga(ficha())).toBeCloseTo(27.5 + 5 + 1, 5);
  });

  it('capacidade é Força × 7,5 kg', () => {
    expect(capacidade(ficha())).toBe(120);
  });

  it('total em ouro e peso escrito', () => {
    expect(totalEmOuro(ficha().moedas)).toBeCloseTo(0.34 + 1.8 + 47 + 10, 5);
    expect(formatarPeso(27.5)).toBe('27,5 kg');
  });
});

describe('fichas antigas', () => {
  it('começam sem itens e mantêm o texto do equipamento', () => {
    const p = normalizarPersonagem({ versao: 2, equipamento: 'Espada, escudo' });
    expect(p.itens).toEqual([]);
    expect(p.equipamento).toBe('Espada, escudo');
  });

  it('item com categoria desconhecida vira "outro" e ganha o que falta', () => {
    const p = normalizarPersonagem({
      versao: 2,
      itens: [{ id: 'i1', nome: 'Tocha', categoria: 'qualquer' }],
    });
    expect(p.itens[0]).toMatchObject({
      id: 'i1',
      categoria: 'outro',
      quantidade: 1,
      equipado: false,
    });
  });
});
