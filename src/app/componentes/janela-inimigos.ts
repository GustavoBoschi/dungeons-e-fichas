import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Inimigo } from '../modelos/inimigo';
import { inicialDoNome } from '../regras/retrato';
import { NuvemService } from '../servicos/nuvem.service';
import { BlocoInimigo } from './bloco-inimigo';
import { BORDAS, JanelaMovel } from './janela-movel';

const CHAVE_JANELA = 'fichas.janelaInimigos';

/**
 * Os inimigos dentro da mesa, só para o mestre: uma janela que ele arrasta e redimensiona por cima da mesa (os
 * jogadores não a veem). A lista mostra a vida de cada um; um clique abre o bloco dele, que rola e muda a vida.
 */
@Component({
  selector: 'app-janela-inimigos',
  imports: [BlocoInimigo, RouterLink],
  host: {
    class: 'janela-inimigos',
    '[class.mexendo]': 'movel.mexendo()',
    '[style.left.px]': 'movel.caixa()?.x',
    '[style.top.px]': 'movel.caixa()?.y',
    '[style.width.px]': 'movel.caixa()?.largura',
    '[style.height.px]': 'movel.caixa()?.altura',
    role: 'dialog',
    'aria-label': 'Inimigos (só o mestre vê)',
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
      @if (aberto(); as i) {
        <button
          type="button"
          class="botao-icone"
          (click)="abertoId.set(null)"
          aria-label="Voltar à lista"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
      }
      <h3>{{ aberto()?.nome || 'Inimigos' }}</h3>
      <small>só você vê</small>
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
      @if (aberto(); as i) {
        <app-bloco-inimigo [inimigo]="i" [mesa]="mesa()" (mudou)="gravar($event)" />
        <a class="botao-texto" [routerLink]="['/mesa', mesa(), 'inimigo', i.id]" target="_blank">
          Editar a ficha numa aba nova
        </a>
      } @else {
        <ul class="janela-inimigos-lista">
          @for (i of inimigos(); track i.id) {
            <li>
              <button type="button" (click)="abertoId.set(i.id)">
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
              </button>
            </li>
          } @empty {
            <li class="janela-inimigos-vazio">
              Nenhum inimigo ainda. Crie no
              <a [routerLink]="['/mesa', mesa(), 'painel']">painel da mesa</a>.
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class JanelaInimigos {
  readonly mesa = input.required<string>();
  readonly inimigos = input<readonly Inimigo[]>([]);
  readonly fechar = output<void>();

  private readonly nuvem = inject(NuvemService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly BORDAS = BORDAS;
  protected readonly movel = new JanelaMovel(this.host, CHAVE_JANELA, {
    largura: 300,
    altura: 260,
  });
  protected readonly abertoId = signal<string | null>(null);
  protected readonly aberto = computed(
    () => this.inimigos().find((i) => i.id === this.abertoId()) ?? null,
  );
  protected readonly inicial = (nome: string) => inicialDoNome(nome || '?');

  constructor() {
    const manterNaTela = () => this.movel.manterNaTela();
    window.addEventListener('resize', manterNaTela);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', manterNaTela));
  }

  protected gravar(i: Inimigo): void {
    this.nuvem.gravarInimigo(this.mesa(), i);
  }
}
