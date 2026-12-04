import { Component, computed, input, output } from '@angular/core';
import { linkDo5eTools } from '../regras/cinco-e-tools';

/**
 * O cartão do fim dos catálogos para o que não está no livro livre (o SRD): leva a busca ao 5e.tools, numa aba nova,
 * e cria a entrada em branco na ficha com o nome já escrito, para a pessoa completar com as palavras dela.
 */
@Component({
  selector: 'app-cartao-5etools',
  host: { class: 'carta-cat carta-5etools' },
  template: `
    <span class="selo-cat" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5.5 5.5" />
      </svg>
    </span>
    <span class="carta-cat-nome">{{ termo().trim() }}</span>
    <span class="carta-cat-grupo">Não está no livro livre</span>
    <span class="carta-cat-resumo"
      >Use o 5e.tools para ver e crie {{ artigo() }} na sua ficha.</span
    >
    <span class="carta-5etools-acoes">
      <a class="botao" [href]="link()" target="_blank" rel="noopener noreferrer">Ver no 5e.tools</a>
      <button type="button" class="botao principal" (click)="criar.emit(termo().trim())">
        Criar na minha ficha
      </button>
    </span>
  `,
})
export class Cartao5eTools {
  readonly termo = input.required<string>();
  /** "a magia", "a habilidade", "o item": como o texto do cartão chama o que se busca. */
  readonly artigo = input.required<string>();
  readonly criar = output<string>();
  protected readonly link = computed(() => linkDo5eTools(this.termo()));
}
