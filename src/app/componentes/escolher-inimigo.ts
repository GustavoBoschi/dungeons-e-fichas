import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { Inimigo, inimigoVazio } from '../modelos/inimigo';
import {
  carregarBestiario,
  FaixaDeNd,
  FAIXAS_DE_ND,
  filtrarMonstros,
  inimigoDoMonstro,
  MAX_DO_ENCONTRO,
  MonstroDoLivro,
  tiposDoBestiario,
} from '../regras/catalogo-monstros';
import { mostrarCartaoDo5eTools } from '../regras/cinco-e-tools';
import { xpDoNd } from '../regras/inimigos';
import { BlocoInimigo } from './bloco-inimigo';
import { Cartao5eTools } from './cartao-5etools';
import { corEscolhida } from './icones-habilidades';
import { Modal } from './modal';

/** A cor de cada tipo de criatura (da paleta do site) no selo e na moldura da carta. */
const COR_DO_TIPO: Record<string, string> = {
  aberração: 'violeta',
  besta: 'verde',
  celestial: 'dourado',
  constructo: 'ardosia',
  corruptor: 'carmim',
  dragão: 'vermelho',
  elemental: 'laranja',
  fada: 'rosa',
  gigante: 'marrom',
  humanoide: 'azul',
  limo: 'lima',
  monstruosidade: 'ambar',
  'morto-vivo': 'ciano',
  planta: 'esmeralda',
};

/** O que o bestiário devolve: o inimigo pronto (do livro ou em branco) e quantos iguais pôr na mesa. */
export interface InimigoEscolhido {
  inimigo: Inimigo;
  quantos: number;
  /** true = veio em branco (o mestre ainda vai escrever a ficha). */
  emBranco: boolean;
}

/**
 * Novo inimigo, por dois caminhos. Do bestiário: o livro numa janela ampla, com a busca, o desafio e o tipo no alto; a
 * carta escolhida abre à direita com a ficha inteira (dá para rolar os ataques antes de decidir) e o rodapé diz quantos
 * entram. Do zero: só o nome, e a ficha abre para o mestre escrever. O que não está no livro livre leva à busca do
 * 5e.tools ou à ficha do zero com o nome buscado.
 */
