import { NgTemplateOutlet } from '@angular/common';
import { Cartao5eTools } from '../../componentes/cartao-5etools';
import { mostrarCartaoDo5eTools } from '../../regras/cinco-e-tools';
import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { ICONE_DE_PENA, ICONE_DE_RITUAL, iconeDaEscola } from '../../componentes/icones-magias';
import { Modal } from '../../componentes/modal';
import { tipoDeDano } from '../../componentes/seletor-tipo-dano';
import { ATRIBUTOS } from '../../regras/atributos';
import {
  carregarCatalogo,
  CLASSES_COM_MAGIA,
  filtrarMagias,
  MagiaDoLivro,
} from '../../regras/catalogo-magias';
import { corDaMagia } from '../../regras/cores-padrao';
import { ESCOLAS, ROMANOS } from '../../regras/magias';
import { tiposNoTexto } from '../../regras/turno';

/**
 * Adicionar magia: primeiro a escolha entre pegar uma do livro ou criar uma em branco. O livro é uma mesa de cartas
 * numa janela ampla, que abre com tudo à vista: filtros de nível no alto (com um nível marcado, também os de escola), a
 * classe e a busca; a carta escolhida abre à direita. Não mexe na ficha: avisa o que foi escolhido.
 */
@Component({
  selector: 'app-escolher-magia',
  imports: [Modal, NgTemplateOutlet, Cartao5eTools],
  template: `
    <app-modal
      [titulo]="modo() === 'livro' ? 'Magias do livro' : 'Adicionar magia'"
      [largo]="modo() === 'inicio'"
      [amplo]="modo() === 'livro'"
      (fechar)="fechar.emit()"
    >
      @if (modo() === 'inicio') {
        <div class="nova-escolha">
          <button type="button" class="nova-opcao" (click)="modo.set('livro')">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_LIVRO" /></svg>
            <strong>Escolher magia existente</strong>
            <span>As magias do livro de regras, com descrição, dano e teste já preenchidos.</span>
          </button>
          <button type="button" class="nova-opcao" (click)="criar.emit(nivel())">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_PENA" /></svg>
            <strong>Criar nova magia</strong>
            <span>Uma magia em branco para escrever a sua, de outro livro ou inventada.</span>
          </button>
        </div>
      } @else {
        <div class="catalogo">
          <div class="catalogo-filtros">
            <div class="catalogo-chips" role="group" aria-label="Nível">
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="filtroNivel() === null"
                (click)="escolherNivel(null)"
              >
                todos
              </button>
              @for (n of NIVEIS; track n) {
                <button
                  type="button"
                  class="chip"
                  [class.romano]="n > 0"
                  [attr.aria-pressed]="filtroNivel() === n"
                  (click)="escolherNivel(n)"
                  [title]="n === 0 ? 'Truques' : n + 'º nível'"
                >
                  {{ n === 0 ? 'truques' : ROMANOS[n] }}
                </button>
              }
            </div>
            @if (escolasVisiveis().length) {
              <span class="catalogo-sep" aria-hidden="true"></span>
              <div class="catalogo-chips" role="group" aria-label="Escola">
                @for (e of escolasVisiveis(); track e) {
                  <button
                    type="button"
                    class="chip"
                    [style.--cor-item]="corDaEscola(e)"
                    [attr.aria-pressed]="escola() === e"
                    (click)="escola.set(escola() === e ? '' : e)"
                  >
                    <span class="chip-ponto" aria-hidden="true"></span>{{ e }}
                  </button>
                }
              </div>
            }
            <div class="catalogo-pesquisa">
              <!-- [selected] em cada opção: o valor do select chega antes de as opções existirem. -->
              <select aria-label="Classe" (change)="classe.set($any($event.target).value)">
                <option value="" [selected]="!classe()">Todas as classes</option>
                @for (c of CLASSES; track c) {
                  <option [value]="c" [selected]="classe() === c">{{ c }}</option>
                }
              </select>
              <input
                class="catalogo-busca"
                type="search"
                placeholder="Buscar pelo nome, em português ou inglês"
                aria-label="Buscar magia pelo nome"
                [value]="texto()"
                (input)="texto.set($any($event.target).value)"
              />
            </div>
          </div>

          @if (catalogo()) {
            <div class="catalogo-corpo" [class.com-previa]="previa()">
              <div class="catalogo-mesa" aria-label="Magias encontradas">
                @for (m of resultados(); track m.id) {
                  <button
                    type="button"
                    class="carta-cat"
                    [style.--cor-item]="corDaEscola(m.escola)"
                    [attr.aria-pressed]="previa()?.id === m.id"
                    (click)="previa.set(m)"
                    (dblclick)="adicionar(m)"
                  >
                    <span class="selo-cat" aria-hidden="true">
                      <svg viewBox="0 0 512 512"><path [attr.d]="iconeDaEscola(m.escola)" /></svg>
                    </span>
                    <span class="carta-cat-nome">{{ m.nome }}</span>
                    <span class="carta-cat-grupo">{{ linhaDaEscola(m) }}</span>
                    <span class="carta-cat-resumo">{{ m.resumo }}</span>
                    <span class="carta-cat-base">
                      @if (conhecidas().includes(m.id)) {
                        <span class="catalogo-selo">na ficha</span>
                      } @else if (tipoDoTempo(m.tempo); as tipo) {
                        <span [title]="m.tempo">
                          <ng-container *ngTemplateOutlet="simbolo; context: { $implicit: tipo }" />
                        </span>
                      } @else {
                        <span>{{ m.tempo }}</span>
                      }
                    </span>
                  </button>
                } @empty {
                  @if (!mostrar5eTools()) {
                    <p class="catalogo-vazio">Nenhuma magia com esses filtros.</p>
                  }
                }
                <!-- O que não está no livro livre: a busca no 5e.tools e criar com o nome já escrito. -->
                @if (mostrar5eTools()) {
                  <app-cartao-5etools
                    [termo]="texto()"
                    artigo="a magia"
                    (criar)="criarComNome.emit($event)"
                  />
                }
              </div>

              <aside
                class="catalogo-lado"
                [style.--cor-item]="previa() ? corDaEscola(previa()!.escola) : null"
              >
                @if (previa(); as m) {
                  <button type="button" class="catalogo-voltar" (click)="previa.set(null)">
                    ← cartas
                  </button>
                  <span class="selo-cat" aria-hidden="true">
                    <svg viewBox="0 0 512 512"><path [attr.d]="iconeDaEscola(m.escola)" /></svg>
                  </span>
                  <h4>{{ m.nome }}</h4>
                  <span class="catalogo-lado-sub">{{ subtitulo(m) }}</span>
                  @if (efeito(m); as ef) {
                    <p class="catalogo-efeito">{{ ef }}</p>
                  }
                  <dl class="catalogo-dados">
                    <div>
                      <dt>tempo</dt>
                      <dd>{{ m.tempo }}</dd>
                    </div>
                    <div>
                      <dt>alcance</dt>
                      <dd>{{ m.alcance }}</dd>
                    </div>
                    <div>
                      <dt>componentes</dt>
                      <dd>{{ m.componentes }}</dd>
                    </div>
                    <div>
                      <dt>duração</dt>
                      <dd>{{ m.duracao }}</dd>
                    </div>
                  </dl>
                  <div class="texto-rico texto-rico-leitura" [innerHTML]="m.descricao"></div>
                  <div class="catalogo-pe">
                    <span>{{ m.classes.join(', ') }}</span>
                    <button
                      type="button"
                      class="botao principal"
                      [disabled]="conhecidas().includes(m.id)"
                      (click)="adicionar(m)"
                    >
                      {{ conhecidas().includes(m.id) ? 'Já está na ficha' : 'Adicionar à ficha' }}
                    </button>
                  </div>
                } @else {
                  <p class="carta-vazia">
                    Escolha uma carta para ver a magia inteira. Dois cliques adicionam direto.
                  </p>
                }
              </aside>
            </div>
          } @else if (erro()) {
            <p class="carta-vazia">
              Não deu para carregar as magias. Confira a conexão e tente de novo.
            </p>
          } @else {
            <p class="carta-vazia">Carregando as magias…</p>
          }
        </div>
      }
      <div modal-rodape class="rodape-acoes">
        @if (modo() === 'livro') {
          <button type="button" class="botao" (click)="modo.set('inicio')">Voltar</button>
        } @else {
          <button type="button" class="botao" (click)="fechar.emit()">Cancelar</button>
        }
      </div>
    </app-modal>

    <!-- Símbolo do tipo de ação: os mesmos do bloco Seu turno (círculo, triângulo, raio). -->
    <ng-template #simbolo let-tipo>
      <svg class="acao-cat" [attr.data-tipo]="tipo" viewBox="0 0 24 24" aria-hidden="true">
        @switch (tipo) {
          @case ('acao') {
            <circle cx="12" cy="12" r="8" />
          }
          @case ('bonus') {
            <path d="M12 3.5L21 19.5H3z" />
          }
          @case ('reacao') {
            <path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6z" />
          }
        }
      </svg>
    </ng-template>
  `,
})
export class EscolherMagia implements OnInit {
  /** Nível da fileira de onde a pessoa veio (a magia criada em branco nasce nele); null = o botão geral. */
  readonly nivel = input<number | null>(null);
  /** Ids do catálogo que a ficha já tem. */
  readonly conhecidas = input<readonly string[]>([]);

