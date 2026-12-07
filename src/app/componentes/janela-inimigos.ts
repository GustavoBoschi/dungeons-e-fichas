import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Inimigo } from '../modelos/inimigo';
import { encontroDe } from '../regras/catalogo-monstros';
import { agruparPorPasta, chaveDasPastas, mesmaPasta, pastasDaMesa } from '../regras/pastas';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';
import { inicialDoNome } from '../regras/retrato';
import { NuvemService } from '../servicos/nuvem.service';
import { BlocoInimigo } from './bloco-inimigo';
import { EscolherInimigo, InimigoEscolhido } from './escolher-inimigo';
import { BORDAS, JanelaMovel } from './janela-movel';

const CHAVE_JANELA = 'fichas.janelaInimigos';
const CHAVE_FECHADAS = 'fichas.janelaPastasFechadas';

/** Um pedido de fora para abrir a ficha de um inimigo na lista (`vez` muda a cada pedido, até para o mesmo). */
export interface FocoNaJanela {
  id: string;
  vez: number;
}

/**
 * Os inimigos dentro da mesa, só para o mestre: uma janela que ele arrasta e redimensiona por cima da mesa (os
 * jogadores não a veem). A lista mostra a vida de cada um, separada pelas pastas que o mestre fez no painel (cada pasta
 * recolhe); um clique abre ou fecha o bloco dele (vários ao mesmo tempo), que rola e muda a vida. O "+" abre o bestiário.
 */
@Component({
  selector: 'app-janela-inimigos',
  imports: [BlocoInimigo, RouterLink, EscolherInimigo],
  host: {
    class: 'janela-inimigos',
    '[class.mexendo]': 'movel.mexendo()',
    '[style.left.px]': 'movel.caixa()?.x',
    '[style.top.px]': 'movel.caixa()?.y',
    '[style.width.px]': 'movel.caixa()?.largura',
    '[style.height.px]': 'movel.caixa()?.altura',
    role: 'dialog',
    'aria-label': 'Inimigos',
  },
  template: `
    @for (b of BORDAS; track b) {
      <span
        class="janela-borda"
        [attr.data-borda]="b"
        (pointerdown)="movel.puxarBorda($event, b)"
        aria-hidden="true"
      ></span>
    }
    <header class="janela-inimigos-topo" (pointerdown)="movel.arrastar($event)">
      <h3>Inimigos</h3>
      @if (inimigos().length > 1) {
        <button
          type="button"
          class="botao-icone"
          (click)="todosAbertos() ? fecharTodos() : abrirTodos()"
          [title]="todosAbertos() ? 'Fechar todos' : 'Abrir todos'"
          [attr.aria-label]="todosAbertos() ? 'Fechar todos' : 'Abrir todos'"
        >
          @if (todosAbertos()) {
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 10l5-5 5 5M7 19l5-5 5 5" />
            </svg>
          } @else {
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l5 5 5-5M7 14l5 5 5-5" /></svg>
          }
        </button>
      }
      <button
        type="button"
        class="botao-icone"
        (click)="escolhendo.set(true)"
        title="Novo inimigo"
        aria-label="Novo inimigo"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <button
        type="button"
        class="botao-icone"
        (click)="fechar.emit()"
        aria-label="Fechar os inimigos"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </header>
    <div class="janela-inimigos-corpo">
      @for (g of grupos(); track g.pasta) {
        @let fechada = comPastas() && fechadas().has(g.pasta);
        @if (comPastas()) {
          <button
            type="button"
            class="janela-pasta"
            [attr.aria-expanded]="!fechada"
            (click)="alternarPasta(g.pasta)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M3 6.5A1.5 1.5 0 014.5 5H9l2 2.5h8.5A1.5 1.5 0 0121 9v8.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z"
                [attr.stroke-dasharray]="g.pasta ? null : '2.5 2.5'"
              />
            </svg>
            <b>{{ g.pasta || 'Sem pasta' }}</b>
            <small>{{ g.inimigos.length }}</small>
            <svg class="janela-inimigo-seta" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 10l5 5 5-5" />
            </svg>
          </button>
        }
        @if (!fechada) {
          <ul class="janela-inimigos-lista">
            @for (i of g.inimigos; track i.id) {
              <li [class.aberto]="abertos().has(i.id)" [attr.data-inimigo]="i.id">
                <button
                  type="button"
                  class="janela-inimigo-linha"
                  [attr.aria-expanded]="abertos().has(i.id)"
                  (click)="alternar(i.id)"
                >
                  <span class="painel-cartao-retrato">
                    @if (i.imagem) {
                      <img [src]="i.imagem" alt="" />
                    } @else {
                      {{ inicial(i.nome) }}
                    }
                  </span>
                  <span class="janela-inimigo-nome">
                    <b>{{ i.nome || 'Sem nome' }}</b>
                    <small
                      >CA {{ i.ca ?? '—' }} · Vida {{ i.pvAtual ?? i.pvMax ?? '—' }}/{{
                        i.pvMax ?? '—'
                      }}</small
                    >
                  </span>
                  @if (i.pvMax) {
                    <span class="bloco-barra">
                      <span [style.width.%]="((i.pvAtual ?? i.pvMax) / i.pvMax) * 100"></span>
                    </span>
                  }
                  <svg class="janela-inimigo-seta" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 10l5 5 5-5" />
                  </svg>
                </button>
                @if (abertos().has(i.id)) {
                  <div class="janela-inimigo-bloco">
                    <app-bloco-inimigo [inimigo]="i" [mesa]="mesa()" (mudou)="gravar($event)" />
                    <a
                      class="botao-texto"
                      [routerLink]="['/mesa', mesa(), 'inimigo', i.id]"
                      target="_blank"
                    >
                      Abrir a ficha numa aba nova
                    </a>
                  </div>
                }
              </li>
            }
          </ul>
        }
      } @empty {
        <ul class="janela-inimigos-lista">
          <li class="janela-inimigos-vazio">
            Nenhum inimigo ainda.
            <button type="button" class="botao principal" (click)="escolhendo.set(true)">
              Novo inimigo
            </button>
          </li>
        </ul>
      }
    </div>
    @if (escolhendo()) {
      <app-escolher-inimigo
        [naMesa]="nomes()"
        (escolher)="criar($event)"
        (fechar)="escolhendo.set(false)"
      />
    }
  `,
})
export class JanelaInimigos {
  readonly mesa = input.required<string>();
  readonly inimigos = input<readonly Inimigo[]>([]);
  /** Abre a ficha deste inimigo na lista (e a pasta dele) e a traz à vista. */
  readonly focar = input<FocoNaJanela | null>(null);
  readonly fechar = output<void>();