@Component({
  selector: 'app-escolher-inimigo',
  imports: [Modal, Cartao5eTools, BlocoInimigo],
  template: `
    <app-modal titulo="Novo inimigo" [amplo]="true" (fechar)="fechar.emit()">
      <!-- Os dois caminhos: um monstro pronto do livro ou a ficha escrita do zero. -->
      <div class="novo-modos" role="tablist" aria-label="Como criar o inimigo">
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="modo() === 'livro'"
          (click)="modo.set('livro')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 4.5h11a2 2 0 012 2V20H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h11" />
          </svg>
          <span><b>Do bestiário</b><small>um monstro pronto do livro</small></span>
        </button>
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="modo() === 'zero'"
          (click)="irParaZero(nomeNovo() || texto())"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
          </svg>
          <span><b>Criar do zero</b><small>você escreve a ficha</small></span>
        </button>
      </div>

      @if (modo() === 'livro') {
        <div class="catalogo">
          <div class="catalogo-filtros">
            <div class="catalogo-chips" role="group" aria-label="Desafio">
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="faixa() === ''"
                (click)="faixa.set('')"
              >
                qualquer ND
              </button>
              @for (f of FAIXAS; track f.id) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="faixa() === f.id"
                  (click)="faixa.set(faixa() === f.id ? '' : f.id)"
                >
                  ND {{ f.nome }}
                </button>
              }
            </div>
            <div class="catalogo-pesquisa">
              <select
                class="catalogo-tipo"
                aria-label="Tipo de criatura"
                (change)="tipo.set($any($event.target).value)"
              >
                <option value="" [selected]="tipo() === ''">todos os tipos</option>
                @for (t of tipos(); track t) {
                  <option [value]="t" [selected]="tipo() === t">{{ t }}</option>
                }
              </select>
              <input
                class="catalogo-busca"
                type="search"
                placeholder="Buscar pelo nome, em português ou inglês"
                aria-label="Buscar monstro pelo nome"
                [value]="texto()"
                (input)="texto.set($any($event.target).value)"
              />
            </div>
          </div>

          @if (catalogo()) {
            <div class="catalogo-corpo" [class.com-previa]="previa()">
              <div class="catalogo-mesa" aria-label="Monstros encontrados">
                @for (m of resultados(); track m.id) {
                  <button
                    type="button"
                    class="carta-cat carta-monstro"
                    [style.--cor-item]="corDo(m.tipo)"
                    [attr.aria-pressed]="previa()?.id === m.id"
                    (click)="ver(m)"
                    (dblclick)="pegar(m)"
                  >
                    <span class="selo-cat selo-nd" aria-hidden="true">
                      <small>ND</small>{{ m.nd }}
                    </span>
                    <span class="carta-cat-nome">{{ m.nome }}</span>
                    <span class="carta-cat-grupo">{{ m.descricao }}</span>
                    <span class="carta-cat-resumo"
                      >CA {{ m.ca }} · {{ m.pv }} PV · {{ m.deslocamento }}</span
                    >
                    <span class="carta-cat-base">
                      @if (quantosNaMesa(m.nome); as n) {
                        <span class="catalogo-selo">{{ n }} na mesa</span>
                      } @else {
                        {{ xp(m.nd) ?? 0 }} XP
                      }
                    </span>
                  </button>
                } @empty {
                  @if (!mostrar5eTools()) {
                    <p class="catalogo-vazio">Nenhum monstro com esses filtros.</p>
                  }
                }
                <!-- O que não está no livro livre: a busca no 5e.tools ou a ficha do zero com o nome buscado. -->
                @if (mostrar5eTools()) {
                  <app-cartao-5etools
                    [termo]="texto()"
                    rotulo="Criar do zero"
                    (criar)="irParaZero($event)"
                  />
                }
              </div>

              <aside
                class="catalogo-lado catalogo-lado-monstro"
                [style.--cor-item]="previa() ? corDo(previa()!.tipo) : null"
              >
                @if (previa(); as m) {
                  <button type="button" class="catalogo-voltar" (click)="previa.set(null)">
                    ← cartas
                  </button>
                  <app-bloco-inimigo [inimigo]="ficha()!" [soLeitura]="true" />
                  <small class="catalogo-ingles">{{ m.nomeIngles }}</small>
                } @else {
                  <p class="carta-vazia">
                    Escolha uma carta para ver a ficha do monstro e rolar os ataques antes de
                    decidir.
                  </p>
                }
              </aside>
            </div>
          } @else if (erro()) {
            <p class="carta-vazia">
              Não deu para carregar o bestiário. Confira a conexão e tente de novo.
            </p>
          } @else {
            <p class="carta-vazia">Carregando o bestiário…</p>
          }
        </div>
      } @else {
        <form class="novo-zero" (submit)="$event.preventDefault(); emBranco(nomeNovo())">
          <label>
            <span>Nome do inimigo</span>
            <input
              #campoNome
              class="novo-zero-nome"
              maxlength="80"
              placeholder="Capitão Vargas, a Fera da Cripta…"
              [value]="nomeNovo()"
              (input)="nomeNovo.set($any($event.target).value)"
            />
          </label>
          <p>
            A ficha abre em seguida para você escrever: CA, vida, atributos, desafio e os ataques,
            que já rolam na mesa.
          </p>
        </form>
      }

      <div modal-rodape class="rodape-acoes novo-rodape">
        @if (pasta()) {
          <small class="novo-pasta"
            >Entra na pasta <b>{{ pasta() }}</b></small
          >
        }
        <button type="button" class="botao" (click)="fechar.emit()">Cancelar</button>
        @if (modo() === 'livro') {
          @if (previa(); as m) {
            <span class="encontro-quantos" role="group" aria-label="Quantos">
              <button
                type="button"
                class="botao-icone"
                (click)="quantos.set(quantos() - 1)"
                [disabled]="quantos() <= 1"
                aria-label="Menos um"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
              </button>
              <b aria-live="polite">{{ quantos() }}</b>
              <button
                type="button"
                class="botao-icone"
                (click)="quantos.set(quantos() + 1)"
                [disabled]="quantos() >= MAX"
                aria-label="Mais um"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 12h12M12 6v12" />
                </svg>
              </button>
            </span>
            <button type="button" class="botao principal novo-confirmar" (click)="pegar(m)">
              Adicionar {{ quantos() > 1 ? quantos() + ' × ' : '' }}{{ m.nome }}
            </button>
          } @else {
            <button type="button" class="botao principal novo-confirmar" disabled>
              Escolha um monstro
            </button>
          }
        } @else {
          <button
            type="button"
            class="botao principal novo-confirmar"
            (click)="emBranco(nomeNovo())"
          >
            Criar e escrever a ficha
          </button>
        }
      </div>
    </app-modal>
  `,
})
export class EscolherInimigo implements OnInit {
  /** Os nomes dos inimigos que a mesa já tem, para numerar e para o selo "na mesa". */
  readonly naMesa = input<readonly string[]>([]);
  /** A pasta onde o inimigo vai entrar (só para avisar no rodapé); '' = nenhuma. */
  readonly pasta = input('');
  readonly escolher = output<InimigoEscolhido>();
  readonly fechar = output<void>();

