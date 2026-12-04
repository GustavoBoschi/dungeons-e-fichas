import { ResultadoD20, ResultadoExpressao } from './dados';

/** Os dados que a mesa 3D sabe desenhar (os outros, como d3 ou d100, só aparecem no chat). */
const FACES_3D = [4, 6, 8, 10, 12, 20] as const;

/** Mais que isto vira uma pilha que cobre a tela e demora a parar: os primeiros rolam, o chat mostra todos. */
export const MAX_DADOS_3D = 15;

/**
 * A notação da biblioteca dos dados 3D com o resultado já decidido: `2d20+1d8@17,4,6` faz os dois d20 caírem em 17 e
 * 4 e o d8 em 6. Os valores seguem a ordem dos dados. O sorteio é sempre o do site (o mesmo que vai para o chat); a
 * física só escolhe como os dados caem. Null quando não há dado para desenhar.
 */
export function notacaoDos3d(r: {
  d20?: ResultadoD20;
  expressao?: ResultadoExpressao;
}): string | null {
  const grupos: string[] = [];
  const valores: number[] = [];
  const juntar = (faces: number, resultados: readonly number[]) => {
    const cabem = resultados.slice(0, MAX_DADOS_3D - valores.length);
    if (!cabem.length) return;
    grupos.push(`${cabem.length}d${faces}`);
    valores.push(...cabem);
  };
  if (r.d20) juntar(20, r.d20.dados);
  for (const parte of r.expressao?.partes ?? []) {
    if (!parte.resultados.length) continue;
    const faces = Number(/d(\d+)/i.exec(parte.texto)?.[1]);
    if (!(FACES_3D as readonly number[]).includes(faces)) continue;
    juntar(faces, parte.resultados);
  }
  if (!valores.length) return null;
  return `${grupos.join('+')}@${valores.join(',')}`;
}

/** Números claros em dado escuro e escuros em dado claro (luminância relativa do sRGB). */
export function corDosNumeros(r: number, g: number, b: number): string {
  const canal = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luz = 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
  return luz > 0.4 ? '#1a1a1e' : '#ffffff';
}

/** O volume (0 a 100) que vale quando a pessoa ainda não escolheu nenhum. */
export const VOLUME_PADRAO = 80;

/**
 * O volume guardado neste navegador. Quem só tinha o interruptor antigo do som (`somLigado`) desligado continua sem
 * som; sem nada guardado, vale o padrão.
 */
export function volumeInicial(salvo: number | null, somLigado: boolean | null): number {
  if (typeof salvo === 'number' && Number.isFinite(salvo))
    return Math.min(Math.max(Math.round(salvo), 0), 100);
  return somLigado === false ? 0 : VOLUME_PADRAO;
}

/**
 * O ganho do som para um volume de 0 a 100. Sobe ao quadrado, como os controles de volume costumam fazer: o começo da
 * barra dá ajuste fino nos volumes baixos. 100 vai a 1,5 (mais alto que as gravações como vieram).
 */
export function ganhoDoVolume(volume: number): number {
  const v = Math.min(Math.max(volume, 0), 100) / 100;
  return 1.5 * v * v;
}
