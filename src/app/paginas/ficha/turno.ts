import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ATRASO_DO_ARRASTE } from '../../componentes/arrastar';
import { juntarOrdem, ordenarPorChave } from '../../regras/ordem';
import { Personagem } from '../../modelos/personagem';
import {
  metrosDeDeslocamento,
  OpcaoDoTurno,
  opcoesDoTurno,
  TipoAcao,
  TIPOS_DE_ACAO,
} from '../../regras/turno';
import { ICONES_DO_TURNO } from '../../componentes/icones-dano';
import {
  corDaHabilidade,
  corEscolhida,
  iconeDeHabilidade,
} from '../../componentes/icones-habilidades';
import { NgTemplateOutlet } from '@angular/common';
import { Modal } from '../../componentes/modal';
import { ICONES_DAS_REGRAS } from '../../componentes/icones-regras';
import { iconeDaMagia } from '../../componentes/icones-magias';
import { tipoDeDano } from '../../componentes/seletor-tipo-dano';
import { EstadoFicha } from '../../servicos/estado-ficha.service';

/** Passo dos botões do movimento (o campo aceita qualquer valor). */
const PASSO_M = 1;

const ORIGEM: Record<OpcaoDoTurno['origem'], string> = {
  ataque: 'Ataque',
  magia: 'Magia',
  habilidade: 'Habilidade',
  regra: 'Regra básica',
};

/**
 * Seu turno: o que já foi usado (ação, ação bônus, movimento, reação, livre) e, para cada tipo, o que a ficha
 * permite fazer com ele. Escolher uma opção só marca o turno (não rola dados nem gasta nada); clicar de novo
 * desmarca. As regras básicas ficam recolhidas, para não poluir quem já sabe.
 */
