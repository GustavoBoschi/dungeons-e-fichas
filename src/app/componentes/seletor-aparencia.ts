import { Component, computed, input, model, signal } from '@angular/core';
import { semAcentos } from '../regras/catalogo-magias';
import { SeletorCor } from './seletor-cor';
import { CATEGORIAS_DE_ICONE, corEscolhida, ICONES_DE_HABILIDADE } from './icones-habilidades';

const OUTROS = 'Outros';

/**
 * Aparência de uma habilidade ou magia: a cor (a padrão e as oito da ficha) e o ícone, com busca pelo nome e as
 * categorias da galeria. Os valores vazios significam "o padrão" (da origem ou da escola).
 */
@Component({
  selector: 'app-seletor-aparencia',
  imports: [SeletorCor],
  host: { class: 'aparencia', '[style.--cor-item]': 'corAtual()' },
  template: `
    <h4 class="aparencia-titulo">Aparência</h4>

    <span class="aparencia-rotulo">cor</span>
    <app-seletor-cor
      [(cor)]="cor"
      [corPadrao]="corPadrao()"
      [nomePadrao]="nomePadrao()"
      rotulo="Cor"
    />

    <span class="aparencia-rotulo">ícone</span>
    <input
      class="aparencia-busca"
      type="search"
      placeholder="Buscar ícone: fogo, lobo, escudo…"
      aria-label="Buscar ícone"
      [value]="busca()"
      (input)="busca.set($any($event.target).value)"
    />
    <div class="aparencia-cats" role="group" aria-label="Categorias de ícones">
      @for (c of CATEGORIAS; track c) {
        <button
          type="button"
          class="aparencia-cat"
          [attr.aria-pressed]="categoria() === c"
          (click)="categoria.set(c)"
        >
          {{ c }}
        </button>
      }
    </div>
    <div class="aparencia-icones" role="listbox" aria-label="Ícones">
      <button
        type="button"
        role="option"
        class="aparencia-icone"
        [attr.aria-selected]="!icone()"
        (click)="icone.set('')"
        [title]="nomePadrao()"
      >
        <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="iconePadrao()" /></svg>
      </button>
      @for (i of visiveis(); track i.id) {
        <button
          type="button"
          role="option"
          class="aparencia-icone"
          [attr.aria-selected]="icone() === i.id"
          (click)="icone.set(i.id)"
          [title]="i.nome"
          [attr.aria-label]="i.nome"
        >
          <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="i.d" /></svg>
        </button>
      } @empty {
        <p class="aparencia-vazio">Nenhum ícone com esse nome.</p>
      }
    </div>
  `,
})
export class SeletorAparencia {
  readonly icone = model('');
  readonly cor = model('');
  /** A cor sem escolha, como valor de CSS (a da origem ou a da escola). */
  readonly corPadrao = input('var(--destaque)');
  /** O desenho do ícone sem escolha. */
  readonly iconePadrao = input('');
  /** "Da escola", "Da origem": o nome da cor e do ícone sem escolha. */
  readonly nomePadrao = input('Padrão');

  protected readonly CATEGORIAS = ['Todos', ...CATEGORIAS_DE_ICONE.map((c) => c.nome), OUTROS];
  protected readonly busca = signal('');
  protected readonly categoria = signal('Todos');

  protected readonly corAtual = computed(() =>
    this.cor() ? corEscolhida(this.cor(), '--destaque') : this.corPadrao(),
  );

  protected readonly visiveis = computed(() => {
    const busca = semAcentos(this.busca());
    const cat = this.categoria();
    const daCategoria = (id: string): string =>
      CATEGORIAS_DE_ICONE.find((c) => c.ids.includes(id))?.nome ?? OUTROS;
    return ICONES_DE_HABILIDADE.filter(
      (i) =>
        (cat === 'Todos' || daCategoria(i.id) === cat) &&
        (!busca || semAcentos(i.nome).includes(busca)),
    );
  });
}
