import { effect, inject, Injectable, signal } from '@angular/core';
import { chaveDaConta } from '../regras/conta';
import { apagarLocal, gravarLocal, lerLocal } from './armazenamento';
import { ContaService } from './conta.service';
import { Cancelar, MesaRemota, NuvemService } from './nuvem.service';

export interface MesaConhecida {
  id: string;
  nome: string;
}

const CHAVE = 'fichas.mesas';

/**
 * As mesas do mestre. A mesa (nome e fichas) fica na nuvem; a lista diz quais mesas a pessoa já abriu.
 *
 * Sem conta, a lista é deste navegador e, em outro computador, o mestre abre a mesa pelo link. Com conta, as mesas
 * criadas por ela (`minhas`, com dono) vêm da nuvem em qualquer computador; as abertas pelo link de outro mestre
 * ficam na lista da conta neste navegador. Ao entrar, a lista que estava neste navegador sem conta passa para a da
 * conta (só a lista: a mesa continua de quem a criou).
 */
@Injectable({ providedIn: 'root' })
export class MesasService {
  private readonly nuvem = inject(NuvemService);
  private readonly conta = inject(ContaService);
  private uid: string | null = this.conta.usuario()?.uid ?? null;
  readonly conhecidas = signal<MesaConhecida[]>(this.carregar(this.uid));
  /** Ids das mesas que são da conta (só essas podem ser excluídas). */
  readonly minhas = signal<ReadonlySet<string>>(new Set());
  private pararDeOuvir: Cancelar | undefined;

  constructor() {
    if (this.uid) this.entrarNaConta(this.uid);
    effect(() => this.trocarConta(this.conta.usuario()?.uid ?? null));
  }

  private carregar(uid: string | null): MesaConhecida[] {
    return lerLocal<MesaConhecida[]>(chaveDaConta(CHAVE, uid)) ?? [];
  }

  private gravar(): void {
    gravarLocal(chaveDaConta(CHAVE, this.uid), this.conhecidas());
  }

  private trocarConta(uid: string | null): void {
    if (uid === this.uid) return;
    this.pararDeOuvir?.();
    this.pararDeOuvir = undefined;
    this.minhas.set(new Set());
    if (this.uid) apagarLocal(chaveDaConta(CHAVE, this.uid));
    this.uid = uid;
    if (!uid) {
      this.conhecidas.set(this.carregar(null));
      return;
    }
    this.entrarNaConta(uid);
  }

  /**
   * Passa para a conta o que estava neste navegador sem conta e começa a ouvir a nuvem. Vale ao entrar e ao abrir o
   * site já com a conta (o serviço pode nascer depois do login).
   */
  private entrarNaConta(uid: string): void {
    const daConta = this.carregar(uid);
    const soltas = this.carregar(null).filter((m) => !daConta.some((x) => x.id === m.id));
    this.conhecidas.set([...daConta, ...soltas]);
    this.gravar();
    apagarLocal(CHAVE);
    this.ouvirConta(uid);
  }

  private ouvirConta(uid: string): void {
    this.pararDeOuvir = this.nuvem.observarMesasDoDono(uid, (lista: MesaRemota[]) => {
      if (this.uid !== uid) return;
      this.minhas.set(new Set(lista.map((m) => m.id)));
      for (const m of lista) this.lembrar(m.id, m.nome);
    });
  }

  criar(nome: string): string {
    const id = this.nuvem.criarMesa(nome, this.uid);
    this.lembrar(id, nome);
    return id;
  }

  /** Guarda (ou atualiza o nome de) uma mesa na lista. */
  lembrar(id: string, nome: string): void {
    const lista = this.conhecidas();
    const atual = lista.find((m) => m.id === id);
    if (atual?.nome === nome) return;
    this.conhecidas.set(
      atual ? lista.map((m) => (m.id === id ? { id, nome } : m)) : [...lista, { id, nome }],
    );
    this.gravar();
  }

  /** Tira a mesa da lista. Ela continua na nuvem e abre pelo link. */
  esquecer(id: string): void {
    this.conhecidas.update((lista) => lista.filter((m) => m.id !== id));
    this.gravar();
  }

  /** Exclui da nuvem uma mesa da conta (as fichas dos jogadores continuam). */
  excluir(id: string): void {
    this.esquecer(id);
    this.nuvem.excluirMesa(id);
  }

  observar(id: string, aoMudar: (mesa: MesaRemota | null) => void): Cancelar {
    return this.nuvem.observarMesa(id, aoMudar);
  }

  renomear(id: string, nome: string): void {
    this.nuvem.renomearMesa(id, nome);
    this.lembrar(id, nome);
  }

  /** Também marca a mesa na ficha: é por ela que o jogador entra nas câmeras da mesa. */
  adicionarFicha(mesaId: string, fichaId: string): void {
    this.nuvem.adicionarFichaNaMesa(mesaId, fichaId);
    this.nuvem.ligarFichaAMesa(fichaId, mesaId);
  }

  removerFicha(mesaId: string, fichaId: string): void {
    this.nuvem.removerFichaDaMesa(mesaId, fichaId);
    this.nuvem.ligarFichaAMesa(fichaId, null);
  }
}
