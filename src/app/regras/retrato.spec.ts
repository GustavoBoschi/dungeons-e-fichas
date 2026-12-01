import { describe, expect, it } from 'vitest';
import { inicialDoNome, linhaDoPersonagem, porcentagemDaVida, racaEClasse } from './retrato';

describe('retrato', () => {
  it('inicial do nome', () => {
    expect(inicialDoNome('  elara')).toBe('E');
    expect(inicialDoNome('')).toBe('?');
  });

  it('linha abaixo do nome', () => {
    expect(linhaDoPersonagem({ raca: 'Alto Elfo', classe: 'Mago', nivel: 5 })).toBe(
      'Alto Elfo, Mago de 5º nível',
    );
    expect(linhaDoPersonagem({ raca: 'Anão', classe: '', nivel: 3 })).toBe('Anão, 3º nível');
    expect(linhaDoPersonagem({ raca: '', classe: 'Bardo', nivel: 0 })).toBe('Bardo');
    expect(linhaDoPersonagem({ raca: '', classe: '', nivel: 0 })).toBe('');
  });

  it('raça e classe e a vida do cartão', () => {
    expect(racaEClasse({ raca: 'Alto Elfo', classe: 'Mago' })).toBe('Alto Elfo, Mago');
    expect(racaEClasse({ raca: '', classe: '' })).toBe('');
    expect(porcentagemDaVida({ pvAtual: 19, pvMax: 27 })).toBeCloseTo(70.37, 1);
    expect(porcentagemDaVida({ pvAtual: null, pvMax: 27 })).toBe(100);
    expect(porcentagemDaVida({ pvAtual: -3, pvMax: 27 })).toBe(0);
    expect(porcentagemDaVida({ pvAtual: 5, pvMax: null })).toBeNull();
  });
});
