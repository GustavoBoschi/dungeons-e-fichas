/**
 * O recorte quadrado de uma imagem (o retrato): a imagem cobre sempre o quadro inteiro, e a pessoa a arrasta e
 * aproxima. Tudo em px do quadro na tela; `x` e `y` são onde fica o canto de cima à esquerda da imagem (zero ou
 * negativos, porque ela é maior que o quadro).
 */
export interface Recorte {
  x: number;
  y: number;
  /** 1 = a imagem só cobre o quadro; até `ZOOM_MAXIMO`. */
  zoom: number;
}

export const ZOOM_MAXIMO = 4;

/** O tamanho da imagem na tela para cobrir um quadro de `lado` px, com o zoom. */
export function tamanhoNaTela(
  largura: number,
  altura: number,
  lado: number,
  zoom: number,
): { largura: number; altura: number } {
  const escala = Math.max(lado / largura, lado / altura) * zoom;
  return { largura: largura * escala, altura: altura * escala };
}

/** O recorte inicial: sem zoom e com a imagem no meio. */
export function recorteInicial(largura: number, altura: number, lado: number): Recorte {
  const t = tamanhoNaTela(largura, altura, lado, 1);
  return { x: (lado - t.largura) / 2, y: (lado - t.altura) / 2, zoom: 1 };
}

/** Prende o recorte para a imagem não deixar buraco no quadro. */
export function limitarRecorte(r: Recorte, largura: number, altura: number, lado: number): Recorte {
  const zoom = Math.min(ZOOM_MAXIMO, Math.max(1, r.zoom));
  const t = tamanhoNaTela(largura, altura, lado, zoom);
  return {
    zoom,
    x: Math.min(0, Math.max(lado - t.largura, r.x)),
    y: Math.min(0, Math.max(lado - t.altura, r.y)),
  };
}

/** Muda o zoom mantendo parado o ponto (px no quadro) que está em `centro` (o meio, ou onde está o mouse). */
export function aproximar(
  r: Recorte,
  zoom: number,
  centro: { x: number; y: number },
  largura: number,
  altura: number,
  lado: number,
): Recorte {
  const antes = tamanhoNaTela(largura, altura, lado, r.zoom);
  const depois = tamanhoNaTela(largura, altura, lado, Math.min(ZOOM_MAXIMO, Math.max(1, zoom)));
  const fator = depois.largura / antes.largura;
  return limitarRecorte(
    { zoom, x: centro.x - (centro.x - r.x) * fator, y: centro.y - (centro.y - r.y) * fator },
    largura,
    altura,
    lado,
  );
}
