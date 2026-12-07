import { describe, expect, it } from 'vitest';
import { inimigoVazio } from '../modelos/inimigo';
import {
  encontroDe,
  filtrarMonstros,
  inimigoDoMonstro,
  MAX_DO_ENCONTRO,
  MonstroDoLivro,
  tiposDoBestiario,
} from './catalogo-monstros';

const monstro = (id: string, nome: string, nomeIngles: string, nd: string, tipo: string) =>
  ({
    id,
    nome,
    nomeIngles,
    descricao: '',
    tipo,
    ca: 12,
    caNota: '',
    pv: 10,
    dadosDeVida: '3d8',
    deslocamento: '9 m',
    atributos: { for: 10, des: 12, con: 10, int: 10, sab: 10, car: 10 },
    nd,
    salvaguardas: '',
    pericias: '',
    vulnerabilidades: '',
    resistencias: '',
    imunidades: '',
    sentidos: 'Percepção passiva 10',
    idiomas: '',
    acoes: [],
    fonte: 'srd',
  }) satisfies MonstroDoLivro;

const LISTA: MonstroDoLivro[] = [
  monstro('ogre', 'Ogro', 'Ogre', '2', 'gigante'),
  monstro('goblin', 'Goblin', 'Goblin', '1/4', 'humanoide'),
  monstro('ogre-zombie', 'Zumbi Ogro', 'Ogre Zombie', '2', 'morto-vivo'),
  monstro('lich', 'Lich', 'Lich', '21', 'morto-vivo'),
  monstro('owlbear', 'Urso-Coruja', 'Owlbear', '3', 'monstruosidade'),
];

describe('bestiário do livro', () => {
  it('ordena pelo desafio e acha pelo nome em português ou inglês', () => {
    const nomes = (f: Parameters<typeof filtrarMonstros>[1]) =>
      filtrarMonstros(LISTA, f).map((m) => m.id);
    expect(nomes({ texto: '', faixa: '', tipo: '' })).toEqual([
      'goblin',
      'ogre',
      'ogre-zombie',
      'owlbear',
      'lich',
    ]);
    // Quem começa com o texto vem antes de quem só o contém.
    expect(nomes({ texto: 'ogr', faixa: '', tipo: '' })).toEqual(['ogre', 'ogre-zombie']);
    expect(nomes({ texto: 'owl', faixa: '', tipo: '' })).toEqual(['owlbear']);
    expect(nomes({ texto: 'urso coruja', faixa: '', tipo: '' })).toEqual(['owlbear']);
    expect(nomes({ texto: 'urso-c', faixa: '', tipo: '' })).toEqual(['owlbear']);
  });

  it('filtra pela faixa de desafio e pelo tipo', () => {
    const nomes = (f: Parameters<typeof filtrarMonstros>[1]) =>
      filtrarMonstros(LISTA, f).map((m) => m.id);
    expect(nomes({ texto: '', faixa: 'ate1', tipo: '' })).toEqual(['goblin']);
    expect(nomes({ texto: '', faixa: '17mais', tipo: '' })).toEqual(['lich']);
    expect(nomes({ texto: '', faixa: '', tipo: 'morto-vivo' })).toEqual(['ogre-zombie', 'lich']);
    expect(tiposDoBestiario(LISTA)).toEqual([
      'gigante',
      'humanoide',
      'monstruosidade',
      'morto-vivo',
    ]);
  });

  it('vira uma ficha de inimigo com a vida cheia e ids próprios', () => {
    const m = {
      ...LISTA[1],
      acoes: [
        {
          tipo: 'acao' as const,
          nome: 'Cimitarra',
          texto: 'Ataque',
          acerto: 4,
          dano: '1d6+2',
          tipoDano: 'cortante',
        },
      ],
    };
    const a = inimigoDoMonstro(m);
    const b = inimigoDoMonstro(m);
    expect(a.nome).toBe('Goblin');
    expect(a.pvAtual).toBe(10);
    expect(a.pvMax).toBe(10);
    expect(a.acoes[0]).toMatchObject({ nome: 'Cimitarra', acerto: 4, dano: '1d6+2' });
    expect(a.id).not.toBe(b.id);
    expect(a.acoes[0].id).not.toBe(b.acoes[0].id);
    // Mexer na ficha não mexe no livro.
    a.atributos.for = 20;
    expect(m.atributos.for).toBe(10);
  });

  it('o encontro numera sem repetir os nomes da mesa', () => {
    const goblin = inimigoVazio('Goblin');
    expect(encontroDe(goblin, 3, []).map((i) => i.nome)).toEqual([
      'Goblin',
      'Goblin 2',
      'Goblin 3',
    ]);
    expect(encontroDe(goblin, 2, ['Goblin', 'Goblin 2']).map((i) => i.nome)).toEqual([
      'Goblin 3',
      'Goblin 4',
    ]);
    const tres = encontroDe(goblin, 3, []);
    expect(tres.map((i) => i.criadoEm)).toEqual([0, 1, 2].map((n) => goblin.criadoEm + n));
    const muitos = encontroDe(goblin, 50, []);
    expect(muitos.length).toBe(MAX_DO_ENCONTRO);
    expect(new Set(muitos.map((i) => i.id)).size).toBe(MAX_DO_ENCONTRO);
  });
});
