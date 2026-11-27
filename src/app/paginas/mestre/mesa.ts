import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { BarraApp } from '../../componentes/barra-app';
import { Cameras } from '../../componentes/cameras';
import { ItemRolagem } from '../../componentes/item-rolagem';
import { Personagem } from '../../modelos/personagem';
import { caDoPersonagem, percepcaoPassiva } from '../../regras/calculos';
import { idDaFichaNoTexto, linkDaMesa } from '../../regras/links';
import { estadoDaVida, porcentagemDaVida, porcentagemTemporaria } from '../../regras/vida';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota, NuvemService } from '../../servicos/nuvem.service';
import { Rolagem } from '../../servicos/rolagens.service';

/** Mensagens mostradas de uma vez: as mais recentes de todas as fichas juntas. */
const MAX_MENSAGENS = 200;

interface Observada {
  ficha: Cancelar;
  rolagens: Cancelar;
}

/**
 * A mesa do mestre: as fichas dos jogadores ao vivo (vida, CA, percepção) e as mensagens de todas elas
 * (rolagens, magias, descansos, dano). Cada ficha abre para edição ao vivo pela própria página da ficha.
 */
@Component({
  selector: 'app-mesa',
  imports: [RouterLink, BarraApp, ItemRolagem, Cameras],
  templateUrl: './mesa.html',
})
export class MesaPagina {
  /** Vem da rota `mestre/mesa/:id`. */
  readonly id = input.required<string>();

  protected readonly nuvem = inject(NuvemService);
  private readonly mesas = inject(MesasService);
  private readonly fichasService = inject(FichasService);

  /** undefined = carregando; null = não existe. */
  protected readonly mesa = signal<MesaRemota | null | undefined>(undefined);
  /** Por id: undefined = carregando; null = a ficha foi excluída ou o link está errado. */
  protected readonly fichas = signal<Record<string, Personagem | null | undefined>>({});
  private readonly rolagens = signal<Record<string, Rolagem[]>>({});
  /** Id da ficha cujas mensagens aparecem; '' = todas. */
  protected readonly filtro = signal('');
  protected readonly erroLink = signal('');
  protected readonly confirmando = signal<string | null>(null);
  protected readonly copiado = signal(false);
  /** Mensagens até este momento ficam escondidas nesta mesa (o "Limpar" do mestre, só na vista dele). */
  private readonly limpoAte = signal(0);
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  protected readonly mensagens = computed(() => {
    const filtro = this.filtro();
    const porFicha = this.rolagens();
    const todas = filtro ? (porFicha[filtro] ?? []) : Object.values(porFicha).flat();
    const desde = this.limpoAte();
    return [...todas]
      .filter((r) => r.quando > desde)
      .sort((a, b) => a.quando - b.quando)
      .slice(-MAX_MENSAGENS);
  });

  protected readonly porcentagemDaVida = porcentagemDaVida;
  protected readonly porcentagemTemporaria = porcentagemTemporaria;
  protected readonly estadoDaVida = estadoDaVida;
  protected readonly percepcaoPassiva = percepcaoPassiva;
  protected readonly caDoPersonagem = caDoPersonagem;

  private pararMesa: Cancelar | undefined;
  private readonly observadas = new Map<string, Observada>();

  constructor() {
    const titulo = inject(Title);

    // Trocar de mesa (mesma página, outro id) recomeça do zero.
    effect(() => {
      const id = this.id();
      untracked(() => this.abrirMesa(id));
    });

    // Acompanha as fichas que entram e saem da mesa.
    effect(() => {
      const ids = this.mesa()?.fichas ?? [];
      untracked(() => this.sincronizarFichas(ids));
    });

    effect(() => {
      const m = this.mesa();
      titulo.setTitle(m?.nome ? `${m.nome} | Mesa` : 'Mesa | Ficha Dinâmica de D&D');
    });

    // Mensagem nova leva a lista até o fim.
    effect(() => {
      this.mensagens();
      const el = this.lista()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });

    inject(DestroyRef).onDestroy(() => this.fecharTudo());
  }

  protected limparMensagens(): void {
    const agora = Date.now();
    this.limpoAte.set(agora);
    gravarLocal(`fichas.mesaLimpa.${this.id()}`, agora);
  }

  private abrirMesa(id: string): void {
    this.fecharTudo();
    this.limpoAte.set(lerLocal<number>(`fichas.mesaLimpa.${id}`) ?? 0);
    this.mesa.set(undefined);
    this.pararMesa = this.mesas.observar(id, (m) => {
      this.mesa.set(m);
      if (m) this.mesas.lembrar(m.id, m.nome);
    });
  }

  private sincronizarFichas(ids: string[]): void {
    for (const [id, o] of [...this.observadas]) {
      if (ids.includes(id)) continue;
      o.ficha();
      o.rolagens();
      this.observadas.delete(id);
      this.fichas.update(({ [id]: _, ...resto }) => resto);
      this.rolagens.update(({ [id]: _, ...resto }) => resto);
      if (this.filtro() === id) this.filtro.set('');
    }
    for (const id of ids) {
      if (this.observadas.has(id)) continue;
      this.fichas.update((f) => ({ ...f, [id]: this.fichasService.obter(id) }));
      this.observadas.set(id, {
        ficha: this.fichasService.observar(id, (r) =>
          this.fichas.update((f) => ({ ...f, [id]: r?.personagem ?? null })),
        ),
        rolagens: this.nuvem.observarRolagens(id, (lista) =>
          this.rolagens.update((r) => ({ ...r, [id]: lista })),
        ),
      });
    }
  }

  private fecharTudo(): void {
    this.pararMesa?.();
    this.pararMesa = undefined;
    for (const o of this.observadas.values()) {
      o.ficha();
      o.rolagens();
    }
    this.observadas.clear();
    this.fichas.set({});
    this.rolagens.set({});
  }

  protected renomear(nome: string): void {
    const m = this.mesa();
    if (m && nome.trim() !== m.nome) this.mesas.renomear(m.id, nome.trim());
  }

  protected adicionar(campo: HTMLInputElement): void {
    const m = this.mesa();
    if (!m) return;
    const id = idDaFichaNoTexto(campo.value);
    if (!id) {
      this.erroLink.set(
        'Isso não parece o link de uma ficha. Peça ao jogador o link do botão "Copiar link" da ficha.',
      );
      return;
    }
    if (m.fichas.includes(id)) {
      this.erroLink.set('Essa ficha já está na mesa.');
      return;
    }
    this.mesas.adicionarFicha(m.id, id);
    campo.value = '';
    this.erroLink.set('');
  }

  protected remover(fichaId: string): void {
    const m = this.mesa();
    if (m) this.mesas.removerFicha(m.id, fichaId);
    this.confirmando.set(null);
  }

  protected async copiarLink(): Promise<void> {
    const link = linkDaMesa(this.id());
    try {
      await navigator.clipboard.writeText(link);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      prompt('Copie o link da mesa:', link);
    }
  }

  protected resumo(p: Personagem): string {
    const partes = [p.raca, p.classe, p.nivel ? `nível ${p.nivel}` : ''].filter(Boolean);
    return partes.length ? partes.join(', ') : 'Ficha em branco';
  }
}
