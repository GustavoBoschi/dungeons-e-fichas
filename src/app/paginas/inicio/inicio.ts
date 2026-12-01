import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BarraApp } from '../../componentes/barra-app';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { NuvemService } from '../../servicos/nuvem.service';

export type Visao = 'mestre' | 'jogador';

/** Lembra a última visão escolhida neste navegador, só para destacá-la. */
export const CHAVE_VISAO = 'fichas.visao';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, BarraApp],
  template: `
    <app-barra />
    <div class="inicio-pagina">
      <header class="inicio-topo">
        <h1>Quem senta à mesa?</h1>
        <p class="lista-sub">
          Escolha como você vai usar o site hoje. Dá para trocar a qualquer momento pelo símbolo do
          dado, no canto.
        </p>
      </header>

      <div class="visoes">
        <a
          class="visao"
          routerLink="/jogador"
          [class.ultima]="ultima === 'jogador'"
          (click)="lembrar('jogador')"
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="M14 6h20l6 6v30H8V12z" />
            <path d="M16 18h16M16 25h16M16 32h10" />
          </svg>
          <span class="visao-nome">Jogador</span>
          <span class="visao-texto"
            >Crie e use as fichas dos seus personagens. Role os dados direto da ficha.</span
          >
          @if (nuvem.ativa) {
            <span class="visao-extra">Copie o link da ficha e mande para o mestre.</span>
          }
        </a>

        <a
          class="visao"
          routerLink="/mestre"
          [class.ultima]="ultima === 'mestre'"
          (click)="lembrar('mestre')"
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="M6 14l18-8 18 8v6H6z" />
            <path d="M10 20v18M38 20v18M24 20v18M6 40h36" />
          </svg>
          <span class="visao-nome">Mestre</span>
          <span class="visao-texto"
            >Monte a mesa com os links das fichas dos jogadores, abra e ajuste cada uma ao vivo e
            acompanhe todas as rolagens.</span
          >
          @if (!nuvem.ativa) {
            <span class="visao-extra aviso">Precisa do Firebase configurado.</span>
          }
        </a>
      </div>

      <div class="inicio-links">
        <a class="botao inicio-livro" routerLink="/livro">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M3.5 5.5c0-.8.7-1.5 1.5-1.5h5.5c.8 0 1.5.7 1.5 1.5V20c0-.8-.7-1.5-1.5-1.5H3.5z"
            />
            <path
              d="M20.5 5.5c0-.8-.7-1.5-1.5-1.5h-5.5c-.8 0-1.5.7-1.5 1.5V20c0-.8.7-1.5 1.5-1.5h7z"
            />
          </svg>
          Livro de regras
        </a>
        <a class="botao inicio-livro" href="https://5e.tools" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
          5e.tools
        </a>
      </div>
      <!-- Crédito que a licença do SRD pede para as magias e habilidades do catálogo. -->
      <p class="inicio-credito">
        Magias e habilidades do catálogo: SRD 5.1 da Wizards of the Coast, sob a licença
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener"
          >CC BY 4.0</a
        >, traduzido.
      </p>
    </div>
  `,
})
export class InicioPagina {
  protected readonly nuvem = inject(NuvemService);
  protected readonly ultima = lerLocal<Visao>(CHAVE_VISAO);

  protected lembrar(visao: Visao): void {
    gravarLocal(CHAVE_VISAO, visao);
  }
}
