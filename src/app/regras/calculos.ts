import { Ataque, Personagem } from '../modelos/personagem';
import { BONUS_DO_ESCUDO, caDaArmadura } from './armaduras';
import { Atributo, PERICIAS, PericiaId } from './atributos';

function n(valor: number | null | undefined): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

export function modificador(valor: number | null | undefined): number {
  return Math.floor((n(valor) - 10) / 2);
}

/** +2 nos níveis 1–4, +3 nos 5–8, até +6 nos 17–20. */
export function proficienciaPorNivel(nivel: number | null | undefined): number {
  const nivelValido = Math.min(20, Math.max(1, Math.floor(n(nivel) || 1)));
  return 2 + Math.floor((nivelValido - 1) / 4);
}

export function bonusProficiencia(p: Personagem): number {
  return proficienciaPorNivel(p.nivel) + n(p.ajusteProficiencia);
}

export function modDe(p: Personagem, atributo: Atributo): number {
  return modificador(p.atributos[atributo]);
}

/** Bônus de um teste de atributo puro (sem perícia), com a meia proficiência se houver. */
export function testeDeAtributo(p: Personagem, atributo: Atributo): number {
  const meia = p.meiaProficiencia ? Math.floor(bonusProficiencia(p) / 2) : 0;
  return modDe(p, atributo) + meia;
}

export function salvaguarda(p: Personagem, atributo: Atributo): number {
  const s = p.salvaguardas[atributo];
  return modDe(p, atributo) + (s.proficiente ? bonusProficiencia(p) : 0) + n(s.ajuste);
}

export function pericia(p: Personagem, id: PericiaId): number {
  const info = PERICIAS.find((x) => x.id === id);
  if (!info) return 0;
  const estado = p.pericias[id];
  const pb = bonusProficiencia(p);
  let prof = 0;
  if (estado.nivel === 2) prof = pb * 2;
  else if (estado.nivel === 1) prof = pb;
  else if (p.meiaProficiencia) prof = Math.floor(pb / 2);
  return modDe(p, info.atributo) + prof + n(estado.ajuste);
}

export function percepcaoPassiva(p: Personagem): number {
  return 10 + pericia(p, 'percepcao') + n(p.ajustePassiva);
}

export function iniciativa(p: Personagem): number {
  return testeDeAtributo(p, 'des') + n(p.ajusteIniciativa);
}

export function modDoAtaque(p: Personagem, ataque: Ataque): number {
  return ataque.atributo === 'nenhum' ? 0 : modDe(p, ataque.atributo);
}

export function bonusDeAtaque(p: Personagem, ataque: Ataque): number {
  return (
    modDoAtaque(p, ataque) + (ataque.proficiente ? bonusProficiencia(p) : 0) + n(ataque.bonusAjuste)
  );
}

/** Expressão completa do dano (dados + modificador), ou vazio sem dados informados. */
export function expressaoDeDano(p: Personagem, ataque: Ataque): string {
  const dados = ataque.dano.trim();
  if (!dados) return '';
  const mod = ataque.danoComMod ? modDoAtaque(p, ataque) : 0;
  // Hífen comum aqui: é uma expressão para rolar, não texto de tela.
  return mod === 0 ? dados : `${dados}${mod > 0 ? '+' : '-'}${Math.abs(mod)}`;
}

/**
 * CA pela armadura vestida (sem armadura: 10 + Destreza). Classes com outra regra (como a Defesa sem Armadura)
 * escrevem a CA base à mão, que vale no lugar desta.
 */
export function caPadrao(p: Personagem): number {
  return caDaArmadura(p.armadura, modDe(p, 'des'));
}

/** A CA antes do escudo e dos efeitos: a escrita à mão ou a da armadura. */
export function caBase(p: Personagem): number {
  return p.ca ?? caPadrao(p);
}

/** A CA que vale: a escrita na ficha ou, sem ela, o padrão. */
export function caDoPersonagem(p: Personagem): number {
  return caBase(p) + (p.escudo ? BONUS_DO_ESCUDO : 0) + n(p.caEfeitos);
}

export function cdDeMagia(p: Personagem): number | null {
  if (!p.magias.habilidade) return null;
  return 8 + bonusProficiencia(p) + modDe(p, p.magias.habilidade) + n(p.magias.ajusteCd);
}

export function ataqueDeMagia(p: Personagem): number | null {
  if (!p.magias.habilidade) return null;
  return bonusProficiencia(p) + modDe(p, p.magias.habilidade) + n(p.magias.ajusteAtaque);
}

/** Bônus com sinal, para a tela: o menos é o sinal tipográfico (−), da largura e da altura do +. */
export function formatarBonus(valor: number): string {
  return valor >= 0 ? `+${valor}` : `−${Math.abs(valor)}`;
}
