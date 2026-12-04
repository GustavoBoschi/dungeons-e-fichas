import { describe, expect, it } from 'vitest';
import {
  corDosNumeros,
  ganhoDoVolume,
  MAX_DADOS_3D,
  notacaoDos3d,
  VOLUME_PADRAO,
  volumeInicial,
} from './dados-3d';

describe('notacaoDos3d', () => {
  it('um d20 cai no número sorteado', () => {
    const d20 = { modo: 'normal' as const, dados: [17], natural: 17, bonus: 3, total: 20 };
    expect(notacaoDos3d({ d20 })).toBe('1d20@17');
  });

  it('vantagem rola os dois d20', () => {
    const d20 = { modo: 'vantagem' as const, dados: [4, 15], natural: 15, bonus: 0, total: 15 };
    expect(notacaoDos3d({ d20 })).toBe('2d20@4,15');
  });

  it('uma expressão junta os grupos e ignora números fixos', () => {
    const expressao = {
      expressao: '2d6+1d4+3',
      total: 13,
      partes: [
        { texto: '2d6', resultados: [2, 5], valor: 7 },
        { texto: '+1d4', resultados: [3], valor: 3 },
        { texto: '+3', resultados: [], valor: 3 },
      ],
    };
    expect(notacaoDos3d({ expressao })).toBe('2d6+1d4@2,5,3');
  });

  it('dado negativo também rola; dado sem desenho fica só no chat', () => {
    const expressao = {
      expressao: '1d8-1d4+1d3',
      total: 5,
      partes: [
        { texto: '1d8', resultados: [6], valor: 6 },
        { texto: '-1d4', resultados: [2], valor: -2 },
        { texto: '+1d3', resultados: [1], valor: 1 },
      ],
    };
    expect(notacaoDos3d({ expressao })).toBe('1d8+1d4@6,2');
  });

  it('o crítico dobra os dados: rola todos', () => {
    const expressao = {
      expressao: '1d8+3',
      total: 13,
      partes: [
        { texto: '2d8', resultados: [4, 6], valor: 10 },
        { texto: '+3', resultados: [], valor: 3 },
      ],
    };
    expect(notacaoDos3d({ expressao })).toBe('2d8@4,6');
  });

  it(`mais de ${MAX_DADOS_3D} dados: só os primeiros rolam`, () => {
    const resultados = Array.from({ length: 20 }, () => 3);
    const expressao = {
      expressao: '20d6',
      total: 60,
      partes: [{ texto: '20d6', resultados, valor: 60 }],
    };
    expect(notacaoDos3d({ expressao })).toBe(
      `${MAX_DADOS_3D}d6@${resultados.slice(0, MAX_DADOS_3D).join(',')}`,
    );
  });

  it('sem dados (só texto ou só números): nada para rolar', () => {
    expect(notacaoDos3d({})).toBeNull();
    const expressao = {
      expressao: '5',
      total: 5,
      partes: [{ texto: '5', resultados: [], valor: 5 }],
    };
    expect(notacaoDos3d({ expressao })).toBeNull();
  });
});

describe('corDosNumeros', () => {
  it('número branco em dado escuro e escuro em dado claro', () => {
    expect(corDosNumeros(40, 60, 160)).toBe('#ffffff');
    expect(corDosNumeros(240, 220, 120)).toBe('#1a1a1e');
  });
});

describe('volume dos dados', () => {
  it('sem nada guardado vale o padrão; com o som antigo desligado, começa em 0', () => {
    expect(volumeInicial(null, null)).toBe(VOLUME_PADRAO);
    expect(volumeInicial(null, true)).toBe(VOLUME_PADRAO);
    expect(volumeInicial(null, false)).toBe(0);
  });

  it('o volume guardado vale, preso entre 0 e 100', () => {
    expect(volumeInicial(35, false)).toBe(35);
    expect(volumeInicial(140, null)).toBe(100);
    expect(volumeInicial(-5, null)).toBe(0);
    expect(volumeInicial(Number.NaN, null)).toBe(VOLUME_PADRAO);
  });

  it('o ganho sobe ao quadrado, de 0 a 1,5', () => {
    expect(ganhoDoVolume(0)).toBe(0);
    expect(ganhoDoVolume(50)).toBeCloseTo(0.375);
    expect(ganhoDoVolume(100)).toBe(1.5);
    expect(ganhoDoVolume(150)).toBe(1.5);
  });
});
