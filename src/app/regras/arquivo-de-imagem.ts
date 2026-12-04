/** O maior arquivo aceito para o retrato (antes de reduzir): 10 MB. */
export const MAXIMO_DO_ARQUIVO = 10 * 1024 * 1024;

const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Confere o arquivo escolhido para o retrato. Devolve o aviso para a pessoa, ou null se dá para recortar. HEIC (foto
 * de iPhone) não abre no Chrome nem no Edge: o aviso diz como exportar.
 */
export function problemaDoArquivo(arquivo: {
  type: string;
  size: number;
  name: string;
}): string | null {
  const tipo = arquivo.type.toLowerCase();
  if (tipo === 'image/heic' || tipo === 'image/heif' || /\.hei[cf]$/i.test(arquivo.name)) {
    return 'Fotos HEIC do iPhone não abrem em todo navegador: exporte a foto em JPG e envie de novo.';
  }
  if (!TIPOS_ACEITOS.includes(tipo)) return 'Envie uma imagem em JPG, PNG, WebP ou GIF.';
  if (arquivo.size > MAXIMO_DO_ARQUIVO) return 'A imagem passa de 10 MB: escolha uma menor.';
  return null;
}

/** Um retrato enviado do computador (guardado na ficha) e não um link. */
export function ehImagemEnviada(valor: string): boolean {
  return valor.startsWith('data:image/');
}
