import { describe, expect, it } from 'vitest';
import { CORES_DAS_ROLAGENS } from '../modelos/personagem';
import { CLASSES, RACAS } from './catalogo-habilidades';
import { COR_DA_ESCOLA, COR_DO_GRUPO, corDaMagia, corDoGrupo } from './cores-padrao';
import { ESCOLAS } from './magias';

describe('cores padrão', () => {
  const ids = CORES_DAS_ROLAGENS.map((c) => c.id);

  it('toda escola, classe e raça tem uma cor que a ficha conhece', () => {
    for (const e of ESCOLAS) expect(ids, e).toContain(COR_DA_ESCOLA[e]);
    for (const g of [...CLASSES, ...RACAS, 'Talentos', 'Antecedentes']) {
      expect(ids, g).toContain(COR_DO_GRUPO[g]);
    }
  });

  it('as oito escolas têm cores diferentes', () => {
    expect(new Set(ESCOLAS.map((e) => COR_DA_ESCOLA[e])).size).toBe(8);
  });

  it('a cor escolhida vale no lugar da padrão; sem escola nem escolha, fica vazia', () => {
    expect(corDaMagia('', 'Evocação')).toBe('vermelho');
    expect(corDaMagia('verde', 'Evocação')).toBe('verde');
    expect(corDaMagia('', '')).toBe('');
  });

  it('a habilidade pega a cor do primeiro grupo', () => {
    expect(corDoGrupo(['Bárbaro'])).toBe('vermelho');
    expect(corDoGrupo(['Elfo', 'Meio-Elfo'])).toBe('verde');
    expect(corDoGrupo(['Desconhecido'])).toBe('');
  });
});
