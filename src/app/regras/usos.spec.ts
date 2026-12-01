import { describe, expect, it } from 'vitest';
import { habilidadeVazia, personagemVazio } from '../modelos/personagem';
import { usosMaximos } from './usos';

describe('usosMaximos', () => {
  const ficha = () => {
    const p = personagemVazio();
    p.nivel = 7; // proficiência +3
    p.atributos.car = 16; // +3
    p.atributos.int = 8; // −1
    return p;
  };

  it('escrito à mão: o número; vazio ou zero é sem limite', () => {
    const h = { ...habilidadeVazia(), usosMax: 4 };
    expect(usosMaximos(ficha(), h)).toBe(4);
    expect(usosMaximos(ficha(), { ...h, usosMax: null })).toBeNull();
    expect(usosMaximos(ficha(), { ...h, usosMax: 0 })).toBeNull();
  });

  it('pelas regras: proficiência, nível e metade do nível', () => {
    const h = habilidadeVazia();
    expect(usosMaximos(ficha(), { ...h, usosRegra: 'proficiencia' })).toBe(3);
    expect(usosMaximos(ficha(), { ...h, usosRegra: 'nivel' })).toBe(7);
    expect(usosMaximos(ficha(), { ...h, usosRegra: 'meio-nivel' })).toBe(3);
  });

  it('pelo modificador do atributo, com mínimo 1', () => {
    const h = habilidadeVazia();
    expect(usosMaximos(ficha(), { ...h, usosRegra: 'mod-car' })).toBe(3);
    expect(usosMaximos(ficha(), { ...h, usosRegra: 'mod-int' })).toBe(1);
  });

  it('1 + modificador do atributo (Sentido Divino), com mínimo 1', () => {
    const h = habilidadeVazia();
    expect(usosMaximos(ficha(), { ...h, usosRegra: '1+mod-car' })).toBe(4);
    expect(usosMaximos(ficha(), { ...h, usosRegra: '1+mod-int' })).toBe(1);
  });

  it('a regra acompanha a ficha (subir de nível muda os usos)', () => {
    const p = ficha();
    const h = { ...habilidadeVazia(), usosRegra: 'proficiencia' };
    p.nivel = 9;
    expect(usosMaximos(p, h)).toBe(4);
  });
});
