import { Component, computed, input, output } from '@angular/core';
import { linkDo5eTools } from '../regras/cinco-e-tools';

/**
 * O cartão do fim dos catálogos para o que não está no livro livre (o SRD): abre no 5e.tools, numa aba nova, a página
 * exata do nome buscado (ou a lista de resultados, se o primeiro não for o certo) e cria a entrada em branco (na ficha
 * ou, no bestiário, na mesa) com o nome já escrito, para a pessoa completar com as palavras dela.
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
    <span class="carta-5etools-acoes">
      <a class="botao" [href]="linkDireto()" target="_blank" rel="noopener noreferrer"
        >Abrir no 5e.tools</a
      >
      <button type="button" class="botao principal" (click)="criar.emit(termo().trim())">
        {{ rotulo() }}
      </button>
    </span>
    <a class="carta-5etools-lista" [href]="link()" target="_blank" rel="noopener noreferrer"
      >Outros resultados</a
    >
  `,
})
export class Cartao5eTools {
  readonly termo = input.required<string>();
  /** O texto do botão que cria a entrada em branco. */
  readonly rotulo = input('Criar na minha ficha');
  readonly criar = output<string>();
  protected readonly link = computed(() => linkDo5eTools(this.termo()));
  protected readonly linkDireto = computed(() => linkDo5eTools(this.termo(), true));
}
