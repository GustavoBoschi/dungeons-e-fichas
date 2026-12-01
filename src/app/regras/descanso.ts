import { Personagem } from '../modelos/personagem';

/** Recupera as habilidades de descanso curto; devolve os nomes das que voltaram. */
export function descansoCurto(p: Personagem): string[] {
  const recuperadas: string[] = [];
  for (const h of p.habilidades) {
    if (h.recarga === 'curto' && h.usosGastos > 0) {
      h.usosGastos = 0;
      recuperadas.push(h.nome || 'Sem nome');
    }
  }
  return recuperadas;
}

/**
 * PV ao máximo, espaços de magia e usos de habilidades (curto e longo) de volta, testes contra a morte zerados e a
 * concentração encerrada.
 */
export function descansoLongo(p: Personagem): void {
  for (const h of p.habilidades) {
    if (h.recarga === 'curto' || h.recarga === 'longo') h.usosGastos = 0;
  }
  for (const e of p.magias.espacos) e.usados = 0;
  p.magias.concentrando = '';
  if (typeof p.pvMax === 'number') p.pvAtual = p.pvMax;
  p.pvTemp = null;
  p.morte = { sucessos: 0, fracassos: 0 };
}
