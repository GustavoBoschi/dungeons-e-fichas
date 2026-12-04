import { describe, expect, it } from 'vitest';
import { melhorGrade } from './grade-cameras';

describe('grade das câmeras na janela à parte', () => {
  it('uma câmera ocupa o que der, sem passar da área', () => {
    const g = melhorGrade(1, 1000, 600, 4 / 3, 8);
    expect(g.colunas).toBe(1);
    expect(g.altura).toBe(600);
    expect(g.largura).toBe(800);
  });

  it('janela larga põe lado a lado; janela alta põe uma embaixo da outra', () => {
    expect(melhorGrade(2, 1200, 400).colunas).toBe(2);
    expect(melhorGrade(2, 400, 1000).colunas).toBe(1);
  });

  it('quatro câmeras numa janela quase quadrada viram 2 × 2', () => {
    expect(melhorGrade(4, 900, 700).colunas).toBe(2);
  });

  it('muda quando a janela muda (a grade acompanha o tamanho)', () => {
    const larga = melhorGrade(6, 1600, 500);
    const estreita = melhorGrade(6, 600, 1200);
    expect(larga.colunas).toBeGreaterThan(estreita.colunas);
  });

  it('os quadros cabem na área, contando os vãos', () => {
    for (const [n, w, h] of [
      [3, 1100, 680],
      [5, 800, 800],
      [7, 1920, 1080],
    ]) {
      const g = melhorGrade(n, w, h, 4 / 3, 8);
      const linhas = Math.ceil(n / g.colunas);
      expect(g.colunas * g.largura + (g.colunas - 1) * 8).toBeLessThanOrEqual(w);
      expect(linhas * g.altura + (linhas - 1) * 8).toBeLessThanOrEqual(h);
    }
  });
});
