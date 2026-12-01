import { EspacoMagia, Magia, Personagem } from '../modelos/personagem';
import { modDe } from './calculos';
import { GrupoDeDados, montarDano, separarDano } from './dados';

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

/** Níveis do personagem em que os truques ganham os dados a mais. */
export const PATAMARES_DOS_TRUQUES: readonly number[] = [5, 11, 17];

/**
 * Quantas vezes os dados a mais entram: um por nível de espaço acima do da magia; nos truques, um por patamar
 * de nível do personagem alcançado.
 */
export function vezesDoAumento(p: Personagem, mg: Magia, nivelDoEspaco = mg.nivel): number {
  if (mg.nivel === 0) {
    const nivel = p.nivel ?? 1;
    return PATAMARES_DOS_TRUQUES.filter((x) => nivel >= x).length;
  }
  return Math.max(0, nivelDoEspaco - mg.nivel);
}

/**
 * A expressão do dano (ou da cura) da magia conjurada com um espaço do nível dado: os dados dela, os dados a mais
 * já somados (`8d6` com `1d6` por nível, no 5º, vira `10d6`) e o modificador de conjuração, se ela o soma.
 * Vazia sem dados.
 */
export function danoDaMagia(p: Personagem, mg: Magia, nivelDoEspaco = mg.nivel): string {
  const base = separarDano(mg.dano);
  if (base.grupos.length === 0) return '';
  const grupos: GrupoDeDados[] = base.grupos.map((g) => ({ ...g }));
  let fixo = base.fixo;
  const vezes = vezesDoAumento(p, mg, nivelDoEspaco);
  if (vezes > 0) {
    const extra = separarDano(mg.danoPorNivel);
    fixo += extra.fixo * vezes;
    for (const g of extra.grupos) {
      const igual = grupos.find((x) => x.faces === g.faces);
      if (igual) igual.quantidade += g.quantidade * vezes;
      else grupos.push({ quantidade: g.quantidade * vezes, faces: g.faces });
    }
  }
  if (mg.somarMod && p.magias.habilidade) fixo += modDe(p, p.magias.habilidade);
  return montarDano(grupos, fixo);
}

/** De onde vem o limite de magias preparadas: escrito à mão ('') ou uma das regras das classes do livro. */
export type RegraDePreparadas = '' | 'nivel-mod' | 'meio-nivel-mod';

export const REGRAS_DE_PREPARADAS: readonly { id: RegraDePreparadas; nome: string }[] = [
  { id: '', nome: 'Número escrito' },
  { id: 'nivel-mod', nome: 'Nível + modificador' },
  { id: 'meio-nivel-mod', nome: 'Metade do nível + modificador' },
];

/** Quantas magias o personagem pode preparar; null = sem limite. As regras têm mínimo 1, como no livro. */
export function preparadasMaximas(p: Personagem): number | null {
  const m = p.magias;
  const nivel = Math.max(1, p.nivel ?? 1);
  const mod = m.habilidade ? modDe(p, m.habilidade) : 0;
  switch (m.preparadasRegra as RegraDePreparadas) {
    case 'nivel-mod':
      return Math.max(1, nivel + mod);
    case 'meio-nivel-mod':
      return Math.max(1, Math.floor(nivel / 2) + mod);
    default:
      return m.preparadasMax && m.preparadasMax > 0 ? Math.floor(m.preparadasMax) : null;
  }
}

/** Magias preparadas, sem contar os truques (que estão sempre à mão). */
export function contarPreparadas(lista: readonly Magia[]): number {
  return lista.filter((mg) => mg.nivel > 0 && mg.preparada).length;
}
