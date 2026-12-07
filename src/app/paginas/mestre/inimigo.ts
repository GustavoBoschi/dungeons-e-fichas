import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BlocoInimigo } from '../../componentes/bloco-inimigo';
import { Casca } from '../../componentes/casca';
import { RecorteImagem } from '../../componentes/recorte-imagem';
import { acaoVazia, Inimigo, nomeDePasta, TIPOS_DE_ACAO, TipoDeAcao } from '../../modelos/inimigo';
import { problemaDoArquivo } from '../../regras/arquivo-de-imagem';
import { ATRIBUTOS } from '../../regras/atributos';
import { duplicarInimigo } from '../../regras/inimigos';
import { chaveDasPastas, mesmaPasta, pastasDaMesa, trocarPasta } from '../../regras/pastas';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { Cancelar, NuvemService } from '../../servicos/nuvem.service';

/** Os ND do livro, na ordem. */
const NDS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
/** Espera depois da última mudança para gravar (ms). */
const ATRASO_DA_GRAVACAO = 700;

const TEXTOS = [
  { id: 'salvaguardas', nome: 'Salvaguardas', dica: 'Des +4, Sab +2' },
  { id: 'pericias', nome: 'Perícias', dica: 'Furtividade +6' },
  { id: 'vulnerabilidades', nome: 'Vulnerabilidades', dica: 'fogo' },
  { id: 'resistencias', nome: 'Resistências', dica: 'frio; dano não mágico' },
  { id: 'imunidades', nome: 'Imunidades', dica: 'veneno; envenenado' },
  { id: 'sentidos', nome: 'Sentidos', dica: 'visão no escuro 18 m, Percepção passiva 9' },
  { id: 'idiomas', nome: 'Idiomas', dica: 'Comum, Goblin' },
] as const;

/**
 * A ficha de um inimigo, só do mestre. Abre para ver: o bloco de estatísticas grande, que já rola e muda a vida. O
 * **Editar** (`?editar=1`) mostra o editor à esquerda e o bloco como fica na mesa à direita; grava sozinho um instante
 * depois de cada mudança. A barra do alto, nos dois jeitos, troca a pasta, duplica e exclui.
 */
