/** Ids das fichas e mesas: `crypto.randomUUID()` ou, sem ele, base 36 (ver `novoId`). */
const ID = /^[a-z0-9-]{8,64}$/i;

/** Link que abre uma ficha em qualquer navegador (com a nuvem ligada). */
export function linkDaFicha(id: string, base = paginaAtual()): string {
  return `${base}#/ficha/${id}`;
}

/** Convite para uma mesa: o jogador abre, escolhe o personagem e a ficha entra na mesa. */
export function linkDoConvite(mesaId: string, base = paginaAtual()): string {
  return `${base}#/convite/${mesaId}`;
}

/** Link da página de uma mesa, para o mestre abrir em outro computador. */
export function linkDaMesa(id: string, base = paginaAtual()): string {
  return `${base}#/mestre/mesa/${id}`;
}

/** Aceita o link copiado da ficha ou só o id. Devolve null se não achar um id. */
export function idDaFichaNoTexto(texto: string): string | null {
  return idNoTexto(texto, 'ficha');
}

/** Aceita o link da mesa (`#/mesa/`, ou o antigo `#/mestre/mesa/`), o do convite (`#/convite/`) ou só o id. */
export function idDaMesaNoTexto(texto: string): string | null {
  for (const caminho of ['mestre/mesa', 'mesa', 'convite']) {
    if (texto.includes(`#/${caminho}/`)) return idNoTexto(texto, caminho);
  }
  return idNoTexto(texto, 'mesa');
}

function idNoTexto(texto: string, caminho: string): string | null {
  const limpo = texto.trim();
  const marca = `#/${caminho}/`;
  const i = limpo.indexOf(marca);
  const candidato = (i === -1 ? limpo : limpo.slice(i + marca.length)).split(/[?#/\s]/)[0];
  return ID.test(candidato) ? candidato : null;
}

function paginaAtual(): string {
  return location.origin + location.pathname;
}
