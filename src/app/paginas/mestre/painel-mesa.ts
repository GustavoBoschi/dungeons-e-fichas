import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Casca } from '../../componentes/casca';
import { EscolherInimigo, InimigoEscolhido } from '../../componentes/escolher-inimigo';
import { RecorteImagem } from '../../componentes/recorte-imagem';
import { Inimigo, nomeDePasta } from '../../modelos/inimigo';
import { encontroDe } from '../../regras/catalogo-monstros';
import { Personagem } from '../../modelos/personagem';
import { problemaDoArquivo } from '../../regras/arquivo-de-imagem';
import { duplicarInimigo, xpDoNd } from '../../regras/inimigos';
import { linkDoConvite } from '../../regras/links';
import {
  agruparPorPasta,
  chaveDasPastas,
  GrupoDePasta,
  mesmaPasta,
  pastasDaMesa,
  trocarPasta,
} from '../../regras/pastas';
import { gravarLocal, lerLocal } from '../../servicos/armazenamento';
import { inicialDoNome } from '../../regras/retrato';
import { caDoPersonagem, percepcaoPassiva } from '../../regras/calculos';
import { rolarIniciativa } from '../../regras/combate';
import { EntradaDeIniciativa } from '../../regras/iniciativa';
import { estadoDaVida, porcentagemDaVida, textoDaVida } from '../../regras/vida';
import { corDoPersonagem } from '../../componentes/cor-do-personagem';
import { ContaService } from '../../servicos/conta.service';
import { FichasService } from '../../servicos/fichas.service';
import { MesasService } from '../../servicos/mesas.service';
import { Cancelar, MesaRemota, NuvemService } from '../../servicos/nuvem.service';

/**
 * Um encontro do painel: uma pasta de inimigos. `combate` = algum deles já está na iniciativa; `pronto` = tem inimigos;
 * `vazio` = a pasta ainda não tem nenhum.
 */
interface Encontro {
  pasta: string;
  inimigos: Inimigo[];
  xp: number;
  estado: 'combate' | 'pronto' | 'vazio';
}

/** O desenho da pasta nos botões e títulos. */
const PASTA =
  'M3 6.5A1.5 1.5 0 014.5 5H9l2 2.5h8.5A1.5 1.5 0 0121 9v8.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z';

/**
 * O painel do mestre de uma mesa (a primeira página ao criá-la): a capa, convidar, ir para a mesa onde os jogadores
 * estão, os personagens da mesa e os inimigos que o mestre prepara (só ele os vê), organizados em pastas. A pasta
 * vazia fica guardada no navegador (`chaveDasPastas`); a de um inimigo vai na ficha dele.
 */
