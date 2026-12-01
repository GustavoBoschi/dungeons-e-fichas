import { describe, expect, it } from 'vitest';
import { ICONES_DE_DANO } from '../componentes/icones-dano';
import { normalizarPersonagem, personagemVazio } from '../modelos/personagem';
import { ATRIBUTOS } from './atributos';
import {
  classeDaFicha,
  CLASSES_COM_MAGIA,
  filtrarMagias,
  MagiaDoLivro,
  magiaDoCatalogo,
} from './catalogo-magias';
import { MAGIAS_DO_LIVRO } from './catalogo-magias-dados';
import { interpretar } from './dados';
import { danoDaMagia, ESCOLAS } from './magias';

const exemplo = (o: Partial<MagiaDoLivro>): MagiaDoLivro => ({
  id: 'x',
  nome: 'X',
  nomeIngles: 'X',
  nivel: 1,
  escola: 'Evocação',
  tempo: '1 ação',
  alcance: '18 metros',
  componentes: 'V, S',
  duracao: 'Instantânea',
  concentracao: false,
  ritual: false,
  classes: ['Mago'],
  efeito: '',
  resistencia: '',
  metade: false,
  dano: '',
  tipoDano: '',
  danoPorNivel: '',
  somarMod: false,
  resumo: '',
  descricao: '<p>Texto.</p>',
  fonte: 'srd',
  ...o,
});

describe('busca no catálogo', () => {
  const lista = [
    exemplo({ id: 'fireball', nome: 'Bola de Fogo', nomeIngles: 'Fireball', nivel: 3 }),
    exemplo({ id: 'fire-bolt', nome: 'Raio de Fogo', nomeIngles: 'Fire Bolt', nivel: 0 }),
    exemplo({
      id: 'hunters-mark',
      nome: 'Marca do Caçador',
      nomeIngles: "Hunter's Mark",
      classes: ['Patrulheiro'],
      escola: 'Adivinhação',
    }),
  ];
  const tudo = { texto: '', nivel: null, classe: '', escola: '' };
  const ids = (l: MagiaDoLivro[]) => l.map((m) => m.id);

  it('sem filtro: todas, por nível e nome', () => {
    expect(ids(filtrarMagias(lista, tudo))).toEqual(['fire-bolt', 'hunters-mark', 'fireball']);
  });

  it('busca em português e em inglês, sem acento nem apóstrofo; quem começa com o texto vem antes', () => {
    expect(ids(filtrarMagias(lista, { ...tudo, texto: 'cacador' }))).toEqual(['hunters-mark']);
    expect(ids(filtrarMagias(lista, { ...tudo, texto: 'hunters' }))).toEqual(['hunters-mark']);
    expect(ids(filtrarMagias(lista, { ...tudo, texto: 'fire' }))).toEqual([
      'fire-bolt',
      'fireball',
    ]);
    expect(ids(filtrarMagias(lista, { ...tudo, texto: 'fogo' }))).toEqual([
      'fire-bolt',
      'fireball',
    ]);
  });

  it('filtra por nível, classe e escola', () => {
    expect(ids(filtrarMagias(lista, { ...tudo, nivel: 0 }))).toEqual(['fire-bolt']);
    expect(ids(filtrarMagias(lista, { ...tudo, classe: 'Patrulheiro' }))).toEqual(['hunters-mark']);
    expect(ids(filtrarMagias(lista, { ...tudo, escola: 'Adivinhação' }))).toEqual(['hunters-mark']);
  });

  it('acha a classe com magias no texto da ficha', () => {
    expect(classeDaFicha('Clerigo da Vida')).toBe('Clérigo');
    expect(classeDaFicha('Guerreiro / Mago')).toBe('Mago');
    expect(classeDaFicha('Guerreiro')).toBe('');
  });

  it('a cópia para a ficha leva os números e guarda de onde veio', () => {
    const mg = magiaDoCatalogo(
      exemplo({ id: 'fireball', nome: 'Bola de Fogo', efeito: 'resistencia', dano: '8d6' }),
    );
    expect(mg).toMatchObject({ nome: 'Bola de Fogo', dano: '8d6', catalogo: 'fireball' });
    expect(mg.id).not.toBe('fireball');
    const p = personagemVazio();
    p.magias.conhecidas = [mg];
    expect(normalizarPersonagem(p).magias.conhecidas[0].catalogo).toBe('fireball');
  });
});

describe('dados do catálogo', () => {
  const tipos = new Set(ICONES_DE_DANO.map((t) => t.nome));
  const atributos = new Set(ATRIBUTOS.map((a) => a.id));

  it('tem as 319 magias do SRD, sem id nem nome repetido', () => {
    expect(MAGIAS_DO_LIVRO.length).toBe(319);
    expect(new Set(MAGIAS_DO_LIVRO.map((m) => m.id)).size).toBe(319);
    expect(new Set(MAGIAS_DO_LIVRO.map((m) => m.nome)).size).toBe(319);
    expect(MAGIAS_DO_LIVRO.every((m) => m.fonte === 'srd')).toBe(true);
  });

  it('cada magia tem campos válidos', () => {
    const p = personagemVazio();
    for (const m of MAGIAS_DO_LIVRO) {
      const onde = `${m.id}: `;
      expect(m.nome.trim(), onde + 'nome').not.toBe('');
      expect(m.nivel >= 0 && m.nivel <= 9, onde + 'nível').toBe(true);
      expect(ESCOLAS, onde + 'escola').toContain(m.escola);
      expect(m.classes.length, onde + 'classes').toBeGreaterThan(0);
      for (const c of m.classes) expect(CLASSES_COM_MAGIA, onde + 'classe').toContain(c);
      for (const campo of ['tempo', 'alcance', 'componentes', 'duracao', 'descricao'] as const) {
        expect(m[campo].trim(), onde + campo).not.toBe('');
      }
      expect(['', 'ataque', 'resistencia', 'dano', 'cura'], onde + 'efeito').toContain(m.efeito);
      if (m.efeito === 'resistencia')
        expect(atributos.has(m.resistencia as never), onde).toBe(true);
      if (m.tipoDano) expect(tipos.has(m.tipoDano), onde + 'tipo ' + m.tipoDano).toBe(true);
      if (m.dano) expect(interpretar(m.dano), onde + 'dano ' + m.dano).not.toBeNull();
      if (m.danoPorNivel) {
        expect(interpretar(m.danoPorNivel), onde + 'aumento').not.toBeNull();
        expect(danoDaMagia(p, magiaDoCatalogo(m), 9), onde).not.toBe('');
      }
      // Só as marcas que o texto formatado da ficha usa; nada de pés no texto traduzido.
      expect(m.descricao.replace(/<\/?(p|strong|em|ul|li|br)>/g, ''), onde + 'html').not.toMatch(
        /<[a-z/]/i,
      );
      expect(m.descricao, onde + 'pés').not.toMatch(/\b\d+\s*(pés|feet|ft)\b/i);
    }
  });
});
