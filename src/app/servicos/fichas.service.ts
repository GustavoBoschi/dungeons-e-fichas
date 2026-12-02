import { effect, inject, Injectable, signal } from '@angular/core';
import { normalizarPersonagem, novoId, Personagem, personagemVazio } from '../modelos/personagem';
import { chaveDaConta } from '../regras/conta';
import { juntarFichas } from '../regras/juntar-fichas';
import { apagarLocal, gravarLocal, lerLocal } from './armazenamento';
import { ContaService } from './conta.service';
import { Cancelar, FichaRemota, NuvemService } from './nuvem.service';

const CHAVE = 'fichas.personagens';
/** Ids das fichas da conta que a nuvem já confirmou ter (ver `juntarFichas`). */
const VISTAS = 'fichas.vistas';

/** O que muda numa lista de fichas, para não regravar nem redesenhar à toa. */
function marca(lista: readonly Personagem[]): string {
  return lista.map((p) => `${p.id}:${p.atualizadoEm}`).join('|');
}

/**
 * Onde as fichas ficam guardadas. As páginas não sabem de localStorage nem de Firebase.
 *
 * `fichas` são as fichas da pessoa (as do jogador):
 * - sem conta, as deste navegador; com a nuvem ligada, cada uma também vai para o banco, sem dono;
 * - com conta, as da conta: a lista vem da nuvem (`dono`) e fica copiada neste navegador, numa chave só da conta,
 *   para abrir na hora. Ao entrar, as fichas que estavam neste navegador sem conta passam para a conta; ao sair,
 *   a cópia da conta sai deste navegador (elas continuam na nuvem).
 *
 * Qualquer ficha (inclusive de outro jogador, aberta pelo mestre) pode ser lida e editada pelo id.
 */
@Injectable({ providedIn: 'root' })
export class FichasService {
  private readonly nuvem = inject(NuvemService);
  private readonly conta = inject(ContaService);
  /** A conta cujas fichas estão na lista; null = sem conta. */
  private uid: string | null = this.conta.usuario()?.uid ?? null;
  readonly fichas = signal<Personagem[]>(this.carregar(this.uid));
  /** Em que mesa o mestre pôs cada ficha da conta (id da ficha → id da mesa). */
  readonly mesaDe = signal<Record<string, string>>({});
  private pararDeOuvir: Cancelar | undefined;

  constructor() {
    if (this.uid) this.entrarNaConta(this.uid);
    effect(() => this.trocarConta(this.conta.usuario()?.uid ?? null));
  }

  private carregar(uid: string | null): Personagem[] {
    const salvas = lerLocal<unknown[]>(chaveDaConta(CHAVE, uid));
    return Array.isArray(salvas) ? salvas.map(normalizarPersonagem) : [];
  }

  private gravar(): void {
    gravarLocal(chaveDaConta(CHAVE, this.uid), this.fichas());
  }

  /** Entrou, saiu ou trocou de conta. */
  private trocarConta(uid: string | null): void {
    if (uid === this.uid) return;
    this.pararDeOuvir?.();
    this.pararDeOuvir = undefined;
    this.mesaDe.set({});
    if (this.uid) {
      apagarLocal(chaveDaConta(CHAVE, this.uid));
      apagarLocal(chaveDaConta(VISTAS, this.uid));
    }
    this.uid = uid;
    if (!uid) {
      this.fichas.set(this.carregar(null));
      return;
    }
    this.entrarNaConta(uid);
  }

  /**
   * Passa para a conta o que estava neste navegador sem conta e começa a ouvir a nuvem. Vale ao entrar e ao abrir o
   * site já com a conta (o serviço pode nascer depois do login).
   */
  private entrarNaConta(uid: string): void {
    // As fichas feitas neste navegador sem conta passam para a conta.
    const daConta = this.carregar(uid);
    const soltas = this.carregar(null).filter((p) => !daConta.some((x) => x.id === p.id));
    this.fichas.set([...daConta, ...soltas]);
    this.gravar();
    apagarLocal(CHAVE);
    for (const p of soltas) this.nuvem.gravarFicha(p, uid);
    this.ouvirConta(uid);
  }

  private ouvirConta(uid: string): void {
    this.pararDeOuvir = this.nuvem.observarFichasDoDono(uid, (remotas, doServidor, mesas) => {
      if (this.uid !== uid) return;
      if (JSON.stringify(mesas) !== JSON.stringify(this.mesaDe())) this.mesaDe.set(mesas);
      const chaveVistas = chaveDaConta(VISTAS, uid);
      const j = juntarFichas(
        this.fichas(),
        remotas,
        lerLocal<string[]>(chaveVistas) ?? [],
        doServidor,
      );
      gravarLocal(chaveVistas, j.vistas);
      for (const p of j.subir) this.nuvem.gravarFicha(p, uid);
      if (marca(j.lista) !== marca(this.fichas())) {
        this.fichas.set(j.lista);
        this.gravar();
      }
    });
  }

  /** O dono a gravar na nuvem: a conta, se a ficha é da pessoa; nenhum, se é de outro jogador. */
  private donoDe(id: string): string | null {
    return this.uid && this.ehLocal(id) ? this.uid : null;
  }

  obter(id: string): Personagem | undefined {
    return this.fichas().find((p) => p.id === id);
  }

  /** A ficha é da pessoa (aparece na lista do jogador). */
  ehLocal(id: string): boolean {
    return this.obter(id) !== undefined;
  }

  criar(): Personagem {
    const p = personagemVazio();
    this.fichas.update((lista) => [...lista, p]);
    this.gravar();
    this.nuvem.gravarFicha(p, this.uid);
    return p;
  }

  /** Grava a ficha: na lista da pessoa (se for dela) e na nuvem. */
  salvar(p: Personagem): void {
    p.atualizadoEm = Date.now();
    this.atualizarLocal(p);
    this.nuvem.gravarFicha(p, this.donoDe(p.id));
  }

  /** Troca a cópia guardada pela versão recebida, sem gravar de novo na nuvem. */
  atualizarLocal(p: Personagem): void {
    const i = this.fichas().findIndex((x) => x.id === p.id);
    if (i === -1) return;
    this.fichas.update((lista) => lista.map((x, j) => (j === i ? p : x)));
    this.gravar();
  }

  /** Garante que a ficha está na nuvem (antes de copiar o link dela). */
  publicar(p: Personagem): Promise<void> {
    return this.nuvem.gravarFicha(p, this.donoDe(p.id));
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
    this.nuvem.gravarFicha(p, this.uid);
    return p;
  }

  exportar(p: Personagem): string {
    return JSON.stringify(p, null, 2);
  }
}
