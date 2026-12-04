import { semAcentos } from './catalogo-magias';

/**
 * A busca do 5e.tools: a página de busca lê o parâmetro `q` e já mostra os resultados (`_PARAM_QUERY` em js/search.js
 * do código do 5e.tools). O site só leva a pessoa até lá; nada dele é copiado.
 */
export const BUSCA_DO_5ETOOLS = 'https://5e.tools/search.html?q=';

/** Menos que isto não é uma busca de verdade (uma letra só acharia tudo). */
const MINIMO_DE_LETRAS = 3;

export function linkDo5eTools(termo: string): string {
  return BUSCA_DO_5ETOOLS + encodeURIComponent(termo.trim());
}

/**
 * O cartão "Ver no 5e.tools" aparece quando a pessoa buscou um nome que não está no livro livre: nenhum resultado
 * tem exatamente esse nome (em português ou inglês, sem acentos nem maiúsculas). Parte do nome ainda aparece nos
 * resultados ("bola" acha Bola de Fogo) e o cartão vem no fim, para o caso de ela querer outra coisa.
 */
export function mostrarCartaoDo5eTools(
  termo: string,
  nomesEncontrados: readonly string[],
): boolean {
  const busca = semAcentos(termo);
  if (busca.length < MINIMO_DE_LETRAS) return false;
  return !nomesEncontrados.some((n) => semAcentos(n) === busca);
}
