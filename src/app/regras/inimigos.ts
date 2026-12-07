import { Inimigo } from '../modelos/inimigo';
import { novoId } from '../modelos/personagem';

/** O ND como número ("1/4" → 0.25); fora do formato, null. */
export function valorDoNd(nd: string): number | null {
  const t = nd.trim();
  const fracao = /^1\/(2|4|8)$/.exec(t);
  if (fracao) return 1 / Number(fracao[1]);
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n <= 30 ? n : null;
}

/** Bônus de proficiência pelo ND (tabela do livro): +2 até ND 4, +1 a cada 4 ND, até +9 no ND 29–30. */
export function bonusDoNd(nd: string): number {
  const v = valorDoNd(nd) ?? 0;
  if (v < 5) return 2;
  return Math.min(9, 2 + Math.ceil((v - 4) / 4));
}

const XP_POR_ND: Record<string, number> = {
  '0': 10,
  '1/8': 25,
  '1/4': 50,
  '1/2': 100,
  '1': 200,
  '2': 450,
  '3': 700,
  '4': 1100,
  '5': 1800,
  '6': 2300,
  '7': 2900,
  '8': 3900,
  '9': 5000,
  '10': 5900,
  '11': 7200,
  '12': 8400,
  '13': 10000,
  '14': 11500,
  '15': 13000,
  '16': 15000,
  '17': 18000,
  '18': 20000,
  '19': 22000,
  '20': 25000,
  '21': 33000,
  '22': 41000,
  '23': 50000,
  '24': 62000,
  '25': 75000,
  '26': 90000,
  '27': 105000,
  '28': 120000,
  '29': 135000,
  '30': 155000,
};

/** XP do inimigo pelo ND; fora da tabela, null. */
export function xpDoNd(nd: string): number | null {
  return XP_POR_ND[nd.trim()] ?? null;
}

/**
 * Uma cópia do inimigo para o mesmo encontro ("Goblin" → "Goblin 2", "Goblin 3"...), com a vida cheia e ids novos.
 * `nomes`: os nomes que já existem na mesa, para não repetir.
 */
export function duplicarInimigo(original: Inimigo, nomes: readonly string[]): Inimigo {
  const base = original.nome.replace(/\s+\d+$/, '').trim() || 'Inimigo';
  const usados = new Set(nomes.map((n) => n.trim().toLowerCase()));
  let n = 2;
  while (usados.has(`${base} ${n}`.toLowerCase())) n++;
  const agora = Date.now();
  return {
    ...structuredClone(original),
    id: novoId(),
    criadoEm: agora,
    atualizadoEm: agora,
    nome: `${base} ${n}`,
    pvAtual: original.pvMax,
    acoes: original.acoes.map((a) => ({ ...a, id: novoId() })),
  };
}

/** A vida depois de dano (positivo) ou cura (negativo), entre 0 e o máximo (sem máximo, não passa de 0 para baixo). */
export function mudarVida(i: Pick<Inimigo, 'pvAtual' | 'pvMax'>, dano: number): number {
  const atual = i.pvAtual ?? i.pvMax ?? 0;
  const nova = Math.max(0, atual - dano);
  return i.pvMax !== null ? Math.min(i.pvMax, nova) : nova;
}

/**
 * Separa a percepção passiva do resto dos sentidos ("visão no escuro 18 m, Percepção passiva 9" vira 9 e "visão no
 * escuro 18 m"), para o combate mostrá-la como número. Sem ela no texto, `passiva` é null e o texto fica como está.
 */
export function sentidosDoInimigo(sentidos: string): { passiva: number | null; resto: string } {
  const achado = /percep[cç][aã]o\s+passiva\s*:?\s*(\d+)/i.exec(sentidos);
  if (!achado) return { passiva: null, resto: sentidos.trim() };
  const resto = (sentidos.slice(0, achado.index) + sentidos.slice(achado.index + achado[0].length))
    .replace(/\s*[,;]\s*[,;]\s*/g, ', ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '');
  return { passiva: Number(achado[1]), resto };
}
