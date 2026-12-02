import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { chaveDaConta } from '../regras/conta';
import { apagarLocal, gravarLocal, lerLocal } from './armazenamento';
import { ContaService } from './conta.service';
import { FichasService } from './fichas.service';
import { Cancelar, MesaRemota, NuvemService } from './nuvem.service';

export interface MesaConhecida {
  id: string;
  nome: string;
}

/** Uma mesa da pessoa: conduzida por ela (mestre) ou com uma ficha dela (jogador, pela ficha). */
export interface MesaDaPessoa {
  id: string;
  nome: string;
  papel: 'mestre' | 'jogador';
  /** Jogador: a ficha dela que está na mesa (é por ela que se entra). */
  ficha?: { id: string; nome: string };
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
  private readonly fichas = inject(FichasService);
  private uid: string | null = this.conta.usuario()?.uid ?? null;
  readonly conhecidas = signal<MesaConhecida[]>(this.carregar(this.uid));
  /** Ids das mesas que são da conta (só essas podem ser excluídas). */
  readonly minhas = signal<ReadonlySet<string>>(new Set());
  private pararDeOuvir: Cancelar | undefined;
  /** Nomes das mesas em que a pessoa joga (lidos do banco, um ouvinte por mesa). */
  private readonly nomesComoJogador = signal<Record<string, string>>({});
  private readonly ouvintesComoJogador = new Map<string, Cancelar>();

  /** As mesas da pessoa, com o papel: as que ela conduz primeiro, depois as em que joga. */
  readonly daPessoa = computed<MesaDaPessoa[]>(() => {
    const conduzidas: MesaDaPessoa[] = this.conhecidas().map((m) => ({ ...m, papel: 'mestre' }));
    const ids = new Set(conduzidas.map((m) => m.id));
    const nomes = this.nomesComoJogador();
    const jogadas: MesaDaPessoa[] = [];
    for (const [fichaId, mesaId] of Object.entries(this.fichas.mesaDe())) {
      if (ids.has(mesaId)) continue;
      ids.add(mesaId);
      const ficha = this.fichas.obter(fichaId);
      jogadas.push({
        id: mesaId,
        nome: nomes[mesaId] ?? '',
        papel: 'jogador',
        ficha: { id: fichaId, nome: ficha?.nome || 'Sem nome' },
      });
    }
    return [...conduzidas, ...jogadas];
  });

  constructor() {
    if (this.uid) this.entrarNaConta(this.uid);
    effect(() => this.trocarConta(this.conta.usuario()?.uid ?? null));
    // Ouve o nome de cada mesa em que a pessoa joga (as que ela conduz já vêm com o nome).
    effect(() => {
      const mesas = new Set(Object.values(this.fichas.mesaDe()));
      for (const [id, cancelar] of [...this.ouvintesComoJogador]) {
        if (mesas.has(id)) continue;
        cancelar();
        this.ouvintesComoJogador.delete(id);
      }
      for (const id of mesas) {
        if (this.ouvintesComoJogador.has(id)) continue;
        this.ouvintesComoJogador.set(
          id,
          this.nuvem.observarMesa(id, (m) =>
            this.nomesComoJogador.update((n) => ({ ...n, [id]: m?.nome ?? '' })),
          ),
        );
      }
    });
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

  /**
   * O jogador entra pelo convite: a ficha dele vai para a mesa (e sai da mesa em que estava, se estava em outra).
   */
  entrarComFicha(mesaId: string, fichaId: string, mesaAnterior: string | null): void {
    if (mesaAnterior && mesaAnterior !== mesaId)
      this.nuvem.removerFichaDaMesa(mesaAnterior, fichaId);
    this.nuvem.adicionarFichaNaMesa(mesaId, fichaId);
    this.nuvem.ligarFichaAMesa(fichaId, mesaId);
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