// Eager: os campos alteram o objeto do inimigo direto.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-inimigo',
  imports: [Casca, RouterLink, FormsModule, BlocoInimigo, RecorteImagem],
  template: `
    <app-casca>
      <div class="inimigo-pagina">
        <a class="voltar" [routerLink]="['/mesa', id(), 'painel']">← Painel da mesa</a>
        @if (inimigo(); as i) {
          <div class="inimigo-barra">
            <label class="inimigo-pasta">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M3 6.5A1.5 1.5 0 014.5 5H9l2 2.5h8.5A1.5 1.5 0 0121 9v8.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z"
                />
              </svg>
              <span class="sr">Pasta</span>
              @if (criandoPasta()) {
                <input
                  #novaPasta
                  class="inimigo-pasta-nova"
                  placeholder="Nome da pasta"
                  aria-label="Nome da pasta nova"
                  maxlength="40"
                  (keydown.enter)="criarPasta(novaPasta.value)"
                  (keydown.escape)="criandoPasta.set(false)"
                  (blur)="criarPasta(novaPasta.value)"
                />
              } @else {
                <select (change)="escolherPasta($any($event.target))" aria-label="Pasta do inimigo">
                  <option value="" [selected]="!i.pasta">Sem pasta</option>
                  @for (p of pastas(); track p) {
                    <option [value]="p" [selected]="p === i.pasta">{{ p }}</option>
                  }
                  <option value="__nova">Nova pasta…</option>
                </select>
              }
            </label>
            <span class="inimigo-barra-acoes">
              @if (confirmando()) {
                <span class="aviso-excluir">Excluir este inimigo?</span>
                <button type="button" class="botao perigo" (click)="excluir()">Excluir</button>
                <button type="button" class="botao-texto" (click)="confirmando.set(false)">
                  Cancelar
                </button>
              } @else {
                <button type="button" class="botao-texto" (click)="duplicar()">Duplicar</button>
                <button type="button" class="botao-texto" (click)="confirmando.set(true)">
                  Excluir
                </button>
                @if (editando()) {
                  <button type="button" class="botao principal" (click)="mudarModo(false)">
                    Ver a ficha
                  </button>
                } @else {
                  <button type="button" class="botao principal" (click)="mudarModo(true)">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                    </svg>
                    Editar
                  </button>
                }
              }
            </span>
          </div>
          @if (!editando()) {
            <div class="inimigo-ver">
              <app-bloco-inimigo [inimigo]="i" [mesa]="id()" (mudou)="vidaMudou($event)" />
            </div>
          } @else {
            <div class="inimigo-colunas" (input)="salvarDepois()" (change)="salvarDepois()">
              <form class="formulario inimigo-form" (submit)="$event.preventDefault()">
                <div class="inimigo-cabeca">
                  <label class="inimigo-retrato" title="Enviar imagem">
                    @if (i.imagem) {
                      <img [src]="i.imagem" alt="" />
                    } @else {
                      <span>+ imagem</span>
                    }
                    <input
                      type="file"
                      class="sr"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      (change)="escolherArquivo($any($event.target))"
                    />
                  </label>
                  <div class="inimigo-nomes">
                    <label class="campo">
                      <span>Nome</span>
                      <input [(ngModel)]="i.nome" name="nome" placeholder="Ex.: Goblin" />
                    </label>
                    <label class="campo">
                      <span>Tamanho, tipo e tendência</span>
                      <input
                        [(ngModel)]="i.descricao"
                        name="descricao"
                        placeholder="Ex.: Humanoide pequeno (goblinoide), neutro e mau"
                      />
                    </label>
                  </div>
                </div>
                @if (avisoDaImagem()) {
                  <p class="lista-erro" role="alert">{{ avisoDaImagem() }}</p>
                }

                <div class="inimigo-grade">
                  <label class="campo">
                    <span>CA</span>
                    <input type="number" [(ngModel)]="i.ca" name="ca" />
                  </label>
                  <label class="campo campo-largo">
                    <span>De onde vem a CA</span>
                    <input
                      [(ngModel)]="i.caNota"
                      name="caNota"
                      placeholder="armadura de couro, escudo"
                    />
                  </label>
                  <label class="campo">
                    <span>Vida máxima</span>
                    <input type="number" [(ngModel)]="i.pvMax" name="pvMax" />
                  </label>
                  <label class="campo">
                    <span>Vida atual</span>
                    <input type="number" [(ngModel)]="i.pvAtual" name="pvAtual" />
                  </label>
                  <label class="campo">
                    <span>Dados de vida</span>
                    <input [(ngModel)]="i.dadosDeVida" name="dadosDeVida" placeholder="2d6" />
                  </label>
                  <label class="campo">
                    <span>Deslocamento</span>
                    <input [(ngModel)]="i.deslocamento" name="deslocamento" />
                  </label>
                  <label class="campo">
                    <span>Nível de desafio</span>
                    <select [(ngModel)]="i.nd" name="nd">
                      @for (nd of NDS; track nd) {
                        <option [value]="nd">{{ nd }}</option>
                      }
                    </select>
                  </label>
                </div>

                <div class="inimigo-atributos">
                  @for (a of ATRIBUTOS; track a.id) {
                    <label class="campo">
                      <span>{{ a.abrev }}</span>
                      <input
                        type="number"
                        [(ngModel)]="i.atributos[a.id]"
                        [name]="'at-' + a.id"
                        [attr.aria-label]="a.nome"
                      />
                    </label>
                  }
                </div>

                <div class="inimigo-textos">
                  @for (t of TEXTOS; track t.id) {
                    <label class="campo">
                      <span>{{ t.nome }}</span>
                      <input
                        [(ngModel)]="i[t.id]"
                        [name]="t.id"
                        [attr.aria-label]="t.nome"
                        [placeholder]="t.dica"
                      />
                    </label>
                  }
                </div>

                @for (t of TIPOS; track t.id) {
                  <section class="inimigo-acoes">
                    <div class="secao-topo">
                      <h3>{{ t.nome }}</h3>
                      <button type="button" class="botao" (click)="adicionarAcao(t.id)">
                        + Adicionar
                      </button>
                    </div>
                    @for (a of acoesDo(t.id); track a.id) {
                      <div class="inimigo-acao">
                        <input
                          class="inimigo-acao-nome"
                          [(ngModel)]="a.nome"
                          [name]="'nome-' + a.id"
                          placeholder="Nome (ex.: Cimitarra)"
                          aria-label="Nome da ação"
                        />
                        <textarea
                          [(ngModel)]="a.texto"
                          [name]="'texto-' + a.id"
                          rows="2"
                          placeholder="O que ela faz"
                          aria-label="Texto da ação"
                        ></textarea>
                        <div class="inimigo-acao-numeros">
                          <label>
                            <span>Acerto</span>
                            <input
                              type="number"
                              [(ngModel)]="a.acerto"
                              [name]="'acerto-' + a.id"
                              placeholder="—"
                            />
                          </label>
                          <label>
                            <span>Dano</span>
                            <input
                              [(ngModel)]="a.dano"
                              [name]="'dano-' + a.id"
                              placeholder="1d6+2"
                            />
                          </label>
                          <label>
                            <span>Tipo</span>
                            <input
                              [(ngModel)]="a.tipoDano"
                              [name]="'tipo-' + a.id"
                              placeholder="cortante"
                            />
                          </label>
                          <button
                            type="button"
                            class="botao-icone"
                            (click)="tirarAcao(a.id)"
                            [attr.aria-label]="'Tirar ' + (a.nome || 'a ação')"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M6 6l12 12M18 6L6 18" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    }
                  </section>
                }

                <label class="campo">
                  <span>Anotações do mestre</span>
                  <textarea [(ngModel)]="i.notas" name="notas" rows="3"></textarea>
                </label>
              </form>

              <aside class="inimigo-previa">
                <span class="inimigo-previa-titulo">Como fica na mesa</span>
                <app-bloco-inimigo [inimigo]="i" [mesa]="id()" (mudou)="vidaMudou($event)" />
              </aside>
            </div>
          }
        } @else if (carregado()) {
          <p class="inimigo-vazio">
            Este inimigo não existe ou é de outra mesa. Só o mestre da mesa vê as fichas de inimigo.
          </p>
        } @else {
          <p class="inimigo-vazio">Buscando o inimigo…</p>
        }
      </div>
    </app-casca>

    @if (recortando(); as arquivo) {
      <app-recorte-imagem
        [arquivo]="arquivo"
        (salvar)="usarImagem($event)"
        (cancelar)="recortando.set(null)"
      />
    }
  `,
})
export class InimigoPagina {
  /** A mesa (rota `mesa/:id/inimigo/:inimigo`). */
  readonly id = input.required<string>();
  readonly inimigoId = input.required<string>({ alias: 'inimigo' });
  /** `?editar=1`: abre no editor (o inimigo em branco, recém-criado, vem assim). */
  readonly editar = input<string | undefined>();

