import { inject, Injectable, signal } from '@angular/core';
import { normalizarPersonagem, novoId, Personagem, personagemVazio } from '../modelos/personagem';
import { gravarLocal, lerLocal } from './armazenamento';
import { Cancelar, FichaRemota, NuvemService } from './nuvem.service';

const CHAVE = 'fichas.personagens';

/**
 * Onde as fichas ficam guardadas. As páginas não sabem de localStorage nem de Firebase.
 *
 * `fichas` são as fichas deste navegador (as do jogador). Com a nuvem ligada, cada uma também vai para o banco,
 * e qualquer ficha (inclusive de outro jogador, aberta pelo mestre) pode ser lida e editada pelo id.
 */
@Injectable({ providedIn: 'root' })
export class FichasService {
  private readonly nuvem = inject(NuvemService);
  readonly fichas = signal<Personagem[]>(this.carregar());

  private carregar(): Personagem[] {
    const salvas = lerLocal<unknown[]>(CHAVE);
    return Array.isArray(salvas) ? salvas.map(normalizarPersonagem) : [];
  }

  private gravar(): void {
    gravarLocal(CHAVE, this.fichas());
  }

  obter(id: string): Personagem | undefined {
    return this.fichas().find((p) => p.id === id);
  }

  /** A ficha é deste navegador (aparece na lista do jogador). */
  ehLocal(id: string): boolean {
    return this.obter(id) !== undefined;
  }

  criar(): Personagem {
    const p = personagemVazio();
    this.fichas.update((lista) => [...lista, p]);
    this.gravar();
    this.nuvem.gravarFicha(p);
    return p;
  }

  /** Grava a ficha: na lista deste navegador (se for dele) e na nuvem. */
  salvar(p: Personagem): void {
    p.atualizadoEm = Date.now();
    this.atualizarLocal(p);
    this.nuvem.gravarFicha(p);
  }

  /** Troca a cópia deste navegador pela versão recebida, sem gravar de novo na nuvem. */
  atualizarLocal(p: Personagem): void {
    const i = this.fichas().findIndex((x) => x.id === p.id);
    if (i === -1) return;
    this.fichas.update((lista) => lista.map((x, j) => (j === i ? p : x)));
    this.gravar();
  }

  /** Garante que a ficha está na nuvem (antes de copiar o link dela). */
  publicar(p: Personagem): Promise<void> {
    return this.nuvem.gravarFicha(p);
  }

  observar(id: string, aoMudar: (ficha: FichaRemota | null) => void): Cancelar {
    return this.nuvem.observarFicha(id, aoMudar);
  }

  excluir(id: string): void {
    this.fichas.update((lista) => lista.filter((p) => p.id !== id));
    this.gravar();
    this.nuvem.excluirFicha(id);
  }

  /**
   * Importa uma ficha exportada. Lança se o JSON for inválido.
   * Ganha id novo se já existir uma com o mesmo aqui, e sempre com a nuvem ligada: o id original pode ser
   * a ficha de outra pessoa na nuvem, que a cópia sobrescreveria.
   */
  importar(texto: string): Personagem {
    const p = normalizarPersonagem(JSON.parse(texto));
    if (this.nuvem.ativa || this.obter(p.id)) p.id = novoId();
    p.atualizadoEm = Date.now();
    this.fichas.update((lista) => [...lista, p]);
    this.gravar();
    this.nuvem.gravarFicha(p);
    return p;
  }

  exportar(p: Personagem): string {
    return JSON.stringify(p, null, 2);
  }
}