// Eager: altera o personagem direto, como o resto da ficha.
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-turno',
  imports: [Modal, NgTemplateOutlet, CdkDropList, CdkDrag],
  template: `
    <section class="secao turno">
      <svg class="turno-defs" aria-hidden="true" focusable="false">
        <defs>
          @for (t of TIPOS; track t.id) {
            <linearGradient [attr.id]="'turno-cor-' + t.id" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" class="claro" />
              <stop offset="1" class="escuro" />
            </linearGradient>
          }
        </defs>
      </svg>
      <div class="secao-topo">
        <h3>Seu turno</h3>
        <button
          type="button"
          class="botao-texto"
          (click)="novoTurno()"
          title="Libera tudo de novo para o próximo turno"
        >
          Novo turno
        </button>
      </div>

      <div class="turno-tipos">
        @for (t of TIPOS; track t.id) {
          <div
            class="turno-tipo"
            [attr.data-tipo]="t.id"
            [class.usado]="usado(t.id)"
            [class.aberto]="aberto() === t.id"
          >
            <button
              type="button"
              class="turno-escolher"
              [attr.aria-expanded]="aberto() === t.id"
              (click)="abrir(t.id)"
            >
              <span class="turno-icone" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  @switch (t.id) {
                    @case ('acao') {
                      <circle cx="12" cy="12" r="8" />
                    }
                    @case ('bonus') {
                      <path d="M12 3.5L21 19.5H3z" />
                    }
                    @case ('movimento') {
                      <path
                        d="M7.6 2.8c1.8 0 2.8 2 2.5 4.6-.3 2.1-1.2 3.3-2.7 3.3S4.9 9.5 4.9 7.4c0-2.5.9-4.6 2.7-4.6zM5.4 12.1h4.3l-.3 2.2c-.2 1.2-.9 1.9-1.9 1.9s-1.8-.7-1.9-1.9zM16.4 7.8c1.8 0 2.7 2.1 2.7 4.6 0 2.1-1 3.3-2.5 3.3s-2.4-1.2-2.7-3.3c-.3-2.6.7-4.6 2.5-4.6zM14.3 17.1h4.3l-.2 2.2c-.1 1.2-.9 1.9-1.9 1.9s-1.7-.7-1.9-1.9z"
                      />
                    }
                    @case ('reacao') {
                      <path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6z" />
                    }
                    @case ('livre') {
                      <path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6-2.6 6.9-2.6-6.9L2.5 12l6.9-2.6z" />
                    }
                  }
                </svg>
              </span>
              <span class="turno-textos">
                <span class="turno-nome">{{ t.nome }}</span>
                <small>{{ situacao(t.id) }}</small>
              </span>
            </button>
            @if (t.id !== 'movimento') {
              <button
                type="button"
                class="turno-marca"
                [attr.aria-pressed]="usado(t.id)"
                [attr.aria-label]="(usado(t.id) ? 'Liberar: ' : 'Marcar como usada: ') + t.nome"
                [title]="usado(t.id) ? 'Liberar' : 'Marcar como usada'"
                (click)="alternar(t.id)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </button>
            }
          </div>
        }
      </div>

      @if (aberto(); as tipo) {
        <!-- Gasto o tipo de ação, os cartões não escolhidos esmaecem (como no BG3). -->
        <div class="turno-painel" [attr.data-tipo]="tipo" [class.turno-gasto]="usado(tipo)">
          @if (tipo === 'movimento') {
            <div class="turno-movimento">
              <button
                type="button"
                class="botao"
                (click)="andar(-1)"
                [disabled]="p.turno.movimento <= 0"
                aria-label="Um metro a menos"
              >
                − 1 m
              </button>
              <div class="turno-metros">
                <label class="turno-metros-campo">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    [value]="p.turno.movimento"
                    (input)="definirMetros($any($event.target).value)"
                    aria-label="Metros andados neste turno"
                  />
                  @if (maxMovimento() !== null) {
                    <span>de {{ metros(maxMovimento()!) }} m</span>
                  } @else {
                    <span>m andados</span>
                  }
                </label>
                @if (maxMovimento() !== null) {
                  <span class="turno-trilha"><i [style.width.%]="porcentagemAndada()"></i></span>
                }
              </div>
              <button type="button" class="botao" (click)="andar(1)" aria-label="Um metro a mais">
                + 1 m
              </button>
            </div>
            @if (maxMovimento() === null) {
              <p class="turno-aviso">
                Escreva o deslocamento no cabeçalho (ex.: 9 m) para ver quanto falta.
              </p>
            }
          } @else {
            @let daFicha = opcoes(tipo, false);
            @if (daFicha.length) {
              <!-- Arrastar um cartão muda a ordem (no toque, segurar um instante antes). -->
              <ul
                class="turno-opcoes"
                cdkDropList
                cdkDropListOrientation="mixed"
                [cdkDropListData]="daFicha"
                (cdkDropListDropped)="soltar($event)"
              >
                @for (o of daFicha; track o.chave) {
                  <li
                    class="turno-item"
                    cdkDrag
                    cdkDragPreviewContainer="parent"
                    [cdkDragStartDelay]="ATRASO_DO_ARRASTE"
                  >
                    <!-- Bloco como no livro: título gótico na cor, os números com rótulo e o texto embaixo. -->
                    <button
                      type="button"
                      class="turno-opcao turno-bloco"
                      [attr.data-origem]="o.origem"
                      [style.--cor-origem]="corDoCartao(o)"
                      [attr.aria-pressed]="escolhida(o)"
                      [disabled]="!!o.indisponivel && !escolhida(o)"
                      (click)="escolher(tipo, o)"
                    >
                      <span class="turno-bloco-titulo">
                        <svg class="turno-bloco-icone" viewBox="0 0 512 512" aria-hidden="true">
                          <path
                            [attr.d]="
                              o.aparencia
                                ? iconeDeHabilidade(o.aparencia.icone, o.aparencia.origem).d
                                : o.magia
                                  ? iconeDaMagia(o.magia.icone, o.magia.escola)
                                  : ICONES[o.origem === 'regra' ? 'habilidade' : o.origem]
                            "
                          />
                        </svg>
                        <span class="turno-bloco-nome">{{ o.nome }}</span>
                        @if (o.usos; as u) {
                          <span class="turno-pips" [title]="u.restam + ' de ' + u.max + ' usos'">
                            @for (i of contar(u.max); track i) {
                              <span class="turno-pip" [class.cheio]="i < u.restam"></span>
                            }
                          </span>
                        }
                      </span>
                      @if (o.ataque; as a) {
                        <span class="turno-stats">
                          <span
                            ><em>acerto</em><strong>{{ a.acerto }}</strong></span
                          >
                          <span
                            ><em>dano</em><strong>{{ a.dano }}</strong></span
                          >
                          @if (a.tipo) {
                            <span>
                              <em>tipo</em>
                              <strong class="turno-tipo-dano">
                                @if (tipoDeDano(a.tipo); as t) {
                                  <svg viewBox="0 0 512 512" aria-hidden="true">
                                    <path [attr.d]="t.d" />
                                  </svg>
                                }
                                {{ tipoDeDano(a.tipo)?.nome ?? a.tipo }}
                              </strong>
                            </span>
                          }
                        </span>
                      }
                      @if (o.magia; as mg) {
                        @if (mg.rotulo || mg.dano) {
                          <span class="turno-stats">
                            @if (mg.rotulo) {
                              <span
                                ><em>{{ mg.rotulo }}</em
                                ><strong>{{ mg.valor }}</strong></span
                              >
                            }
                            @if (mg.dano) {
                              <span
                                ><em>{{ mg.cura ? 'cura' : 'dano' }}</em
                                ><strong>{{ mg.dano }}</strong></span
                              >
                            }
                            @if (mg.tipo) {
                              <span>
                                <em>tipo</em>
                                <strong class="turno-tipo-dano">
                                  @if (tipoDeDano(mg.tipo); as t) {
                                    <svg viewBox="0 0 512 512" aria-hidden="true">
                                      <path [attr.d]="t.d" />
                                    </svg>
                                  }
                                  {{ tipoDeDano(mg.tipo)?.nome ?? mg.tipo }}
                                </strong>
                              </span>
                            }
                          </span>
                        }
                      }
                      @if (o.indisponivel || o.detalhe) {
                        <span class="turno-detalhe">{{ o.indisponivel || o.detalhe }}</span>
                      }
                    </button>
                    @if (o.descricao) {
                      <!-- Fora do botão do cartão: abre o texto completo sem marcar a opção. -->
                      <button
                        type="button"
                        class="turno-ver-descricao"
                        (click)="lendo.set(o)"
                        [title]="'Ler a descrição de ' + o.nome"
                      >
                        descrição
                      </button>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="turno-aviso">Nada da sua ficha usa este tipo de ação.</p>
            }
          }

          <button
            type="button"
            class="turno-regras-titulo"
            [attr.aria-expanded]="mostrarRegras()"
            (click)="mostrarRegras.set(!mostrarRegras())"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            Regras básicas
          </button>
          @if (mostrarRegras()) {
            <!-- Cartões das regras: o ícone de cada regra, na cor neutra do texto. -->
            <ul class="turno-opcoes turno-regras">
              @for (o of opcoes(tipo, true); track o.chave) {
                <li class="turno-item">
                  <ng-template #conteudo>
                    <span class="turno-bloco-titulo">
                      <svg class="turno-bloco-icone" viewBox="0 0 512 512" aria-hidden="true">
                        <path [attr.d]="ICONES_DAS_REGRAS[o.icone ?? '']" />
                      </svg>
                      <span class="turno-bloco-nome">{{ o.nome }}</span>
                    </span>
                    <span class="turno-detalhe">{{ o.detalhe }}</span>
                  </ng-template>
                  @if (tipo === 'movimento') {
                    <div
                      class="turno-opcao turno-bloco turno-regra informativa"
                      data-origem="regra"
                    >
                      <ng-container [ngTemplateOutlet]="conteudo" />
                    </div>
                  } @else {
                    <button
                      type="button"
                      class="turno-opcao turno-bloco turno-regra"
                      data-origem="regra"
                      [attr.aria-pressed]="escolhida(o)"
                      (click)="escolher(tipo, o)"
                    >
                      <ng-container [ngTemplateOutlet]="conteudo" />
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </div>
      }
    </section>

    @if (lendo(); as o) {
      <app-modal [titulo]="o.nome" [largo]="true" (fechar)="lendo.set(null)">
        <div class="texto-rico texto-rico-leitura" [innerHTML]="o.descricao"></div>
        <button modal-rodape type="button" class="botao principal" (click)="lendo.set(null)">
          Fechar
        </button>
      </app-modal>
    }
  `,
})
export class Turno {
  private readonly estado = inject(EstadoFicha);

