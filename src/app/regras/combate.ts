import { Inimigo } from '../modelos/inimigo';
import { modificador } from './calculos';
import { rolarD20, Sorteio } from './dados';
import { EntradaDeIniciativa, ordenarIniciativa } from './iniciativa';

/** De quem é a vez: o id da linha da iniciativa e a rodada (a primeira é 1). */
export interface Turno {
  rodada: number;
  atual: string;
}

/** As condições do livro, para o mestre marcar no inimigo durante o combate. */
export const CONDICOES: readonly string[] = [
  'Agarrado',
  'Amedrontado',
  'Atordoado',
  'Caído',
  'Cego',
  'Contido',
  'Enfeitiçado',
  'Envenenado',
  'Exausto',
  'Incapacitado',
  'Inconsciente',
  'Invisível',
  'Paralisado',
  'Petrificado',
  'Surdo',
];

/** A ordem do combate: só quem já tem valor na iniciativa, do maior para o menor. */
export function ordemDoCombate(entradas: readonly EntradaDeIniciativa[]): EntradaDeIniciativa[] {
  return ordenarIniciativa(entradas.filter((e) => e.valor !== null));
}

/** O inimigo com vida máxima conhecida e a vida em 0. */
export function derrotado(i: Pick<Inimigo, 'pvAtual' | 'pvMax'>): boolean {
  return i.pvMax !== null && i.pvAtual === 0;
}

/**
 * O turno que vale para a ordem de agora: o guardado, se quem tinha a vez ainda está no combate; senão, a vez é do
 * primeiro, na mesma rodada. Sem ninguém no combate, null.
 */
export function turnoNaOrdem(
  ordem: readonly EntradaDeIniciativa[],
  turno: Turno | null,
): Turno | null {
  if (!ordem.length) return null;
  if (turno && ordem.some((e) => e.id === turno.atual)) return turno;
  return { rodada: turno?.rodada ?? 1, atual: ordem[0].id };
}

/**
 * Passa a vez para o próximo da ordem, pulando os de `pular` (os inimigos derrotados); dar a volta começa outra
 * rodada. Se todos os outros estiverem em `pular`, a vez passa para o seguinte mesmo assim.
 */
export function proximoTurno(
  ordem: readonly EntradaDeIniciativa[],
  turno: Turno | null,
  pular: ReadonlySet<string> = new Set(),
): Turno | null {
  const agora = turnoNaOrdem(ordem, turno);
  if (!agora) return null;
  if (!turno || turno.atual !== agora.atual) return agora;
  const daVez = ordem.findIndex((e) => e.id === agora.atual);
  let passo = 1;
  while (passo < ordem.length && pular.has(ordem[(daVez + passo) % ordem.length].id)) passo++;
  if (passo >= ordem.length) passo = 1;
  const voltas = Math.floor((daVez + passo) / ordem.length);
  return { rodada: agora.rodada + voltas, atual: ordem[(daVez + passo) % ordem.length].id };
}

/** A iniciativa de um inimigo: d20 + o modificador de Destreza dele (Destreza em branco soma 0). */
export function rolarIniciativa(i: Pick<Inimigo, 'atributos'>, sorteio?: Sorteio): number {
  const des = i.atributos.des;
  return rolarD20(des === null ? 0 : modificador(des), 'normal', sorteio).total;
}