@Component({
  selector: 'app-painel-mesa',
  imports: [Casca, RouterLink, RecorteImagem, EscolherInimigo],
  template: `
    <app-casca>
      <div class="painel-mesa">
        @if (mesa(); as m) {
          @if (!souMestre()) {
            <p class="inimigo-vazio">
              Este é o painel do mestre. <a [routerLink]="['/mesa', m.id]">Ir para a mesa</a>
            </p>
          } @else {
            <!-- A capa é uma faixa: a imagem do mestre (ou a paisagem desenhada) atrás do título e dos botões. -->
            <header class="painel-capa" [class.com-imagem]="!!m.imagem">
              @if (m.imagem) {
                <img class="painel-capa-fundo" [src]="m.imagem" alt="" />
              } @else {
                <svg
                  class="painel-capa-fundo"
                  viewBox="0 0 1200 220"
                  preserveAspectRatio="xMidYMax slice"
                  aria-hidden="true"
                >
                  <path
                    class="longe"
                    d="M0 220V130l80-36 60 26 110-62 100 54 70-18 140 72 110-82 130 64 80-28 110 46 130-74 80 40v126z"
                  />
                  <path
                    class="perto"
                    d="M0 220v-36l150-28 130 36 190-46 170 36 150-28 200 46 210-40v60z"
                  />
                </svg>
              }
              <div class="painel-capa-texto">
                <span class="papel mestre">mestre</span>
                <h1>{{ m.nome || 'Mesa sem nome' }}</h1>
              </div>
              <div class="painel-acoes">
                <button type="button" class="botao painel-convidar" (click)="convidar(m.id)">
                  {{ conviteCopiado() ? 'Link copiado' : 'Convidar jogadores' }}
                </button>
                <a class="botao principal painel-ir" [routerLink]="['/mesa', m.id]"
                  >Ir para a mesa</a
                >
              </div>
              <div class="painel-capa-trocar">
                <label class="botao-texto">
                  {{ m.imagem ? 'Trocar a capa' : 'Pôr uma capa' }}
                  <input
                    type="file"
                    class="sr"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    (change)="escolherArquivo($any($event.target))"
                  />
                </label>
                @if (m.imagem) {
                  <button type="button" class="botao-texto" (click)="tirarCapa(m.id)">
                    Tirar a capa
                  </button>
                }
              </div>
            </header>
            @if (avisoDaImagem()) {
              <p class="lista-erro" role="alert">{{ avisoDaImagem() }}</p>
            }
            @if (conviteManual()) {
              <input
                class="campo-linha"
                readonly
                [value]="linkDoConvite(m.id)"
                aria-label="Link do convite (copie à mão)"
                (focus)="$any($event.target).select()"
              />
            }

            <div class="preparo">
              <section class="encontros" aria-labelledby="titulo-encontros">
                <div class="inicio-sec">
                  <h2 id="titulo-encontros">Encontros</h2>
                </div>
                @for (e of encontros(); track e.pasta) {
                  <article class="encontro" [attr.data-estado]="e.estado">
                    <div class="encontro-corpo">
                      <span class="encontro-titulo">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="PASTA" /></svg>
                        <b>{{ e.pasta }}</b>
                        <span class="encontro-estado">{{
                          e.estado === 'combate'
                            ? 'no combate'
                            : e.estado === 'pronto'
                              ? 'pronto'
                              : 'vazio'
                        }}</span>
                      </span>
                      <span class="encontro-linha">
                        @if (e.inimigos.length) {
                          <span class="encontro-rostos" aria-hidden="true">
                            @for (i of e.inimigos.slice(0, 6); track i.id) {
                              <span>
                                @if (i.imagem) {
                                  <img [src]="i.imagem" alt="" />
                                } @else {
                                  {{ inicial(i.nome || '?') }}
                                }
                              </span>
                            }
                            @if (e.inimigos.length > 6) {
                              <span class="encontro-mais">+{{ e.inimigos.length - 6 }}</span>
                            }
                          </span>
                          <span
                            >{{ e.inimigos.length }}
                            {{ e.inimigos.length === 1 ? 'inimigo' : 'inimigos' }}
                            @if (e.xp) {
                              · {{ e.xp.toLocaleString('pt-BR') }} XP
                            }
                          </span>
                        } @else {
                          <span>Pasta vazia: ponha os inimigos pelo bestiário.</span>
                        }
                      </span>
                    </div>
                    <div class="encontro-acoes">
                      @if (e.estado === 'combate') {
                        <button type="button" class="botao principal" (click)="comecar(m.id, e)">
                          Voltar ao combate
                        </button>
                      } @else if (e.estado === 'pronto') {
                        <button type="button" class="botao principal" (click)="comecar(m.id, e)">
                          Começar este combate
                        </button>
                      } @else {
                        <button type="button" class="botao" (click)="novoInimigo(e.pasta)">
                          Abrir o bestiário
                        </button>
                      }
                      @if (e.inimigos.length) {
                        <button type="button" class="botao-texto" (click)="verPasta(e.pasta)">
                          Ver os inimigos
                        </button>
                      }
                    </div>
                  </article>
                } @empty {
                  <p class="inicio-vazio">
                    Crie uma pasta para cada encontro (a cripta, a emboscada na estrada) e ponha os
                    inimigos nela: daqui ela começa o combate, com a iniciativa rolada.
                  </p>
                }
                @if (criandoPasta() === 'encontros') {
                  <input
                    #novoEncontro
                    class="pasta-nova encontro-nome-novo"
                    placeholder="Nome do encontro"
                    aria-label="Nome do encontro novo"
                    maxlength="40"
                    (keydown.enter)="criarPasta(novoEncontro.value)"
                    (keydown.escape)="criandoPasta.set(null)"
                    (blur)="criarPasta(novoEncontro.value)"
                  />
                } @else {
                  <button type="button" class="encontro-novo" (click)="comecarPasta('encontros')">
                    + Novo encontro
                  </button>
                }
              </section>

              <section class="grupo" aria-labelledby="titulo-grupo">
                <div class="inicio-sec">
                  <h2 id="titulo-grupo">O grupo</h2>
                </div>
                @if (personagens().length) {
                  <ul class="grupo-lista">
                    @for (p of personagens(); track p.id; let n = $index) {
                      <li [style.--cor-item]="cor(p)">
                        <a
                          class="grupo-linha"
                          [routerLink]="['/ficha', p.id]"
                          [queryParams]="{ mesa: m.id }"
                          [title]="'Abrir a ficha de ' + (p.nome || 'Sem nome')"
                        >
                          <span class="grupo-retrato" aria-hidden="true">
                            @if (p.detalhes.aparenciaImagem) {
                              <img [src]="p.detalhes.aparenciaImagem" alt="" />
                            } @else {
                              {{ inicial(p.nome || '?') }}
                            }
                          </span>
                          <span class="grupo-nome">
                            <span
                              ><b>{{ p.nome || 'Sem nome' }}</b>
                              <small>{{ classeENivel(p) }}</small></span
                            >
                            <span class="grupo-vida">
                              <span
                                class="vida-barra"
                                aria-hidden="true"
                                [attr.data-vida]="estadoDaVida(p)"
                              >
                                <span
                                  class="vida-preenchida"
                                  [style.width.%]="porcentagemDaVida(p)"
                                ></span>
                              </span>
                              <small>{{ textoDaVida(p) || '–' }}</small>
                            </span>
                          </span>
                          <span class="grupo-numero" title="Classe de armadura"
                            ><small>CA</small><b>{{ caDoPersonagem(p) }}</b></span
                          >
                          <span class="grupo-numero" title="Percepção passiva"
                            ><small>Perc.</small><b>{{ percepcaoPassiva(p) }}</b></span
                          >
                        </a>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="inicio-vazio">Ninguém ainda: mande o convite para os jogadores.</p>
                }
              </section>
            </div>

            <section id="inimigos-da-mesa" class="biblioteca" aria-labelledby="titulo-inimigos">
              <div class="biblioteca-topo">
                <h2 id="titulo-inimigos">Inimigos</h2>
                <span class="biblioteca-acoes">
                  @if (criandoPasta() === 'biblioteca') {
                    <input
                      #novaPasta
                      class="pasta-nova"
                      placeholder="Nome da pasta"
                      aria-label="Nome da pasta nova"
                      maxlength="40"
                      (keydown.enter)="criarPasta(novaPasta.value)"
                      (keydown.escape)="criandoPasta.set(null)"
                      (blur)="criarPasta(novaPasta.value)"
                    />
                  } @else {
                    <button type="button" class="botao" (click)="comecarPasta('biblioteca')">
                      Nova pasta
                    </button>
                  }
                  <button
                    type="button"
                    class="botao principal painel-novo-botao"
                    (click)="novoInimigo('')"
                  >
                    Novo inimigo
                  </button>
                </span>
              </div>

              <!-- Marcar inimigos abre esta barra: mudar de pasta, duplicar ou excluir todos os marcados. -->
              @if (marcados().length) {
                <div class="selecao" role="toolbar" aria-label="Inimigos marcados">
                  <b
                    >{{ marcados().length }}
                    {{ marcados().length === 1 ? 'marcado' : 'marcados' }}</b
                  >
                  @if (excluindoMarcados()) {
                    <span class="aviso-excluir">Excluir de vez?</span>
                    <button type="button" class="botao perigo" (click)="excluirMarcados()">
                      Excluir
                    </button>
                    <button
                      type="button"
                      class="botao-texto"
                      (click)="excluindoMarcados.set(false)"
                    >
                      Cancelar
                    </button>
                  } @else {
                    <span class="selecao-mover" role="group" aria-label="Mover para a pasta">
                      <small>Mover para</small>
                      @for (p of pastas(); track p) {
                        <button type="button" (click)="moverMarcados(p)">
                          {{ p }}
                        </button>
                      }
                      <button type="button" (click)="moverMarcados('')">Sem pasta</button>
                    </span>
                    <span class="selecao-acoes">
                      <button type="button" class="botao-texto" (click)="duplicarMarcados()">
                        Duplicar
                      </button>
                      <button
                        type="button"
                        class="botao-texto"
                        (click)="excluindoMarcados.set(true)"
                      >
                        Excluir
                      </button>
                      <button type="button" class="botao-texto" (click)="desmarcar()">
                        Desmarcar
                      </button>
                    </span>
                  }
                </div>
              }

              @for (g of grupos(); track g.pasta) {
                @let fechada = fechadas().includes(g.pasta);
                <div
                  class="pasta"
                  [attr.data-pasta]="g.pasta"
                  [class.alvo]="sobre() === g.pasta"
                  (dragover)="arrastandoSobre($event, g.pasta)"
                  (dragleave)="saiu($event)"
                  (drop)="soltar($event, g.pasta)"
                >
                  <div class="pasta-cabeca">
                    @if (renomeando() === g.pasta) {
                      <input
                        #nomeDaPasta
                        class="pasta-renomear"
                        [value]="g.pasta"
                        aria-label="Novo nome da pasta"
                        maxlength="40"
                        (keydown.enter)="renomearPasta(g.pasta, nomeDaPasta.value)"
                        (keydown.escape)="renomeando.set(null)"
                        (blur)="renomearPasta(g.pasta, nomeDaPasta.value)"
                      />
                    } @else {
                      <button
                        type="button"
                        class="pasta-abrir"
                        [attr.aria-expanded]="!fechada"
                        (click)="alternarPasta(g.pasta)"
                      >
                        <svg class="pasta-seta" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                        <svg class="pasta-icone" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            [attr.d]="PASTA"
                            [attr.stroke-dasharray]="g.pasta ? null : '2.5 2.5'"
                          />
                        </svg>
                        <b>{{ g.pasta || 'Sem pasta' }}</b>
                        <small>{{ g.inimigos.length }}</small>
                      </button>
                    }
                    <span class="pasta-acoes">
                      @if (apagandoPasta() === g.pasta) {
                        <span class="aviso-excluir"
                          >Apagar a pasta? Os inimigos ficam sem pasta.</span
                        >
                        <button type="button" class="botao perigo" (click)="apagarPasta(g.pasta)">
                          Apagar
                        </button>
                        <button type="button" class="botao-texto" (click)="apagandoPasta.set(null)">
                          Cancelar
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="botao-icone"
                          (click)="novoInimigo(g.pasta)"
                          [title]="'Novo inimigo em ' + (g.pasta || 'Sem pasta')"
                          [attr.aria-label]="'Novo inimigo em ' + (g.pasta || 'Sem pasta')"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 5v14M5 12h14" />
                          </svg>
                        </button>
                        @if (g.pasta) {
                          <button
                            type="button"
                            class="botao-icone"
                            (click)="comecarRenomear(g.pasta)"
                            title="Renomear a pasta"
                            [attr.aria-label]="'Renomear a pasta ' + g.pasta"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            class="botao-icone"
                            (click)="apagandoPasta.set(g.pasta)"
                            title="Apagar a pasta"
                            [attr.aria-label]="'Apagar a pasta ' + g.pasta"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />
                            </svg>
                          </button>
                        }
                      }
                    </span>
                  </div>
                  @if (!fechada) {
                    @if (g.inimigos.length) {
                      <ul class="pasta-lista">
                        @for (i of g.inimigos; track i.id) {
                          <li
                            class="painel-inimigo"
                            draggable="true"
                            [class.marcado]="marcados().includes(i.id)"
                            [class.arrastando]="arrastando() === i.id"
                            (dragstart)="pegar($event, i)"
                            (dragend)="soltou()"
                          >
                            <input
                              type="checkbox"
                              class="painel-inimigo-marcar"
                              [checked]="marcados().includes(i.id)"
                              (change)="marcar(i.id)"
                              [attr.aria-label]="'Marcar ' + (i.nome || 'o inimigo')"
                            />
                            <a
                              class="painel-inimigo-abrir"
                              [routerLink]="['/mesa', m.id, 'inimigo', i.id]"
                              draggable="false"
                            >
                              <span class="painel-inimigo-retrato" aria-hidden="true">
                                @if (i.imagem) {
                                  <img [src]="i.imagem" alt="" />
                                } @else {
                                  {{ inicial(i.nome || '?') }}
                                }
                              </span>
                              <b>{{ i.nome || 'Sem nome' }}</b>
                              <small>{{ linhaDoInimigo(i) }}</small>
                            </a>
                            <button
                              type="button"
                              class="botao-icone"
                              (click)="duplicar(i)"
                              title="Duplicar"
                              [attr.aria-label]="'Duplicar ' + (i.nome || 'o inimigo')"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="8" y="8" width="11" height="11" rx="2" />
                                <path d="M5 15V6a1 1 0 011-1h9" />
                              </svg>
                            </button>
                          </li>
                        }
                      </ul>
                    } @else {
                      <p class="pasta-vazia">
                        Vazia. Marque inimigos e use <b>Mover para</b>, arraste-os até aqui ou crie
                        um no <b>+</b>.
                      </p>
                    }
                  }
                </div>
              } @empty {
                <p class="inicio-vazio">
                  Nenhum inimigo ainda. <b>Novo inimigo</b> traz um monstro do livro ou cria a ficha
                  do zero; as pastas organizam por encontro.
                </p>
              }
            </section>
          }
        } @else if (mesa() === null) {
          <p class="inimigo-vazio">Esta mesa não existe ou o link está incompleto.</p>
        } @else {
          <p class="inimigo-vazio">Buscando a mesa…</p>
        }
      </div>
    </app-casca>

    @if (escolhendo()) {
      <app-escolher-inimigo
        [naMesa]="nomesDosInimigos()"
        [pasta]="pastaDoNovo()"
        (escolher)="criarInimigos($event)"
        (fechar)="escolhendo.set(false)"
      />
    }

    @if (recortando(); as arquivo) {
      <app-recorte-imagem
        [arquivo]="arquivo"
        forma="capa"
        (salvar)="usarCapa($event)"
        (cancelar)="recortando.set(null)"
      />
    }
  `,
})
export class PainelMesaPagina {
  readonly id = input.required<string>();

