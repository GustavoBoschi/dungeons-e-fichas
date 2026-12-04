export interface GradeDeCameras {
  colunas: number;
  /** Tamanho de cada quadro, em px. */
  largura: number;
  altura: number;
}

/**
 * A grade que deixa as câmeras maiores numa área (como o Discord faz ao mudar o tamanho da janela): tenta de 1 a `n`
 * colunas e fica com a que dá o maior quadro na `proporcao` (largura/altura) sem passar da área. `espaco` é o vão
 * entre os quadros, em px.
 */
export function melhorGrade(
  n: number,
  largura: number,
  altura: number,
  proporcao = 4 / 3,
  espaco = 8,
): GradeDeCameras {
  const quantos = Math.max(1, n);
  let melhor: GradeDeCameras = { colunas: 1, largura: 0, altura: 0 };
  for (let colunas = 1; colunas <= quantos; colunas++) {
    const linhas = Math.ceil(quantos / colunas);
    const larguraMax = (largura - (colunas - 1) * espaco) / colunas;
    const alturaMax = (altura - (linhas - 1) * espaco) / linhas;
    if (larguraMax <= 0 || alturaMax <= 0) continue;
    const w = Math.min(larguraMax, alturaMax * proporcao);
    if (w > melhor.largura) melhor = { colunas, largura: w, altura: w / proporcao };
  }
  return {
    colunas: melhor.colunas,
    largura: Math.floor(melhor.largura),
    altura: Math.floor(melhor.altura),
  };
}
