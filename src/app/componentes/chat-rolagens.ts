import { Component, computed, effect, ElementRef, input, signal, viewChild } from '@angular/core';
import { agruparRolagens, ehCritico } from '../regras/agrupar-rolagens';
import { inicialDoNome } from '../regras/retrato';
import { Rolagem } from '../servicos/rolagens.service';
import { ItemRolagem } from './item-rolagem';

type Filtro = 'tudo' | 'minhas' | 'criticos';

/**
 * O chat de rolagens, como uma conversa: as rolagens seguidas de cada personagem ficam debaixo do nome dele, com um
 * círculo na cor que ele escolheu, e cada rolagem é um balão com o total em destaque. Usado no painel da ficha e nas
 * mensagens da mesa. O que aparece quando não há nada vem de dentro da tag (`<app-chat-rolagens>texto</...>`).
 */
@Component({
  selector: 'app-chat-rolagens',
  imports: [ItemRolagem],
  host: { class: 'chat-rolagens' },
  template: `
    @if (rolagens().length && (temOutros() || comCriticos())) {
      <div class="chat-filtros" role="group" aria-label="Mostrar no chat">
        <button
          type="button"
          [attr.aria-pressed]="filtro() === 'tudo'"
          (click)="filtro.set('tudo')"
        >
          Tudo
        </button>
        @if (temOutros()) {
          <button
            type="button"
            [attr.aria-pressed]="filtro() === 'minhas'"
            (click)="filtro.set('minhas')"
          >
            Minhas
          </button>
        }
        @if (comCriticos()) {
          <button
            type="button"
            [attr.aria-pressed]="filtro() === 'criticos'"
            (click)="filtro.set('criticos')"
            title="Só os 20 e os 1 naturais"
          >
            Críticos
          </button>
        }
      </div>
    }
    <ol class="rolagens-lista chat-lista" #lista>
      @for (g of grupos(); track g.chave) {
        <li
          class="chat-grupo"
          [class.meu]="!!minhaFicha() && g.fichaId === minhaFicha()"
          [attr.data-cor]="g.cor || null"
        >
          <span class="chat-avatar" aria-hidden="true">{{ inicial(g.personagem) }}</span>
          <div class="chat-grupo-corpo">
            <div class="chat-autor">
              <strong>{{ g.personagem || 'Sem nome' }}</strong>
              <time>{{ hora(g.quando) }}</time>
            </div>
            <ol class="chat-baloes">
              @for (r of g.itens; track r.id) {
                <li [app-item-rolagem]="r" [nova]="r.id === ultimaId()"></li>
              }
            </ol>
          </div>
        </li>
      } @empty {
        <li class="rolagens-vazio">
          @if (rolagens().length) {
            Nada com este filtro ainda.
          } @else {
            <ng-content />
          }
        </li>
      }
    </ol>
  `,
})
export class ChatRolagens {
  readonly rolagens = input.required<readonly Rolagem[]>();
  /** A ficha de quem está vendo: o filtro "Minhas" e o lado do balão. */
  readonly minhaFicha = input('');
  /** O filtro Críticos (só o mestre o tem, na mesa). */
  readonly comCriticos = input(false);

  protected readonly filtro = signal<Filtro>('tudo');
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  /** Há rolagens de outras fichas (só aí "Minhas" faz sentido). */
  protected readonly temOutros = computed(() => {
    const minha = this.minhaFicha();
    return !!minha && this.rolagens().some((r) => r.fichaId && r.fichaId !== minha);
  });

  private readonly filtradas = computed(() => {
    const todas = this.rolagens();
    switch (this.filtro()) {
      case 'minhas':
        return this.temOutros() ? todas.filter((r) => r.fichaId === this.minhaFicha()) : todas;
      case 'criticos':
        return todas.filter(ehCritico);
      default:
        return todas;
    }
  });

  protected readonly grupos = computed(() => agruparRolagens(this.filtradas()));
  /** Só a rolagem mais recente de todas gira o dado ao chegar. */
  protected readonly ultimaId = computed(() => this.rolagens().at(-1)?.id ?? '');

  constructor() {
    // Rolagem nova ou outro filtro: a lista vai até o fim.
    effect(() => {
      this.grupos();
      const el = this.lista()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });
  }

  protected inicial(nome: string): string {
    return inicialDoNome(nome || '?');
  }

  protected hora(ms: number): string {
    return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
}
