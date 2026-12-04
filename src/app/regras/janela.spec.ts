import { describe, expect, it } from 'vitest';
import { prenderNaTela, redimensionar } from './janela';

const TELA = { largura: 1000, altura: 800 };
const MIN = { largura: 200, altura: 150 };

describe('janelas que flutuam na página', () => {
  it('arrastada para fora, volta para dentro da tela', () => {
    expect(prenderNaTela({ x: 950, y: -40, largura: 300, altura: 200 }, TELA, MIN)).toEqual({
      x: 700,
      y: 0,
      largura: 300,
      altura: 200,
    });
  });

  it('maior que a tela, encolhe até caber; menor que o mínimo, cresce', () => {
    expect(prenderNaTela({ x: 0, y: 0, largura: 1400, altura: 50 }, TELA, MIN)).toEqual({
      x: 0,
      y: 0,
      largura: 1000,
      altura: 150,
    });
  });

  it('puxando o canto de baixo à direita, cresce sem passar da tela', () => {
    const c = redimensionar(
      { x: 600, y: 500, largura: 300, altura: 200 },
      'se',
      500,
      50,
      TELA,
      MIN,
    );
    expect(c).toEqual({ x: 600, y: 500, largura: 400, altura: 250 });
  });

  it('puxando pela esquerda, o lado direito fica parado', () => {
    const c = redimensionar({ x: 600, y: 100, largura: 300, altura: 200 }, 'w', -100, 0, TELA, MIN);
    expect(c.x + c.largura).toBe(900);
    expect(c.largura).toBe(400);
  });

  it('não encolhe abaixo do mínimo (a borda para)', () => {
    const c = redimensionar(
      { x: 600, y: 100, largura: 300, altura: 200 },
      'nw',
      250,
      250,
      TELA,
      MIN,
    );
    expect(c).toEqual({ x: 700, y: 150, largura: 200, altura: 150 });
  });
});
