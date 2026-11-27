import { Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { ICONES_DE_DANO } from './icones-dano';

/** Os tipos de dano do livro básico, cada um com o seu símbolo (game-icons.net, ver icones-dano.ts). */
export const TIPOS_DE_DANO = ICONES_DE_DANO;

/** Minúsculas e sem acentos: "Cortante" e "concussao" acham o tipo. */
function chave(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

export function tipoDeDano(texto: string) {
  const k = chave(texto);
  return k ? TIPOS_DE_DANO.find((t) => chave(t.nome) === k) : undefined;
}

/**
 * Escolha do tipo de dano numa lista (sem digitar), com o símbolo de cada um. O valor continua sendo o nome em
 * texto ("cortante"), como antes; um texto antigo fora da lista aparece como está até ser trocado.
 */
@Component({
  selector: 'app-seletor-tipo-dano',
  host: {
    class: 'seletor-tipo-dano',
    '(document:click)': 'fecharFora($event)',
    '(document:keydown.escape)': 'aberto.set(false)',
  },
  template: `
    <button
      type="button"
      class="tipo-dano-atual"
      [class.vazio]="!valor()"
      [attr.aria-expanded]="aberto()"
      [attr.aria-label]="'Tipo de dano: ' + (valor() || 'nenhum')"
      (click)="aberto.set(!aberto())"
    >
      @if (atual(); as t) {
        <svg class="tipo-dano-icone" viewBox="0 0 512 512" aria-hidden="true">
          <path [attr.d]="t.d" />
        </svg>
      }
      <!-- O nome da lista (com maiúscula), mesmo se a ficha guardou em minúsculas. -->
      <span>{{ atual()?.nome ?? (valor() || 'Tipo') }}</span>
    </button>
    @if (aberto()) {
      <div class="tipo-dano-painel" role="listbox" aria-label="Tipos de dano">
        @for (t of TIPOS; track t.nome) {
          <button
            type="button"
            role="option"
            class="tipo-dano-opcao"
            [attr.aria-selected]="atual()?.nome === t.nome"
            (click)="escolher(t.nome)"
          >
            <svg class="tipo-dano-icone" viewBox="0 0 512 512" aria-hidden="true">
              <path [attr.d]="t.d" />
            </svg>
            {{ t.nome }}
          </button>
        }
        @if (valor()) {
          <button type="button" class="tipo-dano-opcao sem-tipo" (click)="escolher('')">
            Sem tipo
          </button>
        }
      </div>
    }
  `,
})
export class SeletorTipoDano {
  readonly valor = model('');
  readonly nomeDoAtaque = input('');

  protected readonly TIPOS = TIPOS_DE_DANO;
  protected readonly aberto = signal(false);
  protected readonly atual = computed(() => tipoDeDano(this.valor()));
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected escolher(nome: string): void {
    this.valor.set(nome);
    this.aberto.set(false);
  }

  protected fecharFora(evento: MouseEvent): void {
    if (this.aberto() && !evento.composedPath().includes(this.elemento)) this.aberto.set(false);
  }
}
