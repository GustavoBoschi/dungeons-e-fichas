import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AcaoDoInimigo, Inimigo, TipoDeAcao, TIPOS_DE_ACAO } from '../modelos/inimigo';
import { Atributo, ATRIBUTOS } from '../regras/atributos';
import { formatarBonus, modificador } from '../regras/calculos';
import { encontroDe } from '../regras/catalogo-monstros';
import {
  CONDICOES,
  derrotado,
  ordemDoCombate,
  proximoTurno,
  rolarIniciativa,
  Turno,
  turnoNaOrdem,
} from '../regras/combate';
import { rolarD20, rolarExpressao } from '../regras/dados';
import { EntradaDeIniciativa, valorDigitado } from '../regras/iniciativa';
import { mudarVida, sentidosDoInimigo, xpDoNd } from '../regras/inimigos';
import { agruparPorPasta, pastasDaMesa } from '../regras/pastas';
import { inicialDoNome } from '../regras/retrato';
import { gravarLocal, lerLocal } from '../servicos/armazenamento';
import { Cancelar, NuvemService } from '../servicos/nuvem.service';
import { EscolherInimigo, InimigoEscolhido } from './escolher-inimigo';

/** Um personagem da mesa como o combate mostra: o nome, a vida em texto e a barra, a CA e o retrato. */
export interface PersonagemNoCombate {
  id: string;
  nome: string;
  vida: string;
  porcentagem: number;
  cor: string;
  ca: number | null;
  imagem: string;
}

/** Um número rolado: o total e de onde ele veio ("d20 12 +4", "cortante"). */
interface Parcela {
  total: number;
  detalhe: string;
}

/** Uma rolagem do mestre na ficha: um ataque (acerto e dano juntos) ou um teste de atributo. */
interface Golpe {
  id: number;
  /** A ação ou o atributo rolado, para o cartão dele mostrar o resultado. */
  origem: string;
  nome: string;
  teste: boolean;
  acerto: Parcela | null;
  dano: Parcela | null;
  marca: '' | 'critico' | 'falha';
}

/** Quantas rolagens de cada inimigo ficam à vista na ficha. */
const ROLAGENS_A_VISTA = 3;

/** A ordem dos grupos na ficha do combate: o que se usa no turno primeiro, os traços (passivos) no fim. */
const ORDEM_DAS_ACOES: readonly TipoDeAcao[] = ['acao', 'bonus', 'reacao', 'lendaria', 'traco'];

/** As ações que viram botão na ficha reduzida: as que têm acerto ou dano para rolar. */
const rolaveis = (i: Inimigo) => i.acoes.filter((a) => a.acerto !== null || a.dano);

/** Quanto tempo segurar o dedo num inimigo do elenco para digitar a iniciativa (ms). */
const SEGURAR_MS = 550;

/** Onde fica a escolha entre a ficha inteira e a reduzida (vale para todas as mesas). */
const CHAVE_FICHA = 'fichas.combateFicha';

/**
 * O combate, a vista da mesa que só o mestre tem. Uma barra com a rodada, a vez e o Próximo turno; a ordem da
 * iniciativa numa lista de linhas iguais (nada pula quando a vez passa); e, embaixo, a ficha do inimigo da vez (ou do
 * que o mestre clicou), inteira ou reduzida aos ataques. "+ Adicionar inimigos", no fim da lista, abre o elenco: os
 * inimigos da mesa por pasta, cada um um interruptor. A vez, a escolha e a aba ficam só neste navegador.
 */
