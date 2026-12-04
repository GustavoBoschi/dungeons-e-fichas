import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { Cartao5eTools } from '../../componentes/cartao-5etools';
import { mostrarCartaoDo5eTools } from '../../regras/cinco-e-tools';
import { corEscolhida, iconeDeHabilidade } from '../../componentes/icones-habilidades';
import { ICONE_DE_PENA, ICONE_DE_RITUAL } from '../../componentes/icones-magias';
import { Modal } from '../../componentes/modal';
import { OrigemHabilidade } from '../../modelos/personagem';
import {
  CLASSES,
  carregarCatalogoDeHabilidades,
  filtrarHabilidades,
  HabilidadeDoLivro,
  RACAS,
  subgruposDe,
} from '../../regras/catalogo-habilidades';
import { corDoGrupo } from '../../regras/cores-padrao';
import { REGRAS_DE_USOS } from '../../regras/usos';

const ORIGENS: readonly { id: OrigemHabilidade | ''; nome: string }[] = [
  { id: '', nome: 'todas' },
  { id: 'raca', nome: 'raça' },
  { id: 'classe', nome: 'classe' },
  { id: 'talento', nome: 'talentos' },
  { id: 'outra', nome: 'antecedentes' },
];

/**
 * Adicionar habilidade: primeiro a escolha entre pegar uma do livro ou criar uma em branco. O livro é uma mesa de
 * cartas numa janela ampla: origem no alto (com raça ou classe marcada, também as raças ou classes, na cor de cada
 * uma), "da ficha" (opcional) e a busca; a carta escolhida abre à direita. Não mexe na ficha: avisa o que foi escolhido.
 */
