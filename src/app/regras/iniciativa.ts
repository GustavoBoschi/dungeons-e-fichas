/** Uma linha da iniciativa da mesa: um personagem (o id é o da ficha) ou um inimigo do mestre. */
export interface EntradaDeIniciativa {
  id: string;
  nome: string;
  /** null = ainda sem valor (o personagem não rolou). */
  valor: number | null;
  tipo: 'ficha' | 'inimigo';
  quando: number;
}

/** A ordem do combate: o maior valor primeiro; quem ainda não tem valor vai para o fim; empate, pelo nome. */
export function ordenarIniciativa(lista: readonly EntradaDeIniciativa[]): EntradaDeIniciativa[] {
  return [...lista].sort((a, b) => {
    if (a.valor === null && b.valor === null) return a.nome.localeCompare(b.nome);
    if (a.valor === null) return 1;
    if (b.valor === null) return -1;
    return b.valor - a.valor || a.nome.localeCompare(b.nome);
  });
}

/** Um valor digitado no campo: número inteiro entre -20 e 99; vazio ou outra coisa, null. */
export function valorDigitado(texto: string): number | null {
  const t = texto.trim();
  if (!/^-?\d{1,2}$/.test(t)) return null;
  return Number(t);
}
