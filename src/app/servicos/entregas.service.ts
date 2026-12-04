import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { Item } from '../modelos/personagem';
import { itemRecebido, separarParaEntregar } from '../regras/entregas';
import { EstadoFicha } from './estado-ficha.service';
import { FichasService } from './fichas.service';
import { MesasService } from './mesas.service';
import { Cancelar, NuvemService } from './nuvem.service';

export interface Destino {
  id: string;
  nome: string;
}

export interface AvisoDeEntrega {
  id: string;
  texto: string;
}

/**
 * Itens entre fichas da mesma mesa. Quem entrega deixa o item na ficha da outra pessoa (`fichas/{id}/entregas`, ver
 * `NuvemService`); quem recebe o ganha no inventário assim que a ficha dele estiver aberta, com um aviso de quem
 * mandou. Vive enquanto a ficha está aberta (é fornecido pela página da ficha).
 */
@Injectable()
export class EntregasService {
  private readonly estado = inject(EstadoFicha);
  private readonly nuvem = inject(NuvemService);
  private readonly mesas = inject(MesasService);
  private readonly fichas = inject(FichasService);

  /** As outras fichas da mesa desta ficha, para escolher a quem entregar. */
  readonly destinos = signal<Destino[]>([]);
  readonly avisos = signal<AvisoDeEntrega[]>([]);

  /**
   * A ficha aberta é da própria pessoa (só aí ela recebe e entrega). Um computed de sim ou não: as escutas abaixo não
   * se refazem a cada mudança na ficha.
   */
  private readonly propria = computed(
    () => !!this.estado.personagem() && !this.estado.somenteLeitura(),
  );
  private readonly recebendo = new Set<string>();
  private pararEntregas: Cancelar | undefined;
  private pararMesa: Cancelar | undefined;
  private readonly nomes = new Map<string, Cancelar>();

  constructor() {
    // Ficha própria aberta: ouve as entregas que esperam nela.
    effect(() => {
      const id = this.estado.fichaAberta();
      const propria = this.propria();
      this.pararEntregas?.();
      this.pararEntregas = undefined;
      if (!id || !propria || !this.nuvem.ativa) return;
      this.pararEntregas = this.nuvem.observarEntregas(id, (ids) => {
        for (const e of ids) void this.receber(id, e);
      });
    });
    // As outras fichas da mesa (o nome de cada uma acompanha o banco).
    effect(() => {
      const mesa = this.estado.mesaDaFicha();
      const id = this.estado.fichaAberta();
      const propria = this.propria();
      this.pararMesa?.();
      this.pararMesa = undefined;
      this.limparNomes();
      this.destinos.set([]);
      if (!mesa || !id || !propria) return;
      this.pararMesa = this.mesas.observar(mesa, (m) => this.seguirFichas(m?.fichas ?? [], id));
    });
    inject(DestroyRef).onDestroy(() => {
      this.pararEntregas?.();
      this.pararMesa?.();
      this.limparNomes();
    });
  }

  private seguirFichas(ids: string[], propria: string): void {
    const outras = ids.filter((id) => id !== propria);
    for (const [id, parar] of [...this.nomes]) {
      if (outras.includes(id)) continue;
      parar();
      this.nomes.delete(id);
    }
    this.destinos.update((d) => d.filter((x) => outras.includes(x.id)));
    for (const id of outras) {
      if (this.nomes.has(id)) continue;
      this.nomes.set(
        id,
        this.fichas.observar(id, (r) => {
          const nome = r?.personagem.nome || 'Sem nome';
          this.destinos.update((d) =>
            [...d.filter((x) => x.id !== id), { id, nome }].sort((a, b) =>
              a.nome.localeCompare(b.nome),
            ),
          );
        }),
      );
    }
  }

  private limparNomes(): void {
    for (const parar of this.nomes.values()) parar();
    this.nomes.clear();
  }

  /**
   * Entrega `quantidade` do item à ficha `para`. O item só sai deste inventário depois que o banco aceitou a
   * entrega; recusada, ele fica e o erro volta para quem chamou.
   */
  async entregar(item: Item, quantidade: number, para: Destino): Promise<void> {
    const p = this.estado.personagem();
    if (!p) return;
    const separado = separarParaEntregar(p.itens, item.id, quantidade);
    if (!separado) return;
    await this.nuvem.gravarEntrega(para.id, p.id, p.nome, separado.entregue);
    const atual = this.estado.personagem();
    if (!atual) return;
    atual.itens = separarParaEntregar(atual.itens, item.id, quantidade)?.itens ?? atual.itens;
    this.estado.personagem.set(atual);
    this.estado.salvarDepois();
  }

  private async receber(fichaId: string, entregaId: string): Promise<void> {
    if (this.recebendo.has(entregaId)) return;
    this.recebendo.add(entregaId);
    try {
      const entrega = await this.nuvem.receberEntrega(fichaId, entregaId);
      const item = entrega && itemRecebido(entrega.item);
      const p = this.estado.personagem();
      if (!item || !p || p.id !== fichaId) return;
      p.itens = [...p.itens, item];
      this.estado.personagem.set(p);
      this.estado.salvarDepois();
      const quantos = item.quantidade > 1 ? `${item.quantidade}× ` : '';
      this.avisos.update((a) => [
        ...a,
        { id: entregaId, texto: `${entrega.deNome || 'Alguém'} entregou ${quantos}${item.nome}.` },
      ]);
    } catch {
      // Sem conexão ou já recebida em outro aparelho: a escuta tenta de novo quando a entrega reaparecer.
      this.recebendo.delete(entregaId);
    }
  }

  dispensar(id: string): void {
    this.avisos.update((a) => a.filter((x) => x.id !== id));
  }
}
