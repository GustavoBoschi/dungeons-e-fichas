const ENTIDADES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

/** Texto puro para HTML seguro, mantendo as quebras de linha. */
export function textoParaHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\r?\n/g, '<br>');
}

/** Só o texto de um HTML, numa linha, para resumos e para saber se está vazio. */
export function htmlParaTexto(html: string): string {
  return html
    .replace(/<\/?(br|p|div|li|ul|ol|h\d)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (m) => ENTIDADES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

/** A descrição breve escrita pelo jogador ou, sem ela, o começo da descrição completa. */
export function resumir(resumo: string, descricao: string, maximo = 120): string {
  const base = resumo.trim() || htmlParaTexto(descricao);
  return base.length > maximo ? base.slice(0, maximo - 1).trimEnd() + '…' : base;
}
