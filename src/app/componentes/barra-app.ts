import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeletorTema } from './botao-tema';
import { IconeDado } from './icone-dado';

/** Barra do site: marca, navegação e as ações da página (projetadas), com o tema sempre no fim. */
@Component({
  selector: 'app-barra',
  imports: [RouterLink, SeletorTema, IconeDado],
  template: `
    <header class="barra-app">
      <a routerLink="/" class="marca-site" title="Personagens">
        <svg appIconeDado class="marca-dado"></svg>
        <span>Ficha Dinâmica de D&amp;D</span>
      </a>
      <div class="barra-acoes">
        <ng-content />
        <app-seletor-tema />
      </div>
    </header>
  `,
})
export class BarraApp {}