  private readonly nuvem = inject(NuvemService);
  private readonly mesas = inject(MesasService);
  private readonly fichasService = inject(FichasService);
  private readonly conta = inject(ContaService);
  private readonly router = inject(Router);
  protected readonly linkDoConvite = linkDoConvite;
  protected readonly inicial = inicialDoNome;
  protected readonly porcentagemDaVida = porcentagemDaVida;
  protected readonly estadoDaVida = estadoDaVida;
  protected readonly textoDaVida = textoDaVida;
  protected readonly caDoPersonagem = caDoPersonagem;
  protected readonly percepcaoPassiva = percepcaoPassiva;
  protected readonly PASTA = PASTA;

  /** undefined = carregando; null = não existe. */
  protected readonly mesa = signal<MesaRemota | null | undefined>(undefined);
  protected readonly inimigos = signal<Inimigo[]>([]);
  private readonly iniciativa = signal<EntradaDeIniciativa[]>([]);
  private readonly fichas = signal<Record<string, Personagem | null>>({});
  /** O bestiário aberto (o "Novo inimigo") e a pasta onde o que vier dele entra. */
  protected readonly escolhendo = signal(false);
  protected readonly pastaDoNovo = signal('');
  protected readonly nomesDosInimigos = computed(() => this.inimigos().map((i) => i.nome));
  protected readonly conviteCopiado = signal(false);
  protected readonly conviteManual = signal(false);
  protected readonly recortando = signal<Blob | null>(null);
  protected readonly avisoDaImagem = signal('');
  /** As pastas criadas no painel que ainda não têm inimigo (as outras vêm dos inimigos). */
  private readonly vazias = signal<string[]>([]);
  protected readonly pastas = computed(() => pastasDaMesa(this.inimigos(), this.vazias()));
  /** Onde o campo da pasta nova está aberto: na lista dos encontros ou na biblioteca. */
  protected readonly criandoPasta = signal<'encontros' | 'biblioteca' | null>(null);
  /** A pasta com o campo do nome aberto e a que pede confirmação para apagar. */
  protected readonly renomeando = signal<string | null>(null);
  protected readonly apagandoPasta = signal<string | null>(null);
  /** As pastas recolhidas na biblioteca ('' = os sem pasta), guardadas neste navegador. */
  protected readonly fechadas = signal<string[]>([]);
  /** Os inimigos marcados, para mover de pasta, duplicar ou excluir juntos. */
  protected readonly marcados = signal<string[]>([]);
  protected readonly excluindoMarcados = signal(false);
  /** O inimigo sendo arrastado e a pasta embaixo dele agora. */
  protected readonly arrastando = signal<string | null>(null);
  protected readonly sobre = signal<string | null>(null);
  /** A biblioteca: todas as pastas (as vazias também) e, no fim, os sem pasta, se houver. */
  protected readonly grupos = computed((): GrupoDePasta[] =>
    agruparPorPasta(this.inimigos(), this.pastas()),
  );
  private readonly ouvindoFichas = new Map<string, Cancelar>();
  private pararMesa: Cancelar | undefined;
  private pararInimigos: Cancelar | undefined;
  private pararIniciativa: Cancelar | undefined;

