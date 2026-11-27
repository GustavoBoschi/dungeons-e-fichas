/** Armaduras do livro básico (D&D 5e) e como cada tipo soma a Destreza na CA. */
export type TipoDeArmadura = 'leve' | 'media' | 'pesada';

export interface Armadura {
  id: string;
  nome: string;
  base: number;
  tipo: TipoDeArmadura;
}

export const ARMADURAS: readonly Armadura[] = [
  { id: 'acolchoada', nome: 'Acolchoada', base: 11, tipo: 'leve' },
  { id: 'couro', nome: 'Couro', base: 11, tipo: 'leve' },
  { id: 'couro-batido', nome: 'Couro batido', base: 12, tipo: 'leve' },
  { id: 'peles', nome: 'Gibão de peles', base: 12, tipo: 'media' },
  { id: 'camisao', nome: 'Camisão de malha', base: 13, tipo: 'media' },
  { id: 'brunea', nome: 'Brunea', base: 14, tipo: 'media' },
  { id: 'peitoral', nome: 'Peitoral', base: 14, tipo: 'media' },
  { id: 'meia', nome: 'Meia-armadura', base: 15, tipo: 'media' },
  { id: 'aneis', nome: 'Cota de anéis', base: 14, tipo: 'pesada' },
  { id: 'malha', nome: 'Cota de malha', base: 16, tipo: 'pesada' },
  { id: 'talas', nome: 'Cota de talas', base: 17, tipo: 'pesada' },
  { id: 'placas', nome: 'Placas', base: 18, tipo: 'pesada' },
];

/** Quanto o escudo soma na CA. */
export const BONUS_DO_ESCUDO = 2;

export const NOMES_DOS_TIPOS: Record<TipoDeArmadura, string> = {
  leve: 'Leves (+ Destreza)',
  media: 'Médias (+ Destreza, até 2)',
  pesada: 'Pesadas (sem Destreza)',
};

export function armaduraPorId(id: string): Armadura | undefined {
  return ARMADURAS.find((a) => a.id === id);
}

/** CA que a armadura dá com aquele modificador de Destreza; sem armadura, 10 + Destreza. */
export function caDaArmadura(id: string, modDestreza: number): number {
  const a = armaduraPorId(id);
  if (!a) return 10 + modDestreza;
  if (a.tipo === 'leve') return a.base + modDestreza;
  if (a.tipo === 'media') return a.base + Math.min(2, modDestreza);
  return a.base;
}