@Component({
  selector: 'app-escolher-habilidade',
  imports: [Modal, Cartao5eTools],
  template: `
    <app-modal
      [titulo]="modo() === 'livro' ? 'Habilidades do livro' : 'Adicionar habilidade'"
      [largo]="modo() === 'inicio'"
      [amplo]="modo() === 'livro'"
      (fechar)="fechar.emit()"
    >
      @if (modo() === 'inicio') {
        <div class="nova-escolha">
          <button type="button" class="nova-opcao" (click)="modo.set('livro')">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_LIVRO" /></svg>
            <strong>Escolher habilidade existente</strong>
            <span
              >Recursos de classe e subclasse, traços de raça, talento e antecedente do livro de
              regras, com os usos já contados.</span
            >
          </button>
          <button type="button" class="nova-opcao" (click)="criar.emit()">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_PENA" /></svg>
            <strong>Criar nova habilidade</strong>
            <span>Uma habilidade em branco para escrever a sua, de outro livro ou inventada.</span>
          </button>
        </div>
      } @else {
        <div class="catalogo">
          <div class="catalogo-filtros">
            <div class="catalogo-chips" role="group" aria-label="Origem">
              @for (o of ORIGENS; track o.id) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="origem() === o.id"
                  (click)="escolherOrigem(o.id)"
                >
                  {{ o.nome }}
                </button>
              }
            </div>
            @if (gruposVisiveis().length) {
              <span class="catalogo-sep" aria-hidden="true"></span>
              <div class="catalogo-chips" role="group" aria-label="Classe ou raça">
                @for (g of gruposVisiveis(); track g) {
                  <button
                    type="button"
                    class="chip"
                    [style.--cor-item]="corDoGrupo([g])"
                    [attr.aria-pressed]="grupo() === g"
                    (click)="escolherGrupo(grupo() === g ? '' : g)"
                  >
                    <span class="chip-ponto" aria-hidden="true"></span>{{ g }}
                  </button>
                }
              </div>
            }
            <div class="catalogo-pesquisa">
              @if (subgrupos().length) {
                <select
                  aria-label="Subclasse ou sub-raça"
                  (change)="subgrupo.set($any($event.target).value)"
                >
                  <option value="" [selected]="!subgrupo()">Todas as subclasses</option>
                  @for (s of subgrupos(); track s) {
                    <option [value]="s" [selected]="subgrupo() === s">{{ s }}</option>
                  }
                </select>
              } @else if (gruposDaFicha().length && !grupo()) {
                <!-- [selected] em cada opção: o valor do select chega antes de as opções existirem. -->
                <select
                  aria-label="Mostrar"
                  (change)="daFicha.set($any($event.target).value === 'ficha')"
                >
                  <option value="ficha" [selected]="daFicha()">
                    Da ficha ({{ gruposDaFicha().join(', ') }})
                  </option>
                  <option value="todas" [selected]="!daFicha()">Todas as classes e raças</option>
                </select>
              }
              <input
                class="catalogo-busca"
                type="search"
                placeholder="Buscar pelo nome, em português ou inglês"
                aria-label="Buscar habilidade pelo nome"
                [value]="texto()"
                (input)="texto.set($any($event.target).value)"
              />
            </div>
          </div>

          @if (catalogo()) {
            <div class="catalogo-corpo" [class.com-previa]="previa()">
              <div class="catalogo-mesa" aria-label="Habilidades encontradas">
                @for (h of resultados(); track h.id) {
                  <button
                    type="button"
                    class="carta-cat"
                    [style.--cor-item]="corDoGrupo(h.grupos)"
                    [attr.aria-pressed]="previa()?.id === h.id"
                    (click)="previa.set(h)"
                    (dblclick)="adicionar(h)"
                  >
                    <span class="selo-cat" aria-hidden="true">
                      <svg viewBox="0 0 512 512"><path [attr.d]="icone(h)" /></svg>
                    </span>
                    <span class="carta-cat-nome">{{ h.nome }}</span>
                    <span class="carta-cat-grupo">{{ subtitulo(h) }}</span>
                    <span class="carta-cat-resumo">{{ h.resumo }}</span>
                    <span class="carta-cat-base">
                      @if (conhecidas().includes(h.id)) {
                        <span class="catalogo-selo">na ficha</span>
                      } @else {
                        {{ usosCurtos(h) }}
                      }
                    </span>
                  </button>
                } @empty {
                  @if (!mostrar5eTools()) {
                    <p class="catalogo-vazio">Nenhuma habilidade com esses filtros.</p>
                  }
                }
                <!-- O que não está no livro livre: a busca no 5e.tools e criar com o nome já escrito. -->
                @if (mostrar5eTools()) {
                  <app-cartao-5etools
                    [termo]="texto()"
                    artigo="a habilidade"
                    (criar)="criarComNome.emit($event)"
                  />
                }
              </div>

              <aside
                class="catalogo-lado"
                [style.--cor-item]="previa() ? corDoGrupo(previa()!.grupos) : null"
              >
                @if (previa(); as h) {
                  <button type="button" class="catalogo-voltar" (click)="previa.set(null)">
                    ← cartas
                  </button>
                  <span class="selo-cat" aria-hidden="true">
                    <svg viewBox="0 0 512 512"><path [attr.d]="icone(h)" /></svg>
                  </span>
                  <h4>{{ h.nome }}</h4>
                  <span class="catalogo-lado-sub">{{ subtitulo(h) }}</span>
                  @if (usos(h); as u) {
                    <p class="catalogo-efeito">{{ u }}</p>
                  }
                  @if (h.prerequisito) {
                    <dl class="catalogo-dados">
                      <div>
                        <dt>pré-requisito</dt>
                        <dd>{{ h.prerequisito }}</dd>
                      </div>
                    </dl>
                  }
                  <div class="texto-rico texto-rico-leitura" [innerHTML]="h.descricao"></div>
                  <div class="catalogo-pe">
                    <span>{{ h.grupos.join(', ') }}</span>
                    <button
                      type="button"
                      class="botao principal"
                      [disabled]="conhecidas().includes(h.id)"
                      (click)="adicionar(h)"
                    >
                      {{ conhecidas().includes(h.id) ? 'Já está na ficha' : 'Adicionar à ficha' }}
                    </button>
                  </div>
                } @else {
                  <p class="carta-vazia">
                    Escolha uma carta para ver a habilidade inteira. Dois cliques adicionam direto.
                  </p>
                }
              </aside>
            </div>
          } @else if (erro()) {
            <p class="carta-vazia">
              Não deu para carregar as habilidades. Confira a conexão e tente de novo.
            </p>
          } @else {
            <p class="carta-vazia">Carregando as habilidades…</p>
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
  `,
})
export class EscolherHabilidade implements OnInit {
  /** Classes e raças da ficha (de `gruposDaFicha`), para a opção "Da ficha" do filtro. */
  readonly gruposDaFicha = input<readonly string[]>([]);
  /** Ids do catálogo que a ficha já tem. */
  readonly conhecidas = input<readonly string[]>([]);

  readonly criar = output<void>();
  /** "Criar na minha ficha" do cartão do 5e.tools: uma entrada em branco já com o nome buscado. */
  readonly criarComNome = output<string>();
  readonly escolher = output<HabilidadeDoLivro>();
  readonly fechar = output<void>();

  protected readonly ORIGENS = ORIGENS;
  protected readonly ICONE_LIVRO = ICONE_DE_RITUAL;
  protected readonly ICONE_PENA = ICONE_DE_PENA;

