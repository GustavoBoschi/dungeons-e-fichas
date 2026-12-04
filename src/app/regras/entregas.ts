import { CategoriaDeItem, Item, itemVazio } from '../modelos/personagem';

const CATEGORIAS: readonly CategoriaDeItem[] = [
  'arma',
  'armadura',
  'consumivel',
  'aventura',
  'tesouro',
  'outro',
];
const MAXIMO_NO_NOME = 120;
const MAXIMO_NA_NOTA = 2000;
const MAXIMO_DE_UNIDADES = 9999;

/**
 * O item que outra ficha entregou, pronto para entrar no inventário. Ele vem do navegador de outra pessoa, então só os
 * campos de item passam, com tipos e tamanhos conferidos; ganha um id novo e chega guardado (não vestido). Sem nome ou
 * fora do formato, null.
 */
export function itemRecebido(dado: unknown): Item | null {
  if (!dado || typeof dado !== 'object') return null;
  const d = dado as Record<string, unknown>;
  const nome = typeof d['nome'] === 'string' ? d['nome'].trim().slice(0, MAXIMO_NO_NOME) : '';
  if (!nome) return null;
  const item = itemVazio();
  item.nome = nome;
  const quantidade = Number(d['quantidade']);
  item.quantidade = Number.isFinite(quantidade)
    ? Math.min(MAXIMO_DE_UNIDADES, Math.max(1, Math.round(quantidade)))
    : 1;
  const peso = d['peso'];
  item.peso = typeof peso === 'number' && Number.isFinite(peso) && peso >= 0 ? peso : null;
  if (CATEGORIAS.includes(d['categoria'] as CategoriaDeItem)) {
    item.categoria = d['categoria'] as CategoriaDeItem;
  }
  if (typeof d['nota'] === 'string') item.nota = d['nota'].slice(0, MAXIMO_NA_NOTA);
  if (typeof d['icone'] === 'string') item.icone = d['icone'].slice(0, 60);
  return item;
}

/**
 * Tira `quantidade` do item na lista: o que sobra continua; entregando tudo, o item sai. Devolve a lista nova e a
 * cópia que vai para a outra ficha.
 */
export function separarParaEntregar(
  itens: readonly Item[],
  id: string,
  quantidade: number,
): { itens: Item[]; entregue: Item } | null {
  const item = itens.find((i) => i.id === id);
  if (!item) return null;
  const total = Math.max(1, item.quantidade || 1);
  const vai = Math.min(total, Math.max(1, Math.round(quantidade)));
  const entregue: Item = { ...item, quantidade: vai, equipado: false };
  const resto =
    vai >= total
      ? itens.filter((i) => i.id !== id)
      : itens.map((i) => (i.id === id ? { ...i, quantidade: total - vai } : i));
  return { itens: resto, entregue };
}
