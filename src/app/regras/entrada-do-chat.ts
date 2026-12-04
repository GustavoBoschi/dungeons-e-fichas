import { interpretar } from './dados';

/** Tamanho máximo de uma mensagem de texto no chat de rolagens. */
export const MAX_MENSAGEM = 500;

export type EntradaDoChat =
  | { tipo: 'vazia' }
  | { tipo: 'dados'; expressao: string }
  | { tipo: 'dados-invalidos' }
  | { tipo: 'mensagem'; texto: string };

/**
 * O que a pessoa escreveu no campo do chat: dados (`2d6+3`, ou `/r` antes de qualquer expressão) ou uma mensagem
 * de texto. Só vira rolagem o que tem ao menos um dado: "5" ou "ok" são mensagens.
 */
export function lerEntradaDoChat(bruto: string): EntradaDoChat {
  const texto = bruto.trim();
  if (!texto) return { tipo: 'vazia' };
  const comando = /^\/r(?:olar)?\s+(.+)$/i.exec(texto);
  if (comando) {
    const expressao = comando[1].trim();
    return temDado(expressao) ? { tipo: 'dados', expressao } : { tipo: 'dados-invalidos' };
  }
  if (temDado(texto)) return { tipo: 'dados', expressao: texto };
  return { tipo: 'mensagem', texto: texto.slice(0, MAX_MENSAGEM) };
}

function temDado(expressao: string): boolean {
  return interpretar(expressao)?.some((t) => 'faces' in t) ?? false;
}
