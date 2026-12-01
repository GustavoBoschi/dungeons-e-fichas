import { CategoriaDeItem, Item, Personagem } from '../modelos/personagem';

/** As categorias dos itens, com a cor de cada uma (um id de CORES_DAS_ROLAGENS) e o ícone de quem não tem outro. */
export const CATEGORIAS_DE_ITEM: readonly {
  id: CategoriaDeItem;
  nome: string;
  cor: string;
  icone: string;
}[] = [
  { id: 'arma', nome: 'Arma', cor: 'vermelho', icone: 'broadsword' },
  { id: 'armadura', nome: 'Armadura', cor: 'azul', icone: 'breastplate' },
  { id: 'consumivel', nome: 'Consumível', cor: 'verde', icone: 'potion-ball' },
  { id: 'aventura', nome: 'Aventura', cor: 'dourado', icone: 'knapsack' },
  { id: 'tesouro', nome: 'Tesouro', cor: 'roxo', icone: 'gem-pendant' },
  { id: 'outro', nome: 'Outro', cor: 'cinza', icone: 'swap-bag' },
];

/** Peso das moedas: 50 moedas pesam meio quilo, de qualquer metal. */
export function pesoDasMoedas(moedas: Personagem['moedas']): number {
  const total = Object.values(moedas).reduce<number>((t, v) => t + (v ?? 0), 0);
  return total / 100;
}

/** Peso de uma linha (quantidade × peso da unidade), em kg. */
export function pesoDoItem(i: Item): number {
  return Math.max(0, i.quantidade) * (i.peso ?? 0);
}

export function pesoDaCategoria(p: Personagem, categoria: CategoriaDeItem): number {
  return p.itens.filter((i) => i.categoria === categoria).reduce((t, i) => t + pesoDoItem(i), 0);
}

/** Tudo o que o personagem carrega: os itens e as moedas. */
export function carga(p: Personagem): number {
  return p.itens.reduce((t, i) => t + pesoDoItem(i), 0) + pesoDasMoedas(p.moedas);
}

/** Capacidade de carga do livro: Força × 15 libras, ou seja, Força × 7,5 kg. */
export function capacidade(p: Personagem): number {
  return (p.atributos.for ?? 10) * 7.5;
}

/** Valor das moedas em peças de ouro (cobre 1/100, prata 1/10, electro 1/2, platina 10). */
export function totalEmOuro(moedas: Personagem['moedas']): number {
  return (
    (moedas.pc ?? 0) / 100 +
    (moedas.pp ?? 0) / 10 +
    (moedas.pe ?? 0) / 2 +
    (moedas.po ?? 0) +
    (moedas.pl ?? 0) * 10
  );
}

/** "1,5 kg", "27,5 kg", "0,25 kg". */
export function formatarPeso(kg: number): string {
  return `${(Math.round(kg * 100) / 100).toLocaleString('pt-BR')} kg`;
}
