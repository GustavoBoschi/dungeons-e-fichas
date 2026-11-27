import { effect, Injectable, signal } from '@angular/core';
import { gravarLocal, lerLocal } from './armazenamento';

export type Tema =
  | 'escuro'
  | 'claro'
  | 'preto-branco'
  | 'baldurs-gate'
  | 'paladino-infernal'
  | 'prodigio-magico'
  | 'lagarto-curioso'
  | 'inseto-oculto';

/** As guias do seletor de temas. */
export type GrupoDeTema = 'padroes' | 'ancestralidade';

export const GRUPOS_DE_TEMA: readonly { id: GrupoDeTema; nome: string }[] = [
  { id: 'padroes', nome: 'Padrões' },
  { id: 'ancestralidade', nome: 'Ancestralidade' },
];

/**
 * Os temas de `_tema.scss`; `amostra` são o fundo e os destaques, para o seletor. A lista também está no script de
 * index.html.
 */
export const TEMAS: readonly { id: Tema; nome: string; grupo: GrupoDeTema; amostra: string[] }[] = [
  { id: 'escuro', nome: 'Preto e vermelho', grupo: 'padroes', amostra: ['#18181c', '#e0242e'] },
  { id: 'claro', nome: 'Claro', grupo: 'padroes', amostra: ['#cbc3b0', '#9a7518'] },
  { id: 'preto-branco', nome: 'Preto e branco', grupo: 'padroes', amostra: ['#0a0a0a', '#f5f5f5'] },
  {
    id: 'baldurs-gate',
    nome: "Baldur's Gate",
    grupo: 'padroes',
    amostra: ['#1c1713', '#c9a45a', '#8e6d3a'],
  },
  {
    id: 'paladino-infernal',
    nome: 'Paladino Infernal',
    grupo: 'ancestralidade',
    amostra: ['#3f424a', '#cc2630', '#d4a933'],
  },
  {
    id: 'prodigio-magico',
    nome: 'Prodígio Mágico',
    grupo: 'ancestralidade',
    amostra: ['#261a12', '#2f6fd6', '#7cc8f2'],
  },
  {
    id: 'lagarto-curioso',
    nome: 'Lagarto Curioso',
    grupo: 'ancestralidade',
    amostra: ['#191414', '#e2384a', '#f0c02c'],
  },
  {
    id: 'inseto-oculto',
    nome: 'Inseto Oculto',
    grupo: 'ancestralidade',
    amostra: ['#28251e', '#8d5bd8', '#5cb868'],
  },
];

const CHAVE = 'fichas.tema';

function temaInicial(): Tema {
  const salvo = lerLocal<string>(CHAVE);
  // O Inseto Oculto já se chamou Druida Errante.
  const id = salvo === 'druida-errante' ? 'inseto-oculto' : salvo;
  return TEMAS.find((t) => t.id === id)?.id ?? 'escuro';
}

/** O script em `index.html` aplica o mesmo tema antes do primeiro quadro; este serviço o mantém depois. */
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = signal<Tema>(temaInicial());

  constructor() {
    effect(() => {
      document.documentElement.dataset['tema'] = this.tema();
    });
  }

  definir(tema: Tema): void {
    this.tema.set(tema);
    gravarLocal(CHAVE, tema);
  }
}
