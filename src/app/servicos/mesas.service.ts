import { inject, Injectable, signal } from '@angular/core';
import { gravarLocal, lerLocal } from './armazenamento';
import { Cancelar, MesaRemota, NuvemService } from './nuvem.service';

export interface MesaConhecida {
  id: string;
  nome: string;
}

const CHAVE = 'fichas.mesas';

/**
 * As mesas do mestre. A mesa (nome e fichas) fica na nuvem; este navegador só lembra quais mesas já abriu,
 * para listá-las. Em outro computador o mestre abre a mesa pelo link dela.
 */
@Injectable({ providedIn: 'root' })
export class MesasService {
  private readonly nuvem = inject(NuvemService);
  readonly conhecidas = signal<MesaConhecida[]>(lerLocal<MesaConhecida[]>(CHAVE) ?? []);

  criar(nome: string): string {
    const id = this.nuvem.criarMesa(nome);
    this.lembrar(id, nome);
    return id;
  }

  /** Guarda (ou atualiza o nome de) uma mesa na lista deste navegador. */
  lembrar(id: string, nome: string): void {
    const lista = this.conhecidas();
    const atual = lista.find((m) => m.id === id);
    if (atual?.nome === nome) return;
    this.conhecidas.set(
      atual ? lista.map((m) => (m.id === id ? { id, nome } : m)) : [...lista, { id, nome }],
    );
    gravarLocal(CHAVE, this.conhecidas());
  }

  /** Tira a mesa da lista deste navegador. Ela continua na nuvem e abre pelo link. */
  esquecer(id: string): void {
    this.conhecidas.update((lista) => lista.filter((m) => m.id !== id));
    gravarLocal(CHAVE, this.conhecidas());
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
