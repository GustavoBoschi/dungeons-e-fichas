export type Atributo = 'for' | 'des' | 'con' | 'int' | 'sab' | 'car';

export interface InfoAtributo {
  id: Atributo;
  nome: string;
  abrev: string;
}

export const ATRIBUTOS: readonly InfoAtributo[] = [
  { id: 'for', nome: 'Força', abrev: 'For' },
  { id: 'des', nome: 'Destreza', abrev: 'Des' },
  { id: 'con', nome: 'Constituição', abrev: 'Con' },
  { id: 'int', nome: 'Inteligência', abrev: 'Int' },
  { id: 'sab', nome: 'Sabedoria', abrev: 'Sab' },
  { id: 'car', nome: 'Carisma', abrev: 'Car' },
];

export type PericiaId =
  | 'acrobacia'
  | 'arcanismo'
  | 'atletismo'
  | 'atuacao'
  | 'blefar'
  | 'furtividade'
  | 'historia'
  | 'intimidacao'
  | 'intuicao'
  | 'investigacao'
  | 'lidarComAnimais'
  | 'medicina'
  | 'natureza'
  | 'percepcao'
  | 'persuasao'
  | 'prestidigitacao'
  | 'religiao'
  | 'sobrevivencia';

export interface InfoPericia {
  id: PericiaId;
  nome: string;
  atributo: Atributo;
}

/** Nomes da tradução da ficha oficial em português, na ordem alfabética dela. */
export const PERICIAS: readonly InfoPericia[] = [
  { id: 'acrobacia', nome: 'Acrobacia', atributo: 'des' },
  { id: 'arcanismo', nome: 'Arcanismo', atributo: 'int' },
  { id: 'atletismo', nome: 'Atletismo', atributo: 'for' },
  { id: 'atuacao', nome: 'Atuação', atributo: 'car' },
  { id: 'blefar', nome: 'Blefar', atributo: 'car' },
  { id: 'furtividade', nome: 'Furtividade', atributo: 'des' },
  { id: 'historia', nome: 'História', atributo: 'int' },
  { id: 'intimidacao', nome: 'Intimidação', atributo: 'car' },
  { id: 'intuicao', nome: 'Intuição', atributo: 'sab' },
  { id: 'investigacao', nome: 'Investigação', atributo: 'int' },
  { id: 'lidarComAnimais', nome: 'Lidar com Animais', atributo: 'sab' },
  { id: 'medicina', nome: 'Medicina', atributo: 'sab' },
  { id: 'natureza', nome: 'Natureza', atributo: 'int' },
  { id: 'percepcao', nome: 'Percepção', atributo: 'sab' },
  { id: 'persuasao', nome: 'Persuasão', atributo: 'car' },
  { id: 'prestidigitacao', nome: 'Prestidigitação', atributo: 'des' },
  { id: 'religiao', nome: 'Religião', atributo: 'int' },
  { id: 'sobrevivencia', nome: 'Sobrevivência', atributo: 'sab' },
];

export function abrevDe(atributo: Atributo): string {
  return ATRIBUTOS.find((a) => a.id === atributo)?.abrev ?? '';
}
