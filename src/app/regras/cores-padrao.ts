/**
 * Cor padrão de cada magia (pela escola) e de cada habilidade do catálogo (pela classe ou raça), para a ficha não ficar
 * toda de uma cor só. Os valores são ids de CORES_DAS_ROLAGENS, cujos tons cada tema ajusta; a cor escolhida no editor
 * vale no lugar desta.
 */
export const COR_DA_ESCOLA: Readonly<Record<string, string>> = {
  Abjuração: 'azul',
  Adivinhação: 'dourado',
  Conjuração: 'laranja',
  Encantamento: 'rosa',
  Evocação: 'vermelho',
  Ilusão: 'roxo',
  Necromancia: 'cinza',
  Transmutação: 'verde',
};

/** Classes e raças do livro, e os dois grupos de fora delas (talentos e antecedentes). */
export const COR_DO_GRUPO: Readonly<Record<string, string>> = {
  Bárbaro: 'vermelho',
  Bardo: 'rosa',
  Bruxo: 'roxo',
  Clérigo: 'dourado',
  Druida: 'verde',
  Feiticeiro: 'laranja',
  Guerreiro: 'cinza',
  Ladino: 'cinza',
  Mago: 'azul',
  Monge: 'laranja',
  Paladino: 'dourado',
  Patrulheiro: 'verde',
  Anão: 'laranja',
  Draconato: 'vermelho',
  Elfo: 'verde',
  Gnomo: 'azul',
  Halfling: 'dourado',
  Humano: 'cinza',
  'Meio-Elfo': 'verde',
  'Meio-Orc': 'cinza',
  Tiefling: 'roxo',
  Talentos: 'azul',
  Antecedentes: 'cinza',
};

/** A cor da magia: a escolhida ou, sem escolha, a da escola; '' = sem escola (vale a cor de destaque do tema). */
export function corDaMagia(cor: string, escola: string): string {
  return cor || COR_DA_ESCOLA[escola] || '';
}

/** A cor padrão de uma habilidade do catálogo: a do primeiro grupo dela (classe, raça, talentos ou antecedentes). */
export function corDoGrupo(grupos: readonly string[]): string {
  return COR_DO_GRUPO[grupos[0]] ?? '';
}
