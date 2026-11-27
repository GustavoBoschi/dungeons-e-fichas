import { Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { GrupoDeDados, montarDano, separarDano } from '../regras/dados';
import { iconeDoDado, IconeDado } from './icone-dado';

const DADOS = [4, 6, 8, 10, 12, 20] as const;
const MAX_QUANTIDADE = 20;
/** Dado sugerido ao abrir um dano ainda vazio. */
const PADRAO: GrupoDeDados = { quantidade: 1, faces: 8 };

/**
 * Escolha dos dados de dano sem digitar: um ou mais grupos (quantidade + dado) e um bônus fixo opcional.
 * O valor continua sendo a expressão em texto (`2d6+1d4+2`), então rolagem, cálculos e fichas antigas não mudam.
 * O primeiro grupo é o dado principal: é o ícone do botão de rolar o dano.
 */
@Component({
  selector: 'app-seletor-dano',
  imports: [IconeDado],
  host: {
    class: 'seletor-dano',
    '(document:click)': 'fecharFora($event)',
    '(document:keydown.escape)': 'aberto.set(false)',
  },
  template: `
    <button
      type="button"
      class="dano-resumo"
      [class.vazio]="grupos().length === 0"
      [attr.aria-expanded]="aberto()"
      [attr.aria-label]="
        'Dados de dano de ' + (nomeDoAtaque() || 'ataque') + ': ' + (resumo() || 'nenhum')
      "
      (click)="alternar()"
    >
      {{ resumo() || 'Escolher' }}
      @if (resumo() && bonus()) {
        <b class="dano-bonus" title="Somado ao dano (modificador do atributo)">{{ bonus() }}</b>
      }
    </button>

    @if (aberto()) {
      <div
        class="dano-painel"
        role="dialog"
        [attr.aria-label]="'Dados de dano de ' + (nomeDoAtaque() || 'ataque')"
      >
        @for (g of grupos(); track $index; let i = $index) {
          <div class="dano-grupo">
            <div class="dano-quantidade" role="group" aria-label="Quantidade">
              <button
                type="button"
                (click)="mudarQuantidade(i, -1)"
                [disabled]="g.quantidade <= 1"
                aria-label="Um dado a menos"
              >
                −
              </button>
              <span>{{ g.quantidade }}</span>
              <button
                type="button"
                (click)="mudarQuantidade(i, 1)"
                [disabled]="g.quantidade >= MAX"
                aria-label="Um dado a mais"
              >
                +
              </button>
            </div>
            <div
              class="dano-faces"
              role="group"
              [attr.aria-label]="i === 0 ? 'Dado principal' : 'Dado'"
            >
              @for (f of DADOS; track f) {
                <button
                  type="button"
                  [attr.aria-pressed]="g.faces === f"
                  (click)="mudarFaces(i, f)"
                  [title]="'d' + f"
                >
                  <svg [appIconeDado]="icone(f)"></svg>
                  <small>d{{ f }}</small>
                </button>
              }
            </div>
            <button
              type="button"
              class="dano-remover"
              (click)="remover(i)"
              aria-label="Tirar estes dados"
              title="Tirar"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        }
        <div class="dano-rodape">
          <button
            type="button"
            class="botao-texto"
            (click)="adicionar()"
            [disabled]="grupos().length >= 4"
          >
            + {{ grupos().length ? 'Outro dado' : 'Adicionar dado' }}
          </button>
          @if (grupos().length) {
            <div class="dano-fixo">
              Bônus fixo
              <span class="dano-quantidade">
                <button type="button" (click)="mudarFixo(-1)" aria-label="Bônus fixo menos um">
                  −
                </button>
                <span>{{ fixo() > 0 ? '+' : '' }}{{ fixo() }}</span>
                <button type="button" (click)="mudarFixo(1)" aria-label="Bônus fixo mais um">
                  +
                </button>
              </span>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class SeletorDano {
  /** A expressão dos dados, sem o modificador de atributo (o mesmo `ataque.dano` de antes). */
  readonly valor = model('');
  readonly nomeDoAtaque = input('');
  /** O que se soma ao dano além dos dados (modificador do atributo), já com sinal ("+4"); vazio = nada. */
  readonly bonus = input('');

  protected readonly DADOS = DADOS;
  protected readonly MAX = MAX_QUANTIDADE;
  protected readonly icone = iconeDoDado;
  protected readonly aberto = signal(false);

  private readonly partes = computed(() => separarDano(this.valor()));
  protected readonly grupos = computed(() => this.partes().grupos);
  protected readonly fixo = computed(() => this.partes().fixo);
  /** "2d6 + 1d4 + 2", para ler de longe. */
  protected readonly resumo = computed(() =>
    montarDano(this.grupos(), this.fixo()).replace(/([+-])/g, ' $1 '),
  );

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected alternar(): void {
    if (!this.aberto() && this.grupos().length === 0) this.gravar([PADRAO], 0);
    this.aberto.update((v) => !v);
  }

  protected fecharFora(evento: MouseEvent): void {
    // composedPath: o botão clicado pode já ter saído da tela (ao tirar um dado), mas o caminho do clique fica.
    if (this.aberto() && !evento.composedPath().includes(this.elemento)) this.aberto.set(false);
  }

  protected mudarQuantidade(i: number, passo: number): void {
    this.gravar(
      this.grupos().map((g, j) =>
        j === i
          ? { ...g, quantidade: Math.min(MAX_QUANTIDADE, Math.max(1, g.quantidade + passo)) }
          : g,
      ),
    );
  }

  protected mudarFaces(i: number, faces: number): void {
    this.gravar(this.grupos().map((g, j) => (j === i ? { ...g, faces } : g)));
  }

  protected adicionar(): void {
    const ultimo = this.grupos().at(-1);
    this.gravar([...this.grupos(), { quantidade: 1, faces: ultimo?.faces ?? PADRAO.faces }]);
  }

  protected remover(i: number): void {
    const grupos = this.grupos().filter((_, j) => j !== i);
    this.gravar(grupos, grupos.length ? this.fixo() : 0);
  }

  protected mudarFixo(passo: number): void {
    this.gravar(this.grupos(), this.fixo() + passo);
  }

  private gravar(grupos: GrupoDeDados[], fixo = this.fixo()): void {
    this.valor.set(montarDano(grupos, fixo));
  }
}
