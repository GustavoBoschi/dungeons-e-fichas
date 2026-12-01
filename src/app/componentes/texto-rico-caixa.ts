import { Component, computed, input, model, signal } from '@angular/core';
import { htmlParaTexto } from '../regras/texto-rico';
import { EditorRico } from './editor-rico';
import { Modal } from './modal';

/** Caixa da folha que mostra o começo de um texto formatado; o clique abre o editor completo. */
@Component({
  selector: 'app-texto-rico-caixa',
  imports: [Modal, EditorRico],
  host: { class: 'texto-rico-host' },
  template: `
    <div class="secao caixa-rica">
      <div class="secao-topo">
        <h3>{{ titulo() }}</h3>
      </div>
      <ng-content />
      <div
        class="previa-rica"
        role="button"
        tabindex="0"
        (click)="aberto.set(true)"
        (keydown.enter)="aberto.set(true)"
        [title]="'Abrir ' + titulo().toLowerCase()"
      >
        @if (temTexto()) {
          <div class="texto-rico" [innerHTML]="valor()"></div>
        } @else {
          <span class="previa-vazia">{{ vazio() }}</span>
        }
      </div>
    </div>
    @if (aberto()) {
      <app-modal [titulo]="titulo()" [largo]="true" (fechar)="aberto.set(false)">
        <app-editor-rico [(valor)]="valor" [placeholder]="vazio()" />
        <button modal-rodape type="button" class="botao principal" (click)="aberto.set(false)">
          Concluir
        </button>
      </app-modal>
    }
  `,
})
export class TextoRicoCaixa {
  readonly titulo = input.required<string>();
  readonly vazio = input('Clique para escrever');
  readonly valor = model('');

  protected readonly aberto = signal(false);
  protected readonly temTexto = computed(
    () => htmlParaTexto(this.valor()) !== '' || /<img/i.test(this.valor()),
  );
}
