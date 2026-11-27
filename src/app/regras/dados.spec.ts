import { describe, expect, it } from 'vitest';
import {
  dadoPrincipal,
  interpretar,
  montarDano,
  rolarD20,
  rolarExpressao,
  separarDano,
  sorteioSeguro,
  Sorteio,
} from './dados';

/** Sorteio previsível: devolve os valores em sequência. */
function sequencia(...valores: number[]): Sorteio {
  let i = 0;
  return () => valores[i++ % valores.length];
}

describe('interpretar', () => {
  it('lê dados, números e sinais', () => {
    expect(interpretar('1d10+4')).toEqual([
      { sinal: 1, quantidade: 1, faces: 10 },
      { sinal: 1, valor: 4 },
    ]);
    expect(interpretar(' 2d6 + 1D4 - 1 ')).toEqual([
      { sinal: 1, quantidade: 2, faces: 6 },
      { sinal: 1, quantidade: 1, faces: 4 },
      { sinal: -1, valor: 1 },
    ]);
    expect(interpretar('d20')).toEqual([{ sinal: 1, quantidade: 1, faces: 20 }]);
    expect(interpretar('1d10−3')).toEqual([
      { sinal: 1, quantidade: 1, faces: 10 },
      { sinal: -1, valor: 3 },
    ]);
  });

  it('recusa expressões inválidas ou grandes demais', () => {
    for (const texto of [
      '',
      'abc',
      '1d',
      '2d6+',
      '2d6 3',
      '1d6 cortante',
      '0d6',
      '101d6',
      '1d1001',
      '1d0',
    ]) {
      expect(interpretar(texto), texto).toBeNull();
    }
  });
});

describe('rolarExpressao', () => {
  it('soma dados e números', () => {
    const r = rolarExpressao('2d6+3', { sorteio: sequencia(4, 5) });
    expect(r?.total).toBe(12);
    expect(r?.expressao).toBe('2d6+3');
    expect(r?.partes[0].resultados).toEqual([4, 5]);
  });

  it('subtrai termos negativos', () => {
    const r = rolarExpressao('1d8-1d4-2', { sorteio: sequencia(6, 3) });
    expect(r?.total).toBe(1);
  });

  it('dobra os dados no crítico, não o modificador', () => {
    const r = rolarExpressao('1d10+4', { dobrarDados: true, sorteio: sequencia(7, 2) });
    expect(r?.expressao).toBe('2d10+4');
    expect(r?.total).toBe(13);
  });

  it('devolve null para expressão inválida', () => {
    expect(rolarExpressao('cortante')).toBeNull();
  });
});

describe('rolarD20', () => {
  it('modo normal usa um dado', () => {
    const r = rolarD20(5, 'normal', sequencia(12));
    expect(r).toEqual({ modo: 'normal', dados: [12], natural: 12, bonus: 5, total: 17 });
  });

  it('vantagem fica com o maior e desvantagem com o menor', () => {
    expect(rolarD20(0, 'vantagem', sequencia(3, 17)).natural).toBe(17);
    expect(rolarD20(0, 'desvantagem', sequencia(3, 17)).natural).toBe(3);
  });
});

describe('sorteioSeguro', () => {
  it('fica sempre entre 1 e o número de faces', () => {
    const vistos = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = sorteioSeguro(6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      vistos.add(v);
    }
    expect(vistos.size).toBe(6);
  });
});

describe('dadoPrincipal', () => {
  it('é o primeiro dado da expressão', () => {
    expect(dadoPrincipal('1d8')).toBe(8);
    expect(dadoPrincipal('2d6+1d4')).toBe(6);
    expect(dadoPrincipal('3+1d12')).toBe(12);
    expect(dadoPrincipal('d20')).toBe(20);
  });

  it('sem dado ou com expressão inválida, não há dado principal', () => {
    expect(dadoPrincipal('')).toBeNull();
    expect(dadoPrincipal('5')).toBeNull();
    expect(dadoPrincipal('muito')).toBeNull();
  });
});

describe('separarDano e montarDano', () => {
  it('separa grupos de dados e o bônus fixo', () => {
    expect(separarDano('2d6+1d4+2')).toEqual({
      grupos: [
        { quantidade: 2, faces: 6 },
        { quantidade: 1, faces: 4 },
      ],
      fixo: 2,
    });
    expect(separarDano('d8-1')).toEqual({ grupos: [{ quantidade: 1, faces: 8 }], fixo: -1 });
  });

  it('texto vazio ou inválido vira nenhum dado', () => {
    expect(separarDano('')).toEqual({ grupos: [], fixo: 0 });
    expect(separarDano('muito')).toEqual({ grupos: [], fixo: 0 });
  });

  it('monta de volta a mesma expressão', () => {
    for (const e of ['1d8', '2d6+1d4', '1d10+2', '3d6-1']) {
      const { grupos, fixo } = separarDano(e);
      expect(montarDano(grupos, fixo)).toBe(e);
    }
    expect(montarDano([], 3)).toBe('');
  });
});