  private readonly nuvem = inject(NuvemService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly BORDAS = BORDAS;
  protected readonly movel = new JanelaMovel(this.host, CHAVE_JANELA, {
    largura: 300,
    altura: 260,
  });
  /** Os inimigos com a ficha aberta na lista (quantos o mestre quiser ao mesmo tempo). */
  protected readonly abertos = signal<ReadonlySet<string>>(new Set());
  protected readonly todosAbertos = computed(
    () => this.inimigos().length > 0 && this.inimigos().every((i) => this.abertos().has(i.id)),
  );
  protected readonly escolhendo = signal(false);
  protected readonly nomes = computed(() => this.inimigos().map((i) => i.nome));
  /** Só as pastas com inimigo: a pasta vazia não ajuda a achar ninguém aqui. */
  protected readonly grupos = computed(() =>
    agruparPorPasta(
      this.inimigos(),
      pastasDaMesa(this.inimigos(), lerLocal<string[]>(chaveDasPastas(this.mesa())) ?? []),
    ).filter((g) => g.inimigos.length),
  );
  protected readonly comPastas = computed(() => this.grupos().some((g) => g.pasta));
  /** As pastas recolhidas (o nome; '' = a dos sem pasta), lembradas entre as mesas. */
  protected readonly fechadas = signal<ReadonlySet<string>>(
    new Set(lerLocal<string[]>(CHAVE_FECHADAS) ?? []),
  );
  protected readonly inicial = (nome: string) => inicialDoNome(nome || '?');

  constructor() {
    effect(() => {
      const foco = this.focar();
      if (foco) untracked(() => this.mostrar(foco.id));
    });
    const manterNaTela = () => this.movel.manterNaTela();
    window.addEventListener('resize', manterNaTela);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', manterNaTela));
  }

  protected alternar(id: string): void {
    this.abertos.update((a) => {
      const novo = new Set(a);
      if (!novo.delete(id)) novo.add(id);
      return novo;
    });
  }

  protected alternarPasta(pasta: string): void {
    this.fechadas.update((f) => {
      const novo = new Set(f);
      if (!novo.delete(pasta)) novo.add(pasta);
      gravarLocal(CHAVE_FECHADAS, [...novo]);
      return novo;
    });
  }

  /** Abre a ficha e a pasta do inimigo e rola a lista até ele. */
  private mostrar(id: string): void {
    const i = this.inimigos().find((x) => x.id === id);
    if (!i) return;
    this.abertos.update((a) => new Set([...a, id]));
    const pasta = [...this.fechadas()].find((p) => (p ? mesmaPasta(p, i.pasta) : !i.pasta));
    if (pasta !== undefined) this.alternarPasta(pasta);
    setTimeout(() =>
      this.host
        .querySelector(`[data-inimigo="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    );
  }

  protected abrirTodos(): void {
    this.abertos.set(new Set(this.inimigos().map((i) => i.id)));
  }

  protected fecharTodos(): void {
    this.abertos.set(new Set());
  }

  /** O que veio do bestiário entra na mesa já aberto na lista. */
  protected criar(e: InimigoEscolhido): void {
    this.escolhendo.set(false);
    const novos = encontroDe(e.inimigo, e.quantos, this.nomes());
    for (const i of novos) this.nuvem.gravarInimigo(this.mesa(), i);
    this.abertos.update((a) => new Set([...a, ...novos.map((i) => i.id)]));
  }

  protected gravar(i: Inimigo): void {
    this.nuvem.gravarInimigo(this.mesa(), i);
  }
}