  protected readonly souMestre = computed(() => {
    const m = this.mesa();
    return !!m && (!m.dono || m.dono === this.conta.usuario()?.uid);
  });
  protected readonly personagens = computed(() => {
    const fichas = this.fichas();
    return (this.mesa()?.fichas ?? []).flatMap((id) => (fichas[id] ? [fichas[id]!] : []));
  });
  /** Cada pasta (inclusive as vazias) vira um encontro; os inimigos sem pasta ficam só na biblioteca. */
  protected readonly encontros = computed((): Encontro[] => {
    const naIniciativa = new Set(
      this.iniciativa()
        .filter((e) => e.valor !== null)
        .map((e) => e.id),
    );
    return agruparPorPasta(this.inimigos(), this.pastas())
      .filter((g) => g.pasta)
      .map((g) => ({
        pasta: g.pasta,
        inimigos: g.inimigos,
        xp: g.inimigos.reduce((soma, i) => soma + (xpDoNd(i.nd) ?? 0), 0),
        estado: g.inimigos.some((i) => naIniciativa.has(i.id))
          ? 'combate'
          : g.inimigos.length
            ? 'pronto'
            : 'vazio',
      }));
  });
  constructor() {
    effect(() => {
      const id = this.id();
      this.vazias.set(lerLocal<string[]>(chaveDasPastas(id)) ?? []);
      this.fechadas.set(lerLocal<string[]>(`fichas.pastasFechadas.${id}`) ?? []);
      this.marcados.set([]);
      this.pararMesa?.();
      this.pararMesa = this.mesas.observar(id, (m) => {
        this.mesa.set(m);
        if (m) this.seguirFichas(m.fichas);
        if (m && (!m.dono || m.dono === this.conta.usuario()?.uid))
          this.mesas.lembrar(m.id, m.nome);
      });
    });
    // Os inimigos: só o mestre (as regras recusam os outros).
    effect(() => {
      const m = this.mesa();
      const mestre = this.souMestre();
      this.pararInimigos?.();
      this.pararInimigos = undefined;
      this.pararIniciativa?.();
      this.pararIniciativa = undefined;
      if (m && mestre) {
        this.pararInimigos = this.nuvem.observarInimigos(m.id, (l) => this.inimigos.set(l));
        this.pararIniciativa = this.nuvem.observarIniciativa(m.id, (l) => this.iniciativa.set(l));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.pararMesa?.();
      this.pararInimigos?.();
      this.pararIniciativa?.();
      for (const parar of this.ouvindoFichas.values()) parar();
    });
  }

  private seguirFichas(ids: string[]): void {
    for (const [id, parar] of [...this.ouvindoFichas]) {
      if (ids.includes(id)) continue;
      parar();
      this.ouvindoFichas.delete(id);
    }
    for (const id of ids) {
      if (this.ouvindoFichas.has(id)) continue;
      this.ouvindoFichas.set(
        id,
        this.fichasService.observar(id, (r) =>
          this.fichas.update((f) => ({ ...f, [id]: r?.personagem ?? null })),
        ),
      );
    }
  }

  /** Põe na mesa o que veio do bestiário; o inimigo em branco abre na ficha para o mestre escrever. */
  protected criarInimigos(e: InimigoEscolhido): void {
    const m = this.mesa();
    if (!m) return;
    this.escolhendo.set(false);
    const pasta = this.pastaDoNovo();
    const novos = encontroDe(e.inimigo, e.quantos, this.nomesDosInimigos()).map((i) => ({
      ...i,
      pasta,
    }));
    for (const i of novos) this.nuvem.gravarInimigo(m.id, i);
    if (e.emBranco)
      this.router.navigate(['/mesa', m.id, 'inimigo', novos[0].id], {
        queryParams: { editar: 1 },
      });
  }

  protected cor(p: Personagem): string {
    return corDoPersonagem(p, this.personagens().indexOf(p));
  }

  /** "Maga 5": a classe e o nível, sem a raça, para a linha curta do grupo; sem classe, "nível 5". */
  protected classeENivel(p: Personagem): string {
    const classe = p.classe.trim();
    if (!p.nivel) return classe;
    return classe ? `${classe} ${p.nivel}` : `nível ${p.nivel}`;
  }

  /**
   * Põe na iniciativa os inimigos do encontro que ainda não estão nela (d20 + Destreza) e abre a mesa na vista de
   * combate. Quem já estava no combate fica com o valor que tinha.
   */
  protected async comecar(mesaId: string, e: Encontro): Promise<void> {
    const ja = new Set(this.iniciativa().map((x) => x.id));
    await Promise.all(
      e.inimigos
        .filter((i) => !ja.has(i.id))
        .map((i) =>
          this.nuvem.gravarIniciativa(mesaId, i.id, i.nome, rolarIniciativa(i), 'inimigo'),
        ),
    );
    gravarLocal('fichas.mesaVista', 'combate');
    gravarLocal(`fichas.elencoAba.${mesaId}`, e.pasta);
    this.router.navigate(['/mesa', mesaId]);
  }

  /** "ND 1/4 · CA 15 · 7 PV", a linha curta de cada inimigo na biblioteca. */
  protected linhaDoInimigo(i: Inimigo): string {
    const vida = i.pvAtual ?? i.pvMax;
    return [
      i.nd ? `ND ${i.nd}` : '',
      i.ca !== null ? `CA ${i.ca}` : '',
      vida !== null ? `${vida} PV` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  /** Abre o bestiário; o que vier dele entra em `pasta` ('' = sem pasta). */
  protected novoInimigo(pasta: string): void {
    this.pastaDoNovo.set(pasta);
    this.escolhendo.set(true);
  }

  /** Abre a pasta na biblioteca (se estava recolhida) e rola até ela. */
  protected verPasta(pasta: string): void {
    if (this.fechadas().includes(pasta)) this.alternarPasta(pasta);
    setTimeout(() =>
      document
        .querySelector(`.pasta[data-pasta="${CSS.escape(pasta)}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  protected alternarPasta(pasta: string): void {
    const fechadas = this.fechadas();
    const nova = fechadas.includes(pasta)
      ? fechadas.filter((p) => p !== pasta)
      : [...fechadas, pasta];
    this.fechadas.set(nova);
    gravarLocal(`fichas.pastasFechadas.${this.id()}`, nova);
  }

  private guardarVazias(lista: string[]): void {
    this.vazias.set(lista);
    gravarLocal(chaveDasPastas(this.id()), lista);
  }

  protected comecarPasta(onde: 'encontros' | 'biblioteca'): void {
    this.criandoPasta.set(onde);
    setTimeout(() => document.querySelector<HTMLInputElement>('.pasta-nova')?.focus());
  }

  /** Enter ou sair do campo cria a pasta (vazia, até receber inimigos); vazio, repetido ou Esc não cria nada. */
  protected criarPasta(nome: string): void {
    if (!this.criandoPasta()) return;
    this.criandoPasta.set(null);
    const limpo = nomeDePasta(nome);
    if (!limpo || this.pastas().some((p) => mesmaPasta(p, limpo))) return;
    this.guardarVazias(trocarPasta(this.vazias(), limpo, limpo));
  }

  protected comecarRenomear(pasta: string): void {
    this.apagandoPasta.set(null);
    this.renomeando.set(pasta);
    setTimeout(() => document.querySelector<HTMLInputElement>('.pasta-renomear')?.select());
  }

  /** Troca o nome na pasta vazia guardada e em cada inimigo dela (juntar com outra pasta é dar o nome dela). */
  protected renomearPasta(antiga: string, nova: string): void {
    if (this.renomeando() !== antiga) return;
    this.renomeando.set(null);
    const m = this.mesa();
    const limpo = nomeDePasta(nova);
    if (!m || !limpo || limpo === antiga) return;
    const destino =
      this.pastas().find((p) => !mesmaPasta(p, antiga) && mesmaPasta(p, limpo)) ?? limpo;
    for (const i of this.inimigos()) {
      if (mesmaPasta(i.pasta, antiga)) this.nuvem.gravarInimigo(m.id, { ...i, pasta: destino });
    }
    this.guardarVazias(trocarPasta(this.vazias(), antiga, destino));
  }

  /** Os inimigos da pasta ficam sem pasta; nenhum é apagado. */
  protected apagarPasta(pasta: string): void {
    const m = this.mesa();
    this.apagandoPasta.set(null);
    if (!m) return;
    for (const i of this.inimigos()) {
      if (mesmaPasta(i.pasta, pasta)) this.nuvem.gravarInimigo(m.id, { ...i, pasta: '' });
    }
    this.guardarVazias(trocarPasta(this.vazias(), pasta, ''));
  }

  protected mover(i: Inimigo, pasta: string): void {
    const m = this.mesa();
    if (!m || mesmaPasta(i.pasta, pasta)) return;
    this.nuvem.gravarInimigo(m.id, { ...i, pasta: nomeDePasta(pasta), atualizadoEm: Date.now() });
  }

  protected marcar(id: string): void {
    this.excluindoMarcados.set(false);
    this.marcados.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected desmarcar(): void {
    this.marcados.set([]);
    this.excluindoMarcados.set(false);
  }

  private doMarcados(): Inimigo[] {
    const ids = this.marcados();
    return this.inimigos().filter((i) => ids.includes(i.id));
  }

  protected moverMarcados(pasta: string): void {
    for (const i of this.doMarcados()) this.mover(i, pasta);
    this.desmarcar();
  }

  protected duplicarMarcados(): void {
    for (const i of this.doMarcados()) this.duplicar(i);
    this.desmarcar();
  }

  protected excluirMarcados(): void {
    const m = this.mesa();
    if (m) for (const i of this.doMarcados()) this.nuvem.apagarInimigo(m.id, i.id);
    this.desmarcar();
  }

  protected pegar(evento: DragEvent, i: Inimigo): void {
    this.arrastando.set(i.id);
    evento.dataTransfer?.setData('text/plain', i.nome);
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
  }

  protected soltou(): void {
    this.arrastando.set(null);
    this.sobre.set(null);
  }

  protected arrastandoSobre(evento: DragEvent, pasta: string): void {
    if (!this.arrastando()) return;
    evento.preventDefault();
    if (evento.dataTransfer) evento.dataTransfer.dropEffect = 'move';
    this.sobre.set(pasta);
  }

  /** Passar por cima dos inimigos de dentro da pasta não conta como sair dela. */
  protected saiu(evento: DragEvent): void {
    const pasta = evento.currentTarget as HTMLElement;
    if (!pasta.contains(evento.relatedTarget as Node | null)) this.sobre.set(null);
  }

  protected soltar(evento: DragEvent, pasta: string): void {
    evento.preventDefault();
    const i = this.inimigos().find((x) => x.id === this.arrastando());
    if (i) this.mover(i, pasta);
    this.soltou();
  }

  protected duplicar(i: Inimigo): void {
    const m = this.mesa();
    if (!m) return;
    this.nuvem.gravarInimigo(
      m.id,
      duplicarInimigo(
        i,
        this.inimigos().map((x) => x.nome),
      ),
    );
  }

  protected async convidar(mesaId: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(linkDoConvite(mesaId));
      this.conviteCopiado.set(true);
      setTimeout(() => this.conviteCopiado.set(false), 2000);
    } catch {
      this.conviteManual.set(true);
    }
  }

  protected escolherArquivo(campo: HTMLInputElement): void {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    const problema = problemaDoArquivo(arquivo);
    this.avisoDaImagem.set(problema ?? '');
    if (!problema) this.recortando.set(arquivo);
  }

  protected usarCapa(dados: string): void {
    const m = this.mesa();
    this.recortando.set(null);
    if (m) this.nuvem.definirImagemDaMesa(m.id, dados);
  }

  protected tirarCapa(mesaId: string): void {
    this.nuvem.definirImagemDaMesa(mesaId, '');
  }
}