  protected readonly TIPOS = TIPOS_DE_ACAO;
  protected readonly ATRASO_DO_ARRASTE = ATRASO_DO_ARRASTE;
  protected readonly ORIGEM = ORIGEM;
  protected readonly ICONES = ICONES_DO_TURNO;
  protected readonly tipoDeDano = tipoDeDano;
  protected readonly iconeDeHabilidade = iconeDeHabilidade;
  protected readonly iconeDaMagia = iconeDaMagia;
  protected readonly ICONES_DAS_REGRAS = ICONES_DAS_REGRAS;
  /** A opção cuja descrição completa está aberta. */
  protected readonly lendo = signal<OpcaoDoTurno | null>(null);
  /** Tipo cujas opções aparecem; null = nenhum aberto. */
  protected readonly aberto = signal<TipoAcao | null>(null);
  /** As regras básicas começam recolhidas. */
  protected readonly mostrarRegras = signal(false);

  /** A cor escolhida para o cartão (habilidade ou ataque); null = a cor da origem, pelo CSS. */
  protected corDoCartao(o: OpcaoDoTurno): string | null {
    if (o.aparencia) return corDaHabilidade(o.aparencia.origem, o.aparencia.cor);
    if (o.cor) return corEscolhida(o.cor, '--destaque');
    return null;
  }

