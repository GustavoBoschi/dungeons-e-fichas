/** Lugar e tamanho de uma janela que flutua na página (px, a partir do canto de cima à esquerda). */
export interface Caixa {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Tamanho {
  largura: number;
  altura: number;
}

/** De onde se puxa para mudar o tamanho: combinação de n, s, e, w (como `cursor: nwse-resize`). */
export type Borda = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const entre = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));

/** Põe a janela inteira dentro da tela, sem ficar menor que `minimo` nem maior que a tela. */
export function prenderNaTela(c: Caixa, tela: Tamanho, minimo: Tamanho): Caixa {
  const largura = Math.round(entre(c.largura, minimo.largura, tela.largura));
  const altura = Math.round(entre(c.altura, minimo.altura, tela.altura));
  return {
    x: Math.round(entre(c.x, 0, tela.largura - largura)),
    y: Math.round(entre(c.y, 0, tela.altura - altura)),
    largura,
    altura,
  };
}

/**
 * A caixa depois de puxar a `borda` por (dx, dy) a partir de `inicio`. Puxando pela esquerda ou pelo alto, o lado
 * oposto fica parado; o tamanho nunca passa do mínimo (aí a borda para de andar).
 */
export function redimensionar(
  inicio: Caixa,
  borda: Borda,
  dx: number,
  dy: number,
  tela: Tamanho,
  minimo: Tamanho,
): Caixa {
  let { x, y, largura, altura } = inicio;
  if (borda.includes('e')) largura = entre(inicio.largura + dx, minimo.largura, tela.largura - x);
  if (borda.includes('s')) altura = entre(inicio.altura + dy, minimo.altura, tela.altura - y);
  if (borda.includes('w')) {
    const direita = inicio.x + inicio.largura;
    x = entre(inicio.x + dx, 0, direita - minimo.largura);
    largura = direita - x;
  }
  if (borda.includes('n')) {
    const baixo = inicio.y + inicio.altura;
    y = entre(inicio.y + dy, 0, baixo - minimo.altura);
    altura = baixo - y;
  }
  return {
    x: Math.round(x),
    y: Math.round(y),
    largura: Math.round(largura),
    altura: Math.round(altura),
  };
}
