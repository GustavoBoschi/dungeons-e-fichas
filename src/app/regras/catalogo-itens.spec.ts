import { describe, expect, it } from 'vitest';
import { ICONES_DE_ITEM } from '../componentes/icones-itens';
import { ataqueVazio } from '../modelos/personagem';
import {
  ataqueDoCatalogo,
  filtrarItens,
  itemDoCatalogo,
  ItemDoLivro,
  juntarAtaque,
} from './catalogo-itens';
import { ITENS_DO_LIVRO } from './catalogo-itens-dados';
import { CATEGORIAS_DE_ITEM } from './inventario';

const doLivro = (id: string): ItemDoLivro => {
  const item = ITENS_DO_LIVRO.find((i) => i.id === id);
  if (!item) throw new Error(`sem ${id}`);
  return item;
};

describe('catálogo de itens', () => {
  it('todo ícone e toda categoria existem', () => {
    const icones = new Set(ICONES_DE_ITEM.map((i) => i.id));
    const categorias = new Set(CATEGORIAS_DE_ITEM.map((c) => c.id));
    for (const c of CATEGORIAS_DE_ITEM) expect(icones.has(c.icone)).toBe(true);
    for (const i of ITENS_DO_LIVRO) {
      expect(icones.has(i.icone), i.id).toBe(true);
      expect(categorias.has(i.categoria), i.id).toBe(true);
      expect(i.nome.trim(), i.id).not.toBe('');
    }
  });

  it('tem os números do livro (em kg e metros)', () => {
    expect(doLivro('longsword')).toMatchObject({
      nome: 'Espada longa',
      categoria: 'arma',
      peso: 1.5,
      custo: '15 po',
      arma: { dano: '1d8', tipo: 'Cortante', atributo: 'for' },
    });
    expect(doLivro('rapier').arma?.atributo).toBe('des');
    expect(doLivro('longbow').arma?.atributo).toBe('des');
    expect(doLivro('chain-mail')).toMatchObject({ categoria: 'armadura', peso: 27.5, arma: null });
    // Munição: o peso é o de uma flecha e vêm 20 juntas.
    expect(doLivro('arrow')).toMatchObject({ categoria: 'arma', quantidade: 20, arma: null });
    expect(doLivro('arrow').peso).toBeCloseTo(0.025);
  });

  it('busca em português e em inglês, sem acento, com os nomes que começam com o texto antes', () => {
    const nomes = (texto: string) =>
      filtrarItens(ITENS_DO_LIVRO, { texto, categoria: '' }).map((i) => i.id);
    expect(nomes('espada')[0]).toMatch(/sword/);
    expect(nomes('longsword')).toContain('longsword');
    expect(nomes('pocao')).toContain('potion-of-healing');
    const armaduras = filtrarItens(ITENS_DO_LIVRO, { texto: '', categoria: 'armadura' });
    expect(armaduras.length).toBeGreaterThan(10);
    expect(armaduras.every((i) => i.categoria === 'armadura')).toBe(true);
  });

  it('vira item do inventário com os números na anotação', () => {
    const espada = itemDoCatalogo(doLivro('longsword'));
    expect(espada).toMatchObject({
      nome: 'Espada longa',
      categoria: 'arma',
      peso: 1.5,
      quantidade: 1,
    });
    expect(espada.nota).toContain('1d8 cortante');
    expect(espada.icone).toBe('broadsword');
    // Sem números, o texto do livro sem HTML (o conteúdo do pacote).
    const pacote = itemDoCatalogo(doLivro('explorers-pack'));
    expect(pacote.nota).toContain('mochila');
    expect(pacote.nota).not.toMatch(/[<>]/);
  });

  it('a arma vira ataque no Combate, na primeira linha vazia e sem repetir', () => {
    const ataque = ataqueDoCatalogo(doLivro('rapier'))!;
    expect(ataque).toMatchObject({
      nome: 'Rapieira',
      atributo: 'des',
      dano: '1d8',
      tipo: 'Perfurante',
    });
    expect(ataqueDoCatalogo(doLivro('arrow'))).toBeNull();

    const vazios = [ataqueVazio(), ataqueVazio(), ataqueVazio()];
    const com = juntarAtaque(vazios, ataque);
    expect(com).toHaveLength(3);
    expect(com[0]).toMatchObject({ nome: 'Rapieira', id: vazios[0].id });
    expect(juntarAtaque(com, { ...ataque, nome: 'rapieira' })).toEqual(com);

    const cheios = [{ ...ataqueVazio(), nome: 'Soco' }];
    expect(juntarAtaque(cheios, ataque).map((a) => a.nome)).toEqual(['Soco', 'Rapieira']);
  });
});