@Component({
  selector: 'app-combate',
  imports: [EscolherInimigo],
  host: { class: 'combate' },
  template: `
    <header class="combate-barra">
      <b class="combate-rodada">{{ turno() ? 'Rodada ' + turno()!.rodada : 'Iniciativa' }}</b>
      @if (nomeDaVez(); as nome) {
        <span class="combate-vez"
          >vez de <b>{{ nome }}</b></span
        >
      }
      <span class="combate-barra-acoes">
        @if (encerrando()) {
          <span class="aviso-excluir">Tirar todos da iniciativa?</span>
          <button type="button" class="botao perigo" (click)="encerrar()">Encerrar</button>
          <button type="button" class="botao-texto" (click)="encerrando.set(false)">
            Cancelar
          </button>
        } @else {
          @if (entradas().length) {
            <span
              class="combate-mais"
              (focusout)="saiuDoMenu($event)"
              (keydown.escape)="menuAberto.set(false)"
            >
              <button
                type="button"
                class="combate-mais-botao"
                aria-haspopup="menu"
                [attr.aria-expanded]="menuAberto()"
                aria-label="Mais opções do combate"
                title="Mais opções"
                (click)="menuAberto.set(!menuAberto())"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.6" />
                  <circle cx="12" cy="12" r="1.6" />
                  <circle cx="19" cy="12" r="1.6" />
                </svg>
              </button>
              @if (menuAberto()) {
                <span class="combate-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    (click)="menuAberto.set(false); encerrando.set(true)"
                  >
                    Encerrar o combate
                  </button>
                </span>
              }
            </span>
          }
          <button
            type="button"
            class="botao principal"
            [disabled]="!ordem().length"
            (click)="passarVez()"
          >
            Próximo turno
          </button>
        }
      </span>
    </header>

    <ol class="combate-ordem" aria-label="Ordem do combate">
      @for (e of ordem(); track e.id) {
        @let pc = personagem(e.id);
        @let ini = e.tipo === 'inimigo' ? inimigoDe(e.id) : undefined;
        <li
          class="ordem-linha"
          [class.vez]="turno()?.atual === e.id"
          [class.inimigo]="!!ini"
          [class.fora]="foraDeCombate().has(e.id)"
          [class.escolhido]="!!ini && foco()?.id === ini.id"
          [style.--cor-item]="pc?.cor"
          [attr.aria-current]="turno()?.atual === e.id ? 'step' : null"
        >
          @if (ini) {
            <button
              type="button"
              class="ordem-abrir"
              [attr.aria-pressed]="foco()?.id === ini.id"
              [title]="'Ver a ficha de ' + (ini.nome || 'o inimigo')"
              (click)="escolher(ini.id)"
            >
              <span class="combate-valor">{{ e.valor }}</span>
              <span class="ordem-retrato" aria-hidden="true">
                @if (ini.imagem) {
                  <img [src]="ini.imagem" alt="" />
                } @else {
                  {{ inicial(ini.nome) }}
                }
              </span>
              <span class="ordem-nome">
                <b>{{ ini.nome || 'Sem nome' }}</b>
                @if (derrotado(ini)) {
                  <small>derrotado</small>
                } @else {
                  @for (cd of ini.condicoes; track cd) {
                    <span class="ordem-condicao">{{ cd }}</span>
                  }
                }
              </span>
              <span class="ordem-pv">
                <span class="ordem-vida" [attr.data-vida]="faixaDaVida(ini)"
                  ><span [style.width.%]="porcentagem(ini)"></span
                ></span>
                <small>{{ vidaEmTexto(ini) }}</small>
              </span>
              <span class="ordem-ca" title="Classe de armadura"
                ><small>CA</small><b>{{ ini.ca ?? '—' }}</b></span
              >
            </button>
            <button
              type="button"
              class="ordem-tirar"
              (click)="tirar(ini)"
              [attr.aria-label]="'Tirar ' + (ini.nome || 'o inimigo') + ' do combate'"
              title="Tirar do combate"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          } @else {
            <span class="ordem-abrir">
              <span class="combate-valor">{{ e.valor }}</span>
              <span class="ordem-retrato" aria-hidden="true">
                @if (pc?.imagem) {
                  <img [src]="pc!.imagem" alt="" />
                } @else {
                  {{ inicial(pc?.nome ?? e.nome) }}
                }
              </span>
              <span class="ordem-nome">
                <b>{{ pc?.nome ?? e.nome }}</b>
                <small>jogador</small>
              </span>
              <span class="ordem-pv">
                @if (pc?.vida) {
                  <span class="ordem-vida ordem-vida-pc"
                    ><span [style.width.%]="pc!.porcentagem"></span
                  ></span>
                  <small>{{ pc!.vida }}</small>
                }
              </span>
              <span class="ordem-ca" title="Classe de armadura"
                ><small>CA</small><b>{{ pc?.ca ?? '—' }}</b></span
              >
            </span>
            <span class="ordem-tirar-vago" aria-hidden="true"></span>
          }
        </li>
      }
      @for (p of semIniciativa(); track p.id) {
        <li class="ordem-linha sem-valor" [style.--cor-item]="p.cor">
          <span class="ordem-abrir" title="Ainda não rolou a iniciativa">
            <span class="combate-valor">–</span>
            <span class="ordem-retrato" aria-hidden="true">{{ inicial(p.nome) }}</span>
            <span class="ordem-nome"
              ><b>{{ p.nome }}</b
              ><small>não rolou a iniciativa</small></span
            >
          </span>
        </li>
      }
      @if (!ordem().length && !semIniciativa().length) {
        <li class="ordem-vazia">
          Ninguém na iniciativa ainda. Os jogadores rolam a deles pela ficha.
        </li>
      }
      <li class="ordem-adicionar">
        <button
          type="button"
          [attr.aria-expanded]="elencoAberto()"
          aria-controls="elenco-do-combate"
          (click)="elencoAberto.set(!elencoAberto())"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path [attr.d]="elencoAberto() ? 'M6 15l6-6 6 6' : 'M12 5v14M5 12h14'" />
          </svg>
          {{ elencoAberto() ? 'Fechar a lista de inimigos' : 'Adicionar inimigos' }}
        </button>
      </li>
    </ol>

    @if (elencoAberto()) {
      <section id="elenco-do-combate" class="elenco" aria-label="Pôr e tirar inimigos do combate">
        <div class="elenco-topo">
          @if (comPastas()) {
            <div class="elenco-abas" role="tablist" aria-label="Pastas dos inimigos">
              @for (a of abas(); track a.pasta) {
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="abaAtual() === a.pasta"
                  (click)="escolherAba(a.pasta)"
                >
                  {{ a.pasta || 'Sem pasta' }}
                  <small>{{ quantosDentro(a.inimigos) }}/{{ a.inimigos.length }}</small>
                </button>
              }
            </div>
          }
          @if (elenco().length) {
            <span class="elenco-acoes">
              <button
                type="button"
                class="botao-texto"
                [disabled]="quantosDentro(elenco()) === elenco().length"
                (click)="porTodos()"
              >
                {{ comPastas() ? 'Pôr a pasta toda' : 'Pôr todos' }}
              </button>
              <button
                type="button"
                class="botao-texto"
                [disabled]="quantosDentro(elenco()) === 0"
                (click)="tirarTodos()"
              >
                {{ comPastas() ? 'Tirar a pasta toda' : 'Tirar todos' }}
              </button>
            </span>
          }
        </div>
        <div class="elenco-lista">
          @for (i of elenco(); track i.id) {
            @let dentro = naIniciativa().has(i.id);
            @if (digitando() === i.id) {
              <form
                class="elenco-item digitando"
                (submit)="$event.preventDefault(); definirIniciativa(i, campo.value)"
              >
                <input
                  #campo
                  class="elenco-campo"
                  inputmode="numeric"
                  maxlength="3"
                  [value]="naIniciativa().get(i.id) ?? ''"
                  [attr.aria-label]="'Iniciativa de ' + (i.nome || 'o inimigo')"
                  (keydown.escape)="digitando.set(null)"
                  (blur)="definirIniciativa(i, campo.value)"
                />
                <span class="elenco-nome"
                  ><b>{{ i.nome || 'Sem nome' }}</b
                  ><small>Enter grava</small></span
                >
              </form>
            } @else {
              <button
                type="button"
                class="elenco-item"
                [attr.aria-pressed]="dentro"
                [class.derrotado]="dentro && derrotado(i)"
                [title]="
                  dentro
                    ? 'No combate: clique para tirar (botão direito muda a iniciativa)'
                    : 'Clique para pôr no combate, rolando d20 + Destreza (botão direito digita a iniciativa)'
                "
                (click)="alternar(i)"
                (contextmenu)="$event.preventDefault(); digitar(i)"
                (pointerdown)="segurar($event, i)"
                (pointerup)="largar()"
                (pointerleave)="largar()"
              >
                <span class="elenco-marca" aria-hidden="true">{{
                  dentro ? (naIniciativa().get(i.id) ?? '–') : '+'
                }}</span>
                <span class="elenco-nome">
                  <b>{{ i.nome || 'Sem nome' }}</b>
                  <small>{{ linhaDoElenco(i, dentro) }}</small>
                </span>
              </button>
            }
          }
          <button type="button" class="elenco-novo" (click)="escolhendo.set(true)">
            + Novo inimigo
          </button>
        </div>
      </section>
    }

    @if (foco(); as i) {
      @let rolagens = golpes()[i.id] ?? [];
      @let ultima = rolagens[0];
      <article
        class="combate-ficha"
        [class.vez]="turno()?.atual === i.id"
        [class.derrotado]="derrotado(i)"
        [attr.aria-label]="'Ficha de ' + (i.nome || 'o inimigo')"
      >
        <header class="combate-ficha-topo">
          <span class="combate-retrato" aria-hidden="true">
            @if (i.imagem) {
              <img [src]="i.imagem" alt="" />
            } @else {
              {{ inicial(i.nome) }}
            }
          </span>
          <span class="combate-nome">
            <b>{{ i.nome || 'Sem nome' }}</b>
            <small>{{ situacao(i) }}</small>
          </span>
          <button
            type="button"
            class="combate-reduzir"
            [attr.aria-expanded]="fichaInteira()"
            (click)="alternarFicha()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path [attr.d]="fichaInteira() ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'" />
            </svg>
            {{ fichaInteira() ? 'Reduzir' : 'Ficha inteira' }}
          </button>
          <button
            type="button"
            class="combate-editar"
            (click)="verFicha.emit(i.id)"
            title="Editar na janela dos inimigos"
            [attr.aria-label]="'Editar ' + (i.nome || 'o inimigo') + ' na janela dos inimigos'"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16z" />
              <path d="M13.5 6.5l4 4" />
            </svg>
          </button>
        </header>

        <!-- O que o mestre consulta a cada rodada, grande: a CA num escudo, a vida com a barra e o dano e a cura
             logo embaixo dela, e o deslocamento e a percepção passiva ao lado. -->
        <div class="combate-numeros" [attr.data-vida]="derrotado(i) ? 'critica' : faixaDaVida(i)">
          <span
            class="combate-ca"
            [title]="i.caNota ? 'Classe de armadura (' + i.caNota + ')' : 'Classe de armadura'"
          >
            <b>{{ i.ca ?? '—' }}</b>
            <small>CA</small>
          </span>
          <div class="combate-vida">
            <span class="combate-vida-numero">
              <small>Vida</small>
              <b>{{ i.pvAtual ?? i.pvMax ?? '—' }}</b>
              <i>/ {{ i.pvMax ?? '—' }}</i>
            </span>
            @if (i.pvMax) {
              <span class="bloco-barra" [attr.data-vida]="faixaDaVida(i)">
                <span [style.width.%]="porcentagem(i)"></span>
              </span>
            }
            <form class="combate-mudar" (submit)="$event.preventDefault(); vida(i, quanto, 1)">
              <input
                #quanto
                inputmode="numeric"
                placeholder="0"
                [attr.aria-label]="'Dano ou cura em ' + (i.nome || 'o inimigo')"
              />
              <button type="button" class="botao perigo" (click)="vida(i, quanto, 1)">Dano</button>
              <button type="button" class="botao" (click)="vida(i, quanto, -1)">Cura</button>
            </form>
          </div>
          @if (i.deslocamento || sentidos(i).passiva !== null) {
            <dl class="combate-outros">
              @if (i.deslocamento) {
                <div>
                  <dt>Deslocamento</dt>
                  <dd>{{ i.deslocamento }}</dd>
                </div>
              }
              @if (sentidos(i).passiva !== null) {
                <div>
                  <dt>Percepção passiva</dt>
                  <dd>{{ sentidos(i).passiva }}</dd>
                </div>
              }
            </dl>
          }
        </div>

        <div class="combate-condicoes">
          @for (cd of i.condicoes; track cd) {
            <button
              type="button"
              class="combate-condicao"
              (click)="tirarCondicao(i, cd)"
              [title]="'Tirar ' + cd"
              [attr.aria-label]="'Tirar a condição ' + cd"
            >
              {{ cd }} <span aria-hidden="true">×</span>
            </button>
          }
          <select
            class="combate-nova-condicao"
            (change)="porCondicao(i, $any($event.target))"
            [attr.aria-label]="'Pôr uma condição em ' + (i.nome || 'o inimigo')"
          >
            <option value="">+ condição</option>
            @for (cd of CONDICOES; track cd) {
              @if (!i.condicoes.includes(cd)) {
                <option [value]="cd">{{ cd }}</option>
              }
            }
          </select>
        </div>

        <!-- O que muda o dano fica junto dos números, nas duas fichas (inteira e reduzida). -->
        @if (defesas(i).length) {
          <ul class="combate-defesas" aria-label="Defesas">
            @for (d of defesas(i); track d.tipo) {
              <li [attr.data-tipo]="d.tipo">
                <b>{{ d.rotulo }}</b> {{ d.valor }}
              </li>
            }
          </ul>
        }

        <!-- As rolagens do inimigo, a mais nova primeiro e em destaque; só o mestre as vê. -->
        @if (rolagens.length) {
          <ol class="combate-rolagens" aria-live="polite" aria-label="Últimas rolagens">
            @for (g of rolagens; track g.id) {
              <li [class.critico]="g.marca === 'critico'" [class.falha]="g.marca === 'falha'">
                <b class="combate-rolagem-nome">{{ g.nome }}</b>
                @if (g.acerto) {
                  <span
                    >{{ g.teste ? 'teste' : 'acerto' }} <strong>{{ g.acerto.total }}</strong>
                    <small>{{ g.acerto.detalhe }}</small></span
                  >
                }
                @if (g.dano) {
                  <span
                    >dano <strong>{{ g.dano.total }}</strong>
                    <small>{{ g.dano.detalhe }}</small></span
                  >
                }
                @if (g.marca === 'critico') {
                  <em>20 natural</em>
                } @else if (g.marca === 'falha') {
                  <em>1 natural</em>
                }
              </li>
            }
          </ol>
        }

        @if (fichaInteira()) {
          <div class="combate-ficha-corpo">
            <div class="combate-acoes">
              @for (g of gruposDeAcoes(i); track g.tipo) {
                <section class="combate-grupo">
                  <h4>{{ g.nome }}</h4>
                  <ul>
                    @for (a of g.acoes; track a.id) {
                      <li class="combate-acao" [class.rolada]="ultima?.origem === a.id">
                        <div class="combate-acao-topo">
                          <b>{{ a.nome || 'Sem nome' }}</b>
                          @if (a.acerto !== null || a.dano) {
                            <button
                              type="button"
                              class="combate-rolar"
                              (click)="atacar(i, a)"
                              [title]="
                                'Rolar ' + (a.nome || 'o ataque') + ' (acerto e dano juntos)'
                              "
                            >
                              @if (a.acerto !== null) {
                                <span class="combate-rolar-acerto">{{ fmt(a.acerto) }}</span>
                              }
                              @if (a.dano) {
                                <span>{{ a.dano }} {{ a.tipoDano }}</span>
                              }
                            </button>
                          }
                        </div>
                        @if (ultima?.origem === a.id) {
                          <!-- O resultado também aparece no próprio cartão, para não ter de subir até a lista. -->
                          <p class="combate-acao-resultado">
                            @if (ultima!.acerto) {
                              <span
                                >acerto <strong>{{ ultima!.acerto!.total }}</strong></span
                              >
                            }
                            @if (ultima!.dano) {
                              <span
                                >dano <strong>{{ ultima!.dano!.total }}</strong></span
                              >
                            }
                          </p>
                        }
                        @if (a.texto) {
                          <p>{{ a.texto }}</p>
                        }
                      </li>
                    }
                  </ul>
                </section>
              } @empty {
                <p class="combate-sem-acoes">
                  Nenhuma ação escrita. O lápis abre a ficha para escrever.
                </p>
              }
              @if (i.notas) {
                <section class="combate-grupo">
                  <h4>Notas</h4>
                  <p class="combate-notas">{{ i.notas }}</p>
                </section>
              }
            </div>

            <aside class="combate-lado" aria-label="Atributos e detalhes">
              <ul class="combate-atributos" aria-label="Atributos (clique para rolar o teste)">
                @for (at of ATRIBUTOS; track at.id) {
                  <li>
                    <button
                      type="button"
                      (click)="testar(i, at.id, at.nome)"
                      [title]="'Rolar teste de ' + at.nome"
                    >
                      <small>{{ at.abrev }}</small>
                      <b>{{ fmt(mod(i.atributos[at.id])) }}</b>
                      <span>{{ i.atributos[at.id] ?? '—' }}</span>
                    </button>
                  </li>
                }
              </ul>
              <dl class="combate-props">
                @for (p of propriedades(i); track p.nome) {
                  <dt>{{ p.nome }}</dt>
                  <dd>{{ p.valor }}</dd>
                }
              </dl>
            </aside>
          </div>
        } @else if (rolaveis(i).length) {
          <div class="combate-golpes">
            @for (a of rolaveis(i); track a.id) {
              <button type="button" (click)="atacar(i, a)" [title]="'Rolar ' + a.nome">
                <b>{{ a.nome || 'Ataque' }}</b>
                <small>{{ dadosDe(a) }}</small>
              </button>
            }
          </div>
        }
      </article>
    }

    @if (escolhendo()) {
      <app-escolher-inimigo
        [naMesa]="nomes()"
        (escolher)="criar($event)"
        (fechar)="escolhendo.set(false)"
      />
    }
  `,
})
export class Combate {
  readonly mesa = input.required<string>();
  readonly inimigos = input<readonly Inimigo[]>([]);
  readonly personagens = input<readonly PersonagemNoCombate[]>([]);
  /** O mestre quer editar um inimigo (a mesa o abre na janela dos inimigos). */
  readonly verFicha = output<string>();

