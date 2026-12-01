/**
 * Move `item` para o lugar de `alvo`, como ao arrastar: indo para a frente, ele fica logo depois do alvo; para trás,
 * logo antes. Devolve uma lista nova; sem um dos dois na lista, devolve uma cópia sem mudar nada.
 */
export function reordenar<T>(lista: readonly T[], item: T, alvo: T): T[] {
  const de = lista.indexOf(item);
  const para = lista.indexOf(alvo);
  const nova = [...lista];
  if (de < 0 || para < 0 || de === para) return nova;
  nova.splice(de, 1);
  nova.splice(para, 0, item);
  return nova;
}

/**
 * Junta a ordem nova de uma lista (as chaves dela, já na ordem arrastada) à ordem guardada: elas vão para a frente, e
 * as chaves de outras listas continuam guardadas depois.
 */
export function juntarOrdem(guardada: readonly string[], chaves: readonly string[]): string[] {
  return [...chaves, ...guardada.filter((c) => !chaves.includes(c))];
}

/** Ordena pela ordem guardada; o que não está nela vai para o fim, na ordem em que veio. */
export function ordenarPorChave<T>(
  lista: readonly T[],
  chave: (item: T) => string,
  ordem: readonly string[],
): T[] {
  const posicao = (item: T): number => {
    const i = ordem.indexOf(chave(item));
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return lista
    .map((item, i) => ({ item, i }))
    .sort((a, b) => posicao(a.item) - posicao(b.item) || a.i - b.i)
    .map((x) => x.item);
}
