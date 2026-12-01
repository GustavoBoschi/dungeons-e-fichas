import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { EstadoFicha } from '../servicos/estado-ficha.service';

/**
 * Janela por cima da página. O elemento vai para o fim do <body> ao abrir: dentro da folha ele
 * herdaria o zoom dela. Por isso as mudanças feitas aqui dentro agendam o salvamento por conta própria
 * (os eventos não sobem mais até a área da folha).
 */
@Component({
  selector: 'app-modal',
  host: {
    class: 'modal',
    '(input)': 'salvar()',
    '(change)': 'salvar()',
    '(click)': 'salvar()',
    '(document:keydown.escape)': 'fechar.emit()',
  },
  template: `
    <div class="modal-fundo" (click)="fechar.emit()"></div>
    <div
      class="modal-janela"
      [class.modal-largo]="largo()"
      [class.modal-amplo]="amplo()"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="titulo()"
      tabindex="-1"
    >
      <header class="modal-topo">
        <h2>{{ titulo() }}</h2>
        <button type="button" class="botao-icone" (click)="fechar.emit()" aria-label="Fechar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div class="modal-corpo"><ng-content /></div>
      <footer class="modal-rodape"><ng-content select="[modal-rodape]" /></footer>
    </div>
  `,
})
export class Modal {
  readonly titulo = input('');
  readonly largo = input(false);
  /** Quase a tela toda, para os catálogos; o conteúdo cuida da própria rolagem. */
  readonly amplo = input(false);
  readonly fechar = output<void>();

  private readonly estado = inject(EstadoFicha, { optional: true });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const focoAnterior = document.activeElement as HTMLElement | null;
    afterNextRender(() => {
      document.body.appendChild(el);
      const primeiro = el.querySelector<HTMLElement>(
        '.modal-corpo input, .modal-corpo [contenteditable]',
      );
      (primeiro ?? el.querySelector<HTMLElement>('.modal-janela'))?.focus();
    });
    inject(DestroyRef).onDestroy(() => {
      el.remove();
      focoAnterior?.focus?.();
    });
  }

  protected salvar(): void {
    this.estado?.salvarDepois();
  }
}
