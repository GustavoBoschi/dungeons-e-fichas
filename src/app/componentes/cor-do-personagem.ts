import { CORES_DAS_ROLAGENS, Personagem } from '../modelos/personagem';
import { corEscolhida } from './icones-habilidades';

/** As cores que a mesa dá a quem não escolheu uma, pela ordem em que as fichas entraram. */
const RESERVA = ['vermelho', 'azul', 'verde', 'dourado', 'roxo', 'turquesa', 'laranja', 'rosa'];

/**
 * A cor do personagem na mesa: a que o jogador escolheu para o chat de rolagens; sem escolha, uma da paleta pela
 * posição dele na mesa (`indice`), para cada um ter a sua.
 */
export function corDoPersonagem(p: Personagem, indice: number): string {
  if (p.corRolagens) return corEscolhida(p.corRolagens, '--destaque');
  const cor = CORES_DAS_ROLAGENS.find(
    (c) => c.id === RESERVA[Math.max(0, indice) % RESERVA.length],
  );
  return corEscolhida(cor?.id ?? 'vermelho', '--destaque');
}
