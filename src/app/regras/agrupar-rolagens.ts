import type { Rolagem } from '../servicos/rolagens.service';

/** Rolagens seguidas de quem rolou, mostradas no chat debaixo de um só nome. */
export interface GrupoDeRolagens {
  /** Estável enquanto o grupo existir: o id da primeira rolagem. */
  chave: string;
  personagem: string;
  fichaId: string;
  cor: string;
  quando: number;
  itens: Rolagem[];
}

/** Uma pausa maior que esta entre duas rolagens da mesma pessoa começa um grupo novo (com o nome e a hora de novo). */
export const PAUSA_ENTRE_GRUPOS_MS = 5 * 60_000;

/** Quem rolou: a ficha (na nuvem) ou, sem ela, o nome. */
function autor(r: Rolagem): string {
  return r.fichaId || `nome:${r.personagem}`;
}

/** Junta as rolagens seguidas da mesma ficha (a lista já vem em ordem de tempo). */
export function agruparRolagens(
  lista: readonly Rolagem[],
  pausaMs = PAUSA_ENTRE_GRUPOS_MS,
): GrupoDeRolagens[] {
  const grupos: GrupoDeRolagens[] = [];
  for (const r of lista) {
    const atual = grupos.at(-1);
    const ultima = atual?.itens.at(-1);
    if (atual && ultima && autor(ultima) === autor(r) && r.quando - ultima.quando <= pausaMs) {
      atual.itens.push(r);
      // A cor pode chegar depois (a pessoa escolheu no meio): vale a mais recente.
      if (r.cor) atual.cor = r.cor;
      continue;
    }
    grupos.push({
      chave: r.id,
      personagem: r.personagem,
      fichaId: r.fichaId ?? '',
      cor: r.cor ?? '',
      quando: r.quando,
      itens: [r],
    });
  }
  return grupos;
}

/** 20 ou 1 natural no d20. */
export function ehCritico(r: Rolagem): boolean {
  return r.d20?.natural === 20 || r.d20?.natural === 1;
}
