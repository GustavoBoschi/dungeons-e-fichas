import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Personagem } from '../../modelos/personagem';
import { percepcaoPassiva, pericia } from '../../regras/calculos';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { EstadoFicha } from '../../servicos/estado-ficha.service';

const CHAVE = 'fichas.lateralFechados';

/**
 * Coluna da esquerda: valores passivos e proficiências escritas pelo jogador. Cada caixa abre e fecha pelo título
 * (lembrado neste navegador), para dar espaço ao resto da ficha.
 */
// Eager: os campos alteram o objeto do personagem direto (sem signals), então a tela confere tudo a cada evento.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-sentidos',
  imports: [FormsModule],
  host: { class: 'coluna-lateral' },
  template: `
    <section class="cartao cartao-recolhivel" [class.fechado]="fechado('sentidos')">
      <button
        type="button"
        class="cartao-titulo cartao-alternar"
        [attr.aria-expanded]="!fechado('sentidos')"
        (click)="alternar('sentidos')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        Sentidos passivos
        @if (fechado('sentidos')) {
          <span class="cartao-resumo" title="Percepção passiva">{{ percepcaoPassiva(p) }}</span>
        }
      </button>
      @if (!fechado('sentidos')) {
        <dl class="passivas">
          <div>
            <dt>Percepção</dt>
            <dd>
              {{ percepcaoPassiva(p) }}
              @if (estado.modoAjustes()) {
                <input
                  class="ajuste"
                  type="number"
                  [(ngModel)]="p.ajustePassiva"
                  title="Ajuste manual da percepção passiva"
                />
              }
            </dd>
          </div>
          <div>
            <dt>Investigação</dt>
            <dd>{{ 10 + pericia(p, 'investigacao') }}</dd>
          </div>
          <div>
            <dt>Intuição</dt>
            <dd>{{ 10 + pericia(p, 'intuicao') }}</dd>
          </div>
        </dl>
      }
    </section>
    <section class="cartao cartao-texto cartao-recolhivel" [class.fechado]="fechado('idiomas')">
      <button
        type="button"
        class="cartao-titulo cartao-alternar"
        [attr.aria-expanded]="!fechado('idiomas')"
        (click)="alternar('idiomas')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        Proficiências e idiomas
      </button>
      @if (!fechado('idiomas')) {
        <textarea
          [(ngModel)]="p.idiomas"
          placeholder="Armas, armaduras, ferramentas e idiomas"
          aria-label="Proficiências e idiomas"
        ></textarea>
      }
    </section>
  `,
})
export class Sentidos {
  protected readonly estado = inject(EstadoFicha);
  protected readonly percepcaoPassiva = percepcaoPassiva;
  protected readonly pericia = pericia;
  private readonly fechados = signal<string[]>(lerLocal<string[]>(CHAVE) ?? []);

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  protected fechado(caixa: string): boolean {
    return this.fechados().includes(caixa);
  }

  protected alternar(caixa: string): void {
    this.fechados.update((l) => (l.includes(caixa) ? l.filter((c) => c !== caixa) : [...l, caixa]));
    gravarLocal(CHAVE, this.fechados());
  }
}
