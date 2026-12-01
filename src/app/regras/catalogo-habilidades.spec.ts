import { describe, expect, it } from 'vitest';
import { ICONES_DE_HABILIDADE } from '../componentes/icones-habilidades';
import { normalizarPersonagem, personagemVazio } from '../modelos/personagem';
import {
  CLASSES,
  filtrarHabilidades,
  gruposDaFicha,
  habilidadeDoCatalogo,
  HabilidadeDoLivro,
  RACAS,
  subgruposDe,
} from './catalogo-habilidades';
import { HABILIDADES_DO_LIVRO } from './catalogo-habilidades-dados';
import { REGRAS_DE_USOS, usosMaximos } from './usos';

const exemplo = (o: Partial<HabilidadeDoLivro>): HabilidadeDoLivro => ({
  id: 'x',
  nome: 'X',
  nomeIngles: 'X',
  origem: 'classe',
  grupos: ['Guerreiro'],
  subgrupo: '',
  nivel: 1,
  prerequisito: '',
  resumo: 'Resumo.',
  descricao: '<p>Texto.</p>',
  usosMax: null,
  usosRegra: '',
  recarga: '',
  icone: '',
  fonte: 'srd',
  ...o,
});

describe('busca no catálogo de habilidades', () => {
  const lista = [
    exemplo({ id: 'second-wind', nome: 'Retomar o Fôlego', nomeIngles: 'Second Wind' }),
    exemplo({
      id: 'improved-critical',
      nome: 'Crítico Aprimorado',
      nomeIngles: 'Improved Critical',
      subgrupo: 'Campeão',
      nivel: 3,
    }),
    exemplo({
      id: 'rage',
      nome: 'Fúria',
      nomeIngles: 'Rage',
      grupos: ['Bárbaro'],
    }),
    exemplo({
      id: 'darkvision',
      nome: 'Visão no Escuro',
      origem: 'raca',
      grupos: ['Anão', 'Elfo'],
      nivel: 0,
    }),
    exemplo({ id: 'alert', nome: 'Alerta', origem: 'talento', grupos: ['Talentos'], nivel: 0 }),
  ];
  const tudo = { texto: '', origem: '' as const, grupos: null, subgrupo: '' };
  const ids = (l: HabilidadeDoLivro[]) => l.map((h) => h.id);

  it('acha classes e raças escritas no cabeçalho, sem confundir Meio-Elfo com Elfo', () => {
    expect(gruposDaFicha('Guerreiro / Mago', 'Alto Elfo')).toEqual(['Guerreiro', 'Mago', 'Elfo']);
    expect(gruposDaFicha('Clerigo da Vida', 'Meio-Elfo')).toEqual(['Clérigo', 'Meio-Elfo']);
    expect(gruposDaFicha('', '')).toEqual([]);
  });

  it('ordena por origem, grupo, base antes da subclasse e nível', () => {
    expect(ids(filtrarHabilidades(lista, tudo))).toEqual([
      'darkvision',
      'rage',
      'second-wind',
      'improved-critical',
      'alert',
    ]);
  });

  it('o filtro da ficha mostra os grupos dela e sempre os talentos', () => {
    expect(ids(filtrarHabilidades(lista, { ...tudo, grupos: ['Guerreiro'] }))).toEqual([
      'second-wind',
      'improved-critical',
      'alert',
    ]);
    expect(ids(filtrarHabilidades(lista, { ...tudo, grupos: ['Elfo'], origem: 'raca' }))).toEqual([
      'darkvision',
    ]);
  });

  it('busca em português, em inglês e pelo nome da subclasse', () => {
    expect(ids(filtrarHabilidades(lista, { ...tudo, texto: 'folego' }))).toEqual(['second-wind']);
    expect(ids(filtrarHabilidades(lista, { ...tudo, texto: 'rage' }))).toEqual(['rage']);
    expect(ids(filtrarHabilidades(lista, { ...tudo, texto: 'campeao' }))).toEqual([
      'improved-critical',
    ]);
  });

  it('lista os subgrupos de um grupo e filtra por eles', () => {
    expect(subgruposDe(lista, 'Guerreiro')).toEqual(['Campeão']);
    expect(ids(filtrarHabilidades(lista, { ...tudo, subgrupo: 'Campeão' }))).toEqual([
      'improved-critical',
    ]);
  });

  it('a cópia para a ficha leva usos, recarga, ícone e de onde veio', () => {
    const h = habilidadeDoCatalogo(
      exemplo({ id: 'rage', nome: 'Fúria', usosMax: 2, recarga: 'longo', icone: 'fist' }),
    );
    expect(h).toMatchObject({
      nome: 'Fúria',
      origem: 'classe',
      usosMax: 2,
      recarga: 'longo',
      icone: 'fist',
      catalogo: 'rage',
    });
    const p = personagemVazio();
    p.habilidades = [h];
    expect(normalizarPersonagem(p).habilidades[0].catalogo).toBe('rage');
  });
});

describe('dados do catálogo de habilidades', () => {
  const icones = new Set(ICONES_DE_HABILIDADE.map((i) => i.id));
  const regras = new Set(REGRAS_DE_USOS.map((r) => r.id as string));
  const grupos = new Set([...CLASSES, ...RACAS, 'Talentos', 'Antecedentes']);

  it('tem as 248 habilidades do SRD, sem id repetido', () => {
    expect(HABILIDADES_DO_LIVRO.length).toBe(248);
    expect(HABILIDADES_DO_LIVRO.every((h) => h.fonte === 'srd')).toBe(true);
    expect(new Set(HABILIDADES_DO_LIVRO.map((h) => h.id)).size).toBe(HABILIDADES_DO_LIVRO.length);
  });

  it('cada habilidade tem campos válidos', () => {
    const p = personagemVazio();
    for (const h of HABILIDADES_DO_LIVRO) {
      const onde = `${h.id}: `;
      expect(h.nome.trim(), onde + 'nome').not.toBe('');
      expect(h.resumo.trim(), onde + 'resumo').not.toBe('');
      expect(h.descricao.trim(), onde + 'descrição').not.toBe('');
      expect(['raca', 'classe', 'talento', 'outra'], onde).toContain(h.origem);
      for (const g of h.grupos) expect(grupos.has(g), onde + 'grupo ' + g).toBe(true);
      expect(regras.has(h.usosRegra), onde + 'regra').toBe(true);
      expect(['', 'curto', 'longo'], onde + 'recarga').toContain(h.recarga);
      if (h.icone) expect(icones.has(h.icone), onde + 'ícone').toBe(true);
      // A ficha consegue contar os usos de toda habilidade do catálogo.
      expect(() => usosMaximos(p, habilidadeDoCatalogo(h)), onde).not.toThrow();
      expect(h.descricao.replace(/<\/?(p|strong|em|ul|li|br)>/g, ''), onde + 'html').not.toMatch(
        /<[a-z/]/i,
      );
    }
  });
});
