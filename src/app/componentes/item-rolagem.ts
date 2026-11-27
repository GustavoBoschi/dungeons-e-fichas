import { Component, input } from '@angular/core';
import { formatarBonus } from '../regras/calculos';
import { ResultadoD20, ResultadoExpressao } from '../regras/dados';
import { Rolagem } from '../servicos/rolagens.service';
import { IconeDado } from './icone-dado';

/** Uma rolagem da lista: usada no painel da ficha e nas mensagens da mesa do mestre. */
@Component({
  selector: 'li[app-item-rolagem]',
  imports: [IconeDado],
  host: {
    class: 'rolagem',
    '[class.critico]': 'r().d20?.natural === 20',
    '[class.falha]': 'r().d20?.natural === 1',
    '[class.aviso]': '!!r().texto',
    '[class.nova]': 'nova()',
    '[attr.data-cor]': 'r().cor || null',
  },
  template: `
    @let rolagem = r();
    <div class="rolagem-corpo">
      <div class="rolagem-titulo">
        <span class="rolagem-rotulo">{{ rolagem.rotulo }}</span>
        <time>{{ hora(rolagem.quando) }}</time>
      </div>
      <span class="rolagem-quem">
        {{ rolagem.personagem || 'Sem nome' }}
        @if (rolagem.mestre) {
          <span class="modo-usado">pelo mestre</span>
        }
        @if (rolagem.d20 && rolagem.d20.modo !== 'normal') {
          <span class="modo-usado">com {{ rolagem.d20.modo }}</span>
        }
      </span>
      @if (rolagem.d20; as d) {
        <span class="detalhe">
          d20 (
          @for (v of d.dados; track $index) {
            @if ($index > 0) {
              ,
            }
            <span [class.descartado]="$index === descartado(d)">{{ v }}</span>
          }
          )
          @if (d.bonus !== 0) {
            {{ fmt(d.bonus) }}
          }
          @if (d.natural === 20) {
            <strong class="marca">Acerto crítico</strong>
          } @else if (d.natural === 1) {
            <strong class="marca">Falha crítica</strong>
          }
        </span>
      }
      @if (rolagem.dano; as dano) {
        <span class="linha-dano">
          <span class="detalhe">Dano {{ partes(dano) }}</span>
          <strong>{{ dano.total }}</strong>
          {{ rolagem.tipoDano }}
        </span>
      }
      @if (rolagem.expressao; as e) {
        <span class="detalhe">
          {{ partes(e) }}
          @if (rolagem.tipoDano) {
            <span class="tipo-dano">{{ rolagem.tipoDano }}</span>
          }
        </span>
      }
      @if (rolagem.texto) {
        <span class="rolagem-texto">{{ rolagem.texto }}</span>
      }
    </div>
    @if (rolagem.d20 ?? rolagem.expressao; as resultado) {
      <span
        class="dado"
        [class.dado-d20]="!!rolagem.d20"
        [attr.aria-label]="'Total ' + resultado.total"
      >
        @if (rolagem.d20) {
          <svg appIconeDado></svg>
        } @else {
          <svg viewBox="0 0 40 44" aria-hidden="true">
            <rect class="dado-forma" x="4" y="6" width="32" height="32" rx="6" />
          </svg>
        }
        <span class="dado-valor">{{ resultado.total }}</span>
      </span>
    }
  `,
})
export class ItemRolagem {
  readonly r = input.required<Rolagem>({ alias: 'app-item-rolagem' });
  /** A mais recente: o dado gira ao chegar. */
  readonly nova = input(false);

  protected readonly fmt = formatarBonus;

  protected hora(ms: number): string {
    return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  /** Índice do d20 descartado na vantagem/desvantagem, ou -1. */
  protected descartado(d: ResultadoD20): number {
    if (d.dados.length < 2) return -1;
    return d.dados.indexOf(d.natural) === 0 ? 1 : 0;
  }

  protected partes(r: ResultadoExpressao): string {
    return r.partes
      .map((p) => (p.resultados.length ? `${p.texto} [${p.resultados.join(', ')}]` : p.texto))
      .join(' ');
  }
}