  readonly criar = output<number | null>();
  /** "Criar na minha ficha" do cartão do 5e.tools: uma entrada em branco já com o nome buscado. */
  readonly criarComNome = output<string>();
  readonly escolher = output<MagiaDoLivro>();
  readonly fechar = output<void>();

  protected readonly NIVEIS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly ROMANOS = ROMANOS;
  protected readonly CLASSES = CLASSES_COM_MAGIA;
  protected readonly iconeDaEscola = iconeDaEscola;
  protected readonly ICONE_LIVRO = ICONE_DE_RITUAL;
  protected readonly ICONE_PENA = ICONE_DE_PENA;

  protected readonly modo = signal<'inicio' | 'livro'>('inicio');
  protected readonly catalogo = signal<readonly MagiaDoLivro[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly texto = signal('');
  protected readonly filtroNivel = signal<number | null>(null);
  protected readonly classe = signal('');
  protected readonly escola = signal('');
  protected readonly previa = signal<MagiaDoLivro | null>(null);

  /** A busca não achou o nome exato no livro: o cartão do 5e.tools aparece no fim da lista. */
  protected readonly mostrar5eTools = computed(() =>
    mostrarCartaoDo5eTools(
      this.texto(),
      this.resultados().flatMap((r) => [r.nome, r.nomeIngles]),
    ),
  );
  protected readonly resultados = computed(() =>
    filtrarMagias(this.catalogo() ?? [], {
      texto: this.texto(),
      nivel: this.filtroNivel(),
      classe: this.classe(),
      escola: this.escola(),
    }),
  );

  /** Com um nível marcado, as escolas que têm magia nele (na ordem do livro); em "todos", nenhuma. */
  protected readonly escolasVisiveis = computed(() => {
    if (this.filtroNivel() === null) return [];
    const presentes = new Set(
      filtrarMagias(this.catalogo() ?? [], {
        texto: this.texto(),
        nivel: this.filtroNivel(),
        classe: this.classe(),
        escola: '',
      }).map((m) => m.escola),
    );
    return ESCOLAS.filter((e) => presentes.has(e));
  });

  // O catálogo abre com tudo: nível e classe em "todos".
  ngOnInit(): void {
    // Começa a carregar já na primeira tela: quando a pessoa escolher o livro, a lista costuma estar pronta.
    carregarCatalogo().then(
      (lista) => this.catalogo.set(lista),
      () => this.erro.set(true),
    );
  }

  /** Trocar de nível limpa a escola: as etiquetas de escola dependem do nível. */
  protected escolherNivel(n: number | null): void {
    this.filtroNivel.set(n);
    this.escola.set('');
  }

  protected corDaEscola(escola: string): string {
    const cor = corDaMagia('', escola);
    return cor ? corEscolhida(cor, '--destaque') : 'var(--destaque)';
  }

  /** O tipo de ação para o símbolo da carta; vazio para tempos longos (1 minuto, 1 hora). */
  protected tipoDoTempo(tempo: string): string {
    return tempo.trim() ? (tiposNoTexto(tempo)[0] ?? '') : 'acao';
  }

  /** "1º nível, evocação" ou "Truque de evocação", discreto na carta. */
  protected linhaDaEscola(m: MagiaDoLivro): string {
    const escola = m.escola.toLowerCase();
    return m.nivel === 0 ? `Truque de ${escola}` : `${m.nivel}º nível, ${escola}`;
  }

  /** "3º nível de evocação, concentração", na carta aberta. */
  protected subtitulo(m: MagiaDoLivro): string {
    const escola = m.escola.toLowerCase();
    const marcas = `${m.concentracao ? ', concentração' : ''}${m.ritual ? ', ritual' : ''}`;
    return (m.nivel === 0 ? `Truque de ${escola}` : `${m.nivel}º nível de ${escola}`) + marcas;
  }

  /** "Teste de Destreza, metade se passar. 8d6 de fogo", "Ataque com magia. 1d10 de fogo", "Cura 1d8 + mod.". */
  protected efeito(m: MagiaDoLivro): string {
    const partes: string[] = [];
    if (m.efeito === 'ataque') partes.push('Ataque com magia');
    if (m.efeito === 'resistencia') {
      const atributo = ATRIBUTOS.find((a) => a.id === m.resistencia)?.nome;
      partes.push(`Teste de ${atributo ?? 'resistência'}${m.metade ? ', metade se passar' : ''}`);
    }
    if (m.dano) {
      const mod = m.somarMod ? ' + mod.' : '';
      const tipo = tipoDeDano(m.tipoDano)?.nome.toLowerCase() ?? m.tipoDano.toLowerCase();
      partes.push(
        m.efeito === 'cura'
          ? `Cura ${m.dano}${mod}`
          : `${m.dano}${mod}${tipo ? ' de ' + tipo : ''}`,
      );
    }
    return partes.join('. ');
  }

  protected adicionar(m: MagiaDoLivro): void {
    if (this.conhecidas().includes(m.id)) return;
    this.escolher.emit(m);
  }
}
