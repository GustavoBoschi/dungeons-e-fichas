import { AcaoDoInimigo, Inimigo, inimigoVazio, TipoDeAcao } from '../modelos/inimigo';
import { novoId } from '../modelos/personagem';
import { Atributo } from './atributos';
import { semAcentos } from './catalogo-magias';
import { duplicarInimigo, valorDoNd } from './inimigos';

/** Um traço ou uma ação do monstro como o livro traz, já com o acerto e o dano para rolar. */
export interface AcaoDoLivro {
  tipo: TipoDeAcao;
  nome: string;
  /** Texto simples; as listas de magias da Conjuração vêm com quebras de linha. */
  texto: string;
  acerto: number | null;
  dano: string;
  tipoDano: string;
}

/**
 * Um monstro do livro de regras (regras de 2014), com o texto do SRD 5.1 traduzido. Os dados ficam em
 * `catalogo-monstros-dados.ts`, gerado por script e carregado só quando o mestre abre o bestiário.
 */
export interface MonstroDoLivro {
  id: string;
  nome: string;
  nomeIngles: string;
  /** "Humanoide pequeno (goblinoide), neutro e mau". */
  descricao: string;
  /** O tipo de criatura em minúsculas ("humanoide", "morto-vivo"), para o filtro. */
  tipo: string;
  ca: number;
  caNota: string;
  pv: number;
  dadosDeVida: string;
  deslocamento: string;
  atributos: Record<Atributo, number>;
  nd: string;
  salvaguardas: string;
  pericias: string;
  vulnerabilidades: string;
  resistencias: string;
  imunidades: string;
  sentidos: string;
  idiomas: string;
  acoes: AcaoDoLivro[];
  fonte: 'srd';
}

/** Carrega o bestiário (um pedaço à parte do site, para não pesar na abertura da mesa). */
export async function carregarBestiario(): Promise<readonly MonstroDoLivro[]> {
  const { MONSTROS_DO_LIVRO } = await import('./catalogo-monstros-dados');
  return MONSTROS_DO_LIVRO;
}

/** As faixas de desafio do filtro, em ordem. */
export const FAIXAS_DE_ND = [
  { id: 'ate1', nome: 'até 1', min: 0, max: 1 },
  { id: '2a4', nome: '2 a 4', min: 2, max: 4 },
  { id: '5a10', nome: '5 a 10', min: 5, max: 10 },
  { id: '11a16', nome: '11 a 16', min: 11, max: 16 },
  { id: '17mais', nome: '17 ou mais', min: 17, max: 30 },
] as const;

export type FaixaDeNd = (typeof FAIXAS_DE_ND)[number]['id'];

export interface FiltroDeMonstros {
  texto: string;
  /** '' = qualquer desafio. */
  faixa: FaixaDeNd | '';
  /** '' = qualquer tipo. */
  tipo: string;
}

/**
 * Os monstros que passam no filtro, do menor desafio para o maior e pelo nome. O texto procura no nome em português e
 * em inglês; os nomes que começam com o texto vêm antes dos que só o contêm.
 */
export function filtrarMonstros(
  lista: readonly MonstroDoLivro[],
  f: FiltroDeMonstros,
): MonstroDoLivro[] {
  // Hífen vale espaço: "urso coruja" acha Urso-Coruja.
  const norm = (t: string) => semAcentos(t).replace(/[-\s]+/g, ' ');
  const busca = norm(f.texto);
  const faixa = FAIXAS_DE_ND.find((x) => x.id === f.faixa);
  const posicao = (m: MonstroDoLivro): number => {
    if (!busca) return 0;
    const nomes = [norm(m.nome), norm(m.nomeIngles)];
    if (nomes.some((n) => n.startsWith(busca))) return 0;
    if (nomes.some((n) => n.includes(busca))) return 1;
    return -1;
  };
  const nd = (m: MonstroDoLivro) => valorDoNd(m.nd) ?? 0;
  return lista
    .filter(
      (m) =>
        (!faixa || (nd(m) >= faixa.min && nd(m) <= faixa.max)) &&
        (!f.tipo || m.tipo === f.tipo) &&
        posicao(m) >= 0,
    )
    .sort(
      (a, b) => posicao(a) - posicao(b) || nd(a) - nd(b) || a.nome.localeCompare(b.nome, 'pt-BR'),
    );
}

/** Os tipos de criatura que o bestiário tem, em ordem alfabética. */
export function tiposDoBestiario(lista: readonly MonstroDoLivro[]): string[] {
  return [...new Set(lista.map((m) => m.tipo))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** A ficha de inimigo de um monstro do livro, com a vida cheia: o mestre a edita sem mexer no bestiário. */
export function inimigoDoMonstro(m: MonstroDoLivro): Inimigo {
  return {
    ...inimigoVazio(m.nome),
    descricao: m.descricao,
    ca: m.ca,
    caNota: m.caNota,
    pvMax: m.pv,
    pvAtual: m.pv,
    dadosDeVida: m.dadosDeVida,
    deslocamento: m.deslocamento,
    atributos: { ...m.atributos },
    nd: m.nd,
    salvaguardas: m.salvaguardas,
    pericias: m.pericias,
    vulnerabilidades: m.vulnerabilidades,
    resistencias: m.resistencias,
    imunidades: m.imunidades,
    sentidos: m.sentidos,
    idiomas: m.idiomas,
    acoes: m.acoes.map((a): AcaoDoInimigo => ({ ...a, id: novoId() })),
  };
}

/** Quantos inimigos iguais dá para pôr na mesa de uma vez. */
export const MAX_DO_ENCONTRO = 12;

/**
 * `quantos` inimigos do mesmo molde para o encontro, numerados sem repetir os nomes que a mesa já tem: o primeiro
 * leva o nome puro se ele estiver livre ("Goblin", "Goblin 2", "Goblin 3").
 */
export function encontroDe(
  molde: Inimigo,
  quantos: number,
  nomesNaMesa: readonly string[],
): Inimigo[] {
  const nomes = [...nomesNaMesa];
  const livre = !nomes.some((n) => n.trim().toLowerCase() === molde.nome.trim().toLowerCase());
  const lista: Inimigo[] = [];
  for (let i = 0; i < Math.max(1, Math.min(quantos, MAX_DO_ENCONTRO)); i++) {
    const copia = i === 0 && livre ? molde : duplicarInimigo(molde, nomes);
    // A lista da mesa vai pela hora de criação: um milissegundo a mais cada um mantém a ordem dos números.
    const novo = { ...copia, criadoEm: molde.criadoEm + i, atualizadoEm: molde.criadoEm + i };
    nomes.push(novo.nome);
    lista.push(novo);
  }
  return lista;
}
