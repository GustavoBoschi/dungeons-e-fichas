import { Component, computed, input } from '@angular/core';

/**
 * Dados em 2D, portados do IconeD20.jsx do Overlay Dinâmico de Lives (mesma geometria, viewBox `26 22 68 76`).
 * Cada face é um polígono: o estilo (`.dado-icone` em `_base.scss`) pinta todas com `currentColor` e varia a
 * opacidade por face para dar volume (`:nth-child`, então a ordem das faces é contrato). d10 e d12 trazem o
 * brilho de cada face (`brilho`), que vale mais que o `:nth-child`, como no overlay.
 */
interface Face {
  pontos: string;
  brilho?: number;
}

const faces = (...lista: (string | [string, number])[]): readonly Face[] =>
  lista.map((f) => (typeof f === 'string' ? { pontos: f } : { pontos: f[0], brilho: f[1] }));

const FACES = {
  d20: faces(
    '60,40 78,71 42,71', // central (o total da rolagem fica em cima dela)
    '60,26 89,43 60,40', // topo direita
    '60,26 31,43 60,40', // topo esquerda
    '89,43 78,71 60,40', // direita (cima)
    '31,43 42,71 60,40', // esquerda (cima)
    '89,43 89,77 78,71', // direita
    '31,43 31,77 42,71', // esquerda
    '78,71 89,77 60,94', // baixo direita
    '42,71 31,77 60,94', // baixo esquerda
    '42,71 78,71 60,94', // baixo
  ),
  // d4, d6 e d8 de frente: só a silhueta e poucas arestas (o ícone é pequeno).
  d4: faces('60,24 28,88 60,66', '60,24 92,88 60,66', '28,88 92,88 60,66'),
  d6: faces('30,42 60,24 90,42 60,60', '30,42 60,60 60,96 30,78', '90,42 90,78 60,96 60,60'),
  d8: faces('60,24 30,78 90,78', '60,24 30,42 30,78', '60,24 90,42 90,78', '30,78 60,96 90,78'),
  // d4 e d6 para o total do chat: uma face grande de frente (onde o número cabe sem aresta por cima) e as outras
  // em perspectiva, estreitas. A face da frente vem primeiro (a mais clara, pelo :nth-child).
  'd4-frente': faces(['56,28 28,84 84,84', 0.5], ['56,28 84,84 92,72', 0.16]),
  'd6-frente': faces(
    ['32,42 78,42 78,88 32,88', 0.5],
    ['32,42 44,30 90,30 78,42', 0.3],
    ['78,42 90,30 90,76 78,88', 0.16],
  ),
  // d10 e d12: o sólido de verdade visto de frente para uma face (uma pipa e um pentágono), projetado.
  d10: faces(
    ['60,28 93,52.5 93,67.5 80.4,67.6', 0.29],
    ['60,28 39.6,67.6 27,67.5 27,52.5', 0.72],
    ['60,92 93,67.5 80.4,67.6 60,76.8', 0.12],
    ['60,92 60,76.8 39.6,67.6 27,67.5', 0.12],
    ['60,28 80.4,67.6 60,76.8 39.6,67.6', 0.58],
  ),
  d12: faces(
    ['93,70.7 80.4,88.1 72.6,77.3 80.4,53.4 93,49.3', 0.3],
    ['39.6,88.1 47.4,77.3 72.6,77.3 80.4,88.1 60,94.7', 0.3],
    ['60,25.3 60,38.6 39.6,53.4 27,49.3 39.6,31.9', 0.3],
    ['27,70.7 27,49.3 39.6,53.4 47.4,77.3 39.6,88.1', 0.3],
    ['60,25.3 80.4,31.9 93,49.3 80.4,53.4 60,38.6', 0.3],
    ['60,38.6 80.4,53.4 72.6,77.3 47.4,77.3 39.6,53.4', 0.3],
  ),
} as const;

export type TipoIconeDado = keyof typeof FACES;

/** O ícone para um dado de `faces` lados (d100 usa o d10; tamanhos sem desenho, o d6). */
export function iconeDoDado(faces: number | null): TipoIconeDado {
  if (faces === 100) return 'd10';
  const tipo = `d${faces}`;
  return tipo in FACES ? (tipo as TipoIconeDado) : 'd6';
}

/** `<svg appIconeDado>` (d20) ou `<svg appIconeDado="d8">`. A cor vem de `color` (currentColor). */
@Component({
  selector: 'svg[appIconeDado]',
  host: {
    class: 'dado-icone',
    '[attr.viewBox]': "'26 22 68 76'",
    '[attr.data-dado]': 'tipo()',
    'aria-hidden': 'true',
  },
  template: `@for (f of faces(); track $index) {
    <svg:polygon
      class="dado-icone-face"
      [attr.points]="f.pontos"
      [style.fill-opacity]="f.brilho ?? null"
    />
  }`,
})
export class IconeDado {
  readonly appIconeDado = input<TipoIconeDado | ''>('');
  protected readonly tipo = computed<TipoIconeDado>(() => this.appIconeDado() || 'd20');
  protected readonly faces = computed(() => FACES[this.tipo()]);
}
