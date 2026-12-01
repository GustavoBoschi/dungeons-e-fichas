import { Atributo } from './atributos';
import { EfeitoDeMagia, Magia, magiaVazia } from '../modelos/personagem';

/**
 * Uma magia do livro de regras (regras de 2014), com o texto do SRD 5.1 traduzido. Os dados ficam em
 * `catalogo-magias-dados.ts`, gerado por script e carregado só quando a pessoa abre o catálogo.
 */
export interface MagiaDoLivro {
  id: string;
  nome: string;
  nomeIngles: string;
  nivel: number;
  escola: string;
  tempo: string;
  alcance: string;
  componentes: string;
  duracao: string;
  concentracao: boolean;
  ritual: boolean;
  /** Classes do livro que têm a magia na lista (Bardo, Bruxo, Clérigo, Druida, Feiticeiro, Mago, Paladino, Patrulheiro). */
  classes: string[];
  efeito: EfeitoDeMagia;
  resistencia: Atributo | '';
  metade: boolean;
  dano: string;
  tipoDano: string;
  danoPorNivel: string;
  somarMod: boolean;
  resumo: string;
  /** HTML (parágrafos, negrito, listas). */
  descricao: string;
  fonte: 'srd';
}

export const CLASSES_COM_MAGIA: readonly string[] = [
  'Bardo',
  'Bruxo',
  'Clérigo',
  'Druida',
  'Feiticeiro',
  'Mago',
  'Paladino',
  'Patrulheiro',
];

/** Carrega o catálogo (um pedaço à parte do site, para não pesar na abertura da ficha). */
export async function carregarCatalogo(): Promise<readonly MagiaDoLivro[]> {
  const { MAGIAS_DO_LIVRO } = await import('./catalogo-magias-dados');
  return MAGIAS_DO_LIVRO;
}

/** Minúsculas, sem acentos e sem apóstrofos: "mãos" acha "Mãos Mágicas" e "hunters" acha "Hunter's Mark". */
export function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').toLowerCase().trim();
}

/** A classe da ficha ("Mago", "Clérigo da Vida", "Guerreiro/Mago") que tem lista de magias, se houver. */
export function classeDaFicha(texto: string): string {
  const t = semAcentos(texto);
  return CLASSES_COM_MAGIA.find((c) => t.includes(semAcentos(c))) ?? '';
}

export interface FiltroDeMagias {
  texto: string;
  /** null = todos os níveis. */
  nivel: number | null;
  /** '' = todas as classes. */
  classe: string;
  /** '' = todas as escolas. */
  escola: string;
}

/**
 * As magias que passam no filtro, por nível e nome. O texto procura no nome em português e em inglês; os nomes que
 * começam com o texto vêm antes dos que só o contêm.
 */
export function filtrarMagias(lista: readonly MagiaDoLivro[], f: FiltroDeMagias): MagiaDoLivro[] {
  const busca = semAcentos(f.texto);
  const posicao = (m: MagiaDoLivro): number => {
    if (!busca) return 0;
    const nomes = [semAcentos(m.nome), semAcentos(m.nomeIngles)];
    if (nomes.some((n) => n.startsWith(busca))) return 0;
    if (nomes.some((n) => n.includes(busca))) return 1;
    return -1;
  };
  return lista
    .filter(
      (m) =>
        (f.nivel === null || m.nivel === f.nivel) &&
        (!f.classe || m.classes.includes(f.classe)) &&
        (!f.escola || m.escola === f.escola) &&
        posicao(m) >= 0,
    )
    .sort(
      (a, b) =>
        posicao(a) - posicao(b) || a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt-BR'),
    );
}

/** Uma cópia da magia do livro para a ficha: a pessoa pode editar à vontade sem mexer no catálogo. */
export function magiaDoCatalogo(m: MagiaDoLivro): Magia {
  return {
    ...magiaVazia(m.nivel),
    nome: m.nome,
    escola: m.escola,
    tempo: m.tempo,
    alcance: m.alcance,
    componentes: m.componentes,
    duracao: m.duracao,
    concentracao: m.concentracao,
    ritual: m.ritual,
    resumo: m.resumo,
    descricao: m.descricao,
    efeito: m.efeito,
    resistencia: m.resistencia,
    metade: m.metade,
    dano: m.dano,
    tipoDano: m.tipoDano,
    danoPorNivel: m.danoPorNivel,
    somarMod: m.somarMod,
    catalogo: m.id,
  };
}