  private readonly nuvem = inject(NuvemService);
  protected readonly CONDICOES = CONDICOES;
  protected readonly derrotado = derrotado;
  protected readonly rolaveis = rolaveis;
  protected readonly inicial = (nome: string) => inicialDoNome(nome || '?');
  protected readonly ATRIBUTOS = ATRIBUTOS;
  protected readonly fmt = formatarBonus;
  protected readonly mod = modificador;
  protected readonly sentidos = (i: Inimigo) => sentidosDoInimigo(i.sentidos);

  protected readonly entradas = signal<EntradaDeIniciativa[]>([]);
  private readonly turnoGuardado = signal<Turno | null>(null);
  protected readonly golpes = signal<Record<string, Golpe[]>>({});
  private contador = 0;
  protected readonly encerrando = signal(false);
  protected readonly escolhendo = signal(false);
  protected readonly menuAberto = signal(false);
  /** A ficha embaixo da lista vem inteira; reduzida, mostra só os ataques. */
  protected readonly fichaInteira = signal(lerLocal<string>(CHAVE_FICHA) !== 'resumo');
  private parar: Cancelar | undefined;

  protected readonly ordem = computed(() => ordemDoCombate(this.entradas()));
  protected readonly turno = computed(() => turnoNaOrdem(this.ordem(), this.turnoGuardado()));
  protected readonly nomes = computed(() => this.inimigos().map((i) => i.nome));
  private readonly porId = computed(() => new Map(this.inimigos().map((i) => [i.id, i])));

