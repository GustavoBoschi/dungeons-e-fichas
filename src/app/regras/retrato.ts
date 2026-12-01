import { Personagem } from '../modelos/personagem';

/** A letra do retrato quando não há imagem: a primeira do nome, ou "?". */
export function inicialDoNome(nome: string): string {
  return (nome.trim()[0] ?? '?').toUpperCase();
}

/**
 * A linha abaixo do nome no retrato: "Alto Elfo, Guerreiro de 5º nível". Sem classe, "Alto Elfo, 5º nível"; sem nada,
 * vazio.
 */
export function linhaDoPersonagem(p: Pick<Personagem, 'raca' | 'classe' | 'nivel'>): string {
  const nivel = p.nivel ? `${p.nivel}º nível` : '';
  const classe = p.classe.trim();
  const partes = [p.raca.trim(), classe && nivel ? `${classe} de ${nivel}` : classe || nivel];
  return partes.filter(Boolean).join(', ');
}

/** Raça e classe sem o nível ("Alto Elfo, Mago"), para o cartão da lista, que mostra o nível à parte. */
export function racaEClasse(p: Pick<Personagem, 'raca' | 'classe'>): string {
  return [p.raca.trim(), p.classe.trim()].filter(Boolean).join(', ');
}

/** Quanto da vida resta, de 0 a 100, para a barrinha do cartão; sem PV máximo, null. */
export function porcentagemDaVida(p: Pick<Personagem, 'pvAtual' | 'pvMax'>): number | null {
  if (!p.pvMax) return null;
  const atual = p.pvAtual ?? p.pvMax;
  return Math.max(0, Math.min(100, (atual / p.pvMax) * 100));
}
