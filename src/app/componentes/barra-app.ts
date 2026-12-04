import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BotaoConta } from './botao-conta';
import { SeletorTema } from './botao-tema';
import { IconeDado } from './icone-dado';

/**
 * Barra do site: marca, navegação e as ações da página (projetadas), com a conta e o tema sempre no fim. Dentro da
 * moldura com a lateral (`naCasca`), a marca, a conta e o tema já estão na lateral: a barra fica só com as ações.
 */
@Component({
  selector: 'app-barra',
  imports: [RouterLink, SeletorTema, IconeDado, BotaoConta],
  template: `
    <header class="barra-app" [class.na-casca]="naCasca()">
      @if (!naCasca()) {
        <a routerLink="/" class="marca-site" title="Personagens">
          <svg appIconeDado class="marca-dado"></svg>
          <span class="marca-nome"
            >Dungeons &amp; Fichas<small>Fichas Dinâmicas para DnD</small></span
          >
        </a>
      }
      <div class="barra-acoes">
        <ng-content />
        @if (!naCasca()) {
          <app-botao-conta />
          <app-seletor-tema />
        }
      </div>
    </header>
  `,
})
export class BarraApp {
  readonly naCasca = input(false);
}
