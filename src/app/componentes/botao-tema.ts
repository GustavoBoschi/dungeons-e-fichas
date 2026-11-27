import { Component, computed, ElementRef, inject, signal } from '@angular/core';
import { GrupoDeTema, GRUPOS_DE_TEMA, TEMAS, TemaService } from '../servicos/tema.service';

/** Botão "Tema" da barra: guias (Padrões, Ancestralidade) com os temas e uma amostra das cores de cada um. */
@Component({
  selector: 'app-seletor-tema',
  host: {
    class: 'opcoes',
    '(document:click)': 'fecharFora($event)',
    '(document:keydown.escape)': 'aberto.set(false)',
  },
  template: `
    <button type="button" class="botao-barra" [attr.aria-expanded]="aberto()" (click)="abrir()">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5v17" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
      </svg>
      Tema
    </button>
    @if (aberto()) {
      <div class="opcoes-painel temas" role="dialog" aria-label="Tema">
        <div class="temas-guias" role="tablist" aria-label="Grupos de temas">
          @for (g of grupos; track g.id) {
            <button
              type="button"
              role="tab"
              class="temas-guia"
              [attr.aria-selected]="guia() === g.id"
              (click)="guia.set(g.id)"
            >
              {{ g.nome }}
            </button>
          }
        </div>
        @for (t of temasDaGuia(); track t.id) {
          <button
            type="button"
            class="tema-opcao"
            [attr.aria-pressed]="tema.tema() === t.id"
            (click)="tema.definir(t.id)"
          >
            <span class="tema-amostra" aria-hidden="true">
              @for (cor of t.amostra; track $index) {
                <span [style.background]="cor"></span>
              }
            </span>
            {{ t.nome }}
          </button>
        }
      </div>
    }
  `,
})
export class SeletorTema {
  protected readonly tema = inject(TemaService);
  protected readonly grupos = GRUPOS_DE_TEMA;
  protected readonly aberto = signal(false);
  /** A guia aberta; ao abrir o seletor, a do tema atual. */
  protected readonly guia = signal<GrupoDeTema>('padroes');
  protected readonly temasDaGuia = computed(() => TEMAS.filter((t) => t.grupo === this.guia()));
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected abrir(): void {
    if (!this.aberto()) {
      this.guia.set(TEMAS.find((t) => t.id === this.tema.tema())?.grupo ?? 'padroes');
    }
    this.aberto.set(!this.aberto());
  }

  protected fecharFora(evento: MouseEvent): void {
    if (this.aberto() && !this.el.contains(evento.target as Node)) this.aberto.set(false);
  }
}
