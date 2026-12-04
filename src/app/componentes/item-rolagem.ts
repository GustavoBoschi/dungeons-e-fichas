import { Component, input } from '@angular/core';
import { formatarBonus } from '../regras/calculos';
import { ResultadoD20, ResultadoExpressao } from '../regras/dados';
import { Rolagem } from '../servicos/rolagens.service';
import { IconeDado, iconeDoDado, TipoIconeDado } from './icone-dado';
import { tipoDeDano } from './seletor-tipo-dano';

/** Um balão do chat de rolagens (o nome de quem rolou fica no grupo, em `ChatRolagens`). */
@Component({
  selector: 'li[app-item-rolagem]',
  imports: [IconeDado],
  host: {
    class: 'rolagem',
    '[class.critico]': 'r().d20?.natural === 20',
    '[class.falha]': 'r().d20?.natural === 1',
    '[class.aviso]': '!!r().texto && !r().fala',
    '[class.fala]': '!!r().fala',
    '[class.nova]': 'nova()',
    '[attr.data-cor]': 'r().cor || null',
    '[attr.title]': 'hora(r().quando)',
  },
  template: `
    @let rolagem = r();
    @if (rolagem.fala) {
      <p class="rolagem-fala">{{ rolagem.texto }}</p>
    } @else {
      <div class="rolagem-corpo">
        <div class="rolagem-titulo">
          <span class="rolagem-rotulo">{{ rolagem.rotulo }}</span>
          @if (rolagem.d20 && rolagem.d20.modo !== 'normal') {
            <span class="etiqueta-rolagem" [attr.data-modo]="rolagem.d20.modo">
              com {{ rolagem.d20.modo }}
            </span>
          }
        </div>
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
      @if (!rolagem.d20 && rolagem.expressao && rolagem.tipoDano) {
        <!-- Dano: um selo com o símbolo do tipo e o total, em vez de um dado. -->
        @let tipo = tipoDeDano(rolagem.tipoDano);
        <span
          class="dano-selo"
          [attr.aria-label]="'Dano ' + rolagem.expressao.total + ' ' + rolagem.tipoDano"
          [title]="rolagem.tipoDano"
        >
          @if (tipo) {
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="tipo.d" /></svg>
          }
          <span class="dano-selo-valor">{{ rolagem.expressao.total }}</span>
        </span>
      } @else if (rolagem.d20 ?? rolagem.expressao; as resultado) {
        @let forma = rolagem.d20 ? 'd20' : formaDoDado(rolagem.expressao!);
        <span
          class="dado"
          [class.dado-d20]="forma === 'd20'"
          [attr.data-dado]="forma"
          [attr.aria-label]="'Total ' + resultado.total"
        >
          @if (forma) {
            <svg [appIconeDado]="desenhoNoChat(forma)"></svg>
          } @else {
            <svg viewBox="0 0 40 44" aria-hidden="true">
              <rect class="dado-forma" x="4" y="6" width="32" height="32" rx="6" />
            </svg>
          }
          <span class="dado-valor">{{ resultado.total }}</span>
        </span>
      }
    }
  `,
})
export class ItemRolagem {
  readonly r = input.required<Rolagem>({ alias: 'app-item-rolagem' });
  /** A mais recente: o dado gira ao chegar. */
  readonly nova = input(false);

  protected readonly fmt = formatarBonus;
  protected readonly tipoDeDano = tipoDeDano;

  protected hora(ms: number): string {
    return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  /** Índice do d20 descartado na vantagem/desvantagem, ou -1. */
  protected descartado(d: ResultadoD20): number {
    if (d.dados.length < 2) return -1;
    return d.dados.indexOf(d.natural) === 0 ? 1 : 0;
  }

  /**
   * O desenho do dado de uma expressão: o do primeiro dado rolado (2d6+1d4 → d6, 1d8+3 → d8); só números fixos, null
   * (fica o quadrado simples).
   */
  protected formaDoDado(r: ResultadoExpressao): TipoIconeDado | null {
    for (const p of r.partes) {
      const m = /d(\d+)/i.exec(p.texto);
      if (m) return iconeDoDado(Number(m[1]));
    }
    return null;
  }

  /** O d4 e o d6 têm um desenho próprio para o total, com a face da frente grande. */
  protected desenhoNoChat(forma: TipoIconeDado): TipoIconeDado {
    return forma === 'd4' ? 'd4-frente' : forma === 'd6' ? 'd6-frente' : forma;
  }

  protected partes(r: ResultadoExpressao): string {
    return r.partes
      .map((p) => (p.resultados.length ? `${p.texto} [${p.resultados.join(', ')}]` : p.texto))
      .join(' ');
  }
}
