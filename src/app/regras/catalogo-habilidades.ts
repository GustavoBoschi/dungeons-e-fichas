import { Habilidade, habilidadeVazia, OrigemHabilidade } from '../modelos/personagem';
import { semAcentos } from './catalogo-magias';
import { corDoGrupo } from './cores-padrao';

/**
 * Uma habilidade do livro de regras (regras de 2014): recurso de classe ou subclasse, traço de raça, talento ou
 * característica de antecedente, com o texto do SRD 5.1 traduzido. Os dados ficam em `catalogo-habilidades-dados.ts`,
 * gerado por script e carregado só quando a pessoa abre o catálogo.
 */
export interface HabilidadeDoLivro {
  id: string;
  nome: string;
  nomeIngles: string;
  origem: OrigemHabilidade;
  /** Classes ou raças que têm a habilidade; "Talentos" e "Antecedentes" para essas origens. */
  grupos: string[];
  /** Subclasse, sub-raça ou antecedente; '' = da classe ou raça inteira. */
  subgrupo: string;
  /** Nível de classe em que se ganha; 0 fora das classes. */
  nivel: number;
  prerequisito: string;
  resumo: string;
  /** HTML (parágrafos, negrito, listas). */
  descricao: string;
  usosMax: number | null;
  usosRegra: string;
  recarga: '' | 'curto' | 'longo';
  /** Id de ICONES_DE_HABILIDADE; '' = o da origem. */
  icone: string;
  fonte: 'srd';
}

export const CLASSES: readonly string[] = [
  'Bárbaro',
  'Bardo',
  'Bruxo',
  'Clérigo',
  'Druida',
  'Feiticeiro',
  'Guerreiro',
  'Ladino',
  'Mago',
  'Monge',
  'Paladino',
  'Patrulheiro',
];

export const RACAS: readonly string[] = [
  'Anão',
  'Draconato',
  'Elfo',
  'Gnomo',
  'Halfling',
  'Humano',
  'Meio-Elfo',
  'Meio-Orc',
  'Tiefling',
];

/** Carrega o catálogo (um pedaço à parte do site, para não pesar na abertura da ficha). */
export async function carregarCatalogoDeHabilidades(): Promise<readonly HabilidadeDoLivro[]> {
  const { HABILIDADES_DO_LIVRO } = await import('./catalogo-habilidades-dados');
  return HABILIDADES_DO_LIVRO;
}

/**
 * Classes e raças escritas na ficha ("Guerreiro/Mago", "Alto Elfo"). Meio-Elfo e Meio-Orc vêm antes de Elfo, para
 * "Meio-Elfo" não contar também como Elfo.
 */
export function gruposDaFicha(classe: string, raca: string): string[] {
  const c = semAcentos(classe);
  let r = semAcentos(raca);
  const grupos = CLASSES.filter((x) => c.includes(semAcentos(x)));
  for (const x of [...RACAS].sort((a, b) => b.length - a.length)) {
    const k = semAcentos(x);
    if (r.includes(k)) {
      grupos.push(x);
      r = r.replace(k, '');
    }
  }
  return grupos;
}

export interface FiltroDeHabilidades {
  texto: string;
  /** '' = todas as origens. */
  origem: OrigemHabilidade | '';
  /** null = todos os grupos; uma lista = qualquer um deles (talentos e antecedentes sempre passam). */
  grupos: readonly string[] | null;
  /** '' = qualquer subgrupo. */
  subgrupo: string;
}

/**
 * As habilidades que passam no filtro: por origem (raça, classe, talento, outra), grupo, nível e nome. O texto procura
 * no nome em português e em inglês e nos grupos; os nomes que começam com o texto vêm antes.
 */
export function filtrarHabilidades(
  lista: readonly HabilidadeDoLivro[],
  f: FiltroDeHabilidades,
): HabilidadeDoLivro[] {
  const busca = semAcentos(f.texto);
  const ordem: OrigemHabilidade[] = ['raca', 'classe', 'talento', 'outra'];
  // Opções de um recurso ("Manobra: Aparar", "Estilo de Luta: Defesa") depois dos recursos do mesmo nível.
  const opcao = (h: HabilidadeDoLivro): number => (h.nome.includes(': ') ? 1 : 0);
  const posicao = (h: HabilidadeDoLivro): number => {
    if (!busca) return 0;
    const nomes = [semAcentos(h.nome), semAcentos(h.nomeIngles)];
    if (nomes.some((n) => n.startsWith(busca))) return 0;
    if (nomes.some((n) => n.includes(busca))) return 1;
    if (semAcentos([...h.grupos, h.subgrupo].join(' ')).includes(busca)) return 2;
    return -1;
  };
  const passaNoGrupo = (h: HabilidadeDoLivro): boolean =>
    f.grupos === null ||
    h.origem === 'talento' ||
    h.origem === 'outra' ||
    h.grupos.some((g) => f.grupos!.includes(g));
  return lista
    .filter(
      (h) =>
        (!f.origem || h.origem === f.origem) &&
        passaNoGrupo(h) &&
        (!f.subgrupo || h.subgrupo === f.subgrupo) &&
        posicao(h) >= 0,
    )
    .sort(
      (a, b) =>
        posicao(a) - posicao(b) ||
        ordem.indexOf(a.origem) - ordem.indexOf(b.origem) ||
        a.grupos[0].localeCompare(b.grupos[0], 'pt-BR') ||
        (a.subgrupo ? 1 : 0) - (b.subgrupo ? 1 : 0) ||
        a.subgrupo.localeCompare(b.subgrupo, 'pt-BR') ||
        a.nivel - b.nivel ||
        opcao(a) - opcao(b) ||
        a.nome.localeCompare(b.nome, 'pt-BR'),
    );
}

/** Subclasses, sub-raças ou antecedentes que existem num grupo, para o filtro. */
export function subgruposDe(lista: readonly HabilidadeDoLivro[], grupo: string): string[] {
  const nomes = new Set(
    lista.filter((h) => h.subgrupo && h.grupos.includes(grupo)).map((h) => h.subgrupo),
  );
  return [...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/**
 * Uma cópia da habilidade do livro para a ficha: a pessoa pode editar à vontade sem mexer no catálogo. Entra com a cor da
 * classe ou raça (a escolha do editor troca).
 */
export function habilidadeDoCatalogo(h: HabilidadeDoLivro): Habilidade {
  return {
    ...habilidadeVazia(h.origem),
    nome: h.nome,
    resumo: h.resumo,
    descricao: h.descricao,
    usosMax: h.usosMax,
    usosRegra: h.usosRegra,
    recarga: h.recarga,
    icone: h.icone,
    cor: corDoGrupo(h.grupos),
    catalogo: h.id,
  };
}
