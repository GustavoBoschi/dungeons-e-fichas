import { describe, expect, it } from 'vitest';
import { inimigoVazio, normalizarInimigo } from '../modelos/inimigo';
import { agruparPorPasta, mesmaPasta, pastasDaMesa, trocarPasta } from './pastas';

const em = (nome: string, pasta: string) => ({ ...inimigoVazio(nome), pasta });

describe('pastas de inimigos', () => {
  const lista = [
    em('Goblin', 'Cripta'),
    em('Lich', 'Chefes'),
    em('Rato', ''),
    em('Zumbi', 'cripta'),
  ];

  it('junta as pastas dos inimigos e as vazias, sem repetir grafias, em ordem alfabética', () => {
    expect(pastasDaMesa(lista, ['Estrada', 'CHEFES', '  '])).toEqual([
      'Chefes',
      'Cripta',
      'Estrada',
    ]);
  });

  it('agrupa na ordem das pastas e deixa os sem pasta no fim', () => {
    const grupos = agruparPorPasta(lista, pastasDaMesa(lista, ['Estrada']));
    expect(grupos.map((g) => [g.pasta, g.inimigos.map((i) => i.nome)])).toEqual([
      ['Chefes', ['Lich']],
      ['Cripta', ['Goblin', 'Zumbi']],
      ['Estrada', []],
      ['', ['Rato']],
    ]);
    expect(agruparPorPasta([em('Lich', 'Chefes')], ['Chefes']).map((g) => g.pasta)).toEqual([
      'Chefes',
    ]);
  });

  it('trocar o nome de uma pasta vazia não deixa a antiga nem repete', () => {
    expect(trocarPasta(['Cripta', 'Estrada'], 'cripta', 'Catacumba')).toEqual([
      'Estrada',
      'Catacumba',
    ]);
    expect(trocarPasta(['Cripta', 'Estrada'], 'Cripta', 'estrada')).toEqual(['Estrada']);
    expect(trocarPasta(['Cripta'], 'Cripta', '')).toEqual([]);
    expect(mesmaPasta(' Cripta ', 'cripta')).toBe(true);
  });

  it('a ficha guarda a pasta limpa e as condições sem repetir', () => {
    const i = normalizarInimigo({
      nome: 'Goblin',
      pasta: '  Cripta   de   Valdren ',
      condicoes: ['Caído', 'Caído', 3, ''],
    });
    expect(i.pasta).toBe('Cripta de Valdren');
    expect(i.condicoes).toEqual(['Caído']);
    expect(normalizarInimigo({ pasta: 7 }).pasta).toBe('');
  });
});
