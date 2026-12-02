import { Personagem } from '../modelos/personagem';

export interface Juncao {
  /** A lista da conta, na ordem de criação. */
  lista: Personagem[];
  /** Fichas que estão só neste navegador e precisam subir. */
  subir: Personagem[];
  /** Ids que a nuvem já confirmou ter (para saber, depois, o que foi excluído em outro computador). */
  vistas: string[];
}

/**
 * Junta as fichas guardadas neste navegador com as da conta na nuvem.
 *
 * - Ficha nos dois lados: vale a gravada por último (`atualizadoEm`).
 * - Só na nuvem: entra (criada em outro computador).
 * - Só aqui: se a nuvem já a teve (`vistas`) e a resposta veio do servidor, foi excluída em outro computador e sai;
 *   senão, ainda não subiu (criada sem internet ou antes de entrar na conta) e sobe.
 *
 * `doServidor` = a resposta veio do servidor, não do cache do navegador (o cache pode não ter tudo).
 */
export function juntarFichas(
  locais: readonly Personagem[],
  remotas: readonly Personagem[],
  vistas: readonly string[],
  doServidor: boolean,
): Juncao {
  const daNuvem = new Map(remotas.map((p) => [p.id, p]));
  const jaVistas = new Set(vistas);
  const lista: Personagem[] = [];
  const subir: Personagem[] = [];

  for (const local of locais) {
    const remota = daNuvem.get(local.id);
    if (remota) {
      lista.push(remota.atualizadoEm > local.atualizadoEm ? remota : local);
      if (local.atualizadoEm > remota.atualizadoEm) subir.push(local);
      daNuvem.delete(local.id);
    } else if (!jaVistas.has(local.id)) {
      lista.push(local);
      subir.push(local);
    } else if (!doServidor) {
      // A nuvem já a teve, e o cache não diz se ainda tem: fica, sem subir (subir desfaria uma exclusão).
      lista.push(local);
    }
  }
  lista.push(...daNuvem.values());
  lista.sort((a, b) => a.criadoEm - b.criadoEm);

  const novasVistas = doServidor
    ? remotas.map((p) => p.id)
    : [...new Set([...vistas, ...remotas.map((p) => p.id)])];
  return { lista, subir, vistas: novasVistas };
}