  /** Os inimigos na iniciativa, na ordem dela, com o valor. */
  protected readonly noCombate = computed(() =>
    this.ordem().flatMap((e) => {
      const i = e.tipo === 'inimigo' ? this.porId().get(e.id) : undefined;
      return i ? [{ inimigo: i, valor: e.valor }] : [];
    }),
  );
  /** Os derrotados: a vez pula por eles. */
  protected readonly foraDeCombate = computed(
    () =>
      new Set(
        this.noCombate()
          .filter((c) => derrotado(c.inimigo))
          .map((c) => c.inimigo.id),
      ),
  );
  protected readonly semIniciativa = computed(() => {
    const comValor = new Set(this.ordem().map((e) => e.id));
    return this.personagens().filter((p) => !comValor.has(p.id));
  });
  /** O nome de quem tem a vez, para a barra. */
  protected readonly nomeDaVez = computed(() => {
    const id = this.turno()?.atual;
    const e = this.ordem().find((x) => x.id === id);
    if (!e) return '';
    return this.porId().get(e.id)?.nome || this.personagem(e.id)?.nome || e.nome || 'Sem nome';
  });
  /** O valor de cada um na iniciativa (null = está nela sem valor). */
  protected readonly naIniciativa = computed(
    () => new Map(this.entradas().map((e) => [e.id, e.valor])),
  );
  /** As abas do elenco: as pastas com inimigo e, no fim, os sem pasta. */
  protected readonly abas = computed(() =>
    agruparPorPasta(this.inimigos(), pastasDaMesa(this.inimigos())).filter(
      (g) => g.inimigos.length,
    ),
  );
  protected readonly comPastas = computed(() => this.abas().some((g) => g.pasta));
  private readonly abaEscolhida = signal('');
  /** A aba à mostra: a escolhida, se ainda existe; senão, a primeira. */
  protected readonly abaAtual = computed(() => {
    const abas = this.abas();
    return abas.find((a) => a.pasta === this.abaEscolhida())?.pasta ?? abas[0]?.pasta ?? '';
  });
  protected readonly elenco = computed(
    () => this.abas().find((a) => a.pasta === this.abaAtual())?.inimigos ?? [],
  );
  /** O inimigo que o mestre clicou na lista para ver embaixo. */
  private readonly escolhido = signal<string | null>(null);
  /**
   * O inimigo da ficha: o escolhido, se ainda está no combate; senão o da vez, se a vez é de um inimigo; senão o
   * primeiro inimigo da ordem.
   */
  protected readonly foco = computed((): Inimigo | null => {
    const dentro = this.noCombate().map((c) => c.inimigo);
    const achar = (id: string | null | undefined) => dentro.find((i) => i.id === id);
    return achar(this.escolhido()) ?? achar(this.turno()?.atual) ?? dentro[0] ?? null;
  });
  /** O elenco aberto; começa aberto quando não há inimigo no combate. */
  protected readonly elencoAberto = signal(false);
  /** O inimigo do elenco com o campo da iniciativa aberto. */
  protected readonly digitando = signal<string | null>(null);
  private segurando: ReturnType<typeof setTimeout> | undefined;
  /** O dedo ficou no inimigo até abrir o campo: o clique que vem a seguir não conta. */
  private segurou = false;

