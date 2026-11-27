import { EspacoMagia, Magia } from '../modelos/personagem';

export const ROMANOS: readonly string[] = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
];

export const ESCOLAS: readonly string[] = [
  'Abjuração',
  'Adivinhação',
  'Conjuração',
  'Encantamento',
  'Evocação',
  'Ilusão',
  'Necromancia',
  'Transmutação',
];

/** Limite de espaços desenhados por nível. */
export const MAX_ESPACOS = 9;

export function totalDe(e: EspacoMagia | undefined): number {
  const total = e?.total;
  return typeof total === 'number' && Number.isFinite(total)
    ? Math.min(MAX_ESPACOS, Math.max(0, Math.floor(total)))
    : 0;
}

export function livresDe(e: EspacoMagia | undefined): number {
  if (!e) return 0;
  const total = totalDe(e);
  return total - Math.min(Math.max(0, e.usados), total);
}

/** Níveis em que a magia pode ser conjurada: do nível dela para cima, só os que têm espaços. */
export function niveisParaConjurar(
  espacos: readonly EspacoMagia[],
  nivelDaMagia: number,
): number[] {
  const niveis: number[] = [];
  for (let n = Math.max(1, nivelDaMagia); n <= 9; n++) {
    if (totalDe(espacos[n - 1]) > 0) niveis.push(n);
  }
  return niveis;
}

/** Gasta um espaço do nível; devolve false se não houver espaço livre. */
export function gastarEspaco(espacos: EspacoMagia[], nivel: number): boolean {
  const e = espacos[nivel - 1];
  if (livresDe(e) === 0) return false;
  e.usados = Math.min(totalDe(e), Math.max(0, e.usados)) + 1;
  return true;
}

/** Truques primeiro, depois por nível e nome. */
export function ordenarMagias(lista: readonly Magia[]): Magia[] {
  return [...lista].sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function nomeDoNivel(nivel: number): string {
  return nivel === 0 ? 'Truques' : `${nivel}º nível`;
}
