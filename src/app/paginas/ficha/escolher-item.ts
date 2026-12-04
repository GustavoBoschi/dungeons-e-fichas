import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { Cartao5eTools } from '../../componentes/cartao-5etools';
import { mostrarCartaoDo5eTools } from '../../regras/cinco-e-tools';
import { corEscolhida } from '../../componentes/icones-habilidades';
import { iconeDoItem } from '../../componentes/icones-itens';
import { ICONE_DE_PENA, ICONE_DE_RITUAL } from '../../componentes/icones-magias';
import { Modal } from '../../componentes/modal';
import { CategoriaDeItem } from '../../modelos/personagem';
import { carregarCatalogoDeItens, filtrarItens, ItemDoLivro } from '../../regras/catalogo-itens';
import { CATEGORIAS_DE_ITEM, formatarPeso } from '../../regras/inventario';

/**
 * Adicionar item: primeiro a escolha entre pegar um do livro ou criar um em branco. O livro é uma mesa de cartas numa
 * janela ampla, com as categorias e a busca no alto; a carta escolhida abre à direita. Não mexe na ficha: avisa o que
 * foi escolhido (o inventário põe o item e, nas armas, o ataque).
 */
@Component({
  selector: 'app-escolher-item',
  imports: [Modal, Cartao5eTools],
  template: `
    <app-modal
      [titulo]="modo() === 'livro' ? 'Equipamento do livro' : 'Adicionar item'"
      [largo]="modo() === 'inicio'"
      [amplo]="modo() === 'livro'"
      (fechar)="fechar.emit()"
    >
      @if (modo() === 'inicio') {
        <div class="nova-escolha">
          <button type="button" class="nova-opcao" (click)="modo.set('livro')">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_LIVRO" /></svg>
            <strong>Escolher item existente</strong>
            <span
              >Armas, armaduras, equipamento de aventura, ferramentas e montarias do livro de
              regras, com o peso e o preço. As armas também entram em Combate.</span
            >
          </button>
          <button type="button" class="nova-opcao" (click)="criar.emit()">
            <svg viewBox="0 0 512 512" aria-hidden="true"><path [attr.d]="ICONE_PENA" /></svg>
            <strong>Criar novo item</strong>
            <span
              >Um item em branco para escrever o seu: um tesouro, um presente, algo inventado.</span
            >
          </button>
        </div>
      } @else {
        <div class="catalogo">
          <div class="catalogo-filtros">
            <div class="catalogo-chips" role="group" aria-label="Categoria">
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="categoria() === ''"
                (click)="categoria.set('')"
              >
                todas
              </button>
              @for (c of categorias(); track c.id) {
                <button
                  type="button"
                  class="chip"
                  [style.--cor-item]="corDa(c.id)"
                  [attr.aria-pressed]="categoria() === c.id"
                  (click)="categoria.set(c.id)"
                >
                  <span class="chip-ponto" aria-hidden="true"></span>{{ c.titulo }}
                </button>
              }
            </div>
            <div class="catalogo-pesquisa">
              <input
                class="catalogo-busca"
                type="search"
                placeholder="Buscar pelo nome, em português ou inglês"
                aria-label="Buscar item pelo nome"
                [value]="texto()"
                (input)="texto.set($any($event.target).value)"
              />
            </div>
          </div>

          @if (catalogo()) {
            <div class="catalogo-corpo" [class.com-previa]="previa()">
              <div class="catalogo-mesa" aria-label="Itens encontrados">
                @for (i of resultados(); track i.id) {
                  <button
                    type="button"
                    class="carta-cat"
                    [style.--cor-item]="corDa(i.categoria)"
                    [attr.aria-pressed]="previa()?.id === i.id"
                    (click)="previa.set(i)"
                    (dblclick)="escolher.emit(i)"
                  >
                    <span class="selo-cat" aria-hidden="true">
                      <svg viewBox="0 0 512 512"><path [attr.d]="icone(i.icone)" /></svg>
                    </span>
                    <span class="carta-cat-nome">{{ i.nome }}</span>
                    <span class="carta-cat-grupo">{{ i.grupo }}</span>
                    <span class="carta-cat-resumo">{{ i.numeros }}</span>
                    <span class="carta-cat-base">
                      @if (naFicha().includes(i.nome)) {
                        <span class="catalogo-selo">na ficha</span>
                      } @else {
                        {{ pesoECusto(i) }}
                      }
                    </span>
                  </button>
                } @empty {
                  @if (!mostrar5eTools()) {
                    <p class="catalogo-vazio">Nenhum item com esses filtros.</p>
                  }
                }
                <!-- O que não está no livro livre: a busca no 5e.tools e criar com o nome já escrito. -->
                @if (mostrar5eTools()) {
                  <app-cartao-5etools
                    [termo]="texto()"
                    artigo="o item"
                    (criar)="criarComNome.emit($event)"
                  />
                }
              </div>

              <aside
                class="catalogo-lado"
                [style.--cor-item]="previa() ? corDa(previa()!.categoria) : null"
              >
                @if (previa(); as i) {
                  <button type="button" class="catalogo-voltar" (click)="previa.set(null)">
                    ← cartas
                  </button>
                  <span class="selo-cat" aria-hidden="true">
                    <svg viewBox="0 0 512 512"><path [attr.d]="icone(i.icone)" /></svg>
                  </span>
                  <h4>{{ i.nome }}</h4>
                  <span class="catalogo-lado-sub">{{ i.grupo }}</span>
                  @if (i.numeros) {
                    <p class="catalogo-efeito">{{ i.numeros }}</p>
                  }
                  <dl class="catalogo-dados">
                    @if (i.custo) {
                      <div>
                        <dt>preço</dt>
                        <dd>{{ i.custo }}</dd>
                      </div>
                    }
                    <div>
                      <dt>peso</dt>
                      <dd>{{ i.peso ? peso(i.peso) : '—' }}</dd>
                    </div>
                    @if (i.quantidade > 1) {
                      <div>
                        <dt>vem com</dt>
                        <dd>{{ i.quantidade }}</dd>
                      </div>
                    }
                  </dl>
                  @if (i.descricao) {
                    <div class="texto-rico texto-rico-leitura" [innerHTML]="i.descricao"></div>
                  }
                  @if (i.arma) {
                    <p class="catalogo-nota">Também entra em Combate como ataque.</p>
                  }
                  <div class="catalogo-pe">
                    <span>{{ i.nomeIngles }}</span>
                    <button type="button" class="botao principal" (click)="escolher.emit(i)">
                      Adicionar à ficha
                    </button>
                  </div>
                } @else {
                  <p class="carta-vazia">
                    Escolha uma carta para ver o item inteiro. Dois cliques adicionam direto.
                  </p>
                }
              </aside>
            </div>
          } @else if (erro()) {
            <p class="carta-vazia">
              Não deu para carregar o equipamento. Confira a conexão e tente de novo.
            </p>
          } @else {
            <p class="carta-vazia">Carregando o equipamento…</p>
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
export class EscolherItem implements OnInit {
  /** Nomes dos itens que a ficha já tem, para o selo "na ficha" (dá para pôr outro igual). */
  readonly naFicha = input<readonly string[]>([]);

  readonly criar = output<void>();
  /** "Criar na minha ficha" do cartão do 5e.tools: uma entrada em branco já com o nome buscado. */
  readonly criarComNome = output<string>();
  readonly escolher = output<ItemDoLivro>();
  readonly fechar = output<void>();

  protected readonly ICONE_LIVRO = ICONE_DE_RITUAL;
  protected readonly ICONE_PENA = ICONE_DE_PENA;
  protected readonly icone = iconeDoItem;
  protected readonly peso = formatarPeso;

  protected readonly modo = signal<'inicio' | 'livro'>('inicio');
  protected readonly catalogo = signal<readonly ItemDoLivro[] | null>(null);
  protected readonly erro = signal(false);
  protected readonly texto = signal('');
  protected readonly categoria = signal<CategoriaDeItem | ''>('');
  protected readonly previa = signal<ItemDoLivro | null>(null);

  /** A busca não achou o nome exato no livro: o cartão do 5e.tools aparece no fim da lista. */
  protected readonly mostrar5eTools = computed(() =>
    mostrarCartaoDo5eTools(
      this.texto(),
      this.resultados().flatMap((r) => [r.nome, r.nomeIngles]),
    ),
  );
  protected readonly resultados = computed(() =>
    filtrarItens(this.catalogo() ?? [], { texto: this.texto(), categoria: this.categoria() }),
  );

  /** As categorias que o livro tem (tesouros não), com o nome no plural. */
  protected readonly categorias = computed(() => {
    const presentes = new Set((this.catalogo() ?? []).map((i) => i.categoria));
    const plural: Partial<Record<CategoriaDeItem, string>> = {
      arma: 'armas',
      armadura: 'armaduras',
      consumivel: 'consumíveis',
      aventura: 'aventura',
      outro: 'montarias e veículos',
    };
    return CATEGORIAS_DE_ITEM.filter((c) => presentes.has(c.id)).map((c) => ({
      id: c.id,
      titulo: plural[c.id] ?? c.nome.toLowerCase(),
    }));
  });

  ngOnInit(): void {
    // Começa a carregar já na primeira tela: quando a pessoa escolher o livro, a lista costuma estar pronta.
    carregarCatalogoDeItens().then(
      (lista) => this.catalogo.set(lista),
      () => this.erro.set(true),
    );
  }

  protected corDa(categoria: CategoriaDeItem): string {
    const cor = CATEGORIAS_DE_ITEM.find((c) => c.id === categoria)?.cor ?? 'cinza';
    return corEscolhida(cor, '--tinta-suave');
  }

  /** "1,5 kg, 15 po" no pé da carta. */
  protected pesoECusto(i: ItemDoLivro): string {
    const qtd = i.quantidade > 1 ? `${i.quantidade} × ` : '';
    return [i.peso ? qtd + formatarPeso(i.peso) : '', i.custo].filter(Boolean).join(', ');
  }
}