  protected readonly modo = signal<'inicio' | 'livro'>('inicio');
  protected readonly catalogo = signal<readonly HabilidadeDoLivro[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly texto = signal('');
  protected readonly origem = signal<OrigemHabilidade | ''>('');
  /** Só o que vale para a classe e a raça da ficha (enquanto nenhuma classe ou raça estiver marcada). */
  protected readonly daFicha = signal(false);
  /** Classe ou raça marcada nas etiquetas; '' = nenhuma. */
  protected readonly grupo = signal('');
  protected readonly subgrupo = signal('');
  protected readonly previa = signal<HabilidadeDoLivro | null>(null);

  protected readonly subgrupos = computed(() => {
    const g = this.grupo();
    return g ? subgruposDe(this.catalogo() ?? [], g) : [];
  });

  /** A busca não achou o nome exato no livro: o cartão do 5e.tools aparece no fim da lista. */
  protected readonly mostrar5eTools = computed(() =>
    mostrarCartaoDo5eTools(
      this.texto(),
      this.resultados().flatMap((r) => [r.nome, r.nomeIngles]),
    ),
  );
  protected readonly resultados = computed(() =>
    filtrarHabilidades(this.catalogo() ?? [], {
      texto: this.texto(),
      origem: this.origem(),
      grupos: this.grupo() ? [this.grupo()] : this.gruposDaFichaSeLigado(),
      subgrupo: this.subgrupo(),
    }),
  );

  /** Com raça ou classe marcada, as raças ou classes que têm algo (na ordem do livro); nas outras origens, nenhuma. */
  protected readonly gruposVisiveis = computed(() => {
    const o = this.origem();
    if (o !== 'raca' && o !== 'classe') return [];
    const presentes = new Set(
      filtrarHabilidades(this.catalogo() ?? [], {
        texto: this.texto(),
        origem: o,
        grupos: this.gruposDaFichaSeLigado(),
        subgrupo: '',
      }).flatMap((h) => h.grupos),
    );
    return (o === 'raca' ? RACAS : CLASSES).filter((g) => presentes.has(g));
  });

  // O catálogo abre com tudo: origem em "todas" e todas as classes e raças.
  ngOnInit(): void {
    // Começa a carregar já na primeira tela: quando a pessoa escolher o livro, a lista costuma estar pronta.
    carregarCatalogoDeHabilidades().then(
      (lista) => this.catalogo.set(lista),
      () => this.erro.set(true),
    );
  }

  private gruposDaFichaSeLigado(): readonly string[] | null {
    return this.daFicha() && this.gruposDaFicha().length ? this.gruposDaFicha() : null;
  }

  /** Trocar de origem limpa a classe ou raça marcada: as etiquetas dependem da origem. */
  protected escolherOrigem(origem: OrigemHabilidade | ''): void {
    this.origem.set(origem);
    this.escolherGrupo('');
  }

  protected escolherGrupo(grupo: string): void {
    this.grupo.set(grupo);
    this.subgrupo.set('');
  }

  /** A cor da classe ou raça como valor de CSS; sem cor conhecida, a de destaque do tema. */
  protected corDoGrupo(grupos: readonly string[]): string {
    const cor = corDoGrupo(grupos);
    return cor ? corEscolhida(cor, '--destaque') : 'var(--destaque)';
  }

  protected icone(h: HabilidadeDoLivro): string {
    return iconeDeHabilidade(h.icone, h.origem).d;
  }

  /** "Bárbaro, 3º nível", "Elfo, Alto Elfo", "Talento", "Antecedente: Acólito". */
  protected subtitulo(h: HabilidadeDoLivro): string {
    if (h.origem === 'talento') return 'Talento';
    if (h.origem === 'outra') return `Antecedente${h.subgrupo ? ': ' + h.subgrupo : ''}`;
    const partes = [h.grupos.join(', ')];
    if (h.subgrupo) partes.push(h.subgrupo);
    if (h.nivel > 0) partes.push(`${h.nivel}º nível`);
    return partes.join(', ');
  }

  /** "2 usos, descanso longo" no pé da carta; vazio sem usos contados. */
  protected usosCurtos(h: HabilidadeDoLivro): string {
    const descanso = h.recarga ? `, descanso ${h.recarga}` : '';
    if (h.usosRegra) {
      const regra = REGRAS_DE_USOS.find((r) => r.id === h.usosRegra)?.nome.toLowerCase();
      return regra ? `usos: ${regra}${descanso}` : '';
    }
    return h.usosMax ? `${h.usosMax} ${h.usosMax === 1 ? 'uso' : 'usos'}${descanso}` : '';
  }

  /** "3 usos, recupera no descanso longo", "Usos: modificador de Carisma, recupera no descanso curto". */
  protected usos(h: HabilidadeDoLivro): string {
    const descanso =
      h.recarga === 'curto' ? 'descanso curto' : h.recarga === 'longo' ? 'descanso longo' : '';
    let quantos = '';
    if (h.usosRegra) {
      const regra = REGRAS_DE_USOS.find((r) => r.id === h.usosRegra)?.nome.toLowerCase();
      quantos = regra ? `Usos: ${regra}` : '';
    } else if (h.usosMax) {
      quantos = h.usosMax === 1 ? '1 uso' : `${h.usosMax} usos`;
    }
    if (!quantos) return '';
    return descanso ? `${quantos}, recupera no ${descanso}` : quantos;
  }

  protected adicionar(h: HabilidadeDoLivro): void {
    if (this.conhecidas().includes(h.id)) return;
    this.escolher.emit(h);
  }
}
