/** Leitura e escrita no localStorage que nunca lançam: sem armazenamento, o site só não lembra de nada. */
export function lerLocal<T>(chave: string): T | null {
  try {
    const texto = localStorage.getItem(chave);
    return texto === null ? null : (JSON.parse(texto) as T);
  } catch {
    return null;
  }
}

export function gravarLocal(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Armazenamento cheio ou bloqueado: a ficha continua aberta, só não fica guardada.
  }
}

export function apagarLocal(chave: string): void {
  try {
    localStorage.removeItem(chave);
  } catch {
    // Sem armazenamento: não há o que apagar.
  }
}
