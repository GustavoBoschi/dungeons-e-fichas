import { describe, expect, it } from 'vitest';
import { iconeDoDado } from './icone-dado';

describe('iconeDoDado', () => {
  it('usa o desenho do próprio dado', () => {
    expect([4, 6, 8, 10, 12, 20].map(iconeDoDado)).toEqual(['d4', 'd6', 'd8', 'd10', 'd12', 'd20']);
  });

  it('d100 vira d10; sem dado ou tamanho sem desenho, d6', () => {
    expect(iconeDoDado(100)).toBe('d10');
    expect(iconeDoDado(3)).toBe('d6');
    expect(iconeDoDado(null)).toBe('d6');
  });
});
