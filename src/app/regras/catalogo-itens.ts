import { Ataque, ataqueVazio, CategoriaDeItem, Item, itemVazio } from '../modelos/personagem';
import { Atributo } from './atributos';
import { semAcentos } from './catalogo-magias';

/**
 * Um item do equipamento do livro de regras (regras de 2014), com o texto do SRD 5.1 traduzido. Os dados ficam em
 * `catalogo-itens-dados.ts`, gerado por script e carregado só quando a pessoa abre o catálogo.
 */
export interface ItemDoLivro {
  id: string;
  nome: string;
  nomeIngles: string;
  categoria: CategoriaDeItem;
  /** "Arma marcial corpo a corpo", "Armadura leve", "Ferramentas de artesão"... */
  grupo: string;
  /** Peso de uma unidade, em kg; null = o livro não dá peso. */
  peso: number | null;
  /** "15 po", "2 pp"; vazio = sem preço. */
  custo: string;
  /** Quantas unidades vêm juntas (munição vem em pacotes de 20 ou 50). */
  quantidade: number;
  /** Id de ICONES_DE_ITEM. */
  icone: string;
  /** Dano e propriedades, CA e requisitos, deslocamento: o resumo dos números. */
  numeros: string;
  /** HTML (parágrafos e listas); vazio = o livro só tem os números. */
  descricao: string;
  /** Nas armas com dano: o que vira ataque no Combate. */
  arma: { dano: string; tipo: string; atributo: Atributo } | null;
  fonte: 'srd';
}

/** Carrega o catálogo (um pedaço à parte do site, para não pesar na abertura da ficha). */
export async function carregarCatalogoDeItens(): Promise<readonly ItemDoLivro[]> {
  const { ITENS_DO_LIVRO } = await import('./catalogo-itens-dados');
  return ITENS_DO_LIVRO;
}

export interface FiltroDeItens {
  texto: string;
  /** '' = todas as categorias. */
  categoria: CategoriaDeItem | '';
}

/**
 * Os itens que passam no filtro, na ordem do livro (a da lista de equipamento). O texto procura no nome em português e
 * em inglês e no grupo; os nomes que começam com o texto vêm antes.
 */
export function filtrarItens(lista: readonly ItemDoLivro[], f: FiltroDeItens): ItemDoLivro[] {
  const busca = semAcentos(f.texto);
  const posicao = (i: ItemDoLivro): number => {
    if (!busca) return 0;
    const nomes = [semAcentos(i.nome), semAcentos(i.nomeIngles)];
    if (nomes.some((n) => n.startsWith(busca))) return 0;
    if (nomes.some((n) => n.includes(busca))) return 1;
    if (semAcentos(i.grupo).includes(busca)) return 2;
    return -1;
  };
  return lista
    .map((item, ordem) => ({ item, ordem, p: posicao(item) }))
    .filter((x) => (!f.categoria || x.item.categoria === f.categoria) && x.p >= 0)
    .sort((a, b) => a.p - b.p || a.ordem - b.ordem)
    .map((x) => x.item);
}

/** O texto do livro sem HTML, numa linha ("1 mochila, 1 saco de dormir, ..."). */
function textoSimples(html: string): string {
  return html
    .replace(/<\/li>\s*<li>/g, ', ')
    .replace(/<\/p>\s*<p>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Uma cópia do item do livro para o inventário, com o ícone, a categoria, o peso e a quantidade do pacote. A anotação
 * leva os números (dano, CA) ou, sem eles, o texto do livro (o conteúdo de um pacote, por exemplo).
 */
export function itemDoCatalogo(i: ItemDoLivro): Item {
  return {
    ...itemVazio(),
    nome: i.nome,
    quantidade: i.quantidade,
    peso: i.peso,
    categoria: i.categoria,
    icone: i.icone,
    nota: i.numeros || textoSimples(i.descricao),
  };
}

/** O ataque de uma arma do livro: o atributo (Destreza nas armas de acuidade e à distância), o dano e o tipo. */
export function ataqueDoCatalogo(i: ItemDoLivro): Ataque | null {
  if (!i.arma) return null;
  return {
    ...ataqueVazio(),
    nome: i.nome,
    atributo: i.arma.atributo,
    proficiente: true,
    dano: i.arma.dano,
    danoComMod: true,
    tipo: i.arma.tipo,
  };
}

/**
 * Os ataques com a arma nova: ocupa a primeira linha de ataque vazia (a ficha nasce com três) ou entra no fim. Se já
 * houver um ataque com o mesmo nome, nada muda.
 */
export function juntarAtaque(ataques: readonly Ataque[], novo: Ataque): Ataque[] {
  const nome = semAcentos(novo.nome);
  if (ataques.some((a) => semAcentos(a.nome) === nome)) return [...ataques];
  const vazio = ataques.findIndex((a) => !a.nome.trim() && !a.dano.trim() && !a.tipo.trim());
  if (vazio < 0) return [...ataques, novo];
  return ataques.map((a, i) => (i === vazio ? { ...novo, id: a.id } : a));
}
