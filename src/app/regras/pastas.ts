import { Inimigo, nomeDePasta } from '../modelos/inimigo';

/** Uma pasta com os inimigos dela; a de nome '' junta os que não estão em pasta nenhuma. */
export interface GrupoDePasta {
  pasta: string;
  inimigos: Inimigo[];
}

const chave = (nome: string) => nome.toLocaleLowerCase('pt-BR');

/** Duas grafias da mesma pasta ("Cripta" e "cripta") são a mesma pasta. */
export function mesmaPasta(a: string, b: string): boolean {
  return chave(nomeDePasta(a)) === chave(nomeDePasta(b));
}

/**
 * As pastas da mesa em ordem alfabética: as que têm inimigos e as que o mestre criou e ainda estão vazias (`vazias`),
 * sem repetir grafias. Fica com a grafia do primeiro que aparece (a dos inimigos antes da das vazias).
 */
export function pastasDaMesa(
  inimigos: readonly Inimigo[],
  vazias: readonly string[] = [],
): string[] {
  const porChave = new Map<string, string>();
  for (const nome of [...inimigos.map((i) => i.pasta), ...vazias]) {
    const limpo = nomeDePasta(nome);
    if (limpo && !porChave.has(chave(limpo))) porChave.set(chave(limpo), limpo);
  }
  return [...porChave.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/**
 * Os inimigos separados por pasta, na ordem de `pastas` (as vazias também entram), e no fim os sem pasta, se houver.
 * Dentro da pasta, a ordem que veio.
 */
export function agruparPorPasta(
  inimigos: readonly Inimigo[],
  pastas: readonly string[],
): GrupoDePasta[] {
  const grupos = pastas.map((pasta): GrupoDePasta => ({ pasta, inimigos: [] }));
  const porChave = new Map(grupos.map((g) => [chave(g.pasta), g]));
  const soltos: Inimigo[] = [];
  for (const i of inimigos) {
    const g = i.pasta ? porChave.get(chave(nomeDePasta(i.pasta))) : undefined;
    if (g) g.inimigos.push(i);
    else soltos.push(i);
  }
  return soltos.length ? [...grupos, { pasta: '', inimigos: soltos }] : grupos;
}

/** A lista das pastas vazias guardadas depois de trocar o nome de uma (ou de tirá-la, com `nova` = ''). */
export function trocarPasta(vazias: readonly string[], antiga: string, nova: string): string[] {
  const resto = vazias.filter((p) => !mesmaPasta(p, antiga));
  const limpo = nomeDePasta(nova);
  return limpo && !resto.some((p) => mesmaPasta(p, limpo)) ? [...resto, limpo] : resto;
}

/** Onde o navegador guarda as pastas vazias de uma mesa (as que têm inimigos vêm deles). */
export function chaveDasPastas(mesa: string): string {
  return `fichas.pastasInimigos.${mesa}`;
}
