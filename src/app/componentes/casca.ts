import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { nomeCurto } from '../regras/conta';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';
import { inicialDoNome } from '../regras/retrato';
import { ContaService } from '../servicos/conta.service';
import { FichasService } from '../servicos/fichas.service';
import { MesasService } from '../servicos/mesas.service';
import { SeletorTema } from './botao-tema';
import { IconeDado } from './icone-dado';

const CHAVE_NORMAL = 'fichas.lateralRecolhida';
const CHAVE_COMPACTA = 'fichas.lateralRecolhidaNaFicha';

/**
 * A moldura do site (Início, Personagens, Mesas, Sua conta, a ficha e a mesa): a navegação fixa à esquerda, com as mesas
 * da pessoa (e se ela é mestre ou jogador em cada uma), os livros e, no pé, a conta e o tema. No celular a lateral
 * vira uma barra de abas embaixo. As ações da página (as da ficha) entram na própria lateral, por `acoesDaPagina`.
 *
 * A lateral recolhe (só os ícones, com o nome ao passar o mouse); a escolha fica guardada neste navegador. `compacta`
 * (a ficha, onde o foco é a folha) começa recolhida, é mais estreita aberta e guarda a própria escolha.
 */
@Component({
  selector: 'app-casca',
  imports: [RouterLink, RouterLinkActive, SeletorTema, IconeDado],
  host: { class: 'casca', '[class.recolhida]': 'recolhida()', '[class.compacta]': 'compacta()' },
  template: `
    <nav class="lateral" aria-label="Navegação do site">
      <div class="lateral-topo">
        <a
          [routerLink]="recolhida() ? null : '/'"
          class="lateral-marca"
          [title]="recolhida() ? 'Abrir a barra lateral' : 'Dungeons & Fichas'"
          (click)="clicarNaMarca($event)"
        >
          <svg appIconeDado class="marca-dado"></svg>
          <span class="marca-nome"
            >Dungeons &amp; Fichas<small>Fichas Dinâmicas para DnD</small></span
          >
        </a>
        @if (!recolhida()) {
          <button
            type="button"
            class="botao-icone lateral-recolher"
            (click)="alternar()"
            aria-expanded="true"
            title="Recolher a barra lateral (o d20 abre de novo)"
            aria-label="Recolher a barra lateral"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
              <path d="M16 10l-2 2 2 2" />
            </svg>
          </button>
        }
      </div>

      <a
        class="nav"
        title="Início"
        routerLink="/"
        routerLinkActive
        #inicio="routerLinkActive"
        [routerLinkActiveOptions]="{ exact: true }"
        [attr.aria-current]="inicio.isActive ? 'page' : null"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" />
        </svg>
        <span class="nav-texto">Início</span>
      </a>
      <a
        class="nav"
        title="Personagens"
        routerLink="/jogador"
        routerLinkActive
        #personagens="routerLinkActive"
        [attr.aria-current]="personagens.isActive ? 'page' : null"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
        <span class="nav-texto">Personagens</span>
        <span class="nav-n">{{ fichas.fichas().length }}</span>
      </a>
      <a
        class="nav"
        title="Mesas"
        routerLink="/mestre"
        routerLinkActive
        #mesasAtivas="routerLinkActive"
        [attr.aria-current]="mesasAtivas.isActive ? 'page' : null"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9l9-5 9 5v2H3zM5 11v8M19 11v8M12 11v8M3 21h18" />
        </svg>
        <span class="nav-texto">Mesas</span>
        <span class="nav-n">{{ mesas.daPessoa().length }}</span>
      </a>
      @if (mesas.daPessoa().length) {
        <ul class="lateral-mesas">
          @for (m of mesas.daPessoa(); track m.id) {
            <li>
              @if (m.papel === 'mestre') {
                <a [routerLink]="['/mesa', m.id, 'painel']">
                  <span>{{ m.nome || 'Mesa sem nome' }}</span>
                  <small class="papel mestre">mestre</small>
                </a>
              } @else {
                <a [routerLink]="['/mesa', m.id]" [title]="'Você joga com ' + m.ficha!.nome">
                  <span>{{ m.nome || 'Mesa' }}</span>
                  <small class="papel jogador">jogador</small>
                </a>
              }
            </li>
          }
        </ul>
      }

      <ng-content select="[acoesDaPagina]" />

      <span class="lateral-sep"></span>
      <a
        class="nav"
        routerLink="/livro"
        target="_blank"
        title="Livro de regras (abre numa aba nova)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3.5 5.5c0-.8.7-1.5 1.5-1.5h5.5c.8 0 1.5.7 1.5 1.5V20c0-.8-.7-1.5-1.5-1.5H3.5z"
          />
          <path
            d="M20.5 5.5c0-.8-.7-1.5-1.5-1.5h-5.5c-.8 0-1.5.7-1.5 1.5V20c0-.8.7-1.5 1.5-1.5h7z"
          />
        </svg>
        <span class="nav-texto">Livro de regras</span>
      </a>
      <a class="nav" href="https://5e.tools" target="_blank" rel="noopener" title="5e.tools">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
        <span class="nav-texto">5e.tools</span>
      </a>

      <div class="lateral-pe">
        @if (conta.usuario(); as u) {
          <a
            class="lateral-conta"
            routerLink="/conta"
            routerLinkActive
            #contaAtiva="routerLinkActive"
            [attr.aria-current]="contaAtiva.isActive ? 'page' : null"
          >
            <span class="conta-mini" aria-hidden="true">{{ inicial() }}</span>
            <span class="nav-texto"
              ><b>{{ nome() }}</b
              ><small>Sua conta</small></span
            >
          </a>
        }
        <app-seletor-tema />
      </div>
    </nav>

    <div class="casca-conteudo"><ng-content /></div>

    <!-- No celular: as mesmas seções numa barra de abas embaixo. -->
    <nav class="abas-celular" aria-label="Navegação do site">
      <a routerLink="/" routerLinkActive="ativa" [routerLinkActiveOptions]="{ exact: true }">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" />
        </svg>
        <span class="nav-texto">Início</span>
      </a>
      <a routerLink="/jogador" routerLinkActive="ativa">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
        <span class="nav-texto">Personagens</span>
      </a>
      <a routerLink="/mestre" routerLinkActive="ativa">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9l9-5 9 5v2H3zM5 11v8M19 11v8M12 11v8M3 21h18" />
        </svg>
        <span class="nav-texto">Mesas</span>
      </a>
      <a routerLink="/conta" routerLinkActive="ativa">
        <span class="conta-mini" aria-hidden="true">{{ inicial() }}</span>
        Conta
      </a>
    </nav>
  `,
})
export class Casca {
  protected readonly conta = inject(ContaService);
  protected readonly fichas = inject(FichasService);
  protected readonly mesas = inject(MesasService);
  protected readonly nome = computed(() => {
    const u = this.conta.usuario();
    return u ? nomeCurto(u.nome, u.email) : '';
  });
  protected readonly inicial = computed(() => inicialDoNome(this.nome() || '?'));
  readonly compacta = input(false);
  private readonly recolhidaNormal = signal(lerLocal<boolean>(CHAVE_NORMAL) === true);
  private readonly recolhidaCompacta = signal(lerLocal<boolean>(CHAVE_COMPACTA) !== false);
  protected readonly recolhida = computed(() =>
    this.compacta() ? this.recolhidaCompacta() : this.recolhidaNormal(),
  );

  /** Recolhida, o d20 não é link: abre a lateral (aberta, leva ao Início). */
  protected clicarNaMarca(evento: MouseEvent): void {
    if (!this.recolhida()) return;
    evento.preventDefault();
    this.alternar();
  }

  protected alternar(): void {
    const [estado, chave] = this.compacta()
      ? [this.recolhidaCompacta, CHAVE_COMPACTA]
      : [this.recolhidaNormal, CHAVE_NORMAL];
    estado.update((r) => !r);
    gravarLocal(chave, estado());
  }
}
