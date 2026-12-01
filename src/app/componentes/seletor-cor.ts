import { Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { CORES_DAS_ROLAGENS } from '../modelos/personagem';
import { corEscolhida } from './icones-habilidades';

/**
 * Escolha de cor: um botão com a cor atual que abre um menuzinho com a paleta da ficha (24 tons que o tema ajusta) e,
 * se permitido, a opção "padrão". O valor é o id da cor; '' = o padrão.
 */
@Component({
  selector: 'app-seletor-cor',
  host: {
    class: 'seletor-cor',
    '(document:click)': 'fecharFora($event)',
    '(document:keydown.escape)': 'aberto.set(false)',
  },
  template: `
    <button
      type="button"
      class="seletor-cor-atual"
      [attr.aria-expanded]="aberto()"
      [attr.aria-label]="rotulo() + ': ' + nomeAtual()"
      (click)="alternar()"
    >
      <span class="seletor-cor-amostra" [style.background]="valorAtual()"></span>
      {{ nomeAtual() }}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    @if (aberto()) {
      <div
        class="seletor-cor-menu"
        role="radiogroup"
        [class.acima]="lado().acima"
        [class.pela-direita]="lado().direita"
        [attr.aria-label]="rotulo()"
      >
        @if (permitirPadrao()) {
          <button
            type="button"
            role="radio"
            class="seletor-cor-padrao"
            [attr.aria-checked]="!cor()"
            (click)="escolher('')"
          >
            <span class="seletor-cor-amostra" [style.background]="corPadrao()"></span>
            {{ nomePadrao() }}
          </button>
        }
        <div class="seletor-cor-grade">
          @for (c of CORES; track c.id) {
            <button
              type="button"
              role="radio"
              class="seletor-cor-opcao"
              [style.--opcao]="valorDe(c.id)"
              [attr.aria-checked]="cor() === c.id"
              [title]="c.nome"
              [attr.aria-label]="c.nome"
              (click)="escolher(c.id)"
            ></button>
          }
        </div>
      </div>
    }
  `,
})
export class SeletorCor {
  readonly cor = model('');
  /** A cor sem escolha, como valor de CSS. */
  readonly corPadrao = input('var(--destaque)');
  readonly nomePadrao = input('Padrão');
  /** Sem "padrão" (a cor no chat de rolagens precisa de uma escolha). */
  readonly permitirPadrao = input(true);
  /** Para leitores de tela: "Cor do cartão", "Sua cor nas rolagens"... */
  readonly rotulo = input('Cor');

  protected readonly CORES = CORES_DAS_ROLAGENS;
  protected readonly aberto = signal(false);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly valorAtual = computed(() =>
    this.cor() ? this.valorDe(this.cor()) : this.corPadrao(),
  );
  protected readonly nomeAtual = computed(
    () => CORES_DAS_ROLAGENS.find((c) => c.id === this.cor())?.nome ?? this.nomePadrao(),
  );

  protected valorDe(id: string): string {
    return corEscolhida(id, '--destaque');
  }

  /** Para onde o menu abre, decidido a cada abertura pelo espaço que sobra na janela. */
  protected readonly lado = signal({ acima: false, direita: false });

  protected alternar(): void {
    if (!this.aberto()) {
      // Altura e largura aproximadas do menu (a grade de 24 cores e a opção "padrão"), em px.
      const r = this.elemento.getBoundingClientRect();
      const abaixo = window.innerHeight - r.bottom;
      this.lado.set({
        acima: abaixo < 250 && r.top > abaixo,
        direita: window.innerWidth - r.left < 250,
      });
    }
    this.aberto.set(!this.aberto());
  }

  protected escolher(id: string): void {
    this.cor.set(id);
    this.aberto.set(false);
  }

  protected fecharFora(evento: MouseEvent): void {
    if (this.aberto() && !evento.composedPath().includes(this.elemento)) this.aberto.set(false);
  }
}
