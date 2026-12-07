export interface Vida {
  pvAtual: number | null;
  pvMax: number | null;
  pvTemp: number | null;
}

export type EstadoDaVida = 'vazio' | 'cheio' | 'ferido' | 'critico' | 'caido';

function valido(n: number | null | undefined): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/** PV atual vazio conta como cheio: o jogador só preencheu o máximo. */
function atualDe(v: Vida): number {
  return valido(v.pvAtual) ? v.pvAtual : valido(v.pvMax) ? v.pvMax : 0;
}

/** O dano sai primeiro dos PV temporários; o PV atual não fica abaixo de 0. */
export function aplicarDano(v: Vida, quantidade: number): void {
  if (!(quantidade > 0)) return;
  const temp = valido(v.pvTemp) ? Math.max(0, v.pvTemp) : 0;
  const absorvido = Math.min(temp, quantidade);
  v.pvTemp = temp - absorvido > 0 ? temp - absorvido : null;
  v.pvAtual = Math.max(0, atualDe(v) - (quantidade - absorvido));
}

/** A cura não passa do PV máximo (sem máximo informado, não há limite). */
export function aplicarCura(v: Vida, quantidade: number): void {
  if (!(quantidade > 0)) return;
  const novo = (valido(v.pvAtual) ? Math.max(0, v.pvAtual) : 0) + quantidade;
  v.pvAtual = valido(v.pvMax) ? Math.min(v.pvMax, novo) : novo;
}

function limitar(n: number): number {
  return Math.min(100, Math.max(0, n));
}

export function porcentagemDaVida(v: Vida): number {
  if (!valido(v.pvMax) || v.pvMax <= 0) return 0;
  return limitar((atualDe(v) / v.pvMax) * 100);
}

/** Largura da faixa dos temporários, que fica depois da vida atual e não passa do fim da barra. */
export function porcentagemTemporaria(v: Vida): number {
  if (!valido(v.pvMax) || v.pvMax <= 0 || !valido(v.pvTemp) || v.pvTemp <= 0) return 0;
  return Math.min(limitar((v.pvTemp / v.pvMax) * 100), 100 - porcentagemDaVida(v));
}

/** Os PV temporários como uma fração do máximo (para a barrinha de cima do medidor), até 100%. */
export function porcentagemDosTemporarios(v: Vida): number {
  if (!valido(v.pvMax) || v.pvMax <= 0 || !valido(v.pvTemp) || v.pvTemp <= 0) return 0;
  return limitar((v.pvTemp / v.pvMax) * 100);
}

/**
 * O medidor da vida, como nos jogos: a escala é o máximo ou, se os temporários passarem dele, a vida mais os
 * temporários. A vida é a faixa cheia; os temporários vêm logo depois, e o dano os gasta primeiro.
 */
export function medidorDaVida(v: Vida): { vida: number; temporarios: number } {
  if (!valido(v.pvMax) || v.pvMax <= 0) return { vida: 0, temporarios: 0 };
  const atual = Math.max(0, atualDe(v));
  const temp = valido(v.pvTemp) ? Math.max(0, v.pvTemp) : 0;
  const escala = Math.max(v.pvMax, atual + temp);
  return { vida: limitar((atual / escala) * 100), temporarios: limitar((temp / escala) * 100) };
}

export function estadoDaVida(v: Vida): EstadoDaVida {
  if (!valido(v.pvMax) || v.pvMax <= 0) return 'vazio';
  if (atualDe(v) <= 0) return 'caido';
  const pct = porcentagemDaVida(v);
  if (pct > 50) return 'cheio';
  if (pct > 25) return 'ferido';
  return 'critico';
}

/** "24/32 +5": a vida atual, o máximo e os temporários, como a mesa mostra; sem vida nenhuma, ''. */
export function textoDaVida(v: Vida): string {
  const atual = valido(v.pvAtual) ? v.pvAtual : valido(v.pvMax) ? v.pvMax : null;
  if (atual === null) return '';
  const max = valido(v.pvMax) && v.pvMax > 0 ? '/' + v.pvMax : '';
  const temp = valido(v.pvTemp) && v.pvTemp > 0 ? ' +' + v.pvTemp : '';
  return `${atual}${max}${temp}`;
}