  constructor() {
    effect(() => {
      const mesa = this.mesa();
      this.parar?.();
      this.turnoGuardado.set(lerLocal<Turno>(`fichas.turno.${mesa}`));
      this.abaEscolhida.set(lerLocal<string>(`fichas.elencoAba.${mesa}`) ?? '');
      let primeira = true;
      this.parar = this.nuvem.observarIniciativa(mesa, (lista) => {
        this.entradas.set(lista);
        if (primeira) {
          primeira = false;
          const ids = new Set(this.inimigos().map((i) => i.id));
          if (!lista.some((e) => e.tipo === 'inimigo' && (ids.size === 0 || ids.has(e.id))))
            this.elencoAberto.set(true);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.parar?.();
      clearTimeout(this.segurando);
    });
  }

  /** O foco saiu do menu "⋯" (para fora dele): o menu fecha. */
  protected saiuDoMenu(evento: FocusEvent): void {
    const menu = evento.currentTarget as HTMLElement;
    if (!menu.contains(evento.relatedTarget as Node | null)) this.menuAberto.set(false);
  }

  protected alternarFicha(): void {
    const inteira = !this.fichaInteira();
    this.fichaInteira.set(inteira);
    gravarLocal(CHAVE_FICHA, inteira ? 'inteira' : 'resumo');
  }

  /** A linha embaixo do nome na ficha: a situação no combate e a descrição do inimigo. */
  protected situacao(i: Inimigo): string {
    const valor = this.naIniciativa().get(i.id);
    const onde = derrotado(i)
      ? 'derrotado'
      : this.turno()?.atual === i.id
        ? 'a vez é dele'
        : `iniciativa ${valor ?? '–'}`;
    return [onde, i.descricao].filter(Boolean).join(' · ');
  }

  protected escolherAba(pasta: string): void {
    this.abaEscolhida.set(pasta);
    gravarLocal(`fichas.elencoAba.${this.mesa()}`, pasta);
  }

  protected quantosDentro(lista: readonly Inimigo[]): number {
    const dentro = this.naIniciativa();
    return lista.filter((i) => dentro.has(i.id)).length;
  }

  /** "4/7 PV" no combate (ou "derrotado"); fora, o desafio e a vida cheia. */
  protected linhaDoElenco(i: Inimigo, dentro: boolean): string {
    if (dentro) return derrotado(i) ? 'derrotado' : `${this.vidaEmTexto(i)} PV`;
    return `ND ${i.nd} · ${i.pvMax ?? '—'} PV`;
  }

  protected alternar(i: Inimigo): void {
    if (this.segurou) {
      this.segurou = false;
      return;
    }
    if (this.naIniciativa().has(i.id)) this.tirar(i);
    else this.porNoCombate(i);
  }

  protected digitar(i: Inimigo): void {
    clearTimeout(this.segurando);
    this.digitando.set(i.id);
    setTimeout(() => document.querySelector<HTMLInputElement>('.elenco-campo')?.select());
  }

  /** Segurar o dedo (ou o botão do mouse) abre o campo, como o botão direito. */
  protected segurar(evento: PointerEvent, i: Inimigo): void {
    if (evento.button !== 0) return;
    clearTimeout(this.segurando);
    this.segurou = false;
    this.segurando = setTimeout(() => {
      this.segurou = true;
      this.digitar(i);
    }, SEGURAR_MS);
  }

  protected largar(): void {
    clearTimeout(this.segurando);
  }

  /** Grava o valor digitado (Enter ou sair do campo); vazio ou inválido deixa como estava. */
  protected definirIniciativa(i: Inimigo, texto: string): void {
    if (this.digitando() !== i.id) return;
    this.digitando.set(null);
    const valor = valorDigitado(texto);
    if (valor === null) return;
    this.nuvem.gravarIniciativa(this.mesa(), i.id, i.nome || 'Inimigo', valor, 'inimigo');
  }

  protected inimigoDe(id: string): Inimigo | undefined {
    return this.porId().get(id);
  }

  protected escolher(id: string): void {
    this.escolhido.set(id);
  }

  protected vidaEmTexto(i: Inimigo): string {
    return `${i.pvAtual ?? i.pvMax ?? '—'}/${i.pvMax ?? '—'}`;
  }

  protected personagem(id: string): PersonagemNoCombate | undefined {
    return this.personagens().find((p) => p.id === id);
  }

  private guardarTurno(t: Turno | null): void {
    this.turnoGuardado.set(t);
    gravarLocal(`fichas.turno.${this.mesa()}`, t);
  }

  /** A vez anda e a ficha acompanha (a escolha volta a ser a do inimigo da vez). */
  protected passarVez(): void {
    this.guardarTurno(proximoTurno(this.ordem(), this.turno(), this.foraDeCombate()));
    this.escolhido.set(null);
  }

  /** Tira todos da iniciativa (os personagens também) e zera a rodada. */
  protected encerrar(): void {
    this.encerrando.set(false);
    this.nuvem.apagarIniciativa(
      this.mesa(),
      this.entradas().map((e) => e.id),
    );
    this.guardarTurno(null);
    this.golpes.set({});
  }

  protected porcentagem(i: Inimigo): number {
    if (!i.pvMax) return 0;
    return Math.max(0, Math.min(100, ((i.pvAtual ?? i.pvMax) / i.pvMax) * 100));
  }

  /** A cor da barra: cheia, ferida (metade ou menos) ou por um fio (um quarto ou menos). */
  protected faixaDaVida(i: Inimigo): string {
    const p = this.porcentagem(i);
    return p <= 25 ? 'critica' : p <= 50 ? 'ferida' : 'cheia';
  }

  protected dadosDe(a: AcaoDoInimigo): string {
    return [a.acerto !== null ? formatarBonus(a.acerto) : '', `${a.dano} ${a.tipoDano}`.trim()]
      .filter(Boolean)
      .join(' · ');
  }

  private gravar(i: Inimigo): void {
    this.nuvem.gravarInimigo(this.mesa(), { ...i, atualizadoEm: Date.now() });
  }

  protected vida(i: Inimigo, campo: HTMLInputElement, sinal: 1 | -1): void {
    const quanto = Number.parseInt(campo.value, 10);
    if (!Number.isFinite(quanto) || quanto <= 0) return;
    this.gravar({ ...i, pvAtual: mudarVida(i, quanto * sinal) });
    campo.value = '';
  }

  /** Os grupos de ações que têm alguma, na ordem do combate. */
  protected gruposDeAcoes(
    i: Inimigo,
  ): { tipo: TipoDeAcao; nome: string; acoes: AcaoDoInimigo[] }[] {
    return ORDEM_DAS_ACOES.map((tipo) => ({
      tipo,
      nome: TIPOS_DE_ACAO.find((t) => t.id === tipo)?.nome ?? '',
      acoes: i.acoes.filter((a) => a.tipo === tipo),
    })).filter((g) => g.acoes.length);
  }

  /** Vulnerabilidades, resistências e imunidades preenchidas: o que muda o dano, à vista. */
  protected defesas(i: Inimigo): { tipo: string; rotulo: string; valor: string }[] {
    return [
      { tipo: 'vulneravel', rotulo: 'Vulnerável a', valor: i.vulnerabilidades },
      { tipo: 'resiste', rotulo: 'Resiste a', valor: i.resistencias },
      { tipo: 'imune', rotulo: 'Imune a', valor: i.imunidades },
    ].filter((d) => d.valor.trim());
  }

  /** As linhas de texto do lado da ficha que estão preenchidas. */
  protected propriedades(i: Inimigo): { nome: string; valor: string }[] {
    const xp = xpDoNd(i.nd);
    return [
      { nome: 'Salvaguardas', valor: i.salvaguardas },
      { nome: 'Perícias', valor: i.pericias },
      { nome: 'Sentidos', valor: this.sentidos(i).resto },
      { nome: 'Idiomas', valor: i.idiomas },
      { nome: 'Armadura', valor: i.caNota },
      { nome: 'Desafio', valor: i.nd ? `${i.nd}${xp !== null ? ` (${xp} XP)` : ''}` : '' },
    ].filter((p) => p.valor.trim());
  }

  private registrar(i: Inimigo, golpe: Omit<Golpe, 'id'>): void {
    this.golpes.update((g) => ({
      ...g,
      [i.id]: [{ ...golpe, id: ++this.contador }, ...(g[i.id] ?? [])].slice(0, ROLAGENS_A_VISTA),
    }));
  }

  /** Rola o acerto e o dano juntos; no 20 natural, o dano rola com os dados dobrados. */
  protected atacar(i: Inimigo, a: AcaoDoInimigo): void {
    let acerto: Parcela | null = null;
    let natural = 0;
    if (a.acerto !== null) {
      const d = rolarD20(a.acerto, 'normal');
      natural = d.natural;
      acerto = { total: d.total, detalhe: `d20 ${d.natural} ${formatarBonus(d.bonus)}` };
    }
    const r = a.dano ? rolarExpressao(a.dano, { dobrarDados: natural === 20 }) : null;
    const dano = r ? { total: r.total, detalhe: a.tipoDano } : null;
    const marca = natural === 20 ? 'critico' : natural === 1 ? 'falha' : '';
    this.registrar(i, {
      origem: a.id,
      nome: a.nome || 'Ataque',
      teste: false,
      acerto,
      dano,
      marca,
    });
  }

  /** Teste de atributo: d20 + o modificador. */
  protected testar(i: Inimigo, atributo: Atributo, nome: string): void {
    const d = rolarD20(modificador(i.atributos[atributo]), 'normal');
    const marca = d.natural === 20 ? 'critico' : d.natural === 1 ? 'falha' : '';
    this.registrar(i, {
      origem: atributo,
      nome,
      teste: true,
      acerto: { total: d.total, detalhe: `d20 ${d.natural} ${formatarBonus(d.bonus)}` },
      dano: null,
      marca,
    });
  }

  protected porCondicao(i: Inimigo, campo: HTMLSelectElement): void {
    const cd = campo.value;
    campo.value = '';
    if (cd && !i.condicoes.includes(cd)) this.gravar({ ...i, condicoes: [...i.condicoes, cd] });
  }

  protected tirarCondicao(i: Inimigo, cd: string): void {
    this.gravar({ ...i, condicoes: i.condicoes.filter((c) => c !== cd) });
  }

  /** Rola a iniciativa (d20 + Destreza) e põe o inimigo na ordem. */
  protected porNoCombate(i: Inimigo): void {
    this.nuvem.gravarIniciativa(
      this.mesa(),
      i.id,
      i.nome || 'Inimigo',
      rolarIniciativa(i),
      'inimigo',
    );
  }

  /** Põe no combate os da aba aberta que ainda estão fora (quem já está mantém a iniciativa). */
  protected porTodos(): void {
    const dentro = this.naIniciativa();
    for (const i of this.elenco()) if (!dentro.has(i.id)) this.porNoCombate(i);
  }

  protected tirarTodos(): void {
    const dentro = this.naIniciativa();
    const ids = this.elenco()
      .filter((i) => dentro.has(i.id))
      .map((i) => i.id);
    this.nuvem.apagarIniciativa(this.mesa(), ids);
    this.golpes.update((g) =>
      Object.fromEntries(Object.entries(g).filter(([id]) => !ids.includes(id))),
    );
  }

  protected tirar(i: Inimigo): void {
    this.nuvem.apagarIniciativa(this.mesa(), [i.id]);
    this.golpes.update(({ [i.id]: _, ...resto }) => resto);
  }

  /** O que vem do bestiário entra na mesa e já no combate. */
  protected criar(e: InimigoEscolhido): void {
    this.escolhendo.set(false);
    const novos = encontroDe(e.inimigo, e.quantos, this.nomes());
    for (const i of novos) {
      this.nuvem.gravarInimigo(this.mesa(), i);
      this.porNoCombate(i);
    }
  }
}