  protected readonly FAIXAS = FAIXAS_DE_ND;
  protected readonly MAX = MAX_DO_ENCONTRO;
  protected readonly xp = xpDoNd;

  protected readonly catalogo = signal<readonly MonstroDoLivro[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly texto = signal('');
  protected readonly faixa = signal<FaixaDeNd | ''>('');
  protected readonly tipo = signal('');
  protected readonly previa = signal<MonstroDoLivro | null>(null);
  protected readonly quantos = signal(1);
  protected readonly modo = signal<'livro' | 'zero'>('livro');
  protected readonly nomeNovo = signal('');

  protected readonly resultados = computed(() =>
    filtrarMonstros(this.catalogo() ?? [], {
      texto: this.texto(),
      faixa: this.faixa(),
      tipo: this.tipo(),
    }),
  );
  protected readonly tipos = computed(() => tiposDoBestiario(this.catalogo() ?? []));
  /** A busca não achou o nome exato no livro: o cartão do 5e.tools aparece no fim da lista. */
  protected readonly mostrar5eTools = computed(() =>
    mostrarCartaoDo5eTools(
      this.texto(),
      this.resultados().flatMap((m) => [m.nome, m.nomeIngles]),
    ),
  );
  /** A ficha do monstro escolhido, como ela vai entrar na mesa. */
  protected readonly ficha = computed(() => {
    const m = this.previa();
    return m ? inimigoDoMonstro(m) : null;
  });

  ngOnInit(): void {
    carregarBestiario().then(
      (lista) => this.catalogo.set(lista),
      () => this.erro.set(true),
    );
  }

  protected corDo(tipo: string): string {
    return corEscolhida(COR_DO_TIPO[tipo] ?? 'cinza', '--tinta-suave');
  }

  /** Quantos inimigos com esse nome (ou numerados a partir dele) a mesa já tem. */
  protected quantosNaMesa(nome: string): number {
    const base = nome.trim().toLowerCase();
    return this.naMesa().filter(
      (n) =>
        n
          .trim()
          .toLowerCase()
          .replace(/\s+\d+$/, '') === base,
    ).length;
  }

  protected ver(m: MonstroDoLivro): void {
    if (this.previa()?.id !== m.id) this.quantos.set(1);
    this.previa.set(m);
  }

  protected pegar(m: MonstroDoLivro): void {
    const quantos = this.previa()?.id === m.id ? this.quantos() : 1;
    this.escolher.emit({ inimigo: inimigoDoMonstro(m), quantos, emBranco: false });
  }

  /** Vai para a ficha do zero com o nome já escrito (o buscado, quando vem do bestiário). */
  protected irParaZero(nome: string): void {
    this.nomeNovo.set(nome.trim());
    this.modo.set('zero');
    setTimeout(() => document.querySelector<HTMLInputElement>('.novo-zero-nome')?.focus());
  }

  protected emBranco(nome: string): void {
    this.escolher.emit({
      inimigo: inimigoVazio(nome.trim() || 'Inimigo'),
      quantos: 1,
      emBranco: true,
    });
  }
}