  private readonly nuvem = inject(NuvemService);
  private readonly router = inject(Router);
  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly TIPOS = TIPOS_DE_ACAO;
  protected readonly TEXTOS = TEXTOS;
  protected readonly NDS = NDS;
  /** O inimigo sendo editado (o mesmo objeto, alterado pelos campos). */
  protected readonly inimigo = signal<Inimigo | null>(null, { equal: () => false });
  protected readonly carregado = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly recortando = signal<Blob | null>(null);
  protected readonly avisoDaImagem = signal('');
  protected readonly editando = computed(() => this.editar() === '1');
  /** O campo do nome no lugar da lista de pastas ("Nova pasta…"). */
  protected readonly criandoPasta = signal(false);
  private readonly todosOsInimigos = signal<Inimigo[]>([]);
  /** As pastas da mesa: as dos inimigos e as vazias que o mestre criou no painel. */
  protected readonly pastas = computed(() =>
    pastasDaMesa(this.todosOsInimigos(), lerLocal<string[]>(chaveDasPastas(this.id())) ?? []),
  );
  private todos: Inimigo[] = [];
  private parar: Cancelar | undefined;
  private espera: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const mesa = this.id();
      const alvo = this.inimigoId();
      this.parar?.();
      this.parar = this.nuvem.observarInimigos(mesa, (lista) => {
        this.todos = lista;
        this.todosOsInimigos.set(lista);
        this.carregado.set(true);
        // O que chega do banco só entra se a pessoa não está no meio de uma edição (senão apagaria o que ela digita).
        if (!this.espera) this.inimigo.set(lista.find((i) => i.id === alvo) ?? null);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.parar?.();
      if (this.espera) this.salvarAgora();
    });
  }

  protected mudarModo(editar: boolean): void {
    if (!editar && this.espera) this.salvarAgora();
    this.router.navigate([], {
      queryParams: { editar: editar ? 1 : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected escolherPasta(campo: HTMLSelectElement): void {
    if (campo.value === '__nova') {
      campo.value = this.inimigo()?.pasta ?? '';
      this.criandoPasta.set(true);
      setTimeout(() => document.querySelector<HTMLInputElement>('.inimigo-pasta-nova')?.focus());
      return;
    }
    this.moverPara(campo.value);
  }

  /** O nome digitado em "Nova pasta…" (Enter ou sair do campo); vazio ou Esc deixa a pasta como estava. */
  protected criarPasta(nome: string): void {
    if (!this.criandoPasta()) return;
    this.criandoPasta.set(false);
    const limpo = nomeDePasta(nome);
    if (!limpo) return;
    // Guardada como as do painel: continua lá mesmo se este inimigo sair dela.
    const chave = chaveDasPastas(this.id());
    gravarLocal(chave, trocarPasta(lerLocal<string[]>(chave) ?? [], limpo, limpo));
    this.moverPara(limpo);
  }

  /** Põe o inimigo na pasta (um nome novo cria a pasta; '' tira de todas) e grava na hora. */
  protected moverPara(nome: string): void {
    const i = this.inimigo();
    if (!i) return;
    const limpo = nomeDePasta(nome);
    // A grafia de uma pasta que já existe ("cripta" vira "Cripta").
    i.pasta = this.pastas().find((p) => mesmaPasta(p, limpo)) ?? limpo;
    this.inimigo.set(i);
    this.salvarAgora();
  }

  protected acoesDo(tipo: TipoDeAcao) {
    return this.inimigo()?.acoes.filter((a) => a.tipo === tipo) ?? [];
  }

  protected adicionarAcao(tipo: TipoDeAcao): void {
    const i = this.inimigo();
    if (!i) return;
    i.acoes.push(acaoVazia(tipo));
    this.inimigo.set(i);
    this.salvarDepois();
  }

  protected tirarAcao(id: string): void {
    const i = this.inimigo();
    if (!i) return;
    i.acoes = i.acoes.filter((a) => a.id !== id);
    this.inimigo.set(i);
    this.salvarDepois();
  }

  protected salvarDepois(): void {
    clearTimeout(this.espera);
    this.inimigo.set(this.inimigo());
    this.espera = setTimeout(() => this.salvarAgora(), ATRASO_DA_GRAVACAO);
  }

  private salvarAgora(): void {
    clearTimeout(this.espera);
    this.espera = undefined;
    const i = this.inimigo();
    if (i) this.nuvem.gravarInimigo(this.id(), { ...i, atualizadoEm: Date.now() });
  }

  /** Dano e cura vindos do bloco. */
  protected vidaMudou(novo: Inimigo): void {
    const i = this.inimigo();
    if (!i) return;
    i.pvAtual = novo.pvAtual;
    this.inimigo.set(i);
    this.salvarDepois();
  }

  protected escolherArquivo(campo: HTMLInputElement): void {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    const problema = problemaDoArquivo(arquivo);
    this.avisoDaImagem.set(problema ?? '');
    if (!problema) this.recortando.set(arquivo);
  }

  protected usarImagem(dados: string): void {
    const i = this.inimigo();
    this.recortando.set(null);
    if (!i) return;
    i.imagem = dados;
    this.inimigo.set(i);
    this.salvarDepois();
  }

  protected duplicar(): void {
    const i = this.inimigo();
    if (!i) return;
    this.salvarAgora();
    const copia = duplicarInimigo(
      i,
      this.todos.map((x) => x.nome),
    );
    this.nuvem.gravarInimigo(this.id(), copia);
    // A cópia abre do jeito em que o mestre estava: editando ou só vendo.
    this.router.navigate(['/mesa', this.id(), 'inimigo', copia.id], {
      queryParams: { editar: this.editando() ? 1 : null },
    });
  }

  protected excluir(): void {
    clearTimeout(this.espera);
    this.espera = undefined;
    this.nuvem.apagarInimigo(this.id(), this.inimigoId());
    this.router.navigate(['/mesa', this.id(), 'painel']);
  }
}