  /** [0, 1, ..., n-1], para desenhar os usos. */
  protected contar(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  protected get p(): Personagem {
    return this.estado.personagem()!;
  }

  /** As da ficha (ataques, magias, habilidades) ou só as regras básicas. Recalculado a cada verificação da tela. */
  protected opcoes(tipo: TipoAcao, regras: boolean): OpcaoDoTurno[] {
    const lista = opcoesDoTurno(this.p, tipo).filter((o) => (o.origem === 'regra') === regras);
    return regras ? lista : ordenarPorChave(lista, (o) => o.chave, this.p.ordemDoTurno);
  }

  /** Soltar um cartão arrastado: guarda a nova ordem das opções daquele tipo de ação. */
  protected soltar(e: CdkDragDrop<OpcaoDoTurno[]>): void {
    if (e.previousIndex === e.currentIndex) return;
    const chaves = e.container.data.map((o) => o.chave);
    moveItemInArray(chaves, e.previousIndex, e.currentIndex);
    this.p.ordemDoTurno = juntarOrdem(this.p.ordemDoTurno, chaves);
    this.estado.salvarDepois();
  }

  protected escolhida(o: OpcaoDoTurno): boolean {
    return this.p.turno.escolhas.includes(o.chave);
  }

  protected maxMovimento(): number | null {
    const base = metrosDeDeslocamento(this.p.deslocamento);
    return base === null ? null : base * (this.p.turno.disparada ? 2 : 1);
  }

  protected porcentagemAndada(): number {
    const max = this.maxMovimento();
    return max ? Math.min(100, (this.p.turno.movimento / max) * 100) : 0;
  }

  protected metros(n: number): string {
    return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  protected usado(tipo: TipoAcao): boolean {
    if (tipo === 'movimento') {
      const max = this.maxMovimento();
      return max !== null && this.p.turno.movimento >= max;
    }
    return this.p.turno[tipo];
  }

  protected situacao(tipo: TipoAcao): string {
    if (tipo === 'movimento') {
      const max = this.maxMovimento();
      if (max === null)
        return this.p.turno.movimento ? `${this.metros(this.p.turno.movimento)} m` : 'livre';
      const resta = Math.max(0, max - this.p.turno.movimento);
      return resta === 0 ? 'usado' : `faltam ${this.metros(resta)} m`;
    }
    return this.p.turno[tipo] ? 'usada' : 'livre';
  }

  protected abrir(tipo: TipoAcao): void {
    this.aberto.update((atual) => (atual === tipo ? null : tipo));
  }

  protected alternar(tipo: TipoAcao): void {
    if (tipo === 'movimento') return;
    this.p.turno[tipo] = !this.p.turno[tipo];
    this.estado.salvarDepois();
  }

  /** Metros escritos à mão no campo do movimento. */
  protected definirMetros(texto: string): void {
    const valor = Number(String(texto).replace(',', '.'));
    this.p.turno.movimento = Number.isFinite(valor) && valor > 0 ? Math.round(valor * 10) / 10 : 0;
    this.estado.salvarDepois();
  }

  protected andar(passos: number): void {
    this.p.turno.movimento = Math.max(
      0,
      Math.round((this.p.turno.movimento + passos * PASSO_M) * 10) / 10,
    );
    this.estado.salvarDepois();
  }

  protected novoTurno(): void {
    this.p.turno = {
      acao: false,
      bonus: false,
      reacao: false,
      livre: false,
      movimento: 0,
      disparada: false,
      escolhas: [],
    };
    this.estado.salvarDepois();
  }

  /**
   * Marca (ou desmarca, se já estava) a opção e o tipo de ação. Só marca: não rola dados nem gasta espaço ou uso,
   * para poder voltar atrás à vontade. A Disparada dobra o movimento do turno.
   */
  protected escolher(tipo: TipoAcao, o: OpcaoDoTurno): void {
    if (tipo === 'movimento') return;
    const t = this.p.turno;
    const disparada = o.origem === 'regra' && o.nome === 'Disparada';
    if (t.escolhas.includes(o.chave)) {
      t.escolhas = t.escolhas.filter((c) => c !== o.chave);
      if (disparada) t.disparada = false;
      // Sem nenhuma outra escolha deste tipo, ele volta a ficar livre.
      const doTipo = opcoesDoTurno(this.p, tipo).map((x) => x.chave);
      if (!t.escolhas.some((c) => doTipo.includes(c))) t[tipo] = false;
    } else {
      t.escolhas = [...t.escolhas, o.chave];
      if (disparada) t.disparada = true;
      t[tipo] = true;
    }
    this.estado.salvarDepois();
  }
}
