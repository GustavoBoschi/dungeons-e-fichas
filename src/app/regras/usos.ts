import { Habilidade, Personagem } from '../modelos/personagem';
import { ATRIBUTOS, Atributo } from './atributos';
import { bonusProficiencia, modDe } from './calculos';

/** Mais que isto não cabe no cartão (e nenhuma habilidade do livro passa disso). */
const MAX_USOS = 20;

/**
 * De onde vem o número de usos: escrito à mão ('') ou uma regra das habilidades do livro, como "usos iguais ao
 * seu bônus de proficiência" ou "iguais ao seu modificador de Carisma (mínimo 1)".
 */
export type RegraDeUsos = '' | 'proficiencia' | 'nivel' | 'meio-nivel' | `mod-${Atributo}`;

export const REGRAS_DE_USOS: readonly { id: RegraDeUsos; nome: string }[] = [
  { id: '', nome: 'Número escrito' },
  { id: 'proficiencia', nome: 'Bônus de proficiência' },
  { id: 'nivel', nome: 'Nível' },
  { id: 'meio-nivel', nome: 'Metade do nível' },
  ...ATRIBUTOS.map((a) => ({ id: `mod-${a.id}` as RegraDeUsos, nome: `Modificador de ${a.nome}` })),
];

function limitar(n: number): number {
  return Math.min(MAX_USOS, Math.max(0, Math.floor(n)));
}

/** Quantos usos a habilidade tem agora; null = sem limite de usos. */
export function usosMaximos(p: Personagem, h: Habilidade): number | null {
  const regra = h.usosRegra as RegraDeUsos;
  const nivel = Math.max(1, p.nivel ?? 1);
  switch (regra) {
    case 'proficiencia':
      return limitar(bonusProficiencia(p));
    case 'nivel':
      return limitar(nivel);
    case 'meio-nivel':
      return limitar(Math.max(1, Math.floor(nivel / 2)));
    case '':
      return h.usosMax && h.usosMax > 0 ? limitar(h.usosMax) : null;
    default: {
      // Modificador de atributo, mínimo 1 (como nas habilidades do livro).
      const atributo = regra.slice(4) as Atributo;
      return ATRIBUTOS.some((a) => a.id === atributo)
        ? limitar(Math.max(1, modDe(p, atributo)))
        : null;
    }
  }
}
