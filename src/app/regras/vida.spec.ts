import { describe, expect, it } from 'vitest';
import { medidorDaVida } from './vida';

describe('medidorDaVida', () => {
  it('sem temporários, a vida é a fração do máximo', () => {
    expect(medidorDaVida({ pvAtual: 26, pvMax: 52, pvTemp: null })).toEqual({
      vida: 50,
      temporarios: 0,
    });
  });

  it('com a vida cheia, os temporários ainda aparecem: a escala cresce para caber os dois', () => {
    const m = medidorDaVida({ pvAtual: 35, pvMax: 35, pvTemp: 10 });
    expect(m.vida).toBeCloseTo(77.8, 1);
    expect(m.temporarios).toBeCloseTo(22.2, 1);
  });

  it('com espaço sobrando, os temporários ficam na escala do máximo', () => {
    expect(medidorDaVida({ pvAtual: 20, pvMax: 50, pvTemp: 10 })).toEqual({
      vida: 40,
      temporarios: 20,
    });
  });

  it('sem máximo, não há medidor', () => {
    expect(medidorDaVida({ pvAtual: 10, pvMax: null, pvTemp: 5 })).toEqual({
      vida: 0,
      temporarios: 0,
    });
  });
});
